import type { Adapter, AdapterFile, AdapterInput } from '../core/types.ts';
import {
  GENERATED_NOTICE,
  contextEntry,
  contextIndex,
  readingProtocol,
  skillDir,
  skillIndex,
} from '../core/render.ts';

/**
 * Cursor reads `.cursor/rules/*.mdc`. Each file carries frontmatter that decides
 * when it applies: `alwaysApply: true` for the index, description-matched rules
 * for the individual skills and contexts so they load only when relevant.
 */
export const cursorAdapter: Adapter = {
  id: 'cursor',
  name: 'Cursor',
  description: 'Writes .mdc rule files to .cursor/rules/',

  plan(input: AdapterInput): AdapterFile[] {
    const files: AdapterFile[] = [
      {
        path: '.cursor/rules/ai-context.mdc',
        mode: 'file',
        contents: [
          mdcFrontmatter({
            description: 'Index of this project\'s AI development context.',
            alwaysApply: true,
          }),
          '',
          '# AI context',
          '',
          GENERATED_NOTICE,
          '',
          '## Skills',
          '',
          skillIndex(input),
          '',
          '## Contexts',
          '',
          contextIndex(input),
          '',
          '## Working protocol',
          '',
          readingProtocol(input),
          '',
        ].join('\n'),
      },
    ];

    for (const skill of input.skills) {
      files.push({
        path: `.cursor/rules/skill-${skill.meta.id}.mdc`,
        mode: 'file',
        contents: [
          mdcFrontmatter({ description: skill.meta.description, alwaysApply: false }),
          '',
          `# ${skill.meta.name}`,
          '',
          `Read \`${skillDir(input, skill)}/SKILL.md\` in full, then follow it.`,
          '',
        ].join('\n'),
      });
    }

    for (const context of input.contexts) {
      files.push({
        path: `.cursor/rules/context-${context.meta.id}.mdc`,
        mode: 'file',
        contents: [
          mdcFrontmatter({ description: context.meta.description, alwaysApply: false }),
          '',
          `# ${context.meta.name} context`,
          '',
          `Entry point: \`${contextEntry(input, context)}\``,
          '',
          readingProtocol(input),
          '',
        ].join('\n'),
      });
    }

    return files;
  },
};

/** `.mdc` frontmatter is plain YAML with unquoted scalars. */
function mdcFrontmatter(fields: { description: string; alwaysApply: boolean }): string {
  return [
    '---',
    `description: ${fields.description.replace(/\s+/g, ' ').trim()}`,
    `globs:`,
    `alwaysApply: ${fields.alwaysApply}`,
    '---',
  ].join('\n');
}
