import type { Adapter, AdapterInput, AdapterFile } from '../core/types.ts';
import { sharedInstructionBlock } from '../core/render.ts';

/**
 * `AGENTS.md` is the convention several tools now read - Codex among them.
 * Both this adapter and the Codex adapter target it; the planner collapses the
 * two identical writes into one, so selecting both is harmless.
 */
function agentsMdFile(input: AdapterInput): AdapterFile {
  return {
    path: 'AGENTS.md',
    mode: 'block',
    contents: sharedInstructionBlock(input),
  };
}

export const codexAdapter: Adapter = {
  id: 'codex',
  name: 'Codex',
  description: 'Writes a managed block into AGENTS.md',
  plan: (input) => [agentsMdFile(input)],
};

export const genericAgentsAdapter: Adapter = {
  id: 'agents-md',
  name: 'Other (AGENTS.md)',
  description: 'Any tool that reads the AGENTS.md convention',
  plan: (input) => [agentsMdFile(input)],
};
