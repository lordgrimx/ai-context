import type { ManualStep, SetupCommand } from './types.ts';

/**
 * Learn how to install a GitHub project by reading the one document its authors
 * definitely keep current: the README.
 *
 * The alternative is hand-writing an `integration.json` per tool, which is why
 * only two shipped for a year. Reading the README instead means any public repo
 * can become an integration in one command.
 *
 * What this module does **not** do is pretend the result is authoritative.
 * READMEs describe several platforms at once, show commands mid-migration, and
 * mix real install steps into usage examples. So extraction is deliberately
 * conservative and layered:
 *
 * - only cross-platform package-manager commands become runnable steps
 * - platform-specific and ambiguous lines become *candidates* a human or agent
 *   promotes on purpose
 * - anything piping a remote script into a shell is refused outright, the same
 *   rule the hand-written integrations follow
 *
 * Nothing here executes anything. The output is a draft definition; running it
 * is still `aictx setup`, which prints every command and asks first.
 */

export interface RepoRef {
  owner: string;
  repo: string;
}

export interface FetchedReadme {
  /** The URL that actually answered, so the extraction can be re-checked later. */
  url: string;
  markdown: string;
}

export interface ExtractedSetup {
  /** First real paragraph of the README, as the integration's description. */
  summary: string;
  /** Cross-platform install commands, safe to render into setup.sh and setup.ps1. */
  shell: SetupCommand[];
  /** Slash commands and the like - typed into an AI tool, never into a shell. */
  manual: ManualStep[];
  /**
   * Lines that looked like installation but were not safe to promote
   * automatically: platform-specific package managers, ambiguous verbs. Listed
   * in the review brief for a person to choose from.
   */
  candidates: CandidateCommand[];
  /** Matched an install pattern and was refused on principle. With the reason. */
  rejected: { command: string; reason: string }[];
}

export interface CandidateCommand {
  command: string;
  reason: string;
}

/** Only these ever reach a generated script. All run the same on every OS. */
const PORTABLE_INSTALL = [
  { pattern: /^npm\s+(i|install|add)\s+(-g|--global)\s+\S/, description: 'Install the CLI globally with npm' },
  { pattern: /^npm\s+(i|install|add)\s+\S/, description: 'Add the package with npm' },
  { pattern: /^pnpm\s+(add|i|install)\s+\S/, description: 'Add the package with pnpm' },
  { pattern: /^yarn\s+(global\s+)?add\s+\S/, description: 'Add the package with yarn' },
  { pattern: /^bun\s+(add|install)\s+\S/, description: 'Add the package with bun' },
  { pattern: /^pipx\s+install\s+\S/, description: 'Install the Python application with pipx' },
  { pattern: /^uv\s+(tool\s+install|pip\s+install)\s+\S/, description: 'Install the Python package with uv' },
  { pattern: /^pip3?\s+install\s+\S/, description: 'Install the Python package with pip' },
  { pattern: /^cargo\s+install\s+\S/, description: 'Install with cargo' },
  { pattern: /^go\s+install\s+\S/, description: 'Install with go' },
  { pattern: /^gem\s+install\s+\S/, description: 'Install the gem' },
  { pattern: /^composer\s+(require|global\s+require)\s+\S/, description: 'Add the PHP package with composer' },
  { pattern: /^dotnet\s+tool\s+install\s+\S/, description: 'Install the .NET tool' },
];

/** Real install commands, but only on one operating system. Never auto-promoted. */
const PLATFORM_INSTALL =
  /^(brew|apt|apt-get|winget|scoop|choco|snap|port|dnf|yum|pacman|apk)\s+(install|add|-S)\b/;

/** Verbs a project's own CLI uses for the step after the package manager. */
const VENDOR_VERB = /^([a-z][a-z0-9._-]*)\s+(install|init|setup|bootstrap|configure|login|start)\b/;

/** Fence languages whose contents are shell commands rather than source code. */
const SHELL_FENCES = new Set([
  '',
  'sh',
  'shell',
  'bash',
  'zsh',
  'fish',
  'console',
  'terminal',
  'shell-session',
  'shellsession',
  'powershell',
  'pwsh',
  'ps',
  'ps1',
  'cmd',
  'bat',
  'batch',
]);

/** Fences that interleave commands with their output; only prompted lines are commands. */
const SESSION_FENCES = new Set(['console', 'terminal', 'shell-session', 'shellsession']);

/** Not installation, however install-shaped the line looks. */
const NEVER = [
  /^git\s+clone\b/,
  /^cd\b/,
  // Bare `npm install` installs *this* repository's dependencies after a clone.
  /^(npm|pnpm|yarn|bun)\s*(i|install)?$/,
  /^npm\s+(run|test|start|publish|version|link|ci)\b/,
  /^(yarn|pnpm|bun)\s+(run|test|start|dev|build)\b/,
  /^(make|cmake|docker|docker-compose|kubectl|helm)\b/,
  /^export\s/,
  /^set\s/,
  /^echo\b/,
  /^source\b/,
  /^\.\s/,
  /^(ls|cat|mkdir|rm|cp|mv|chmod|touch)\b/,
];

/** The one rule inherited verbatim from the hand-written integrations. */
const PIPES_INTO_SHELL = /\|\s*(sudo\s+)?(sh|bash|zsh|pwsh|powershell)\b/;
const INVOKE_EXPRESSION = /\b(iex|invoke-expression)\b/i;

const MAX_SHELL_STEPS = 8;

/**
 * Accepts every shape a repository gets pasted in as: a browser URL, an `npx`
 * spec, an SSH remote, or plain `owner/repo`.
 */
export function parseRepoRef(input: string): RepoRef {
  const trimmed = input.trim().replace(/\.git$/, '').replace(/\/+$/, '');
  const patterns = [
    /^https?:\/\/(?:www\.)?github\.com\/([^/\s]+)\/([^/\s]+)/i,
    /^git@github\.com:([^/\s]+)\/([^/\s]+)/i,
    /^github:([^/\s]+)\/([^/\s]+)/i,
    /^([A-Za-z0-9][A-Za-z0-9._-]*)\/([A-Za-z0-9][A-Za-z0-9._-]*)$/,
  ];

  for (const pattern of patterns) {
    const match = pattern.exec(trimmed);
    if (!match) continue;
    const owner = match[1]!;
    const repo = match[2]!.replace(/\.git$/, '');
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(owner) || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(repo)) {
      break;
    }
    return { owner, repo };
  }

  throw new Error(
    `"${input}" is not a GitHub repository. Expected something like ` +
      `https://github.com/owner/repo, github:owner/repo, or owner/repo.`,
  );
}

/** Turn a repo name into an integration id, or explain why it cannot be one. */
export function integrationIdFor(ref: RepoRef): string {
  const id = ref.repo
    .replace(/\.git$/, '')
    .replace(/[_\s.]+/g, '-')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) {
    throw new Error(
      `Cannot derive an id from "${ref.repo}". Pass one explicitly: --id my-tool`,
    );
  }
  return id;
}

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * `HEAD` resolves to the default branch, so this works without asking the API
 * which branch that is - and without spending one of the sixty unauthenticated
 * API calls an hour that a rate-limited developer would rather keep.
 */
export async function fetchReadme(
  ref: RepoRef,
  options: { fetchImpl?: FetchLike; timeoutMs?: number } = {},
): Promise<FetchedReadme> {
  const doFetch = options.fetchImpl ?? (globalThis.fetch as FetchLike);
  const timeoutMs = options.timeoutMs ?? 15_000;

  const candidates = ['README.md', 'readme.md', 'README.markdown', 'Readme.md', 'docs/README.md'];
  const failures: string[] = [];

  for (const name of candidates) {
    const url = `https://raw.githubusercontent.com/${ref.owner}/${ref.repo}/HEAD/${name}`;
    let response: Response;
    try {
      response = await doFetch(url, {
        headers: { 'user-agent': 'aictx', accept: 'text/plain' },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new Error(
        `Could not reach GitHub while reading ${ref.owner}/${ref.repo}: ` +
          `${(error as Error).message}. Check the network, or add the integration by hand.`,
      );
    }
    if (response.ok) return { url, markdown: await response.text() };
    failures.push(`${name} -> ${response.status}`);
  }

  throw new Error(
    `No README found in ${ref.owner}/${ref.repo} (tried ${failures.join(', ')}). ` +
      `If the repository is private or has no README, write the integration by hand.`,
  );
}

export function extractSetup(markdown: string, ref: RepoRef): ExtractedSetup {
  const shell: SetupCommand[] = [];
  const manualCommands: string[] = [];
  const candidates: CandidateCommand[] = [];
  const rejected: { command: string; reason: string }[] = [];
  const seen = new Set<string>();

  // Package managers name the artifact; the repo name is usually the binary.
  const binaries = new Set<string>([ref.repo.toLowerCase()]);
  const deferred: string[] = [];
  // A README normally lists install methods as *alternatives* - npm or brew or
  // a shell script. Running every one of them installs the same tool three
  // times, so the first way in wins and the rest become choices, not steps.
  const installedPackages = new Set<string>();
  const vendorSteps = new Set<string>();

  for (const block of shellBlocks(markdown)) {
    for (const command of commandLines(block)) {
      if (seen.has(command)) continue;
      seen.add(command);

      if (PIPES_INTO_SHELL.test(command) || INVOKE_EXPRESSION.test(command)) {
        rejected.push({
          command,
          reason:
            'pipes a remote script into a shell — a file generated into your repository ' +
            'should not fetch and execute code nobody reviewed',
        });
        continue;
      }

      if (command.startsWith('/')) {
        manualCommands.push(command);
        continue;
      }

      if (NEVER.some((pattern) => pattern.test(command))) continue;

      const portable = PORTABLE_INSTALL.find((entry) => entry.pattern.test(command));
      if (portable) {
        for (const name of binaryNames(command)) binaries.add(name);
        if (hasPlaceholder(command)) {
          candidates.push({ command, reason: PLACEHOLDER_REASON });
          continue;
        }
        const target = packageTarget(command);
        if (target !== undefined && installedPackages.has(target)) {
          candidates.push({
            command,
            reason: `another way to install "${target}", which an earlier command already installs`,
          });
          continue;
        }
        if (target !== undefined) installedPackages.add(target);
        shell.push({ run: command, description: portable.description });
        continue;
      }

      if (PLATFORM_INSTALL.test(command)) {
        candidates.push({
          command,
          reason:
            "installs through one platform's package manager, so it cannot go in a script that runs everywhere",
        });
        continue;
      }

      // A vendor follow-up like `codegraph init` only makes sense once we know
      // `codegraph` is a binary this project installs - and the install command
      // may appear after it in the README. Decide these in a second pass.
      if (VENDOR_VERB.test(command)) {
        deferred.push(command);
        continue;
      }
    }
  }

  for (const command of deferred) {
    const match = VENDOR_VERB.exec(command);
    const name = match?.[1]?.toLowerCase();
    const verb = match?.[2]?.toLowerCase();

    if (name === undefined || !binaries.has(name)) {
      candidates.push({
        command,
        reason: `looks like a setup step, but "${name ?? command}" is not installed by any command found above`,
      });
      continue;
    }
    if (hasPlaceholder(command)) {
      candidates.push({ command, reason: PLACEHOLDER_REASON });
      continue;
    }
    // `codegraph install` and `codegraph install --target=cursor` are the same
    // step shown twice. The plain one comes first in a README and is the one to
    // run unattended; the flagged variants are examples.
    const key = `${name} ${verb}`;
    if (vendorSteps.has(key)) {
      candidates.push({ command, reason: `a variant of \`${key}\`, which is already a step` });
      continue;
    }
    vendorSteps.add(key);
    shell.push({ run: command, description: `Run the project's own \`${key}\` step` });
  }

  const capped = shell.slice(0, MAX_SHELL_STEPS);
  for (const extra of shell.slice(MAX_SHELL_STEPS)) {
    candidates.push({
      command: extra.run,
      reason: `beyond the first ${MAX_SHELL_STEPS} steps, which is already more than an install should need`,
    });
  }

  return {
    summary: summarise(markdown, ref),
    shell: capped,
    manual:
      manualCommands.length > 0
        ? [{ context: 'Your AI tool (not a shell)', commands: manualCommands }]
        : [],
    candidates,
    rejected,
  };
}

const PLACEHOLDER_REASON =
  'contains a placeholder like `<name>` or `[path]`, so it is a usage example rather than a command to run';

/**
 * `<version>`, `[path]`, `{id}` - a template the reader is meant to substitute into.
 *
 * Brackets only count as a placeholder when they start a token. Attached to one
 * they are ordinary syntax: `pip install "ruff[all]"` names a package with extras,
 * and demoting that to a candidate would drop the project's real install command.
 */
function hasPlaceholder(command: string): boolean {
  return /<[^>]*>/.test(command) || /(^|\s)[[{][^\]}]*[\]}]/.test(command);
}

/** Subcommand words that sit between a package manager and the package name. */
const MANAGER_WORDS = new Set([
  'install',
  'i',
  'add',
  'require',
  'global',
  'tool',
  'pip',
  'cask',
  '--cask',
]);

/**
 * The thing a command installs, normalised so that `npm i -g @scope/foo`,
 * `brew install foo` and `pipx install foo@latest` are recognisably the same
 * package offered three ways.
 */
function packageTarget(command: string): string | undefined {
  for (const token of command.split(/\s+/).slice(1)) {
    if (token.startsWith('-') || MANAGER_WORDS.has(token.toLowerCase())) continue;
    const bare = token.replace(/^@/, '').split('@')[0];
    if (bare === undefined || bare === '') continue;
    const last = bare.split('/').pop();
    if (last !== undefined && last !== '') return last.toLowerCase();
  }
  return undefined;
}

/** Contents of every fenced block whose language means "these are commands". */
function shellBlocks(markdown: string): { lang: string; body: string }[] {
  const blocks: { lang: string; body: string }[] = [];
  const fence = /^[ \t]*(`{3,}|~{3,})[ \t]*([^\n\r]*)\r?\n([\s\S]*?)^[ \t]*\1[ \t]*$/gm;
  let match: RegExpExecArray | null;
  while ((match = fence.exec(markdown)) !== null) {
    const lang = (match[2] ?? '').trim().split(/\s+/)[0]!.toLowerCase();
    if (!SHELL_FENCES.has(lang)) continue;
    blocks.push({ lang, body: match[3] ?? '' });
  }
  return blocks;
}

function commandLines(block: { lang: string; body: string }): string[] {
  const out: string[] = [];
  // A session transcript interleaves commands with their output. Without a
  // prompt to go by, half of what we extracted would be program output.
  const promptOnly = SESSION_FENCES.has(block.lang);

  for (const raw of block.body.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;

    const prompt = /^(\$|%|>|PS[^>]*>)\s+/.exec(line);
    if (promptOnly && !prompt) continue;

    const withoutPrompt = (prompt ? line.slice(prompt[0].length) : line).trim();
    const command = stripTrailingComment(withoutPrompt);
    if (command === '' || command.startsWith('#')) continue;
    // Multi-command lines and continuations are not worth guessing at; a human
    // reviewing the candidate list will do better than a splitter would.
    if (command.endsWith('\\')) continue;
    out.push(command.replace(/\s+/g, ' '));
  }
  return out;
}

/**
 * READMEs annotate commands inline: `codegraph init  # build the graph`. Left in
 * place that comment becomes part of the command and of its description, which
 * reads as nonsense in the generated script.
 *
 * Only strips a `#` that is outside quotes, so a URL fragment or a quoted `#`
 * survives.
 */
function stripTrailingComment(command: string): string {
  let single = false;
  let double = false;
  for (let i = 0; i < command.length; i += 1) {
    const char = command[i];
    if (char === "'" && !double) single = !single;
    else if (char === '"' && !single) double = !double;
    else if (char === '#' && !single && !double && (i === 0 || /\s/.test(command[i - 1]!))) {
      return command.slice(0, i).trim();
    }
  }
  return command;
}

/** Binary names a package-manager command plausibly puts on the PATH. */
function binaryNames(command: string): string[] {
  const names: string[] = [];
  for (const token of command.split(/\s+/).slice(1)) {
    if (token.startsWith('-') || MANAGER_WORDS.has(token.toLowerCase())) continue;
    const bare = token.replace(/^@/, '').split('@')[0];
    const last = bare === undefined ? undefined : bare.split('/').pop();
    if (last !== undefined && /^[a-z][a-z0-9._-]*$/i.test(last)) names.push(last.toLowerCase());
  }
  return names;
}

/**
 * The first paragraph that is actually prose - past the title, the badge wall,
 * the HTML header block and the one-line tagline that says nothing useful to
 * somebody deciding whether to install the thing.
 */
function summarise(markdown: string, ref: RepoRef): string {
  const withoutFences = markdown.replace(/^[ \t]*(`{3,}|~{3,})[\s\S]*?^[ \t]*\1[ \t]*$/gm, '');
  const withoutHtml = withoutFences.replace(/<[^>]+>/g, '');
  // A setext heading has no blank line before its underline, so the title ends
  // up glued to the paragraph below it unless both lines go together.
  const withoutSetext = withoutHtml.replace(/^[^\n]+\r?\n[ \t]*[-=]{3,}[ \t]*$/gm, '');

  for (const block of withoutSetext.split(/\r?\n\s*\r?\n/)) {
    const text = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l !== '' && !l.startsWith('#') && !l.startsWith('>') && !l.startsWith('|'))
      .join(' ')
      .trim();
    if (text === '') continue;

    const stripped = decodeEntities(text)
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[!?\[?([^\]]*)\]?\]\([^)]*\)/g, '$1')
      .replace(/[*_`]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

    // A badge wall survives link-stripping as a row of punctuation and URLs, and
    // a tagline survives as five words. Neither tells a reader what this is.
    if (stripped.length < 60) continue;
    if (stripped.split(/\s+/).filter((word) => /[a-z]{2}/i.test(word)).length < 10) continue;
    if (/https?:\/\//.test(stripped)) continue;

    return truncate(stripped, 320);
  }

  return `${ref.owner}/${ref.repo} — no usable description found in the README. Write one.`;
}

/** READMEs are rendered as HTML, so their prose is full of entities. Ours is not. */
function decodeEntities(value: string): string {
  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    nbsp: ' ',
    middot: '·',
    bull: '•',
    mdash: '—',
    ndash: '–',
    hellip: '…',
    times: '×',
    rarr: '→',
  };
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code: string) => {
    if (code.startsWith('#')) {
      const point = code.startsWith('#x') || code.startsWith('#X')
        ? Number.parseInt(code.slice(2), 16)
        : Number.parseInt(code.slice(1), 10);
      return Number.isFinite(point) && point > 0 ? String.fromCodePoint(point) : whole;
    }
    return named[code.toLowerCase()] ?? whole;
  });
}

function truncate(value: string, limit: number): string {
  if (value.length <= limit) return value;
  const cut = value.slice(0, limit);
  const boundary = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));
  return boundary > limit / 2 ? cut.slice(0, boundary + 1) : `${cut.trimEnd()}…`;
}
