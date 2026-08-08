import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/** Normalise any path to POSIX separators. Manifests must be stable across OSes. */
export function toPosix(p: string): string {
  return p.split(path.sep).join('/');
}

/** Resolve a project-relative POSIX path against a root, for actual disk access. */
export function fromPosix(root: string, relative: string): string {
  return path.join(root, ...relative.split('/'));
}

export function sha256(contents: string): string {
  return `sha256:${createHash('sha256').update(contents, 'utf8').digest('hex')}`;
}

export async function pathExists(target: string): Promise<boolean> {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

export async function readFileIfExists(target: string): Promise<string | null> {
  try {
    return await fs.readFile(target, 'utf8');
  } catch (error) {
    if (isNotFound(error)) return null;
    throw error;
  }
}

export async function readJson<T>(target: string): Promise<T> {
  const raw = await fs.readFile(target, 'utf8');
  try {
    return JSON.parse(raw) as T;
  } catch (error) {
    throw new Error(`${target} is not valid JSON: ${(error as Error).message}`);
  }
}

export async function writeFileEnsuringDir(target: string, contents: string): Promise<void> {
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, contents, 'utf8');
}

/** All files under `dir`, as POSIX paths relative to `dir`. Directories are not returned. */
export async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  async function recurse(current: string, prefix: string): Promise<void> {
    const entries = await fs.readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        await recurse(path.join(current, entry.name), rel);
      } else if (entry.isFile()) {
        out.push(rel);
      }
    }
  }
  await recurse(dir, '');
  return out.sort();
}

/** Directory names directly under `dir`. Empty array if `dir` does not exist. */
export async function listDirectories(dir: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
  } catch (error) {
    if (isNotFound(error)) return [];
    throw error;
  }
}

/**
 * Delete a file, then walk up removing directories that became empty.
 * Stops at `stopAt` so we never delete the project root.
 */
export async function removeFileAndEmptyParents(target: string, stopAt: string): Promise<void> {
  try {
    await fs.unlink(target);
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }

  let dir = path.dirname(target);
  const boundary = path.resolve(stopAt);
  while (path.resolve(dir).startsWith(boundary) && path.resolve(dir) !== boundary) {
    let remaining: string[];
    try {
      remaining = await fs.readdir(dir);
    } catch {
      return;
    }
    if (remaining.length > 0) return;
    try {
      await fs.rmdir(dir);
    } catch {
      return;
    }
    dir = path.dirname(dir);
  }
}

function isNotFound(error: unknown): boolean {
  return (error as NodeJS.ErrnoException)?.code === 'ENOENT';
}
