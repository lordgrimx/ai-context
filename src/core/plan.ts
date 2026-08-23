import fs from 'node:fs/promises';
import path from 'node:path';

import type {
  Adapter,
  AdapterInput,
  ContextPackage,
  IntegrationPackage,
  PlannedFile,
  SkillPackage,
} from './types.ts';
import {
  CANONICAL_DIR,
  canonicalContextDir,
  canonicalIntegrationDir,
  canonicalSkillDir,
} from './paths.ts';
import {
  GENERATED_NOTICE,
  contextEntry,
  integrationDoc,
  readingProtocol,
  skillDir,
} from './render.ts';
import { setupScripts } from './setup-script.ts';
import { fillInBrief } from './fill-in.ts';
import { integrationDocBody } from './integration-doc.ts';

export interface PlanInput {
  skills: SkillPackage[];
  contexts: ContextPackage[];
  integrations: IntegrationPackage[];
  adapters: Adapter[];
}

/**
 * Turn a resolved selection into the exact set of files that should exist.
 *
 * Two groups, in this order:
 *   1. canonical copies under `.ai-context/` - the single source of truth
 *   2. tool-native entry points produced by each adapter, pointing at (1)
 *
 * The plan is fully materialised in memory before anything touches the target
 * project, so a failure while reading `content/` cannot leave a half install.
 */
export async function buildPlan(input: PlanInput): Promise<PlannedFile[]> {
  const adapterInput: AdapterInput = {
    skills: input.skills,
    contexts: input.contexts,
    integrations: input.integrations,
    canonicalDir: CANONICAL_DIR,
  };

  const planned: PlannedFile[] = [
    ...(await canonicalFiles(input)),
    canonicalReadme(adapterInput),
  ];

  for (const adapter of input.adapters) {
    for (const file of adapter.plan(adapterInput)) {
      planned.push({ ...file, owner: `adapter:${adapter.id}` });
    }
  }

  return dedupeAndValidate(planned);
}

async function canonicalFiles(input: PlanInput): Promise<PlannedFile[]> {
  const out: PlannedFile[] = [];

  for (const skill of input.skills) {
    const target = canonicalSkillDir(skill.meta.id);
    for (const file of skill.files) {
      out.push({
        path: `${target}/${file}`,
        contents: await fs.readFile(path.join(skill.root, ...file.split('/')), 'utf8'),
        mode: 'file',
        owner: 'core',
      });
    }
  }

  for (const context of input.contexts) {
    const target = canonicalContextDir(context.meta.id);
    for (const file of context.files) {
      out.push({
        path: `${target}/${file}`,
        contents: await fs.readFile(path.join(context.root, ...file.split('/')), 'utf8'),
        mode: 'file',
        owner: 'core',
      });
    }
    // Scaffolding the tree is half the job; the other half is saying what has to
    // go in it. Generated from context.json so the brief cannot list a
    // placeholder the context no longer ships.
    const brief = fillInBrief(context);
    if (brief) {
      out.push({
        path: `${target}/${brief.name}`,
        contents: brief.contents,
        mode: 'file',
        owner: 'core',
      });
    }
  }

  for (const integration of input.integrations) {
    const target = canonicalIntegrationDir(integration.meta.id);
    for (const file of integration.files) {
      out.push({
        path: `${target}/${file}`,
        contents: await fs.readFile(path.join(integration.root, ...file.split('/')), 'utf8'),
        mode: 'file',
        owner: 'core',
      });
    }
    // Integrations that ship with the CLI carry a hand-written INTEGRATION.md.
    // Ones derived from an upstream README have nothing to copy, so the doc is
    // rendered from their metadata instead of leaving the directory without the
    // one file that says when *not* to trust the tool.
    if (!integration.files.includes('INTEGRATION.md')) {
      out.push({
        path: `${target}/INTEGRATION.md`,
        contents: integrationDocBody(integration),
        mode: 'file',
        owner: 'core',
      });
    }
    // Generated, not authored: the scripts are a rendering of integration.json,
    // so they cannot drift from the commands shown in the CLI output.
    for (const script of setupScripts(integration)) {
      out.push({
        path: `${target}/${script.name}`,
        contents: script.contents,
        mode: 'file',
        owner: 'core',
      });
    }
  }

  return out;
}

/** An index for whichever agent opens `.ai-context/` first. */
function canonicalReadme(input: AdapterInput): PlannedFile {
  const body = [
    '# AI context',
    '',
    GENERATED_NOTICE,
    '',
    'This directory is the single source of truth for the AI development context of this project.',
    'Tool-specific files (`.claude/`, `AGENTS.md`, `.cursor/rules/` ...) only point here.',
    '',
    '## Layout',
    '',
    '```',
    `${input.canonicalDir}/`,
    '├── manifest.json               what is installed, at which version, into which tools',
    '├── skills/<id>/SKILL.md        one reusable capability per folder',
    '├── contexts/<id>/              one domain context per folder',
    '└── integrations/<id>/          how to use an external tool that is set up here',
    '```',
    '',
    '## Installed skills',
    '',
    input.skills.length === 0
      ? '_None._'
      : input.skills
          .map((s) => `- \`${skillDir(input, s)}/SKILL.md\` — ${s.meta.name}: ${s.meta.description}`)
          .join('\n'),
    '',
    '## Installed contexts',
    '',
    input.contexts.length === 0
      ? '_None._'
      : input.contexts
          .map((c) => `- \`${contextEntry(input, c)}\` — ${c.meta.name}: ${c.meta.description}`)
          .join('\n'),
    '',
    '## Installed integrations',
    '',
    input.integrations.length === 0
      ? '_None._'
      : [
          'External tools this project expects to have available. Each doc says what the',
          'tool is for, when to prefer it over doing the work by hand, and when not to',
          'trust it. They are installed separately — this CLI never installs them.',
          '',
          ...input.integrations.map(
            (i) =>
              `- \`${integrationDoc(input, i)}\` — ${i.meta.name} ` +
              `(provides: ${i.meta.provides.join(', ')})`,
          ),
        ].join('\n'),
    '',
    '## Working protocol',
    '',
    readingProtocol(input),
    '',
    '## Changing this directory',
    '',
    'Files here are regenerated by `npx aictx update`. If you edit one by hand the CLI will',
    'detect the change and ask before overwriting it — it never overwrites your edits silently.',
    'Project-specific facts (real architecture, real decisions) belong in the context folders and',
    'should be committed to version control.',
    '',
  ].join('\n');

  return {
    path: `${input.canonicalDir}/README.md`,
    contents: body,
    mode: 'file',
    owner: 'core',
  };
}

/**
 * Several tools read the same conventional file - Codex and the generic
 * `AGENTS.md` adapter both do. Identical output for the same path is collapsed
 * to one write; anything else is an adapter bug and must not reach the disk.
 */
function dedupeAndValidate(planned: PlannedFile[]): PlannedFile[] {
  const seen = new Map<string, PlannedFile>();
  for (const file of planned) {
    const existing = seen.get(file.path);
    if (!existing) {
      seen.set(file.path, file);
      continue;
    }
    if (existing.mode === file.mode && existing.contents === file.contents) continue;
    throw new Error(
      `Two writers disagree about "${file.path}": ${existing.owner} and ${file.owner}. ` +
        `Adapters must not produce conflicting content for the same path.`,
    );
  }
  return [...seen.values()];
}
