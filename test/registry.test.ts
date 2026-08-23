import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { loadRegistry, resolveSelection } from '../src/core/registry.ts';

const registry = await loadRegistry();

describe('registry', () => {
  it('discovers the shipped skills and contexts', () => {
    assert.ok(registry.skills.has('coach'), 'coach skill is present');
    assert.ok(registry.skills.has('orchestrator'), 'orchestrator skill is present');
    assert.ok(registry.contexts.has('frontend-developer'), 'frontend-developer context is present');
  });

  it('excludes the metadata file from the copied file list', () => {
    const coach = registry.skills.get('coach')!;
    assert.ok(!coach.files.includes('skill.json'));
    assert.ok(coach.files.includes('SKILL.md'));
  });

  it('carries a skill\'s templates alongside its body', () => {
    const orchestrator = registry.skills.get('orchestrator')!;
    assert.ok(orchestrator.files.includes('SKILL.md'));
    assert.ok(orchestrator.files.includes('templates/prelude.md'));
    assert.ok(orchestrator.files.includes('templates/worker-tools.json'));
  });

  it('records every context file, including nested layers', () => {
    const context = registry.contexts.get('frontend-developer')!;
    for (const expected of [
      'context.md',
      'architecture/architecture.md',
      'decisions/decisions.md',
      'rules/code-reuse.md',
      'workflows/impact-analysis.md',
      'verification/verification.md',
    ]) {
      assert.ok(context.files.includes(expected), `missing ${expected}`);
    }
  });
});

describe('resolveSelection', () => {
  it('pulls in skills a context depends on', () => {
    const resolved = resolveSelection(registry, { skills: [], contexts: ['frontend-developer'] });
    assert.deepEqual(
      resolved.skills.map((skill) => skill.meta.id),
      ['coach'],
    );
  });

  it('does not install a skill twice when it is both picked and required', () => {
    const resolved = resolveSelection(registry, {
      skills: ['coach'],
      contexts: ['frontend-developer'],
    });
    assert.equal(resolved.skills.length, 1);
  });

  it('rejects unknown ids with an actionable message', () => {
    assert.throws(
      () => resolveSelection(registry, { skills: ['nope'], contexts: [] }),
      /Unknown skill "nope"/,
    );
    assert.throws(
      () => resolveSelection(registry, { skills: [], contexts: ['nope'] }),
      /Unknown context "nope"/,
    );
  });

  it('returns nothing for an empty selection', () => {
    const resolved = resolveSelection(registry, { skills: [], contexts: [] });
    assert.equal(resolved.skills.length, 0);
    assert.equal(resolved.contexts.length, 0);
  });
});
