import fs from 'node:fs/promises';

import type { ConflictResolver, InstallResult, Manifest, Registry } from './types.ts';
import { requireAdapters } from '../adapters/index.ts';
import { applyPlan } from './installer.ts';
import { buildPlan } from './plan.ts';
import { manifestPath, readManifest, writeManifest } from './manifest.ts';
import { resolveSelection } from './registry.ts';
import { removeFileAndEmptyParents } from '../utils/fs.ts';

export interface Selection {
  skills: string[];
  contexts: string[];
  integrations: string[];
  targets: string[];
}

export interface OperationOptions {
  projectRoot: string;
  registry: Registry;
  cliVersion: string;
  onConflict: ConflictResolver;
  dryRun?: boolean;
}

export interface OperationOutcome {
  result: InstallResult;
  manifest: Manifest;
  /** What the project contains after the operation. */
  effective: Selection;
  /** What it contained before, so callers can report the delta. */
  previous: Selection;
}

/**
 * Install or update.
 *
 * `install` unions the new picks with whatever the manifest already records, so
 * running the wizard twice with different picks adds rather than replaces.
 * `update` ignores `selection` entirely and re-renders exactly what is recorded,
 * which is how a project picks up new versions of a skill it already has.
 */
export async function install(
  options: OperationOptions & { selection: Partial<Selection>; mode?: 'install' | 'update' },
): Promise<OperationOutcome> {
  const { mode = 'install' } = options;
  const manifest = await readManifest(options.projectRoot, options.cliVersion);
  const previous = toSelection(manifest);

  const effective: Selection =
    mode === 'update'
      ? previous
      : {
          // Coalesced rather than required: `install` is part of the exported API
          // and a caller omitting a category should mean "add nothing", not crash.
          skills: union(previous.skills, options.selection.skills ?? []),
          contexts: union(previous.contexts, options.selection.contexts ?? []),
          integrations: union(previous.integrations, options.selection.integrations ?? []),
          targets: union(previous.targets, options.selection.targets ?? []),
        };

  return commit({ ...options, manifest, previous, effective });
}

/**
 * Remove named skills, contexts or targets and re-render what is left.
 *
 * Removal is expressed as "render the smaller selection"; the installer's prune
 * step deletes whatever the new plan no longer produces. That means removal
 * needs no separate delete logic and cannot desynchronise from install.
 */
export async function remove(
  options: OperationOptions & { selection: Partial<Selection> },
): Promise<OperationOutcome> {
  const manifest = await readManifest(options.projectRoot, options.cliVersion);
  const previous = toSelection(manifest);

  const effective: Selection = {
    skills: without(previous.skills, options.selection.skills ?? []),
    contexts: without(previous.contexts, options.selection.contexts ?? []),
    integrations: without(previous.integrations, options.selection.integrations ?? []),
    targets: without(previous.targets, options.selection.targets ?? []),
  };

  const outcome = await commit({ ...options, manifest, previous, effective });

  // Nothing left to manage: take the manifest and the canonical directory with us
  // rather than leaving an empty `.ai-context/` behind.
  const empty =
    effective.skills.length === 0 &&
    effective.contexts.length === 0 &&
    effective.integrations.length === 0 &&
    effective.targets.length === 0;
  if (empty && !options.dryRun) {
    await removeFileAndEmptyParents(manifestPath(options.projectRoot), options.projectRoot);
    outcome.result.removed.push('.ai-context/manifest.json');
  }

  return outcome;
}

async function commit(
  options: OperationOptions & { manifest: Manifest; previous: Selection; effective: Selection },
): Promise<OperationOutcome> {
  const { projectRoot, registry, manifest, effective, previous, onConflict, dryRun } = options;

  const resolved = resolveSelection(registry, {
    skills: effective.skills,
    contexts: effective.contexts,
    integrations: effective.integrations,
  });
  const adapters = requireAdapters(effective.targets);

  // Dependency resolution can pull in skills the user never named; record what
  // is actually on disk, not what was asked for.
  const installedSkillIds = resolved.skills.map((skill) => skill.meta.id);

  const nothingLeft =
    effective.targets.length === 0 &&
    installedSkillIds.length === 0 &&
    resolved.contexts.length === 0 &&
    resolved.integrations.length === 0;

  const plan = nothingLeft
    ? []
    : await buildPlan({
        skills: resolved.skills,
        contexts: resolved.contexts,
        integrations: resolved.integrations,
        adapters,
      });

  const result = await applyPlan({
    projectRoot,
    plan,
    manifest,
    onConflict,
    dryRun: dryRun ?? false,
    prune: true,
  });

  manifest.cliVersion = options.cliVersion;
  manifest.skills = resolved.skills.map((skill) => ({
    id: skill.meta.id,
    version: skill.meta.version,
  }));
  manifest.contexts = resolved.contexts.map((context) => ({
    id: context.meta.id,
    version: context.meta.version,
  }));
  manifest.integrations = resolved.integrations.map((integration) => ({
    id: integration.meta.id,
    version: integration.meta.version,
  }));
  manifest.targets = [...effective.targets].sort();

  if (!dryRun && plan.length > 0) {
    await writeManifest(projectRoot, manifest);
  }

  return {
    result,
    manifest,
    effective: { ...effective, skills: installedSkillIds },
    previous,
  };
}

/** Report what is installed without touching anything. */
export async function status(
  projectRoot: string,
  cliVersion: string,
): Promise<{ manifest: Manifest; installed: boolean }> {
  const manifest = await readManifest(projectRoot, cliVersion);
  const installed = await fs
    .access(manifestPath(projectRoot))
    .then(() => true)
    .catch(() => false);
  return { manifest, installed };
}

function toSelection(manifest: Manifest): Selection {
  return {
    skills: manifest.skills.map((entry) => entry.id),
    contexts: manifest.contexts.map((entry) => entry.id),
    integrations: manifest.integrations.map((entry) => entry.id),
    targets: [...manifest.targets],
  };
}

function union(a: string[], b: string[]): string[] {
  return [...new Set([...a, ...b])].sort();
}

function without(a: string[], b: string[]): string[] {
  const drop = new Set(b);
  return a.filter((value) => !drop.has(value));
}
