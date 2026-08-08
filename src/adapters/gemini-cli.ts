import type { Adapter, AdapterFile, AdapterInput } from '../core/types.ts';
import { sharedInstructionBlock } from '../core/render.ts';

/** Gemini CLI reads project instructions from `GEMINI.md`. */
export const geminiCliAdapter: Adapter = {
  id: 'gemini-cli',
  name: 'Gemini CLI',
  description: 'Writes a managed block into GEMINI.md',

  plan(input: AdapterInput): AdapterFile[] {
    return [
      {
        path: 'GEMINI.md',
        mode: 'block',
        contents: sharedInstructionBlock(input),
      },
    ];
  },
};
