import path from 'node:path';

import { DOCS_ROOT, scanDocs } from '../../core/docs-index.ts';
import { renderIndexHtml } from '../../core/docs-html.ts';
import { readFileIfExists, writeFileEnsuringDir } from '../../utils/fs.ts';
import { color, line, warn } from '../../utils/log.ts';

export interface DocsCommandOptions {
  projectRoot: string;
  /** Directory holding the generated docs. */
  docsRoot: string;
  /** Directories scanned for source files, for the coverage report. */
  sourceRoots: string[];
  /** Report staleness and gaps, write nothing, exit non-zero if anything is off. */
  check: boolean;
  dryRun: boolean;
}

/**
 * Rebuild `docs-sync/index.html` and report documentation drift.
 *
 * `--check` is the form worth wiring into CI or a post-change habit: it fails
 * when the index is stale, when a doc points at a deleted source file, or when
 * a source file has no pages. Without it, a docs folder quietly becomes fiction.
 */
export async function runDocsCommand(options: DocsCommandOptions): Promise<number> {
  const report = await scanDocs(options.projectRoot, {
    docsRoot: options.docsRoot,
    sourceRoots: options.sourceRoots,
  });

  const indexPath = `${options.docsRoot}/index.html`;
  const absoluteIndex = path.join(options.projectRoot, ...indexPath.split('/'));
  const rendered = renderIndexHtml(report, {
    projectName: await projectName(options.projectRoot),
  });
  const current = await readFileIfExists(absoluteIndex);
  const stale = current === null || normalise(current) !== normalise(rendered);

  const documented = new Set(report.entries.map((entry) => entry.source));
  line(color.bold('Documentation'));
  line(`  ${report.entries.length} page(s) across ${documented.size} source file(s)`);

  const problems: string[] = [];
  report.invalid.forEach((row) => problems.push(`${row.path}: ${row.reason}`));
  report.orphans.forEach((row) => problems.push(`${row.path} documents ${row.source}, which is gone`));
  report.incomplete.forEach((row) =>
    problems.push(`${row.source} is missing: ${row.missing.join(', ')}`),
  );

  if (report.undocumented.length > 0) {
    line(
      `  ${color.yellow(String(report.undocumented.length))} source file(s) have no documentation`,
    );
    for (const source of report.undocumented.slice(0, 10)) line(color.dim(`    ${source}`));
    if (report.undocumented.length > 10) {
      line(color.dim(`    …and ${report.undocumented.length - 10} more`));
    }
  }

  for (const problem of problems) line(`  ${color.yellow('!')} ${problem}`);

  if (options.check) {
    if (stale) warn(`${indexPath} is out of date. Run \`npx aictx docs\`.`);
    const failed = stale || problems.length > 0 || report.undocumented.length > 0;
    line();
    line(failed ? color.yellow('Documentation is out of date.') : color.green('Documentation is current.'));
    return failed ? 1 : 0;
  }

  if (!stale) {
    line();
    line(color.dim(`${indexPath} already up to date`));
    return 0;
  }

  if (options.dryRun) {
    line();
    line(color.dim(`--dry-run: ${indexPath} would be ${current === null ? 'created' : 'updated'}`));
    return 0;
  }

  await writeFileEnsuringDir(absoluteIndex, rendered);
  line();
  line(`  ${color.green(current === null ? 'created' : 'updated')} ${indexPath}`);
  line(color.dim(`Open it in a browser: ${indexPath}`));
  return 0;
}

export { DOCS_ROOT };

function normalise(value: string): string {
  return value.replace(/\r\n/g, '\n');
}

/**
 * Prefer the package name over the directory name - a checkout is often cloned
 * into a folder that has nothing to do with what the project is called.
 */
async function projectName(projectRoot: string): Promise<string> {
  const raw = await readFileIfExists(path.join(projectRoot, 'package.json'));
  if (raw !== null) {
    try {
      const parsed = JSON.parse(raw) as { name?: string };
      if (parsed.name) return parsed.name;
    } catch {
      // Unreadable package.json is not this command's problem; fall through.
    }
  }
  return path.basename(path.resolve(projectRoot));
}
