import * as p from '@clack/prompts';

import type { Registry } from '../../core/types.ts';
import {
  REVIEW_FILE,
  canonicalIntegrationDir,
  draftFromGitHub,
  install,
  loadRegistry,
  localDraftExists,
  localIntegrationSourceDir,
  writeDraft,
} from '../../core/index.ts';
import type { Draft } from '../../core/index.ts';
import { color, line, warn } from '../../utils/log.ts';
import { reportInstall } from '../report.ts';

export interface AddCommandOptions {
  projectRoot: string;
  registry: Registry;
  cliVersion: string;
  /** GitHub repositories, in any of the forms `parseRepoRef` accepts. */
  repos: string[];
  /** Override the derived id. Only meaningful for a single repository. */
  id?: string;
  targets: string[];
  interactive: boolean;
  force: boolean;
  dryRun: boolean;
  verbose: boolean;
}

/**
 * Add an external tool by reading its README.
 *
 * The point is to remove the step that stopped anyone adding integrations:
 * hand-writing a definition per tool. What it does not remove is the review -
 * the commands come out of a document written for humans, so they land as a
 * draft with a task list attached, and running them is still a separate,
 * confirmed step.
 */
export async function runAddCommand(options: AddCommandOptions): Promise<number> {
  if (options.repos.length === 0) {
    throw new Error(
      'Name at least one GitHub repository, for example: npx aictx add colbymchenry/codegraph',
    );
  }
  if (options.id !== undefined && options.repos.length > 1) {
    throw new Error('--id applies to a single repository. Add them one at a time to name each id.');
  }

  const drafts = await draftRepos(
    { ...options, shipped: await shippedIntegrationIds() },
    options.repos,
  );
  if (drafts.length === 0) return 1;
  if (options.dryRun) {
    line();
    line(color.dim('--dry-run: nothing was written.'));
    return 0;
  }

  // The registry cached in the CLI predates these definitions, so re-read it
  // with the project root included before planning anything.
  const registry = await loadRegistry(undefined, options.projectRoot);

  const outcome = await install({
    projectRoot: options.projectRoot,
    registry,
    cliVersion: options.cliVersion,
    selection: { integrations: drafts.map((draft) => draft.id), targets: options.targets },
    onConflict: () => options.force,
  });

  line();
  line(color.bold('Changes'));
  reportInstall(outcome.result, { verbose: options.verbose });

  for (const draft of drafts) {
    line();
    line(`${color.bold(draft.meta.name)} ${color.dim(draft.meta.homepage)}`);
    line(`  definition  ${localIntegrationSourceDir(draft.id)}/integration.json`);
    line(`  review      ${localIntegrationSourceDir(draft.id)}/${REVIEW_FILE}`);
    line(`  installed   ${canonicalIntegrationDir(draft.id)}/`);
  }

  line();
  warn(
    'these definitions were extracted from a README, not verified. ' +
      `Work through ${REVIEW_FILE} — the capability tags in particular, because a tool ` +
      'left as `unclassified` is installed but invisible to every workflow.',
  );

  await offerSetup(options, drafts);
  return 0;
}

export interface DraftOptions {
  projectRoot: string;
  interactive: boolean;
  force: boolean;
  dryRun: boolean;
  /** Override the derived id. Only valid for a single repository. */
  id?: string;
  /**
   * Ids that ship with the CLI. A project-local definition with the same id wins,
   * which is a legitimate way to override one - and a nasty surprise if it was an
   * accident, because the hand-written guidance silently stops being used.
   */
  shipped?: Set<string>;
}

/**
 * Read each repository's README and write the drafts.
 *
 * Shared with the wizard so that "add a library from GitHub" and `aictx add` are
 * the same operation - a second implementation would drift, and the one that
 * drifted would be the one nobody tested.
 */
export async function draftRepos(options: DraftOptions, repos: string[]): Promise<Draft[]> {
  const drafts: Draft[] = [];
  for (const repo of repos) {
    const draft = await read(repo, options);
    if (draft !== null) drafts.push(draft);
  }
  return drafts;
}

/** The catalogue without the project's own additions - i.e. what a local id would shadow. */
export async function shippedIntegrationIds(): Promise<Set<string>> {
  return new Set((await loadRegistry()).integrations.keys());
}

/** `null` when this repository was skipped rather than added. */
async function read(repo: string, options: DraftOptions): Promise<Draft | null> {
  const spinner = options.interactive ? p.spinner() : null;
  spinner?.start(`Reading the README of ${repo}`);

  let draft: Draft;
  try {
    draft = await draftFromGitHub(repo, options.id !== undefined ? { id: options.id } : {});
  } catch (error) {
    spinner?.stop(`Could not read ${repo}`, 1);
    if (spinner === null) warn((error as Error).message);
    else line(color.red(`  ${(error as Error).message}`));
    return null;
  }

  const existed = await localDraftExists(options.projectRoot, draft.id);
  if (existed && !options.force) {
    spinner?.stop(`${draft.id} is already defined here`, 1);
    warn(
      `${localIntegrationSourceDir(draft.id)}/integration.json already exists. ` +
        'Re-reading the README would discard whatever the review corrected — ' +
        'pass --force if that is what you want.',
    );
    return null;
  }

  const { shell, manual, candidates, rejected } = draft.extracted;
  spinner?.stop(
    `${draft.meta.name}: ${shell.length} command(s), ${candidates.length} candidate(s)` +
      `${rejected.length > 0 ? `, ${rejected.length} refused` : ''}`,
  );

  if (options.shipped?.has(draft.id)) {
    warn(
      `"${draft.id}" already ships with this CLI, and a project-local definition wins. ` +
        'Its hand-written guidance will stop being used in this project. ' +
        'Pass --id to keep both.',
    );
  }

  if (!options.dryRun) {
    await writeDraft(options.projectRoot, draft, { force: options.force });
  }

  if (shell.length === 0 && manual.length === 0) {
    warn(
      `no install command was recognised in ${draft.ref.owner}/${draft.ref.repo}'s README. ` +
        `The definition was still written — see ${REVIEW_FILE} for what was found.`,
    );
  }

  return draft;
}

/**
 * Offer to run the commands now.
 *
 * Ticking a box in a wizard is not consent to modify a machine, and these
 * commands are less trustworthy than the hand-written ones - so they are printed
 * in full, the draft status is stated, and the default answer is no.
 */
async function offerSetup(options: AddCommandOptions, drafts: Draft[]): Promise<void> {
  const runnable = drafts.filter((draft) => (draft.meta.setup?.shell ?? []).length > 0);
  if (runnable.length === 0) return;

  line();
  line(color.bold('To install the tools themselves'));
  for (const draft of runnable) {
    line(`  ${color.bold(draft.meta.name)}`);
    for (const step of draft.meta.setup?.shell ?? []) line(`    ${color.cyan(step.run)}`);
  }
  line();
  line(color.dim(`  npx aictx setup ${runnable.map((draft) => draft.id).join(' ')}`));

  if (!options.interactive) return;

  const answer = await p.confirm({
    message: 'Run them now, before reviewing them?',
    initialValue: false,
  });
  if (p.isCancel(answer) || answer !== true) {
    line(color.dim('  Skipped. Review first, then run the command above.'));
    return;
  }

  const { runSetupCommand } = await import('./setup.ts');
  await runSetupCommand({
    projectRoot: options.projectRoot,
    registry: await loadRegistry(undefined, options.projectRoot),
    cliVersion: options.cliVersion,
    ids: runnable.map((draft) => draft.id),
    interactive: options.interactive,
    assumeYes: true, // Already confirmed, once, with every command on screen.
    dryRun: false,
  });
}
