import type { Adapter, AdapterInput, AdapterFile } from '../core/types.ts';
import {
  GENERATED_NOTICE,
  contextEntry,
  fillInBriefPath,
  frontmatter,
  readingProtocol,
  skillDir,
} from '../core/render.ts';

/**
 * Claude Code discovers skills as folders under `.claude/skills/<name>/SKILL.md`,
 * each with YAML frontmatter (`name`, `description`) that decides when the skill
 * loads. We emit one stub per skill and one per context; the bodies stay in
 * `.ai-context/` so all tools read the same text.
 */
export const claudeCodeAdapter: Adapter = {
  id: 'claude-code',
  name: 'Claude Code',
  description: 'Writes skill stubs to .claude/skills/ and a project block to CLAUDE.md',

  plan(input: AdapterInput): AdapterFile[] {
    const files: AdapterFile[] = [];

    for (const skill of input.skills) {
      files.push({
        path: `.claude/skills/${skill.meta.id}/SKILL.md`,
        mode: 'file',
        contents: [
          frontmatter({ name: skill.meta.id, description: skill.meta.description }),
          '',
          `# ${skill.meta.name}`,
          '',
          GENERATED_NOTICE,
          '',
          `Read \`${skillDir(input, skill)}/SKILL.md\` in full before acting on this skill,`,
          'then follow it for the rest of the task.',
          '',
        ].join('\n'),
      });
    }

    for (const context of input.contexts) {
      const brief = fillInBriefPath(input, context);
      files.push({
        path: `.claude/skills/context-${context.meta.id}/SKILL.md`,
        mode: 'file',
        contents: [
          frontmatter({
            name: `context-${context.meta.id}`,
            description: `${context.meta.description} Load before any ${context.meta.name} work: architecture, decisions, rules, workflows and verification for this domain.`,
          }),
          '',
          `# ${context.meta.name} context`,
          '',
          GENERATED_NOTICE,
          '',
          `Entry point: \`${contextEntry(input, context)}\``,
          '',
          ...(brief === null
            ? []
            : [
                `**This context is still a scaffold.** ${context.meta.fillIn?.length} file(s) in it hold`,
                'placeholders rather than facts about this repository, so treat anything marked',
                '`TODO` as unknown rather than as true. To finish it, work through',
                `\`${brief}\` — it names each file, where the answers live, and what done means.`,
                '',
              ]),
          readingProtocol(input),
          '',
        ].join('\n'),
      });
    }

    files.push({
      path: 'CLAUDE.md',
      mode: 'block',
      contents: claudeProjectBlock(input),
    });

    return files;
  },
};

function claudeProjectBlock(input: AdapterInput): string {
  return [
    '## AI context',
    '',
    GENERATED_NOTICE,
    '',
    `This project's AI development context lives in \`${input.canonicalDir}/\`.`,
    'Skills and contexts are also registered as Claude Code skills under `.claude/skills/`.',
    '',
    readingProtocol(input),
  ].join('\n');
}
