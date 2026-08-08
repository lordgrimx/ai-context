import type { IntegrationPackage, ManualStep, SetupCommand } from './types.ts';

/**
 * Render the runnable install scripts for an integration.
 *
 * These are generated from `integration.json` and nothing else, so they are
 * deterministic: the same metadata always produces the same bytes, which is what
 * keeps re-running the CLI a no-op.
 *
 * The scripts contain the vendor's own commands verbatim. Two deliberate limits:
 *
 * - **Only `setup.shell` is executed.** Plugin-marketplace steps are typed into
 *   an AI tool, not a shell; the script prints those and stops short of pretending
 *   it can run them.
 * - **No `curl … | sh`.** Where a vendor offers both a piped remote installer and
 *   a package-manager command, the script uses the package manager. Piping a
 *   remote script into a shell from a file we generated puts our name on code we
 *   never saw. The piped form stays in the docs as an option the user can choose.
 */
export function setupScripts(
  integration: IntegrationPackage,
): { name: string; contents: string }[] {
  const shell = integration.meta.setup?.shell ?? [];
  if (shell.length === 0) return [];

  const manual = integration.meta.setup?.manual ?? [];
  return [
    { name: 'setup.sh', contents: renderSh(integration, shell, manual) },
    { name: 'setup.ps1', contents: renderPs1(integration, shell, manual) },
  ];
}

function renderSh(
  integration: IntegrationPackage,
  shell: SetupCommand[],
  manual: ManualStep[],
): string {
  const { name, homepage } = integration.meta;
  const lines = [
    '#!/usr/bin/env sh',
    `# Install ${name} — ${homepage}`,
    '#',
    '# Generated from integration.json by the aictx CLI. Do not edit: `aictx update`',
    '# will overwrite it. Every command below comes from the vendor.',
    '',
    'set -e',
    '',
    `echo "Installing ${name} (${homepage})"`,
    'echo',
  ];

  for (const step of shell) {
    lines.push('', `echo "==> ${escapeSh(step.description)}"`, `echo "    ${escapeSh(step.run)}"`);
    lines.push(step.run);
  }

  lines.push('', 'echo', `echo "${name} shell setup complete."`);

  if (manual.length > 0) {
    lines.push('echo', 'echo "Remaining steps must be typed into your AI tool, not a shell:"');
    for (const step of manual) {
      lines.push('echo', `echo "  ${escapeSh(step.context)}:"`);
      for (const command of step.commands) {
        lines.push(`echo "    ${escapeSh(command)}"`);
      }
    }
  }

  return `${lines.join('\n')}\n`;
}

function renderPs1(
  integration: IntegrationPackage,
  shell: SetupCommand[],
  manual: ManualStep[],
): string {
  const { name, homepage } = integration.meta;
  const lines = [
    `# Install ${name} — ${homepage}`,
    '#',
    '# Generated from integration.json by the aictx CLI. Do not edit: `aictx update`',
    '# will overwrite it. Every command below comes from the vendor.',
    '',
    "$ErrorActionPreference = 'Stop'",
    '',
    `Write-Host "Installing ${name} (${homepage})"`,
    'Write-Host ""',
  ];

  for (const step of shell) {
    lines.push(
      '',
      `Write-Host "==> ${escapePs(step.description)}"`,
      `Write-Host "    ${escapePs(step.run)}"`,
      step.run,
      // Native executables do not set $? reliably; check the exit code explicitly
      // so a failed install stops the script instead of continuing.
      'if ($LASTEXITCODE -ne 0) { throw "Command failed with exit code $LASTEXITCODE" }',
    );
  }

  lines.push('', 'Write-Host ""', `Write-Host "${name} shell setup complete."`);

  if (manual.length > 0) {
    lines.push(
      'Write-Host ""',
      'Write-Host "Remaining steps must be typed into your AI tool, not a shell:"',
    );
    for (const step of manual) {
      lines.push('Write-Host ""', `Write-Host "  ${escapePs(step.context)}:"`);
      for (const command of step.commands) {
        lines.push(`Write-Host "    ${escapePs(command)}"`);
      }
    }
  }

  return `${lines.join('\n')}\n`;
}

/** These only ever wrap text we echo, never a command we run. */
function escapeSh(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/`/g, '\\`');
}

function escapePs(value: string): string {
  return value.replace(/`/g, '``').replace(/"/g, '`"').replace(/\$/g, '`$');
}
