#!/usr/bin/env node
import path from 'node:path';
import { parseArgs } from 'node:util';

import { DOCS_ROOT, loadRegistry, packageVersion } from '../core/index.ts';
import { runAddCommand } from './commands/add.ts';
import { runInstallCommand } from './commands/install.ts';
import { runListCommand } from './commands/list.ts';
import { runDocsCommand } from './commands/docs.ts';
import { runRemoveCommand } from './commands/remove.ts';
import { runSetupCommand } from './commands/setup.ts';
import { printHelp } from './help.ts';
import { color, error, line } from '../utils/log.ts';

const COMMANDS = ['install', 'update', 'remove', 'list', 'add', 'setup', 'docs'] as const;
type Command = (typeof COMMANDS)[number];

async function main(argv: string[]): Promise<number> {
  const parsed = parseArgs({
    args: argv,
    allowPositionals: true,
    strict: true,
    options: {
      skill: { type: 'string', multiple: true, default: [] },
      context: { type: 'string', multiple: true, default: [] },
      integration: { type: 'string', multiple: true, default: [] },
      target: { type: 'string', multiple: true, default: [] },
      cwd: { type: 'string' },
      id: { type: 'string' },
      force: { type: 'boolean', default: false },
      'dry-run': { type: 'boolean', default: false },
      verbose: { type: 'boolean', default: false },
      check: { type: 'boolean', default: false },
      'docs-root': { type: 'string' },
      'source-root': { type: 'string', multiple: true, default: [] },
      yes: { type: 'boolean', short: 'y', default: false },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false },
    },
  });

  const cliVersion = packageVersion();

  if (parsed.values.help) {
    printHelp();
    return 0;
  }
  if (parsed.values.version) {
    line(cliVersion);
    return 0;
  }

  const [first, ...rest] = parsed.positionals;
  // Bare `npx aictx` is the wizard - the most common entry point should need no argument.
  const command: Command = first === undefined ? 'install' : asCommand(first);
  const ids = first === undefined ? parsed.positionals : rest;

  const projectRoot = path.resolve(parsed.values.cwd ?? process.cwd());
  // The project's own integrations - the ones `aictx add` derived from a README -
  // are part of the catalogue everywhere, not a special case of one command.
  const registry = await loadRegistry(undefined, projectRoot);
  const interactive = Boolean(process.stdin.isTTY && process.stdout.isTTY) && !parsed.values.yes;

  switch (command) {
    case 'install':
    case 'update':
      if (command === 'install' && ids.length > 0) {
        throw new Error(
          `Unexpected argument "${ids[0]}". Use --skill, --context or --target to name things.`,
        );
      }
      return runInstallCommand({
        projectRoot,
        registry,
        cliVersion,
        mode: command,
        flags: {
          skills: parsed.values.skill ?? [],
          contexts: parsed.values.context ?? [],
          integrations: parsed.values.integration ?? [],
          targets: parsed.values.target ?? [],
        },
        interactive,
        force: parsed.values.force ?? false,
        dryRun: parsed.values['dry-run'] ?? false,
        verbose: parsed.values.verbose ?? false,
      });

    case 'remove':
      return runRemoveCommand({
        projectRoot,
        registry,
        cliVersion,
        ids,
        targets: parsed.values.target ?? [],
        dryRun: parsed.values['dry-run'] ?? false,
        verbose: parsed.values.verbose ?? false,
      });

    case 'add':
      return runAddCommand({
        projectRoot,
        registry,
        cliVersion,
        repos: ids,
        ...(parsed.values.id !== undefined ? { id: parsed.values.id } : {}),
        targets: parsed.values.target ?? [],
        interactive,
        force: parsed.values.force ?? false,
        dryRun: parsed.values['dry-run'] ?? false,
        verbose: parsed.values.verbose ?? false,
      });

    case 'setup':
      return runSetupCommand({
        projectRoot,
        registry,
        cliVersion,
        ids,
        interactive,
        assumeYes: parsed.values.yes ?? false,
        dryRun: parsed.values['dry-run'] ?? false,
      });

    case 'docs':
      return runDocsCommand({
        projectRoot,
        docsRoot: parsed.values['docs-root'] ?? DOCS_ROOT,
        sourceRoots: (parsed.values['source-root'] ?? []).length > 0 ? parsed.values['source-root']! : ['src'],
        check: parsed.values.check ?? false,
        dryRun: parsed.values['dry-run'] ?? false,
      });

    case 'list':
      return runListCommand({ projectRoot, registry, cliVersion });
  }
}

function asCommand(value: string): Command {
  if ((COMMANDS as readonly string[]).includes(value)) return value as Command;
  throw new Error(`Unknown command "${value}". Expected one of: ${COMMANDS.join(', ')}.`);
}

main(process.argv.slice(2))
  .then((code) => {
    process.exitCode = code;
  })
  .catch((thrown: unknown) => {
    // Everything the CLI throws is meant to be read by a person, so print the
    // message plainly and keep the stack for --verbose style debugging only.
    const message = thrown instanceof Error ? thrown.message : String(thrown);
    error(message);
    if (process.env.AICTX_DEBUG && thrown instanceof Error) {
      line(color.dim(thrown.stack ?? ''));
    }
    line();
    line(color.dim('Run `npx aictx --help` for usage.'));
    process.exitCode = 1;
  });
