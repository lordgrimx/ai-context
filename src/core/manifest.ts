import path from 'node:path';

import type { Manifest, ManifestFile } from './types.ts';
import { MANIFEST_VERSION } from './types.ts';
import { MANIFEST_PATH } from './paths.ts';
import { readFileIfExists, writeFileEnsuringDir } from '../utils/fs.ts';

export function emptyManifest(cliVersion: string): Manifest {
  return {
    manifestVersion: MANIFEST_VERSION,
    cliVersion,
    updatedAt: new Date(0).toISOString(),
    skills: [],
    contexts: [],
    integrations: [],
    targets: [],
    files: [],
  };
}

export function manifestPath(projectRoot: string): string {
  return path.join(projectRoot, ...MANIFEST_PATH.split('/'));
}

/**
 * Load the project manifest, or an empty one when this is a first install.
 *
 * A manifest written by a newer major format is a hard error: silently ignoring
 * it would orphan every file it tracks.
 */
export async function readManifest(projectRoot: string, cliVersion: string): Promise<Manifest> {
  const target = manifestPath(projectRoot);
  const raw = await readFileIfExists(target);
  if (raw === null) return emptyManifest(cliVersion);

  let parsed: Manifest;
  try {
    parsed = JSON.parse(raw) as Manifest;
  } catch (error) {
    throw new Error(
      `${MANIFEST_PATH} is corrupt and cannot be parsed (${(error as Error).message}). ` +
        `Fix or delete it, then re-run.`,
    );
  }

  if (parsed.manifestVersion > MANIFEST_VERSION) {
    throw new Error(
      `${MANIFEST_PATH} was written by a newer version of this CLI ` +
        `(manifest v${parsed.manifestVersion}, this CLI understands v${MANIFEST_VERSION}). Upgrade the CLI.`,
    );
  }

  return {
    ...emptyManifest(cliVersion),
    ...parsed,
    skills: parsed.skills ?? [],
    contexts: parsed.contexts ?? [],
    // Added after v1 shipped; manifests written before that simply have none.
    integrations: parsed.integrations ?? [],
    targets: parsed.targets ?? [],
    files: parsed.files ?? [],
  };
}

export async function writeManifest(projectRoot: string, manifest: Manifest): Promise<void> {
  const ordered: Manifest = {
    manifestVersion: MANIFEST_VERSION,
    cliVersion: manifest.cliVersion,
    updatedAt: new Date().toISOString(),
    skills: [...manifest.skills].sort(byId),
    contexts: [...manifest.contexts].sort(byId),
    integrations: [...manifest.integrations].sort(byId),
    targets: [...manifest.targets].sort(),
    files: [...manifest.files].sort((a, b) => a.path.localeCompare(b.path)),
  };
  await writeFileEnsuringDir(manifestPath(projectRoot), `${JSON.stringify(ordered, null, 2)}\n`);
}

export function findTrackedFile(manifest: Manifest, filePath: string): ManifestFile | undefined {
  return manifest.files.find((file) => file.path === filePath);
}

function byId(a: { id: string }, b: { id: string }): number {
  return a.id.localeCompare(b.id);
}
