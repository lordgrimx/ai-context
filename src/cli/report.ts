import type { FileOutcome, InstallResult } from '../core/types.ts';
import { color, line } from '../utils/log.ts';

const LABELS: Record<FileOutcome, { text: string; paint: (s: string) => string }> = {
  created: { text: 'created', paint: color.green },
  updated: { text: 'updated', paint: color.cyan },
  overwritten: { text: 'overwritten', paint: color.yellow },
  unchanged: { text: 'unchanged', paint: color.dim },
  'skipped-conflict': { text: 'kept yours', paint: color.yellow },
};

/**
 * Print what actually happened, grouped by outcome.
 *
 * Unchanged files are counted but not listed - on a repeat run that is almost
 * every file, and burying the two lines that matter defeats the point.
 */
export function reportInstall(result: InstallResult, options: { verbose?: boolean } = {}): void {
  const groups = new Map<FileOutcome, string[]>();
  for (const file of result.files) {
    const bucket = groups.get(file.outcome) ?? [];
    bucket.push(file.path);
    groups.set(file.outcome, bucket);
  }

  const order: FileOutcome[] = [
    'created',
    'updated',
    'overwritten',
    'skipped-conflict',
    'unchanged',
  ];

  for (const outcome of order) {
    const paths = groups.get(outcome);
    if (!paths || paths.length === 0) continue;
    const label = LABELS[outcome];

    if (outcome === 'unchanged' && !options.verbose) {
      line(color.dim(`  ${paths.length} file(s) already up to date`));
      continue;
    }
    for (const filePath of paths.sort()) {
      line(`  ${label.paint(label.text.padEnd(11))} ${filePath}`);
    }
  }

  for (const filePath of result.removed.sort()) {
    line(`  ${color.red('removed'.padEnd(11))} ${filePath}`);
  }

  if (result.files.length === 0 && result.removed.length === 0) {
    line(color.dim('  nothing to do'));
  }
}

export function reportSelection(label: string, ids: string[]): void {
  line(`${color.bold(label)} ${ids.length === 0 ? color.dim('none') : ids.join(', ')}`);
}
