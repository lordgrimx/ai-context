import path from 'node:path';

import type { IntegrationMeta } from './types.ts';
import type { ExtractedSetup, FetchLike, FetchedReadme, RepoRef } from './readme-install.ts';
import { extractSetup, fetchReadme, integrationIdFor, parseRepoRef } from './readme-install.ts';
import { localIntegrationSourceDir } from './paths.ts';
import { INTEGRATION_META_FILE } from './registry.ts';
import { fromPosix, pathExists, writeFileEnsuringDir } from '../utils/fs.ts';

export const README_EVIDENCE_FILE = 'README.source.md';
export const REVIEW_FILE = 'REVIEW.md';

/** Capability tag for a tool nobody has classified yet. Workflows must not depend on it. */
export const UNCLASSIFIED = 'unclassified';

export interface Draft {
  id: string;
  ref: RepoRef;
  meta: IntegrationMeta;
  extracted: ExtractedSetup;
  /** Files to write into the project's local sources directory, in order. */
  files: { name: string; contents: string }[];
}

/**
 * Read a GitHub project's README and turn it into an integration definition the
 * project owns.
 *
 * The result is explicitly a draft: `reviewed` is false, `provides` is
 * `unclassified`, and the guidance sections are empty. That is not laziness, it
 * is the honest state of the artifact - the commands came out of a document
 * written for humans, and until somebody checks them nothing should present them
 * as verified.
 */
export async function draftFromGitHub(
  input: string,
  options: { id?: string; fetchImpl?: FetchLike } = {},
): Promise<Draft> {
  const ref = parseRepoRef(input);
  const id = options.id ?? integrationIdFor(ref);
  const readme = await fetchReadme(ref, options.fetchImpl ? { fetchImpl: options.fetchImpl } : {});
  const extracted = extractSetup(readme.markdown, ref);
  return buildDraft(ref, id, readme, extracted);
}

export function buildDraft(
  ref: RepoRef,
  id: string,
  readme: FetchedReadme,
  extracted: ExtractedSetup,
): Draft {
  const meta: IntegrationMeta = {
    id,
    name: displayName(readme.markdown, ref),
    description: extracted.summary,
    version: '0.1.0',
    homepage: `https://github.com/${ref.owner}/${ref.repo}`,
    // Deliberately not guessed. A workflow that depends on `code-search` must
    // not start using a tool because a README made it sound like a search tool.
    provides: [UNCLASSIFIED],
    setup: {
      ...(extracted.shell.length > 0 ? { shell: extracted.shell } : {}),
      ...(extracted.manual.length > 0 ? { manual: extracted.manual } : {}),
    },
    origin: {
      kind: 'readme',
      url: readme.url,
      fetchedAt: new Date().toISOString(),
      reviewed: false,
    },
  };

  return {
    id,
    ref,
    meta,
    extracted,
    files: [
      { name: INTEGRATION_META_FILE, contents: `${JSON.stringify(meta, null, 2)}\n` },
      { name: README_EVIDENCE_FILE, contents: evidence(readme, ref) },
      { name: REVIEW_FILE, contents: reviewBrief(id, ref, extracted) },
    ],
  };
}

export interface WriteDraftResult {
  /** Project-relative POSIX paths that were written. */
  written: string[];
  /** Paths left alone because they already existed and `force` was not set. */
  skipped: string[];
  /** Project-relative source directory, for reporting. */
  dir: string;
}

/**
 * Write a draft into the project's own sources directory.
 *
 * Nothing here is manifest-tracked, so `update` and `remove` never touch it -
 * which is the whole reason the definition lives outside `integrations/`. It
 * also means we own the "do not clobber edits" decision ourselves: a second
 * `add` of the same repository keeps the reviewed definition unless the user
 * explicitly asks for the extraction to be redone.
 */
export async function writeDraft(
  projectRoot: string,
  draft: Draft,
  options: { force?: boolean } = {},
): Promise<WriteDraftResult> {
  const dir = localIntegrationSourceDir(draft.id);
  const written: string[] = [];
  const skipped: string[] = [];

  for (const file of draft.files) {
    const relative = `${dir}/${file.name}`;
    const absolute = fromPosix(projectRoot, relative);
    if (!options.force && (await pathExists(absolute))) {
      skipped.push(relative);
      continue;
    }
    await writeFileEnsuringDir(absolute, file.contents);
    written.push(relative);
  }

  return { written, skipped, dir };
}

/** True when this project already defines an integration under this id. */
export async function localDraftExists(projectRoot: string, id: string): Promise<boolean> {
  return pathExists(
    path.join(
      projectRoot,
      ...`${localIntegrationSourceDir(id)}/${INTEGRATION_META_FILE}`.split('/'),
    ),
  );
}

function evidence(readme: FetchedReadme, ref: RepoRef): string {
  return [
    `<!--`,
    `  Upstream README of ${ref.owner}/${ref.repo}, saved verbatim as the evidence behind`,
    `  the extracted install commands. Fetched from ${readme.url}.`,
    ``,
    `  This is a copy of somebody else's document, kept so the extraction can be`,
    `  checked without a network round-trip. Do not edit it - correct`,
    `  integration.json instead, or re-run \`npx aictx add ${ref.owner}/${ref.repo} --force\``,
    `  to refresh both from upstream.`,
    `-->`,
    ``,
    readme.markdown.trimEnd(),
    ``,
  ].join('\n');
}

/**
 * The task list for whoever finishes this integration - an agent, usually.
 *
 * Ordered by what breaks if it is skipped, not by effort. `provides` comes first
 * because workflows dispatch on capability: an integration stuck at
 * `unclassified` is installed but invisible to every workflow that could have
 * used it.
 */
function reviewBrief(id: string, ref: RepoRef, extracted: ExtractedSetup): string {
  const lines = [
    `# Review: ${ref.owner}/${ref.repo}`,
    '',
    'Generated by `npx aictx add`. Delete this file once the integration is reviewed.',
    '',
    'The definition next to this file was extracted from the upstream README by',
    'pattern matching. It has not been verified by anyone, and it is marked',
    '`"reviewed": false` so that everything which renders or runs it says so.',
    '',
    '## The task',
    '',
    `Work through these in order, editing \`${INTEGRATION_META_FILE}\` in this directory.`,
    '',
    `1. **Replace \`provides\`.** It is \`["${UNCLASSIFIED}"]\` right now, which means no`,
    '   workflow can find this tool. Capability tags are how a workflow asks for',
    '   "something that does X" instead of naming a product - so the tags decide',
    '   whether this integration is ever used. Reuse an existing tag where one fits',
    '   (`code-search`, `impact-analysis`, `architecture-discovery`,',
    '   `over-engineering-review`) rather than inventing a synonym.',
    '',
    '2. **Verify every command in `setup.shell`.** Read them against the saved',
    `   \`${README_EVIDENCE_FILE}\`, and against the upstream docs if the README is thin.`,
    '   Check specifically: is this the current install path, does it need `sudo` or',
    '   elevation the script does not have, and does it assume a package manager the',
    '   reader may not have. Delete what you cannot confirm - a wrong install command',
    '   that runs is worse than a missing one.',
    '',
    '3. **Look at the candidates below.** They were found but not promoted. Move the',
    '   ones that belong into `setup.shell`, and leave the rest.',
    '',
    '4. **Write the guidance.** Create `INTEGRATION.md` in this directory - the',
    '   installer copies it, and generates a placeholder only while it is absent.',
    '   It needs two sections that matter: *when to use it* (situations, not',
    '   features) and *when not to trust it* (the inputs it is quietly wrong about).',
    '   The second is the one that prevents an agent believing a bad answer.',
    '',
    '5. **Add `detect.paths`** if the tool leaves a recognisable file in a project it',
    '   is set up for. Without it `aictx` cannot report whether it is present here.',
    '',
    '6. **Set `"reviewed": true`** in `origin`, then:',
    '',
    '   ```sh',
    `   npx aictx install --integration ${id}`,
    `   npx aictx setup ${id}`,
    '   ```',
    '',
    '## What was extracted',
    '',
  ];

  lines.push('### Commands promoted to `setup.shell`', '');
  if (extracted.shell.length === 0) {
    lines.push(
      '_None._ No cross-platform install command was recognised. Check the candidates',
      'below and the README; some projects only ship a platform-specific installer.',
      '',
    );
  } else {
    lines.push('```sh', ...extracted.shell.map((step) => step.run), '```', '');
  }

  lines.push('### Typed into an AI tool, not a shell', '');
  const manualCommands = extracted.manual.flatMap((step) => step.commands);
  lines.push(
    manualCommands.length === 0
      ? '_None._'
      : ['```', ...manualCommands, '```'].join('\n'),
    '',
  );

  lines.push('### Candidates — found, not promoted', '');
  if (extracted.candidates.length === 0) {
    lines.push('_None._', '');
  } else {
    lines.push('| Command | Why it was left out |', '| --- | --- |');
    for (const candidate of extracted.candidates) {
      lines.push(`| \`${escapeCell(candidate.command)}\` | ${escapeCell(candidate.reason)} |`);
    }
    lines.push('');
  }

  lines.push('### Refused', '');
  if (extracted.rejected.length === 0) {
    lines.push('_None._', '');
  } else {
    lines.push(
      'These will not be added automatically under any circumstance. A file generated',
      'into your repository must not fetch and execute code nobody reviewed. If the',
      'piped installer is genuinely the only supported path, run it yourself, having',
      'read it.',
      '',
      '| Command | Reason |',
      '| --- | --- |',
    );
    for (const item of extracted.rejected) {
      lines.push(`| \`${escapeCell(item.command)}\` | ${escapeCell(item.reason)} |`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function escapeCell(value: string): string {
  return value.replace(/\|/g, '\\|');
}

/**
 * A README's first heading is usually the project's actual name, which beats a
 * repository slug. Only taken when it is plainly a name - badges, taglines and
 * headings with punctuation are not worth the risk of an ugly label.
 */
function displayName(markdown: string, ref: RepoRef): string {
  const heading = /^#\s+(.+?)\s*#*\s*$/m.exec(markdown)?.[1];
  if (heading !== undefined) {
    const cleaned = heading
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[*_`]/g, '')
      .trim();
    if (cleaned !== '' && cleaned.length <= 40 && /^[A-Za-z0-9][A-Za-z0-9 .\-_]*$/.test(cleaned)) {
      return cleaned;
    }
  }
  return ref.repo;
}
