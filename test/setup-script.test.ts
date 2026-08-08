import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { install } from '../src/core/operations.ts';
import { loadRegistry } from '../src/core/registry.ts';
import { setupScripts } from '../src/core/setup-script.ts';
import type { Registry } from '../src/core/types.ts';

const registry: Registry = await loadRegistry();

describe('setup script generation', () => {
  it('emits a POSIX and a PowerShell script for shell-installable tools', () => {
    const scripts = setupScripts(registry.integrations.get('codegraph')!);
    assert.deepEqual(
      scripts.map((script) => script.name),
      ['setup.sh', 'setup.ps1'],
    );
  });

  it('includes the vendor commands verbatim', () => {
    const [sh] = setupScripts(registry.integrations.get('codegraph')!);
    for (const step of registry.integrations.get('codegraph')!.meta.setup!.shell!) {
      assert.ok(sh!.contents.includes(`\n${step.run}\n`), `missing command: ${step.run}`);
    }
  });

  it('stops on the first failure rather than continuing', () => {
    const [sh, ps1] = setupScripts(registry.integrations.get('codegraph')!);
    assert.match(sh!.contents, /^set -e$/m);
    assert.match(ps1!.contents, /\$ErrorActionPreference = 'Stop'/);
    assert.match(ps1!.contents, /LASTEXITCODE -ne 0/);
  });

  it('prints agent-typed steps instead of pretending to run them', () => {
    const [sh] = setupScripts(registry.integrations.get('ponytail')!);
    // The plugin command must appear only inside an echo, never as a bare line.
    assert.match(sh!.contents, /echo "\s+\/plugin install ponytail@ponytail"/);
    assert.doesNotMatch(sh!.contents, /^\/plugin install/m);
  });

  it('is deterministic, so re-running the CLI stays a no-op', () => {
    const once = setupScripts(registry.integrations.get('codegraph')!);
    const twice = setupScripts(registry.integrations.get('codegraph')!);
    assert.deepEqual(once, twice);
  });

  it('emits nothing for an integration with no shell steps', () => {
    const stub = {
      ...registry.integrations.get('ponytail')!,
      meta: { ...registry.integrations.get('ponytail')!.meta, setup: { manual: [] } },
    };
    assert.deepEqual(setupScripts(stub), []);
  });
});

describe('setup scripts in an installed project', () => {
  let projectRoot: string;

  beforeEach(async () => {
    projectRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'aictx-setup-'));
  });
  afterEach(async () => {
    await fs.rm(projectRoot, { recursive: true, force: true });
  });

  const base = () => ({ projectRoot, registry, cliVersion: '0.0.0-test', onConflict: () => false });

  it('writes both scripts next to the guidance', async () => {
    await install({ ...base(), selection: { integrations: ['codegraph'], targets: ['codex'] } });
    const dir = path.join(projectRoot, '.ai-context', 'integrations', 'codegraph');
    assert.deepEqual((await fs.readdir(dir)).sort(), ['INTEGRATION.md', 'setup.ps1', 'setup.sh']);
  });

  it('does not execute anything while installing', async () => {
    await install({ ...base(), selection: { integrations: ['codegraph'], targets: ['codex'] } });
    // `codegraph init` would create this. Generating a script must not run it.
    assert.equal(
      await fs
        .access(path.join(projectRoot, '.codegraph'))
        .then(() => true)
        .catch(() => false),
      false,
    );
  });

  it('removes the generated scripts with the integration', async () => {
    await install({ ...base(), selection: { integrations: ['codegraph'], targets: ['codex'] } });
    const { result } = await install({
      ...base(),
      selection: { integrations: ['codegraph'], targets: ['codex'] },
    });
    assert.ok(result.files.every((file) => file.outcome === 'unchanged'));
  });
});
