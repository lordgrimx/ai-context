import path from 'node:path';

import type {
  ContextMeta,
  ContextPackage,
  IntegrationMeta,
  IntegrationPackage,
  Registry,
  SkillMeta,
  SkillPackage,
} from './types.ts';
import { contentRoot } from './paths.ts';
import { listDirectories, pathExists, readJson, walk } from '../utils/fs.ts';

export const SKILL_META_FILE = 'skill.json';
export const CONTEXT_META_FILE = 'context.json';
export const INTEGRATION_META_FILE = 'integration.json';

const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Read every skill and context from `content/`.
 *
 * Discovery is folder-driven on purpose: adding a skill means adding a folder,
 * never editing a central list that someone will forget to update.
 */
export async function loadRegistry(root: string = contentRoot()): Promise<Registry> {
  const [skills, contexts, integrations] = await Promise.all([
    loadSkills(path.join(root, 'skills')),
    loadContexts(path.join(root, 'contexts')),
    loadIntegrations(path.join(root, 'integrations')),
  ]);

  validateReferences(skills, contexts);

  return { skills, contexts, integrations };
}

async function loadSkills(dir: string): Promise<Map<string, SkillPackage>> {
  const map = new Map<string, SkillPackage>();
  for (const folder of await listDirectories(dir)) {
    const root = path.join(dir, folder);
    const metaPath = path.join(root, SKILL_META_FILE);
    if (!(await pathExists(metaPath))) {
      throw new Error(`Skill "${folder}" is missing ${SKILL_META_FILE} (expected at ${metaPath}).`);
    }
    const meta = await readJson<SkillMeta>(metaPath);
    assertMeta(meta, folder, 'skill');
    map.set(meta.id, {
      meta,
      root,
      files: (await walk(root)).filter((file) => file !== SKILL_META_FILE),
    });
  }
  return map;
}

async function loadContexts(dir: string): Promise<Map<string, ContextPackage>> {
  const map = new Map<string, ContextPackage>();
  for (const folder of await listDirectories(dir)) {
    const root = path.join(dir, folder);
    const metaPath = path.join(root, CONTEXT_META_FILE);
    if (!(await pathExists(metaPath))) {
      throw new Error(
        `Context "${folder}" is missing ${CONTEXT_META_FILE} (expected at ${metaPath}).`,
      );
    }
    const meta = await readJson<ContextMeta>(metaPath);
    assertMeta(meta, folder, 'context');

    const files = (await walk(root)).filter((file) => file !== CONTEXT_META_FILE);
    const entry = meta.entry ?? 'context.md';
    if (!files.includes(entry)) {
      throw new Error(
        `Context "${meta.id}" declares entry "${entry}" but that file does not exist in ${root}.`,
      );
    }

    map.set(meta.id, { meta, root, files });
  }
  return map;
}

async function loadIntegrations(dir: string): Promise<Map<string, IntegrationPackage>> {
  const map = new Map<string, IntegrationPackage>();
  for (const folder of await listDirectories(dir)) {
    const root = path.join(dir, folder);
    const metaPath = path.join(root, INTEGRATION_META_FILE);
    if (!(await pathExists(metaPath))) {
      throw new Error(
        `Integration "${folder}" is missing ${INTEGRATION_META_FILE} (expected at ${metaPath}).`,
      );
    }
    const meta = await readJson<IntegrationMeta>(metaPath);
    assertMeta(meta, folder, 'integration');

    if (typeof meta.homepage !== 'string' || !meta.homepage.startsWith('https://')) {
      throw new Error(`Integration "${folder}": "homepage" must be an https URL.`);
    }
    if (!Array.isArray(meta.provides) || meta.provides.length === 0) {
      throw new Error(
        `Integration "${folder}": "provides" must list at least one capability tag, ` +
          `so workflows can depend on the capability rather than the product.`,
      );
    }

    for (const step of meta.setup?.shell ?? []) {
      if (!step.run?.trim() || !step.description?.trim()) {
        throw new Error(
          `Integration "${folder}": every setup.shell entry needs a "run" and a "description" ` +
            `— the description is echoed before the command runs, so the user sees what is happening.`,
        );
      }
      // The generated scripts are committed into other people's repositories.
      // Piping a remote script into a shell from a file we generated would put
      // our name on code we never saw; use the vendor's package-manager path.
      if (/\|\s*(sh|bash|zsh)\b/.test(step.run) || /\bi(ex|nvoke-expression)\b/i.test(step.run)) {
        throw new Error(
          `Integration "${folder}": setup.shell must not pipe a remote script into a shell ` +
            `(${step.run}). Use the vendor's package-manager command, and document the piped ` +
            `form in INTEGRATION.md instead.`,
        );
      }
    }

    const files = (await walk(root)).filter((file) => file !== INTEGRATION_META_FILE);
    if (!files.includes('INTEGRATION.md')) {
      throw new Error(`Integration "${folder}" is missing INTEGRATION.md.`);
    }
    for (const generated of ['setup.sh', 'setup.ps1']) {
      if (files.includes(generated)) {
        throw new Error(
          `Integration "${folder}": ${generated} is generated from integration.json. ` +
            `Remove the checked-in copy and edit setup.shell instead.`,
        );
      }
    }

    map.set(meta.id, { meta, root, files });
  }
  return map;
}

function assertMeta(
  meta: SkillMeta | ContextMeta | IntegrationMeta,
  folder: string,
  kind: string,
): void {
  for (const field of ['id', 'name', 'description', 'version'] as const) {
    if (typeof meta[field] !== 'string' || meta[field].trim() === '') {
      throw new Error(`${kind} "${folder}": "${field}" is required and must be a non-empty string.`);
    }
  }
  if (!ID_PATTERN.test(meta.id)) {
    throw new Error(`${kind} "${folder}": id "${meta.id}" must be lowercase kebab-case.`);
  }
  if (meta.id !== folder) {
    throw new Error(`${kind} "${folder}": id "${meta.id}" must match its folder name.`);
  }
}

/** Fail loudly at load time rather than producing a half-installed project. */
function validateReferences(
  skills: Map<string, SkillPackage>,
  contexts: Map<string, ContextPackage>,
): void {
  for (const skill of skills.values()) {
    for (const required of skill.meta.requires ?? []) {
      if (!skills.has(required)) {
        throw new Error(`Skill "${skill.meta.id}" requires unknown skill "${required}".`);
      }
      if (required === skill.meta.id) {
        throw new Error(`Skill "${skill.meta.id}" cannot require itself.`);
      }
    }
  }
  for (const context of contexts.values()) {
    for (const skillId of context.meta.skills ?? []) {
      if (!skills.has(skillId)) {
        throw new Error(`Context "${context.meta.id}" references unknown skill "${skillId}".`);
      }
    }
  }
}

/**
 * Expand the user's raw picks into everything that must actually be installed:
 * selected skills, skills required by those skills, and skills pulled in by the
 * selected contexts. Order is stable and dependency-free consumers can rely on it.
 */
export function resolveSelection(
  registry: Registry,
  selection: { skills: string[]; contexts: string[]; integrations?: string[] },
): {
  skills: SkillPackage[];
  contexts: ContextPackage[];
  integrations: IntegrationPackage[];
} {
  const contexts = selection.contexts.map((id) => {
    const found = registry.contexts.get(id);
    if (!found) throw new Error(`Unknown context "${id}". ${available(registry.contexts)}`);
    return found;
  });

  const integrations = (selection.integrations ?? []).map((id) => {
    const found = registry.integrations.get(id);
    if (!found) throw new Error(`Unknown integration "${id}". ${available(registry.integrations)}`);
    return found;
  });

  const wanted = new Set<string>();
  const visit = (id: string, trail: string[]): void => {
    if (wanted.has(id)) return;
    if (trail.includes(id)) {
      throw new Error(`Circular skill dependency: ${[...trail, id].join(' -> ')}.`);
    }
    const skill = registry.skills.get(id);
    if (!skill) throw new Error(`Unknown skill "${id}". ${available(registry.skills)}`);
    for (const required of skill.meta.requires ?? []) visit(required, [...trail, id]);
    wanted.add(id);
  };

  for (const id of selection.skills) visit(id, []);
  for (const context of contexts) {
    for (const id of context.meta.skills ?? []) visit(id, []);
  }

  return {
    skills: [...wanted].sort().map((id) => registry.skills.get(id)!),
    contexts,
    integrations,
  };
}

function available(catalogue: Map<string, unknown>): string {
  return `Available: ${[...catalogue.keys()].sort().join(', ')}.`;
}
