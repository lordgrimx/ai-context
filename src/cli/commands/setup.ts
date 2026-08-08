import { spawn } from 'node:child_process';
import * as p from '@clack/prompts';

import type { IntegrationPackage, Registry } from '../../core/types.ts';
import { canonicalIntegrationDir, readManifest } from '../../core/index.ts';
import { color, line, warn } from '../../utils/log.ts';

export interface SetupCommandOptions {
  projectRoot: string;
  registry: Registry;
  cliVersion: string;
  /** Integration ids; empty means every installed one. */
  ids: string[];
  interactive: boolean;
  /** Skip the confirmation. Only ever set by an explicit --yes. */
  assumeYes: boolean;
  dryRun: boolean;
}

/**
 * Run an integration's shell setup.
 *
 * Every command is printed before anything executes, and the user confirms per
 * integration. Nothing here is inferred: the commands come from
 * `integration.json`, which is reviewable in the repository and rendered into
 * `setup.sh` / `setup.ps1` in the project, so this command is a convenience over
 * running that script - not a second, hidden path.
 */
export async function runSetupCommand(options: SetupCommandOptions): Promise<number> {
  const manifest = await readManifest(options.projectRoot, options.cliVersion);
  const installed = manifest.integrations.map((entry) => entry.id);

  if (installed.length === 0) {
    warn(
      'no integrations are installed in this project. ' +
        'Run `npx aictx install --integration codegraph` first.',
    );
    return 1;
  }

  const wanted = options.ids.length > 0 ? options.ids : installed;
  const unknown = wanted.filter((id) => !installed.includes(id));
  if (unknown.length > 0) {
    throw new Error(
      `Not installed in this project: ${unknown.join(', ')}. Installed: ${installed.join(', ')}.`,
    );
  }

  let failures = 0;
  for (const id of wanted) {
    const integration = options.registry.integrations.get(id);
    if (!integration) throw new Error(`Unknown integration "${id}".`);
    failures += await setupOne(options, integration);
  }
  return failures > 0 ? 1 : 0;
}

async function setupOne(
  options: SetupCommandOptions,
  integration: IntegrationPackage,
): Promise<number> {
  const { name, homepage, setup } = integration.meta;
  const shell = setup?.shell ?? [];
  const manual = setup?.manual ?? [];

  line();
  line(`${color.bold(name)} ${color.dim(homepage)}`);

  if (shell.length === 0) {
    line(color.dim('  Nothing to run in a shell.'));
  } else {
    line(color.dim('  Will run:'));
    for (const step of shell) {
      line(`    ${color.cyan(step.run)}`);
      line(`      ${color.dim(step.description)}`);
    }
  }

  printManual(manual);

  if (shell.length === 0) return 0;

  if (options.dryRun) {
    line(color.dim('  --dry-run: nothing was executed.'));
    return 0;
  }

  if (!(await confirm(options, name))) {
    line(color.dim('  Skipped.'));
    line(
      color.dim(
        `  You can run it yourself later: ${canonicalIntegrationDir(integration.meta.id)}/setup.sh`,
      ),
    );
    return 0;
  }

  for (const step of shell) {
    line();
    line(`  ${color.bold('$')} ${step.run}`);
    const code = await run(step.run, options.projectRoot);
    if (code !== 0) {
      warn(`${name}: "${step.run}" exited with code ${code}. Stopping.`);
      return 1;
    }
  }

  line();
  line(color.green(`  ${name} setup finished.`));
  return 0;
}

function printManual(manual: { context: string; commands: string[] }[]): void {
  if (manual.length === 0) return;
  line();
  line(color.dim('  These are typed into the AI tool, not a shell — do them yourself:'));
  for (const step of manual) {
    line(`    ${color.bold(step.context)}`);
    for (const command of step.commands) line(`      ${command}`);
  }
}

async function confirm(options: SetupCommandOptions, name: string): Promise<boolean> {
  if (options.assumeYes) return true;
  if (!options.interactive) {
    warn(
      `not an interactive terminal, so nothing was run for ${name}. ` +
        `Pass --yes to run it unattended, or run the generated setup script directly.`,
    );
    return false;
  }
  const answer = await p.confirm({ message: `Run the commands above?`, initialValue: false });
  return !p.isCancel(answer) && answer === true;
}

/**
 * Inherit stdio so the vendor's own output and prompts reach the user directly -
 * a swallowed npm error is exactly the thing that makes a wrapper worse than the
 * command it wraps.
 */
function run(command: string, cwd: string): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(command, { cwd, shell: true, stdio: 'inherit' });
    child.on('close', (code) => resolve(code ?? 1));
    child.on('error', () => resolve(1));
  });
}
