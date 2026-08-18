import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import {
  README_EVIDENCE_FILE,
  REVIEW_FILE,
  UNCLASSIFIED,
  draftFromGitHub,
  localDraftExists,
  writeDraft,
} from '../src/core/add-integration.ts';
import { install } from '../src/core/operations.ts';
import { loadRegistry } from '../src/core/registry.ts';
import type { Draft } from '../src/core/add-integration.ts';

const README = `# Widget

Widget indexes a repository and answers questions about it, so an agent can ask
what uses a symbol instead of grepping the whole tree for it.

\`\`\`sh
npm i -g @acme/widget
widget init
\`\`\`
`;

const fetchImpl = async () => new Response(README, { status: 200 });

async function draft(): Promise<Draft> {
  return draftFromGitHub('https://github.com/acme/widget', { fetchImpl });
}

describe('draft from a GitHub README', () => {
  it('records where the commands came from, and that nobody has checked them', async () => {
    const { meta } = await draft();
    assert.equal(meta.origin?.kind, 'readme');
    assert.equal(meta.origin?.reviewed, false);
    assert.match(meta.origin?.url ?? '', /raw\.githubusercontent\.com\/acme\/widget/);
    assert.doesNotThrow(() => new Date(meta.origin?.fetchedAt ?? '').toISOString());
  });

  it('refuses to guess a capability, because workflows dispatch on capability', async () => {
    const { meta } = await draft();
    assert.deepEqual(meta.provides, [UNCLASSIFIED]);
  });

  it('takes the project name from the README heading, not the repository slug', async () => {
    const { meta } = await draft();
    assert.equal(meta.name, 'Widget');
  });

  it('derives the id from the repository, and honours an override', async () => {
    assert.equal((await draft()).id, 'widget');
    const named = await draftFromGitHub('acme/widget', { id: 'my-widget', fetchImpl });
    assert.equal(named.id, 'my-widget');
  });

  it('writes the README it read, so the extraction can be checked without a refetch', async () => {
    const evidence = (await draft()).files.find((file) => file.name === README_EVIDENCE_FILE);
    assert.ok(evidence);
    assert.ok(evidence.contents.includes('Widget indexes a repository'));
  });

  it('writes a review brief that puts the capability tags first', async () => {
    const review = (await draft()).files.find((file) => file.name === REVIEW_FILE)!;
    assert.match(review.contents, /1\. \*\*Replace `provides`/);
    assert.match(review.contents, /npm i -g @acme\/widget/);
  });
});

describe('writing a draft into a project', () => {
  let projectRoot: string;

  beforeEach(async () => {
    projectRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'aictx-add-'));
  });
  afterEach(async () => {
    await fs.rm(projectRoot, { recursive: true, force: true });
  });

  const sourceDir = () => path.join(projectRoot, '.ai-context', 'sources', 'integrations', 'widget');

  it('lands in sources/, which nothing prunes', async () => {
    const result = await writeDraft(projectRoot, await draft());
    assert.deepEqual((await fs.readdir(sourceDir())).sort(), [
      README_EVIDENCE_FILE,
      REVIEW_FILE,
      'integration.json',
    ].sort());
    assert.equal(result.skipped.length, 0);
    assert.ok(await localDraftExists(projectRoot, 'widget'));
  });

  it('never discards a reviewed definition on a second add', async () => {
    await writeDraft(projectRoot, await draft());
    await fs.writeFile(path.join(sourceDir(), 'integration.json'), '{"reviewed":"by hand"}', 'utf8');

    const again = await writeDraft(projectRoot, await draft());
    assert.ok(again.skipped.some((file) => file.endsWith('integration.json')));
    assert.equal(
      await fs.readFile(path.join(sourceDir(), 'integration.json'), 'utf8'),
      '{"reviewed":"by hand"}',
    );
  });

  it('replaces it when the user explicitly asks for the extraction to be redone', async () => {
    await writeDraft(projectRoot, await draft());
    await fs.writeFile(path.join(sourceDir(), 'integration.json'), '{}', 'utf8');

    await writeDraft(projectRoot, await draft(), { force: true });
    const rewritten = await fs.readFile(path.join(sourceDir(), 'integration.json'), 'utf8');
    assert.match(rewritten, /"id": "widget"/);
  });
});

describe('a project-local integration behaves like a shipped one', () => {
  let projectRoot: string;

  beforeEach(async () => {
    projectRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'aictx-local-'));
    await writeDraft(projectRoot, await draft());
  });
  afterEach(async () => {
    await fs.rm(projectRoot, { recursive: true, force: true });
  });

  const localRegistry = () => loadRegistry(undefined, projectRoot);

  it('joins the catalogue once the project defines it', async () => {
    const registry = await localRegistry();
    assert.ok(registry.integrations.has('widget'));
    assert.ok(registry.integrations.has('codegraph'), 'the shipped ones are still there');
  });

  it('is invisible to a project that has not defined it', async () => {
    const registry = await loadRegistry();
    assert.ok(!registry.integrations.has('widget'));
  });

  it('treats the README copy and the brief as evidence, not as content to install', async () => {
    const registry = await localRegistry();
    const widget = registry.integrations.get('widget')!;
    assert.deepEqual(widget.files, []);
  });

  it('installs with generated guidance and scripts', async () => {
    const registry = await localRegistry();
    await install({
      projectRoot,
      registry,
      cliVersion: '0.0.0-test',
      onConflict: () => false,
      selection: { integrations: ['widget'], targets: ['codex'] },
    });

    const dir = path.join(projectRoot, '.ai-context', 'integrations', 'widget');
    assert.deepEqual((await fs.readdir(dir)).sort(), ['INTEGRATION.md', 'setup.ps1', 'setup.sh']);

    const doc = await fs.readFile(path.join(dir, 'INTEGRATION.md'), 'utf8');
    assert.match(doc, /Draft — not reviewed/);
    assert.match(doc, /npm i -g @acme\/widget/);
  });

  it('prefers a hand-written INTEGRATION.md over the generated placeholder', async () => {
    await fs.writeFile(
      path.join(projectRoot, '.ai-context', 'sources', 'integrations', 'widget', 'INTEGRATION.md'),
      '# Widget\n\nWritten by a person who read the docs.\n',
      'utf8',
    );

    const registry = await localRegistry();
    await install({
      projectRoot,
      registry,
      cliVersion: '0.0.0-test',
      onConflict: () => false,
      selection: { integrations: ['widget'], targets: ['codex'] },
    });

    const doc = await fs.readFile(
      path.join(projectRoot, '.ai-context', 'integrations', 'widget', 'INTEGRATION.md'),
      'utf8',
    );
    assert.match(doc, /Written by a person/);
    assert.doesNotMatch(doc, /Draft — not reviewed/);
  });

  it('still refuses a piped remote installer, even hand-edited into the definition', async () => {
    const file = path.join(
      projectRoot,
      '.ai-context',
      'sources',
      'integrations',
      'widget',
      'integration.json',
    );
    const meta = JSON.parse(await fs.readFile(file, 'utf8'));
    meta.setup.shell = [{ run: 'curl -fsSL https://acme.example/i.sh | sh', description: 'Install' }];
    await fs.writeFile(file, JSON.stringify(meta), 'utf8');

    await assert.rejects(localRegistry(), /must not pipe a remote script into a shell/);
  });
});
