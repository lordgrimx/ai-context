import type { Registry } from '../../core/types.ts';
import { adapters } from '../../adapters/index.ts';
import { detectIntegrations, status } from '../../core/index.ts';
import { color, line } from '../../utils/log.ts';

/**
 * Show the catalogue and, when the project already has a manifest, what it has.
 * One command answers both "what can I install?" and "what did I install?".
 */
export async function runListCommand(options: {
  projectRoot: string;
  registry: Registry;
  cliVersion: string;
}): Promise<number> {
  const { manifest, installed } = await status(options.projectRoot, options.cliVersion);
  const installedSkills = new Map(manifest.skills.map((entry) => [entry.id, entry.version]));
  const installedContexts = new Map(manifest.contexts.map((entry) => [entry.id, entry.version]));

  line(color.bold('Skills'));
  for (const skill of options.registry.skills.values()) {
    line(
      `  ${mark(installedSkills.has(skill.meta.id))} ${skill.meta.id.padEnd(22)} ` +
        `${color.dim(`v${skill.meta.version}`)} ${skill.meta.description}` +
        drift(installedSkills.get(skill.meta.id), skill.meta.version),
    );
  }

  line();
  line(color.bold('Contexts'));
  for (const context of options.registry.contexts.values()) {
    line(
      `  ${mark(installedContexts.has(context.meta.id))} ${context.meta.id.padEnd(22)} ` +
        `${color.dim(`v${context.meta.version}`)} ${context.meta.description}` +
        drift(installedContexts.get(context.meta.id), context.meta.version),
    );
  }

  line();
  line(color.bold('Integrations') + color.dim('  (external tools; installed separately)'));
  const installedIntegrations = new Map(
    manifest.integrations.map((entry) => [entry.id, entry.version]),
  );
  const detected = await detectIntegrations(options.projectRoot, [
    ...options.registry.integrations.values(),
  ]);
  for (const integration of options.registry.integrations.values()) {
    const presence = detected.find((result) => result.id === integration.meta.id);
    line(
      `  ${mark(installedIntegrations.has(integration.meta.id))} ${integration.meta.id.padEnd(22)} ` +
        `${color.dim(`v${integration.meta.version}`)} ${integration.meta.description}` +
        (presence?.present ? color.green(' [detected]') : '') +
        drift(installedIntegrations.get(integration.meta.id), integration.meta.version),
    );
  }

  line();
  line(color.bold('AI tools'));
  for (const adapter of adapters) {
    line(
      `  ${mark(manifest.targets.includes(adapter.id))} ${adapter.id.padEnd(22)} ` +
        `${adapter.description}`,
    );
  }

  line();
  if (!installed) {
    line(color.dim('Nothing installed in this project yet. Run `npx aictx` to start.'));
  } else {
    line(
      color.dim(
        `${manifest.files.length} managed file(s), last updated ${manifest.updatedAt} ` +
          `by CLI v${manifest.cliVersion}.`,
      ),
    );
  }
  return 0;
}

function mark(on: boolean): string {
  return on ? color.green('*') : color.dim('-');
}

/** Flag installed-but-stale entries so `update` has an obvious trigger. */
function drift(installedVersion: string | undefined, availableVersion: string): string {
  if (!installedVersion || installedVersion === availableVersion) return '';
  return color.yellow(` (installed v${installedVersion} - run \`aictx update\`)`);
}
