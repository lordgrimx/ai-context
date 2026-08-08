import fs from 'node:fs/promises';
import path from 'node:path';

import { readFileIfExists, toPosix, walk } from '../utils/fs.ts';

/** Where generated documentation lives, relative to the project root. */
export const DOCS_ROOT = 'docs-sync';

export const DOC_KINDS = ['architecture', 'functions', 'usage'] as const;
export type DocKind = (typeof DOC_KINDS)[number];

export interface DocEntry {
  /** Project-relative path of the markdown file. */
  path: string;
  title: string;
  kind: DocKind;
  /** Project-relative path of the source file this documents. */
  source: string;
  summary: string;
  related: string[];
  /**
   * The page body, flattened for search: frontmatter removed, markdown
   * punctuation stripped, whitespace collapsed, lowercased, capped.
   *
   * Indexing bodies rather than titles is what makes the index usable - people
   * search for a term they remember seeing ("marker", "LASTEXITCODE"), not for
   * the title of the page that contains it.
   */
  text: string;
  /** False when `source` no longer exists - the doc is documenting deleted code. */
  sourceExists: boolean;
}

/** Per-page search-text budget. Bounds index.html size on a large codebase. */
export const SEARCH_TEXT_LIMIT = 6000;

export interface DocsReport {
  entries: DocEntry[];
  /** Docs whose source file is gone. */
  orphans: DocEntry[];
  /** Source files with no doc at all. */
  undocumented: string[];
  /** Source files missing one or two of the three kinds. */
  incomplete: { source: string; missing: DocKind[] }[];
  /** Files that could not be parsed, with the reason. */
  invalid: { path: string; reason: string }[];
}

/**
 * Read every doc under `docs-sync/`, then compare against the source tree.
 *
 * The comparison is the point. A documentation folder that nobody checks drifts
 * silently: functions get deleted and their pages linger, new modules ship with
 * nothing. Reporting both directions turns "we have docs" into a claim that can
 * be verified.
 */
export async function scanDocs(
  projectRoot: string,
  options: { docsRoot?: string; sourceRoots?: string[] } = {},
): Promise<DocsReport> {
  const docsRoot = options.docsRoot ?? DOCS_ROOT;
  const sourceRoots = options.sourceRoots ?? ['src'];

  const entries: DocEntry[] = [];
  const invalid: { path: string; reason: string }[] = [];

  const docsDir = path.join(projectRoot, ...docsRoot.split('/'));
  const docFiles = (await exists(docsDir)) ? await walk(docsDir) : [];

  for (const relative of docFiles) {
    if (!relative.endsWith('.md')) continue;
    const docPath = `${docsRoot}/${relative}`;
    const raw = await readFileIfExists(path.join(docsDir, ...relative.split('/')));
    if (raw === null) continue;

    const parsed = parseFrontmatter(raw);
    if ('reason' in parsed) {
      invalid.push({ path: docPath, reason: parsed.reason });
      continue;
    }

    entries.push({
      path: docPath,
      title: parsed.fields.title ?? path.basename(relative, '.md'),
      kind: parsed.fields.kind as DocKind,
      source: parsed.fields.source!,
      summary: parsed.fields.summary ?? '',
      related: splitList(parsed.fields.related),
      text: searchText(raw),
      sourceExists: await exists(path.join(projectRoot, ...parsed.fields.source!.split('/'))),
    });
  }

  entries.sort((a, b) => a.source.localeCompare(b.source) || a.kind.localeCompare(b.kind));

  const documented = new Map<string, Set<DocKind>>();
  for (const entry of entries) {
    const kinds = documented.get(entry.source) ?? new Set<DocKind>();
    kinds.add(entry.kind);
    documented.set(entry.source, kinds);
  }

  const sources = await listSources(projectRoot, sourceRoots);

  return {
    entries,
    invalid,
    orphans: entries.filter((entry) => !entry.sourceExists),
    undocumented: sources.filter((source) => !documented.has(source)),
    incomplete: [...documented.entries()]
      .filter(([source]) => sources.includes(source))
      .map(([source, kinds]) => ({
        source,
        missing: DOC_KINDS.filter((kind) => !kinds.has(kind)),
      }))
      .filter((row) => row.missing.length > 0)
      .sort((a, b) => a.source.localeCompare(b.source)),
  };
}

/** Every documentable source file, as project-relative POSIX paths. */
async function listSources(projectRoot: string, sourceRoots: string[]): Promise<string[]> {
  const out: string[] = [];
  for (const root of sourceRoots) {
    const absolute = path.join(projectRoot, ...root.split('/'));
    if (!(await exists(absolute))) continue;
    for (const relative of await walk(absolute)) {
      if (/\.(ts|tsx|js|jsx|mts|cts)$/.test(relative) && !relative.endsWith('.d.ts')) {
        out.push(`${root}/${relative}`);
      }
    }
  }
  return out.sort();
}

type Parsed =
  | { fields: Record<string, string | undefined> }
  | { reason: string };

/**
 * Read the leading `--- key: value ---` block.
 *
 * Deliberately not a YAML parser: the schema is four flat string fields, and a
 * dependency that supports anchors and nested maps would invite doc authors to
 * use them. `title`, `kind` and `source` are required because the index cannot
 * place a doc without them.
 */
export function parseFrontmatter(contents: string): Parsed {
  const normalised = contents.replace(/\r\n/g, '\n');
  if (!normalised.startsWith('---\n')) {
    return { reason: 'missing frontmatter block (must start with ---)' };
  }
  const end = normalised.indexOf('\n---', 4);
  if (end === -1) return { reason: 'frontmatter block is not closed' };

  const fields: Record<string, string> = {};
  for (const line of normalised.slice(4, end).split('\n')) {
    if (line.trim() === '') continue;
    const separator = line.indexOf(':');
    if (separator === -1) return { reason: `frontmatter line is not "key: value": ${line}` };
    fields[line.slice(0, separator).trim()] = line.slice(separator + 1).trim();
  }

  for (const required of ['title', 'kind', 'source'] as const) {
    if (!fields[required]) return { reason: `frontmatter is missing "${required}"` };
  }
  if (!(DOC_KINDS as readonly string[]).includes(fields.kind!)) {
    return { reason: `kind must be one of ${DOC_KINDS.join(', ')} (got "${fields.kind}")` };
  }

  return { fields };
}

/**
 * Flatten a page into one lowercase line of searchable text.
 *
 * Markdown punctuation is stripped so that a search for `applyPlan` matches
 * `` `applyPlan` ``, `## applyPlan` and `[applyPlan](…)` alike - otherwise the
 * index only finds terms the author happened to write unformatted.
 */
export function searchText(raw: string): string {
  const normalised = raw.replace(/\r\n/g, '\n');
  const end = normalised.startsWith('---\n') ? normalised.indexOf('\n---', 4) : -1;
  const body = end === -1 ? normalised : normalised.slice(end + 4);

  return body
    .replace(/```[\s\S]*?```/g, (block) => block.replace(/```/g, ' '))
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_#>|~\[\]()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .slice(0, SEARCH_TEXT_LIMIT);
}

function splitList(value: string | undefined): string[] {
  if (!value) return [];
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

async function exists(target: string): Promise<boolean> {
  return fs
    .access(target)
    .then(() => true)
    .catch(() => false);
}

export { toPosix };
