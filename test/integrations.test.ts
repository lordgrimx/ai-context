import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { detectIntegrations } from '../src/core/detect.ts';
import { install, remove } from '../src/core/operations.ts';
import { loadRegistry, resolveSelection } from '../src/core/registry.ts';
import type { Registry } from '../src/core/types.ts';

const registry: Registry = await loadRegistry();

describe('integration registry', () => {
  it('discovers the shipped integrations', () => {
    assert.ok(registry.integrations.has('codegraph'));
    assert.ok(registry.integrations.has('ponytail'));
  });

  it('requires a capability tag on every integration', () => {
    for (const integration of registry.integrations.values()) {
      assert.ok(
        integration.meta.provides.length > 0,
        `${integration.meta.id} must declare what it provides`,
      );
    }
  });

  it('ships an https homepage and a way to install each', () => {
    for (const integration of registry.integrations.values()) {
      assert.match(integration.meta.homepage, /^https:\/\//);
      const setup = integration.meta.setup ?? {};
      assert.ok(
        (setup.shell ?? []).length + (setup.manual ?? []).length > 0,
        `${integration.meta.id} must tell the user how to install it`,
      );
    }
  });

  it('never ships a remote-pipe-to-shell command in a generated script', () => {
    for (const integration of registry.integrations.values()) {
      for (const step of integration.meta.setup?.shell ?? []) {
        assert.doesNotMatch(step.run, /\|\s*(sh|bash|zsh)\b/);
        assert.doesNotMatch(step.run, /\bi(ex|nvoke-expression)\b/i);
      }
    }
  });

  it('rejects an unknown integration id', () => {
    assert.throws(
      () => resolveSelection(registry, { skills: [], contexts: [], integrations: ['nope'] }),
      /Unknown integration "nope"\. Available: codegraph, ponytail\./,
    );
  });
});

describe('detection', () => {
  let projectRoot: string;

  beforeEach(async () => {
    projectRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'aictx-detect-'));
  });
  afterEach(async () => {
    await fs.rm(projectRoot, { recursive: true, force: true });
  });

  it('reports absent when the project has no marker', async () => {
    const [result] = await detectIntegrations(projectRoot, [
      registry.integrations.get('codegraph')!,
    ]);
    assert.equal(result?.present, false);
    assert.equal(result?.matched, undefined);
  });

  it('reports present and names the marker that matched', async () => {
    await fs.mkdir(path.join(projectRoot, '.codegraph'), { recursive: true });
    const [result] = await detectIntegrations(projectRoot, [
      registry.integrations.get('codegraph')!,
    ]);
    assert.equal(result?.present, true);
    assert.equal(result?.matched, '.codegraph');
  });

  it('does not create anything while detecting', async () => {
    await detectIntegrations(projectRoot, [...registry.integrations.values()]);
    assert.deepEqual(await fs.readdir(projectRoot), []);
  });
});

describe('installing an integration', () => {
  let projectRoot: string;

  beforeEach(async () => {
    projectRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'aictx-int-'));
  });
  afterEach(async () => {
    await fs.rm(projectRoot, { recursive: true, force: true });
  });

  const base = () => ({ projectRoot, registry, cliVersion: '0.0.0-test', onConflict: () => false });

  const read = (relative: string) =>
    fs.readFile(path.join(projectRoot, ...relative.split('/')), 'utf8');
  const exists = (relative: string) =>
    fs
      .access(path.join(projectRoot, ...relative.split('/')))
      .then(() => true)
      .catch(() => false);

  it('copies guidance and records it in the manifest', async () => {
    const { effective } = await install({
      ...base(),
      selection: { integrations: ['codegraph'], targets: ['codex'] },
    });

    assert.deepEqual(effective.integrations, ['codegraph']);
    assert.ok(await exists('.ai-context/integrations/codegraph/INTEGRATION.md'));

    const manifest = JSON.parse(await read('.ai-context/manifest.json'));
    assert.deepEqual(
      manifest.integrations.map((entry: { id: string }) => entry.id),
      ['codegraph'],
    );
  });

  it('never installs or runs the third-party tool itself', async () => {
    await install({
      ...base(),
      selection: { integrations: ['codegraph'], targets: ['codex'] },
    });
    // The vendor's own artefact must not appear - we ship guidance, not the tool.
    assert.equal(await exists('.codegraph'), false);
  });

  it('surfaces the integration in the tool-facing block', async () => {
    await install({
      ...base(),
      selection: { integrations: ['ponytail'], targets: ['codex'] },
    });
    const agents = await read('AGENTS.md');
    assert.match(agents, /### Integrations/);
    assert.match(agents, /Ponytail/);
    assert.match(agents, /\.ai-context\/integrations\/ponytail\/INTEGRATION\.md/);
  });

  it('omits the integrations section entirely when none are installed', async () => {
    await install({ ...base(), selection: { skills: ['coach'], targets: ['codex'] } });
    assert.doesNotMatch(await read('AGENTS.md'), /### Integrations/);
  });

  it('stays idempotent with integrations installed', async () => {
    const selection = {
      contexts: ['frontend-developer'],
      integrations: ['codegraph', 'ponytail'],
      targets: ['claude-code', 'codex'],
    };
    await install({ ...base(), selection });
    const second = await install({ ...base(), selection });

    assert.ok(second.result.files.every((file) => file.outcome === 'unchanged'));
    assert.equal(second.result.removed.length, 0);
  });

  it('removes an integration without touching the rest', async () => {
    await install({
      ...base(),
      selection: {
        skills: ['coach'],
        integrations: ['codegraph', 'ponytail'],
        targets: ['codex'],
      },
    });
    const { result, effective } = await remove({
      ...base(),
      selection: { integrations: ['ponytail'] },
    });

    assert.ok(result.removed.includes('.ai-context/integrations/ponytail/INTEGRATION.md'));
    assert.deepEqual(effective.integrations, ['codegraph']);
    assert.ok(await exists('.ai-context/integrations/codegraph/INTEGRATION.md'));
    assert.ok(await exists('.ai-context/skills/coach/SKILL.md'));
  });

  it('cleans up fully when only an integration was installed', async () => {
    await install({ ...base(), selection: { integrations: ['codegraph'], targets: ['codex'] } });
    await remove({ ...base(), selection: { integrations: ['codegraph'], targets: ['codex'] } });
    assert.equal(await exists('.ai-context'), false);
    assert.equal(await exists('AGENTS.md'), false);
  });
});
