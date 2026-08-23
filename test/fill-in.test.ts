import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { claudeCodeAdapter } from '../src/adapters/claude-code.ts';
import { FILL_IN_FILE, fillInBrief } from '../src/core/fill-in.ts';
import { install } from '../src/core/operations.ts';
import { loadRegistry } from '../src/core/registry.ts';
import type { ContextPackage, Registry } from '../src/core/types.ts';

const registry: Registry = await loadRegistry();
const frontend = registry.contexts.get('frontend-developer')!;

describe('fill-in brief', () => {
  it('is not generated for a context that ships nothing to fill in', () => {
    const complete: ContextPackage = {
      ...frontend,
      meta: { ...frontend.meta, fillIn: [] },
    };
    assert.equal(fillInBrief(complete), null);
  });

  it('names every placeholder, where its answers live, and what done means', () => {
    const brief = fillInBrief(frontend)!;
    assert.equal(brief.name, FILL_IN_FILE);

    for (const target of frontend.meta.fillIn ?? []) {
      assert.ok(brief.contents.includes(`\`${target.path}\``), `missing ${target.path}`);
      for (const source of target.sources) {
        assert.ok(brief.contents.includes(source), `missing source for ${target.path}`);
      }
      for (const check of target.done) {
        assert.ok(brief.contents.includes(`- [ ] ${check}`), `missing check for ${target.path}`);
      }
    }
  });

  it('is deterministic, so re-running the CLI stays a no-op', () => {
    assert.deepEqual(fillInBrief(frontend), fillInBrief(frontend));
  });
});

describe('fill-in brief in an installed project', () => {
  let projectRoot: string;

  beforeEach(async () => {
    projectRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'aictx-fillin-'));
  });
  afterEach(async () => {
    await fs.rm(projectRoot, { recursive: true, force: true });
  });

  const base = () => ({ projectRoot, registry, cliVersion: '0.0.0-test', onConflict: () => false });

  it('lands next to the placeholders it describes', async () => {
    await install({
      ...base(),
      selection: { contexts: ['frontend-developer'], targets: ['claude-code'] },
    });
    const brief = await fs.readFile(
      path.join(projectRoot, '.ai-context', 'contexts', 'frontend-developer', FILL_IN_FILE),
      'utf8',
    );
    assert.match(brief, /architecture\/architecture\.md/);
  });

  it('is removed with the context rather than left behind', async () => {
    await install({
      ...base(),
      selection: { contexts: ['frontend-developer'], targets: ['claude-code'] },
    });
    const { result } = await install({
      ...base(),
      selection: { contexts: ['frontend-developer'], targets: ['claude-code'] },
    });
    assert.ok(
      result.files.every((file) => file.outcome === 'unchanged'),
      'a second install rewrote something',
    );
  });
});

describe('the tool-native files say the context is unfinished', () => {
  it('warns in the Claude Code stub, where an agent looks first', () => {
    const files = claudeCodeAdapter.plan({
      skills: [],
      contexts: [frontend],
      integrations: [],
      canonicalDir: '.ai-context',
    });
    const stub = files.find((file) => file.path.includes('context-frontend-developer'))!;
    assert.match(stub.contents, /still a scaffold/);
    assert.match(stub.contents, new RegExp(FILL_IN_FILE));
  });
});

describe('registry validation of fillIn', () => {
  let contentRoot: string;

  beforeEach(async () => {
    contentRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'aictx-content-'));
  });
  afterEach(async () => {
    await fs.rm(contentRoot, { recursive: true, force: true });
  });

  /** Write a minimal one-context catalogue, so validation is what is under test. */
  async function writeContext(meta: unknown, extraFiles: Record<string, string> = {}) {
    const dir = path.join(contentRoot, 'contexts', 'demo');
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'context.json'), JSON.stringify(meta), 'utf8');
    await fs.writeFile(path.join(dir, 'context.md'), '# Demo\n', 'utf8');
    for (const [name, contents] of Object.entries(extraFiles)) {
      await fs.mkdir(path.dirname(path.join(dir, name)), { recursive: true });
      await fs.writeFile(path.join(dir, name), contents, 'utf8');
    }
  }

  const meta = (fillIn: unknown) => ({
    id: 'demo',
    name: 'Demo',
    description: 'A demo context.',
    version: '1.0.0',
    fillIn,
  });

  it('rejects a brief that points at a file the context does not ship', async () => {
    await writeContext(meta([{ path: 'nope.md', purpose: 'p', sources: ['s'], done: ['d'] }]));
    await assert.rejects(
      loadRegistry(contentRoot),
      /fillIn names "nope\.md", which does not exist/,
    );
  });

  it('rejects a target with no sources - a file list is not a brief', async () => {
    await writeContext(meta([{ path: 'context.md', purpose: 'p', sources: [], done: ['d'] }]));
    await assert.rejects(loadRegistry(contentRoot), /needs both "sources".*and "done"/s);
  });

  it('rejects a checked-in FILL-IN.md, which would shadow the generated one', async () => {
    await writeContext(meta([{ path: 'context.md', purpose: 'p', sources: ['s'], done: ['d'] }]), {
      [FILL_IN_FILE]: '# stale\n',
    });
    await assert.rejects(loadRegistry(contentRoot), /is generated from context\.json/);
  });

  it('accepts a context with no fillIn at all', async () => {
    await writeContext({
      id: 'demo',
      name: 'Demo',
      description: 'A demo context.',
      version: '1.0.0',
    });
    const loaded = await loadRegistry(contentRoot);
    assert.ok(loaded.contexts.has('demo'));
  });
});
