import type { IntegrationPackage } from './types.ts';
import { localIntegrationSourceDir } from './paths.ts';

/**
 * Render `INTEGRATION.md` for an integration that does not ship one.
 *
 * Only project-local integrations reach this - the ones `aictx add` derived from
 * an upstream README. The ones bundled with the CLI carry a hand-written doc,
 * because guidance about when *not* to trust a tool is the part a generator
 * cannot invent, and shipping a generated stub in its place would be a lie with
 * our name on it.
 *
 * What a generated doc can honestly do is state what was extracted, from where,
 * and what is still missing. So it does that, loudly, and hands the rest to
 * whoever reviews it.
 */
export function integrationDocBody(integration: IntegrationPackage): string {
  const { name, description, homepage, provides, origin, setup } = integration.meta;
  const shell = setup?.shell ?? [];
  const manual = setup?.manual ?? [];
  const unreviewed = origin?.reviewed === false;

  const lines = [`# ${name}`, ''];

  if (unreviewed) {
    lines.push(
      '> **Draft — not reviewed.** Everything below was extracted automatically from',
      `> the project's own README${origin ? ` (${origin.url}, fetched ${origin.fetchedAt.slice(0, 10)})` : ''}.`,
      '> A README can be out of date, can show commands for a different platform, and',
      '> can describe an install that was never meant to be run unattended. Check the',
      '> commands against upstream before running them, then set `"reviewed": true` in',
      `> \`${localIntegrationSourceDir(integration.meta.id)}/integration.json\`.`,
      '',
    );
  }

  lines.push(
    `**Provides:** ${provides.map((tag) => `\`${tag}\``).join(', ')}`,
    `**Upstream:** ${homepage}`,
    '',
    description,
    '',
    '## When to use it',
    '',
  );

  if (unreviewed) {
    lines.push(
      'Not yet written. Replace this section with the cases where reaching for this',
      'tool beats doing the work by hand - stated as situations, not features. The',
      "upstream README is saved next to this integration's definition, at",
      `\`${localIntegrationSourceDir(integration.meta.id)}/README.source.md\`.`,
      '',
      '## When *not* to trust it',
      '',
      'Not yet written, and this is the section that matters most. Every tool has an',
      'input it is silently wrong about; an agent that does not know which one will',
      'believe the wrong answer. Write down the limits before relying on this tool',
      'for anything load-bearing.',
      '',
    );
  } else {
    lines.push(
      `Prefer ${name} for the capabilities it provides above, and fall back to doing`,
      'the work by hand when it is not available.',
      '',
      '## When *not* to trust it',
      '',
      'Every tool has an input it is quietly wrong about. Record the ones you find',
      'here, so the next session does not rediscover them the expensive way.',
      '',
    );
  }

  lines.push('## Installation', '');

  if (shell.length > 0) {
    lines.push(
      'This is installed separately from the context. The commands below come from the',
      'upstream project and are rendered into `setup.sh` / `setup.ps1` next to this',
      'file. Nothing runs during install.',
      '',
      '```sh',
      ...shell.map((step) => `${step.run}${step.description ? `   # ${step.description}` : ''}`),
      '```',
      '',
      `Or, with the confirmation prompt: \`npx aictx setup ${integration.meta.id}\`.`,
      '',
    );
  } else {
    lines.push(
      'This is installed separately from the context, and no shell command was found',
      'for it - so there is nothing to generate a script from. Follow the upstream',
      'instructions.',
      '',
    );
  }

  if (manual.length > 0) {
    lines.push(
      '### Typed into an AI tool, not a shell',
      '',
      'A script can only print these:',
      '',
    );
    for (const step of manual) {
      lines.push(`**${step.context}**`, '', '```', ...step.commands, '```', '');
    }
  }

  lines.push(
    '## Detection',
    '',
    (integration.meta.detect?.paths ?? []).length > 0
      ? `Looked for in this project at: ${(integration.meta.detect?.paths ?? [])
          .map((marker) => `\`${marker}\``)
          .join(', ')}. A miss means "no marker here", never "not installed" - ` +
          'a global install leaves nothing inside the project to see.'
      : 'No project-local marker is known for this tool, so `aictx` cannot report ' +
        'whether it is present. Add one to `detect.paths` if the tool writes a ' +
        'recognisable file into a project it is set up for.',
    '',
  );

  return lines.join('\n');
}
