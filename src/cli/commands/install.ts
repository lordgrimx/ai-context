import * as p from '@clack/prompts';

import type { Registry } from '../../core/types.ts';
import type { Selection } from '../../core/operations.ts';
import { adapters } from '../../adapters/index.ts';
import { canonicalIntegrationDir, detectIntegrations, install, readManifest } from '../../core/index.ts';
import { color, line, warn } from '../../utils/log.ts';
import { reportInstall } from '../report.ts';

export interface InstallCommandOptions {
  projectRoot: string;
  registry: Registry;
  cliVersion: string;
  mode: 'install' | 'update';
  /** Explicit picks from flags. Empty arrays mean "ask". */
  flags: { skills: string[]; contexts: string[]; integrations: string[]; targets: string[] };
  interactive: boolean;
  force: boolean;
  dryRun: boolean;
  verbose: boolean;
}

export async function runInstallCommand(options: InstallCommandOptions): Promise<number> {
  const { projectRoot, registry, cliVersion, mode } = options;
  const manifest = await readManifest(projectRoot, cliVersion);

  if (mode === 'update' && manifest.files.length === 0) {
    warn('nothing is installed in this project yet. Run `npx aictx install` first.');
    return 1;
  }

  const selection =
    mode === 'update'
      ? emptySelection()
      : await resolveSelectionInput(options, {
          skills: manifest.skills.map((entry) => entry.id),
          contexts: manifest.contexts.map((entry) => entry.id),
          integrations: manifest.integrations.map((entry) => entry.id),
          targets: manifest.targets,
        });

  if (selection === null) return 130; // cancelled

  if (
    mode === 'install' &&
    selection.skills.length === 0 &&
    selection.contexts.length === 0 &&
    selection.integrations.length === 0 &&
    manifest.files.length === 0
  ) {
    warn('nothing selected, so nothing was installed.');
    return 1;
  }

  if (mode === 'install' && selection.targets.length === 0 && manifest.targets.length === 0) {
    warn('no AI tool selected. Pick at least one, or pass --target claude-code.');
    return 1;
  }

  const outcome = await install({
    projectRoot,
    registry,
    cliVersion,
    selection,
    mode,
    dryRun: options.dryRun,
    onConflict: makeConflictResolver(options),
  });

  line();
  line(color.bold(options.dryRun ? 'Planned changes' : 'Changes'));
  reportInstall(outcome.result, { verbose: options.verbose });
  line();
  line(`${color.bold('Skills      ')} ${format(outcome.effective.skills)}`);
  line(`${color.bold('Contexts    ')} ${format(outcome.effective.contexts)}`);
  line(`${color.bold('Integrations')} ${format(outcome.effective.integrations)}`);
  line(`${color.bold('Tools       ')} ${format(outcome.effective.targets)}`);

  await reportIntegrations(options, outcome.effective.integrations);

  line();
  line(color.dim('Canonical content and manifest: .ai-context/'));

  const conflicts = outcome.result.files.filter((f) => f.outcome === 'skipped-conflict');
  if (conflicts.length > 0) {
    line();
    warn(
      `${conflicts.length} file(s) you had edited were left untouched. ` +
        `Re-run with --force to replace them.`,
    );
  }

  return 0;
}

/** `null` means the user cancelled the wizard. */
async function resolveSelectionInput(
  options: InstallCommandOptions,
  installed: Selection,
): Promise<Selection | null> {
  const { flags, registry, interactive } = options;
  const hasFlags =
    flags.skills.length > 0 ||
    flags.contexts.length > 0 ||
    flags.integrations.length > 0 ||
    flags.targets.length > 0;

  if (hasFlags || !interactive) {
    if (!hasFlags && !interactive) {
      throw new Error(
        'This is not an interactive terminal. Pass --skill, --context and --target explicitly, ' +
          'for example: npx aictx install --context frontend-developer --target claude-code',
      );
    }
    return {
      skills: flags.skills,
      contexts: flags.contexts,
      integrations: flags.integrations,
      targets: flags.targets,
    };
  }

  p.intro(color.bold('AI context setup'));

  const skills = await p.multiselect({
    message: 'Which skills do you want to install?',
    required: false,
    initialValues: installed.skills,
    options: [...registry.skills.values()].map((skill) => ({
      value: skill.meta.id,
      label: skill.meta.name,
      hint: skill.meta.description,
    })),
  });
  if (p.isCancel(skills)) return cancel();

  const contexts = await p.multiselect({
    message: 'Which context managers do you want to install?',
    required: false,
    initialValues: installed.contexts,
    options: [...registry.contexts.values()].map((context) => ({
      value: context.meta.id,
      label: context.meta.name,
      hint: context.meta.description,
    })),
  });
  if (p.isCancel(contexts)) return cancel();

  const integrations = await p.multiselect({
    message: 'Which external tools should the context know how to use?',
    required: false,
    initialValues: installed.integrations,
    options: [...registry.integrations.values()].map((integration) => ({
      value: integration.meta.id,
      label: integration.meta.name,
      hint: `${integration.meta.description} (installed separately)`,
    })),
  });
  if (p.isCancel(integrations)) return cancel();

  const targets = await p.multiselect({
    message: 'Which AI tools do you want to configure?',
    required: true,
    initialValues: installed.targets.length > 0 ? installed.targets : ['claude-code'],
    options: adapters.map((adapter) => ({
      value: adapter.id,
      label: adapter.name,
      hint: adapter.description,
    })),
  });
  if (p.isCancel(targets)) return cancel();

  p.outro('Installing...');

  return {
    skills: skills as string[],
    contexts: contexts as string[],
    integrations: integrations as string[],
    targets: targets as string[],
  };
}

function emptySelection(): Selection {
  return { skills: [], contexts: [], integrations: [], targets: [] };
}

/**
 * Tell the user which external tools this project still needs.
 *
 * Installing an integration installs *guidance*, not the tool. The tools have
 * their own installers, so printing their command and letting the user run it is
 * both the honest boundary and the one that keeps working when they change it.
 */
async function reportIntegrations(
  options: InstallCommandOptions,
  integrationIds: string[],
): Promise<void> {
  if (integrationIds.length === 0) return;

  const packages = integrationIds
    .map((id) => options.registry.integrations.get(id))
    .filter((integration) => integration !== undefined);

  const detected = await detectIntegrations(options.projectRoot, packages);
  const missing = detected.filter((result) => !result.present);

  line();
  line(color.bold('External tools'));
  for (const result of detected) {
    const status = result.present
      ? color.green(`found (${result.matched})`)
      : color.yellow('not found in this project');
    line(`  ${result.name.padEnd(12)} ${status}`);
  }

  if (missing.length === 0) return;

  line();
  line(
    color.dim(
      'Detection only looks inside this project, so a global install may already be active. ' +
        'To set one up, run its generated script — or `npx aictx setup <id>`:',
    ),
  );
  for (const result of missing) {
    line();
    line(`  ${color.bold(result.name)} ${color.dim(result.homepage)}`);
    if ((result.setup.shell ?? []).length > 0) {
      line(`    ${color.dim('script:')} ${canonicalIntegrationDir(result.id)}/setup.sh (or .ps1)`);
    }
    for (const step of result.setup.manual ?? []) {
      line(`    ${color.dim(`${step.context} (type into the tool):`)}`);
      for (const command of step.commands) line(`      ${command}`);
    }
  }
}

function cancel(): null {
  p.cancel('Cancelled. Nothing was written.');
  return null;
}

/**
 * A file that differs from what we last wrote was edited by hand. `--force`
 * replaces it, a TTY asks, and a non-interactive run keeps it - never destroy
 * work in CI just because nobody was there to answer.
 */
function makeConflictResolver(options: InstallCommandOptions) {
  return async (filePath: string): Promise<boolean> => {
    if (options.force) return true;
    if (!options.interactive) {
      warn(`${filePath} has local edits - keeping your version (use --force to replace).`);
      return false;
    }
    const answer = await p.confirm({
      message: `${filePath} has local edits. Overwrite it?`,
      initialValue: false,
    });
    return !p.isCancel(answer) && answer === true;
  };
}

function format(ids: string[]): string {
  return ids.length === 0 ? color.dim('none') : ids.join(', ');
}
