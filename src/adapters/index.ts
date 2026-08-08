import type { Adapter } from '../core/types.ts';
import { claudeCodeAdapter } from './claude-code.ts';
import { codexAdapter, genericAgentsAdapter } from './agents-md.ts';
import { cursorAdapter } from './cursor.ts';
import { geminiCliAdapter } from './gemini-cli.ts';

/**
 * The only place that knows which AI tools exist.
 *
 * Adding a tool: write `src/adapters/<tool>.ts` exporting an `Adapter`, then add
 * it to this array. Nothing in `src/core/` changes. See docs/adapter-development.md.
 */
export const adapters: Adapter[] = [
  claudeCodeAdapter,
  codexAdapter,
  cursorAdapter,
  geminiCliAdapter,
  genericAgentsAdapter,
];

export function getAdapter(id: string): Adapter | undefined {
  return adapters.find((adapter) => adapter.id === id);
}

/** Throws with the list of valid ids so CLI errors are actionable. */
export function requireAdapters(ids: string[]): Adapter[] {
  return ids.map((id) => {
    const adapter = getAdapter(id);
    if (!adapter) {
      throw new Error(
        `Unknown AI tool "${id}". Available: ${adapters.map((a) => a.id).join(', ')}.`,
      );
    }
    return adapter;
  });
}

export { claudeCodeAdapter, codexAdapter, cursorAdapter, geminiCliAdapter, genericAgentsAdapter };
