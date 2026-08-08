import type { Registry } from '../../core/types.ts';
import { readManifest, remove } from '../../core/index.ts';
import { color, line, warn } from '../../utils/log.ts';
import { reportInstall } from '../report.ts';

export async function runRemoveCommand(options: {
  projectRoot: string;
  registry: Registry;
  cliVersion: string;
  /** Ids given as positionals; classified against the manifest. */
  ids: string[];
  targets: string[];
  dryRun: boolean;
  verbose: boolean;
}): Promise<number> {
  const manifest = await readManifest(options.projectRoot, options.cliVersion);

  if (manifest.files.length === 0) {
    warn('nothing is installed in this project.');
    return 1;
  }
  if (options.ids.length === 0 && options.targets.length === 0) {
    warn('name at least one skill, context or --target to remove.');
    return 1;
  }

  const installedSkills = new Set(manifest.skills.map((entry) => entry.id));
  const installedContexts = new Set(manifest.contexts.map((entry) => entry.id));
  const installedIntegrations = new Set(manifest.integrations.map((entry) => entry.id));

  const skills: string[] = [];
  const contexts: string[] = [];
  const integrations: string[] = [];
  const unknown: string[] = [];
  for (const id of options.ids) {
    if (installedSkills.has(id)) skills.push(id);
    else if (installedContexts.has(id)) contexts.push(id);
    else if (installedIntegrations.has(id)) integrations.push(id);
    else unknown.push(id);
  }
  if (unknown.length > 0) {
    throw new Error(
      `Not installed in this project: ${unknown.join(', ')}. ` +
        `Run \`npx aictx list\` to see what is installed.`,
    );
  }

  const outcome = await remove({
    projectRoot: options.projectRoot,
    registry: options.registry,
    cliVersion: options.cliVersion,
    selection: { skills, contexts, integrations, targets: options.targets },
    dryRun: options.dryRun,
    // Removal never deletes a file the user has edited; applyPlan reports it instead.
    onConflict: () => false,
  });

  line();
  line(color.bold(options.dryRun ? 'Planned changes' : 'Changes'));
  reportInstall(outcome.result, { verbose: options.verbose });

  const kept = outcome.manifest.files.filter(
    (file) => !outcome.result.files.some((r) => r.path === file.path),
  );
  if (kept.length > 0) {
    line();
    warn(
      `left in place because they contain local edits:\n  ${kept.map((f) => f.path).join('\n  ')}`,
    );
  }

  line();
  line(`${color.bold('Skills      ')} ${format(outcome.effective.skills)}`);
  line(`${color.bold('Contexts    ')} ${format(outcome.effective.contexts)}`);
  line(`${color.bold('Integrations')} ${format(outcome.effective.integrations)}`);
  line(`${color.bold('Tools       ')} ${format(outcome.effective.targets)}`);
  return 0;
}

function format(ids: string[]): string {
  return ids.length === 0 ? color.dim('none') : ids.join(', ');
}
