import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { install, remove } from '../src/core/operations.ts';
import { loadRegistry } from '../src/core/registry.ts';
import type { FileOutcome, InstallResult, Registry } from '../src/core/types.ts';

const registry: Registry = await loadRegistry();
const CLI_VERSION = '0.0.0-test';

let projectRoot: string;

beforeEach(async () => {
  projectRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'aictx-test-'));
});

afterEach(async () => {
  await fs.rm(projectRoot, { recursive: true, force: true });
});

const base = () => ({
  projectRoot,
  registry,
  cliVersion: CLI_VERSION,
  onConflict: () => false,
});

const fullInstall = () =>
  install({
    ...base(),
    selection: { skills: [], contexts: ['frontend-developer'], targets: ['claude-code', 'codex'] },
  });

function outcomes(result: InstallResult, outcome: FileOutcome): string[] {
  return result.files.filter((file) => file.outcome === outcome).map((file) => file.path);
}

async function read(relative: string): Promise<string> {
  return fs.readFile(path.join(projectRoot, ...relative.split('/')), 'utf8');
}

async function exists(relative: string): Promise<boolean> {
  return fs
    .access(path.join(projectRoot, ...relative.split('/')))
    .then(() => true)
    .catch(() => false);
}

describe('install', () => {
  it('writes canonical content, tool files and a manifest', async () => {
    const { result } = await fullInstall();

    assert.equal(outcomes(result, 'created').length, result.files.length);
    assert.ok(await exists('.ai-context/contexts/frontend-developer/context.md'));
    assert.ok(await exists('.ai-context/skills/coach/SKILL.md'));
    assert.ok(await exists('.claude/skills/coach/SKILL.md'));
    assert.ok(await exists('AGENTS.md'));

    const manifest = JSON.parse(await read('.ai-context/manifest.json'));
    assert.deepEqual(
      manifest.contexts.map((entry: { id: string }) => entry.id),
      ['frontend-developer'],
    );
    assert.deepEqual(manifest.targets, ['claude-code', 'codex']);
    assert.ok(manifest.files.length > 0);
    assert.ok(manifest.files.every((file: { hash: string }) => file.hash.startsWith('sha256:')));
  });

  it('is idempotent: a second identical run changes nothing', async () => {
    const first = await fullInstall();
    const second = await fullInstall();

    assert.equal(outcomes(second.result, 'unchanged').length, second.result.files.length);
    assert.equal(second.result.removed.length, 0);
    assert.equal(first.result.files.length, second.result.files.length);
  });

  it('adds to the existing selection rather than replacing it', async () => {
    await install({
      ...base(),
      selection: { skills: ['coach'], contexts: [], targets: ['claude-code'] },
    });
    const { effective } = await install({
      ...base(),
      selection: { skills: [], contexts: ['frontend-developer'], targets: ['cursor'] },
    });

    assert.deepEqual(effective.targets, ['claude-code', 'cursor']);
    assert.deepEqual(effective.contexts, ['frontend-developer']);
    assert.ok(await exists('.claude/skills/coach/SKILL.md'));
    assert.ok(await exists('.cursor/rules/skill-coach.mdc'));
  });

  it('never overwrites a locally edited file unless told to', async () => {
    await fullInstall();
    const target = '.claude/skills/coach/SKILL.md';
    await fs.writeFile(path.join(projectRoot, ...target.split('/')), 'MY EDIT\n', 'utf8');

    const kept = await install({ ...base(), selection: emptySelection(), mode: 'update' });
    assert.deepEqual(outcomes(kept.result, 'skipped-conflict'), [target]);
    assert.equal(await read(target), 'MY EDIT\n');

    const forced = await install({
      ...base(),
      onConflict: () => true,
      selection: emptySelection(),
      mode: 'update',
    });
    assert.deepEqual(outcomes(forced.result, 'overwritten'), [target]);
    assert.notEqual(await read(target), 'MY EDIT\n');
  });

  it('preserves hand-written content around a managed block', async () => {
    await fs.writeFile(path.join(projectRoot, 'AGENTS.md'), '# Mine\n\nkeep me\n', 'utf8');
    await fullInstall();

    const contents = await read('AGENTS.md');
    assert.match(contents, /^# Mine\n\nkeep me\n/);
    assert.match(contents, /ai-context:start/);
  });

  it('collapses two adapters that target the same conventional file', async () => {
    const { result } = await install({
      ...base(),
      selection: { skills: ['coach'], contexts: [], targets: ['codex', 'agents-md'] },
    });
    assert.equal(result.files.filter((file) => file.path === 'AGENTS.md').length, 1);
  });

  it('reports a plan without writing anything when dryRun is set', async () => {
    const { result } = await install({
      ...base(),
      dryRun: true,
      selection: { skills: ['coach'], contexts: [], targets: ['claude-code'] },
    });
    assert.ok(result.files.length > 0);
    assert.equal(await exists('.ai-context/skills/coach/SKILL.md'), false);
    assert.equal(await exists('.ai-context/manifest.json'), false);
  });
});

describe('remove', () => {
  it('deletes only the files belonging to the removed target', async () => {
    await install({
      ...base(),
      selection: { skills: ['coach'], contexts: [], targets: ['claude-code', 'cursor'] },
    });
    const { result } = await remove({ ...base(), selection: { targets: ['cursor'] } });

    assert.ok(result.removed.includes('.cursor/rules/skill-coach.mdc'));
    assert.equal(await exists('.cursor'), false, 'empty parent directory is cleaned up');
    assert.ok(await exists('.claude/skills/coach/SKILL.md'));
    assert.ok(await exists('.ai-context/manifest.json'));
  });

  it('removing everything leaves the project as it was', async () => {
    await fs.writeFile(path.join(projectRoot, 'AGENTS.md'), '# Mine\n', 'utf8');
    await fullInstall();

    await remove({
      ...base(),
      selection: {
        skills: ['coach'],
        contexts: ['frontend-developer'],
        targets: ['claude-code', 'codex'],
      },
    });

    assert.equal(await exists('.ai-context'), false);
    assert.equal(await exists('.claude'), false);
    assert.equal(await read('AGENTS.md'), '# Mine\n');
  });

  it('leaves a locally edited file in place instead of deleting it', async () => {
    await install({
      ...base(),
      selection: { skills: ['coach'], contexts: [], targets: ['claude-code'] },
    });
    const target = '.claude/skills/coach/SKILL.md';
    await fs.writeFile(path.join(projectRoot, ...target.split('/')), 'MY EDIT\n', 'utf8');

    const { result } = await remove({ ...base(), selection: { skills: ['coach'] } });
    assert.ok(!result.removed.includes(target));
    assert.equal(await read(target), 'MY EDIT\n');
  });
});

function emptySelection() {
  return { skills: [], contexts: [], targets: [] };
}
