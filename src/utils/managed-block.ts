/**
 * Shared instruction files (AGENTS.md, GEMINI.md, CLAUDE.md ...) usually already
 * contain hand-written content. We only ever own the region between these two
 * markers; everything outside is the user's and is preserved byte for byte.
 */

export const BLOCK_START = '<!-- ai-context:start -->';
export const BLOCK_END = '<!-- ai-context:end -->';

const BLOCK_PATTERN = new RegExp(
  `${escapeRegExp(BLOCK_START)}\\r?\\n?([\\s\\S]*?)\\r?\\n?${escapeRegExp(BLOCK_END)}`,
);

/** The block body, or `null` if the file has no managed block. */
export function extractBlock(fileContents: string): string | null {
  const match = BLOCK_PATTERN.exec(fileContents);
  return match ? (match[1] ?? '') : null;
}

/**
 * Insert or replace the managed block. Appends to the end when the file has no
 * block yet, so re-running never produces a second block.
 */
export function upsertBlock(fileContents: string | null, body: string): string {
  const wrapped = `${BLOCK_START}\n${body.trimEnd()}\n${BLOCK_END}`;

  if (fileContents === null || fileContents.trim() === '') {
    return `${wrapped}\n`;
  }
  if (BLOCK_PATTERN.test(fileContents)) {
    return fileContents.replace(BLOCK_PATTERN, wrapped);
  }
  return `${fileContents.replace(/\s*$/, '')}\n\n${wrapped}\n`;
}

/**
 * Remove the managed block. Returns `null` when nothing but the block was left,
 * signalling the caller to delete the file entirely.
 */
export function removeBlock(fileContents: string): string | null {
  if (!BLOCK_PATTERN.test(fileContents)) return fileContents;
  const stripped = fileContents.replace(BLOCK_PATTERN, '').trim();
  return stripped === '' ? null : `${stripped}\n`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
