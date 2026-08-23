import { adapters } from '../adapters/index.ts';
import { color, line } from '../utils/log.ts';

export function printHelp(): void {
  line(`${color.bold('aictx')} - AI development context management`);
  line();
  line('Installs skills and context managers into a project and wires them up for');
  line('whichever AI coding tools that project uses.');
  line();
  line(color.bold('Usage'));
  line('  npx aictx                       interactive setup wizard');
  line('  npx aictx install [options]     install or add to what is installed');
  line('  npx aictx update                re-render everything at the current version');
  line('  npx aictx add <repo...>         read a GitHub project\'s README, add it as an integration');
  line('  npx aictx setup [id...]         run an integration\'s install commands');
  line('  npx aictx remove <id...>        remove skills, contexts or tools');
  line('  npx aictx list                  show the catalogue and what this project has');
  line('  npx aictx docs                  rebuild docs-sync/index.html, report drift');
  line();
  line(color.bold('Options'));
  line('  --skill <id>       skill to install (repeatable)');
  line('  --context <id>     context manager to install (repeatable)');
  line('  --integration <id> external tool the context should use (repeatable)');
  line('  --target <id>      AI tool to configure (repeatable)');
  line('  --id <id>          add: name the integration instead of deriving it from the repo');
  line('  --cwd <path>       project directory (default: current directory)');
  line('  --force            replace files that have local edits');
  line('  --dry-run          show what would change, write nothing');
  line('  --verbose          list unchanged files too');
  line('  --check            docs: fail if the index is stale or coverage is missing');
  line('  --docs-root <dir>  docs: where the pages live (default: docs-sync)');
  line('  --source-root <d>  docs: directory to check for coverage (repeatable)');
  line('  --yes              never prompt; assume non-interactive');
  line('  --help, --version');
  line();
  line(color.bold('AI tools'));
  for (const adapter of adapters) {
    line(`  ${adapter.id.padEnd(14)} ${adapter.description}`);
  }
  line();
  line(color.bold('Examples'));
  line('  npx aictx install --skill coach --skill orchestrator --target claude-code');
  line('  npx aictx install --context frontend-developer --target cursor');
  line('  npx aictx add BurntSushi/ripgrep --dry-run');
  line('  npx aictx setup codegraph --dry-run');
  line('  npx aictx update --dry-run');
  line('  npx aictx remove coach --target cursor');
}
