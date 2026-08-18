import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Project-relative directory holding the canonical copies and the manifest. */
export const CANONICAL_DIR = '.ai-context';

export const MANIFEST_PATH = `${CANONICAL_DIR}/manifest.json`;

/** Where an installed skill's canonical body lives, relative to the project root. */
export function canonicalSkillDir(skillId: string): string {
  return `${CANONICAL_DIR}/skills/${skillId}`;
}

/** Where an installed context's canonical tree lives, relative to the project root. */
export function canonicalContextDir(contextId: string): string {
  return `${CANONICAL_DIR}/contexts/${contextId}`;
}

/** Where an installed integration's guidance lives, relative to the project root. */
export function canonicalIntegrationDir(integrationId: string): string {
  return `${CANONICAL_DIR}/integrations/${integrationId}`;
}

/**
 * Definitions the project authored for itself, as opposed to the ones that ship
 * with this CLI.
 *
 * Deliberately outside `integrations/`: everything under there is rendered from
 * a source and pruned when it leaves the selection, so a hand-edited definition
 * living there would be deleted by the next `remove`. Nothing in `sources/` is
 * ever tracked in the manifest, which is exactly what makes it safe to edit.
 */
export const LOCAL_SOURCES_DIR = `${CANONICAL_DIR}/sources`;

/** Project-relative source directory of an integration added by `aictx add`. */
export function localIntegrationSourceDir(integrationId: string): string {
  return `${LOCAL_SOURCES_DIR}/integrations/${integrationId}`;
}

/** Absolute path of a project's local integration definitions, for the registry to scan. */
export function localIntegrationsRoot(projectRoot: string): string {
  return path.join(projectRoot, ...`${LOCAL_SOURCES_DIR}/integrations`.split('/'));
}

/**
 * Absolute path of the `content/` directory shipped with this package.
 *
 * Resolves identically from `src/core/paths.ts` (dev, via node type stripping)
 * and from `dist/core/paths.js` (published package), because both sit two
 * levels below the package root.
 */
export function contentRoot(): string {
  return path.resolve(packageRoot(), 'content');
}

export function packageRoot(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, '..', '..');
}

/** Version of this CLI, read from its own package.json. Recorded in every manifest. */
export function packageVersion(): string {
  const raw = readFileSync(path.join(packageRoot(), 'package.json'), 'utf8');
  return (JSON.parse(raw) as { version: string }).version;
}
