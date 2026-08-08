import path from 'node:path';

import type {
  ConflictResolver,
  FileOutcome,
  FileResult,
  InstallResult,
  Manifest,
  ManifestFile,
  PlannedFile,
} from './types.ts';
import { findTrackedFile } from './manifest.ts';
import { extractBlock, removeBlock, upsertBlock } from '../utils/managed-block.ts';
import {
  fromPosix,
  readFileIfExists,
  removeFileAndEmptyParents,
  sha256,
  writeFileEnsuringDir,
} from '../utils/fs.ts';

export interface ApplyOptions {
  projectRoot: string;
  plan: PlannedFile[];
  manifest: Manifest;
  /** Called for each file the user has edited since we wrote it. */
  onConflict: ConflictResolver;
  /** Report only: compute outcomes without touching the filesystem. */
  dryRun?: boolean;
  /** Delete tracked files that the current plan no longer produces. */
  prune?: boolean;
}

/**
 * Apply a plan to a project, mutating `manifest.files` in place.
 *
 * Every decision is driven by three values: what is on disk, what the manifest
 * says we last wrote, and what we want to write now. That is what makes repeat
 * runs safe - a file we wrote and nobody touched is updated silently, a file the
 * user edited is never overwritten without an explicit yes.
 */
export async function applyPlan(options: ApplyOptions): Promise<InstallResult> {
  const { projectRoot, plan, manifest, onConflict, dryRun = false, prune = true } = options;

  const results: FileResult[] = [];
  const tracked: ManifestFile[] = [];

  for (const file of plan) {
    const outcome =
      file.mode === 'block'
        ? await applyBlock(projectRoot, file, manifest, onConflict, dryRun)
        : await applyWholeFile(projectRoot, file, manifest, onConflict, dryRun);

    results.push({ path: file.path, outcome: outcome.outcome });

    if (outcome.outcome === 'skipped-conflict') {
      // Keep whatever we knew about the file so it stays removable later.
      const previous = findTrackedFile(manifest, file.path);
      if (previous) tracked.push(previous);
      continue;
    }
    tracked.push({
      path: file.path,
      hash: sha256(normalize(outcome.recordedContents)),
      mode: file.mode,
      owner: file.owner,
    });
  }

  const removed: string[] = [];
  if (prune) {
    const stillPlanned = new Set(plan.map((file) => file.path));
    for (const entry of manifest.files) {
      if (stillPlanned.has(entry.path)) continue;
      const deleted = await deleteTracked(projectRoot, entry, dryRun);
      if (deleted) removed.push(entry.path);
      else tracked.push(entry); // user-modified: leave it alone and keep tracking it
    }
  } else {
    for (const entry of manifest.files) {
      if (!plan.some((file) => file.path === entry.path)) tracked.push(entry);
    }
  }

  manifest.files = tracked;
  return { files: results, removed };
}

interface Applied {
  outcome: FileOutcome;
  /** Exactly the text whose hash goes into the manifest. */
  recordedContents: string;
}

async function applyWholeFile(
  projectRoot: string,
  file: PlannedFile,
  manifest: Manifest,
  onConflict: ConflictResolver,
  dryRun: boolean,
): Promise<Applied> {
  const absolute = fromPosix(projectRoot, file.path);
  const onDisk = await readFileIfExists(absolute);
  const desired = file.contents;

  if (onDisk === null) {
    if (!dryRun) await writeFileEnsuringDir(absolute, desired);
    return { outcome: 'created', recordedContents: desired };
  }

  if (normalize(onDisk) === normalize(desired)) {
    return { outcome: 'unchanged', recordedContents: desired };
  }

  const wroteItOurselves = matchesTracked(manifest, file.path, onDisk);
  if (wroteItOurselves) {
    if (!dryRun) await writeFileEnsuringDir(absolute, desired);
    return { outcome: 'updated', recordedContents: desired };
  }

  if (!(await onConflict(file.path))) {
    return { outcome: 'skipped-conflict', recordedContents: onDisk };
  }
  if (!dryRun) await writeFileEnsuringDir(absolute, desired);
  return { outcome: 'overwritten', recordedContents: desired };
}

async function applyBlock(
  projectRoot: string,
  file: PlannedFile,
  manifest: Manifest,
  onConflict: ConflictResolver,
  dryRun: boolean,
): Promise<Applied> {
  const absolute = fromPosix(projectRoot, file.path);
  const onDisk = await readFileIfExists(absolute);
  const desiredBody = file.contents.trimEnd();
  const currentBody = onDisk === null ? null : extractBlock(onDisk);

  const write = async (): Promise<void> => {
    if (!dryRun) await writeFileEnsuringDir(absolute, upsertBlock(onDisk, desiredBody));
  };

  if (currentBody === null) {
    await write();
    return { outcome: 'created', recordedContents: desiredBody };
  }

  if (normalize(currentBody) === normalize(desiredBody)) {
    return { outcome: 'unchanged', recordedContents: desiredBody };
  }

  if (matchesTracked(manifest, file.path, currentBody)) {
    await write();
    return { outcome: 'updated', recordedContents: desiredBody };
  }

  if (!(await onConflict(file.path))) {
    return { outcome: 'skipped-conflict', recordedContents: currentBody };
  }
  await write();
  return { outcome: 'overwritten', recordedContents: desiredBody };
}

/** Returns false when the file was edited by hand, in which case it is left in place. */
async function deleteTracked(
  projectRoot: string,
  entry: ManifestFile,
  dryRun: boolean,
): Promise<boolean> {
  const absolute = fromPosix(projectRoot, entry.path);
  const onDisk = await readFileIfExists(absolute);
  if (onDisk === null) return true;

  if (entry.mode === 'block') {
    const body = extractBlock(onDisk);
    if (body === null) return true;
    if (sha256(normalize(body)) !== entry.hash && sha256(body) !== entry.hash) return false;
    const stripped = removeBlock(onDisk);
    if (!dryRun) {
      if (stripped === null) {
        await removeFileAndEmptyParents(absolute, projectRoot);
      } else {
        await writeFileEnsuringDir(absolute, stripped);
      }
    }
    return true;
  }

  if (sha256(normalize(onDisk)) !== entry.hash && sha256(onDisk) !== entry.hash) return false;
  if (!dryRun) await removeFileAndEmptyParents(absolute, path.resolve(projectRoot));
  return true;
}

function matchesTracked(manifest: Manifest, filePath: string, actual: string): boolean {
  const entry = findTrackedFile(manifest, filePath);
  if (!entry) return false;
  return entry.hash === sha256(normalize(actual)) || entry.hash === sha256(actual);
}

/** Git line-ending rewrites must not look like a user edit. */
function normalize(value: string): string {
  return value.replace(/\r\n/g, '\n');
}
