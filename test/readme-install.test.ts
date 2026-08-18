import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  extractSetup,
  fetchReadme,
  integrationIdFor,
  parseRepoRef,
} from '../src/core/readme-install.ts';

const ref = { owner: 'acme', repo: 'widget' };

/** A README with every shape the extractor has to survive, in one document. */
const README = `# Widget

[![build](https://img.shields.io/badge/build-passing-green)](https://example.com)

Widget is a line-oriented tool that indexes a repository and answers questions
about it, so an agent can ask what uses a symbol instead of grepping for it.

## Install

\`\`\`sh
npm i -g @acme/widget      # install the CLI globally
widget install
widget init
\`\`\`

Or, if you prefer:

\`\`\`bash
npm install -g @acme/widget
brew install widget
curl -fsSL https://acme.example/install.sh | sh
\`\`\`

\`\`\`powershell
irm https://acme.example/install.ps1 | iex
\`\`\`

## In your AI tool

\`\`\`
/plugin marketplace add acme/widget
/plugin install widget@widget
\`\`\`

## Usage

\`\`\`console
$ widget query "who calls parseConfig"
parseConfig is called in 3 places
$ widget init [path]
\`\`\`

## Development

\`\`\`sh
git clone https://github.com/acme/widget
cd widget
npm install
npm test
\`\`\`
`;

describe('parseRepoRef', () => {
  it('accepts every shape a repository gets pasted in as', () => {
    for (const input of [
      'https://github.com/acme/widget',
      'https://github.com/acme/widget/',
      'https://github.com/acme/widget.git',
      'https://www.github.com/acme/widget/tree/main',
      'git@github.com:acme/widget.git',
      'github:acme/widget',
      'acme/widget',
      '  acme/widget  ',
    ]) {
      assert.deepEqual(parseRepoRef(input), ref, input);
    }
  });

  it('rejects anything that is not a repository, with a usable message', () => {
    for (const input of ['', 'widget', 'https://example.com/acme/widget', 'not a repo!!']) {
      assert.throws(() => parseRepoRef(input), /not a GitHub repository/, input);
    }
  });
});

describe('integrationIdFor', () => {
  it('turns a repository name into a valid id', () => {
    assert.equal(integrationIdFor({ owner: 'a', repo: 'CodeGraph' }), 'code-graph');
    assert.equal(integrationIdFor({ owner: 'a', repo: 'my_tool' }), 'my-tool');
    assert.equal(integrationIdFor({ owner: 'a', repo: 'ai-context' }), 'ai-context');
    assert.equal(integrationIdFor({ owner: 'a', repo: 'ripgrep' }), 'ripgrep');
  });
});

describe('fetchReadme', () => {
  it('reads the default branch without asking the API which one it is', async () => {
    const seen: string[] = [];
    const result = await fetchReadme(ref, {
      fetchImpl: async (url) => {
        seen.push(url);
        return new Response('# Widget', { status: 200 });
      },
    });
    assert.equal(result.url, 'https://raw.githubusercontent.com/acme/widget/HEAD/README.md');
    assert.equal(seen.length, 1, 'the first candidate answered, so nothing else was tried');
  });

  it('falls back through the other spellings of README', async () => {
    const result = await fetchReadme(ref, {
      fetchImpl: async (url) =>
        url.endsWith('readme.md')
          ? new Response('# lowercase', { status: 200 })
          : new Response('', { status: 404 }),
    });
    assert.match(result.url, /readme\.md$/);
    assert.equal(result.markdown, '# lowercase');
  });

  it('says which spellings it tried when there is no README at all', async () => {
    await assert.rejects(
      fetchReadme(ref, { fetchImpl: async () => new Response('', { status: 404 }) }),
      /No README found in acme\/widget \(tried .*404/,
    );
  });

  it('reports a network failure as a network failure, not a missing README', async () => {
    await assert.rejects(
      fetchReadme(ref, {
        fetchImpl: async () => {
          throw new Error('getaddrinfo ENOTFOUND');
        },
      }),
      /Could not reach GitHub/,
    );
  });
});

describe('extractSetup', () => {
  const result = extractSetup(README, ref);
  const commands = result.shell.map((step) => step.run);

  it('promotes the cross-platform install and the vendor steps that follow it', () => {
    assert.deepEqual(commands, ['npm i -g @acme/widget', 'widget install', 'widget init']);
  });

  it('strips the inline comment so it does not become part of the command', () => {
    assert.ok(!commands.some((command) => command.includes('#')));
  });

  it('refuses to pipe a remote script into a shell, whatever the platform', () => {
    assert.equal(result.rejected.length, 2);
    for (const item of result.rejected) {
      assert.match(item.reason, /fetch and execute code nobody reviewed/);
    }
    assert.ok(!commands.some((command) => /curl|irm/.test(command)));
  });

  it('keeps a second way to install the same package as a choice, not a step', () => {
    const alternative = result.candidates.find((c) => c.command === 'npm install -g @acme/widget');
    assert.ok(alternative, 'the duplicate install was recorded');
    assert.match(alternative.reason, /another way to install "widget"/);
  });

  it('leaves platform-specific package managers out of a script that must run anywhere', () => {
    const brew = result.candidates.find((c) => c.command === 'brew install widget');
    assert.ok(brew);
    assert.match(brew.reason, /one platform's package manager/);
  });

  it('treats a usage example with a placeholder as documentation', () => {
    const templated = result.candidates.find((c) => c.command === 'widget init [path]');
    assert.ok(templated);
    assert.match(templated.reason, /placeholder/);
  });

  it('does not mistake package extras for a placeholder', () => {
    const extras = extractSetup('```sh\npip install "ruff[all]"\n```\n', ref);
    assert.deepEqual(
      extras.shell.map((step) => step.run),
      ['pip install "ruff[all]"'],
    );
  });

  it('routes slash commands to the AI tool rather than into a shell script', () => {
    assert.deepEqual(result.manual, [
      {
        context: 'Your AI tool (not a shell)',
        commands: ['/plugin marketplace add acme/widget', '/plugin install widget@widget'],
      },
    ]);
  });

  it('ignores the clone-and-build block every README ends with', () => {
    for (const noise of ['git clone', 'cd widget', 'npm install', 'npm test']) {
      assert.ok(!commands.includes(noise), `${noise} is not an install step`);
    }
  });

  it('skips program output in a session transcript', () => {
    const output = 'parseConfig is called in 3 places';
    assert.ok(!commands.includes(output));
    assert.ok(!result.candidates.some((c) => c.command === output));
  });

  it('takes the first real paragraph as the description, not the badge wall', () => {
    assert.match(result.summary, /^Widget is a line-oriented tool/);
    assert.ok(!result.summary.includes('img.shields.io'));
  });

  it('is deterministic - the same README always yields the same definition', () => {
    assert.deepEqual(extractSetup(README, ref), extractSetup(README, ref));
  });

  it('says so plainly when a README has no recognisable install at all', () => {
    const empty = extractSetup('# Widget\n\nJust some prose about widgets and nothing else.\n', ref);
    assert.deepEqual(empty.shell, []);
    assert.deepEqual(empty.manual, []);
    assert.match(empty.summary, /no usable description|Just some prose/);
  });
});
