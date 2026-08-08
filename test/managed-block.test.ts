import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BLOCK_END,
  BLOCK_START,
  extractBlock,
  removeBlock,
  upsertBlock,
} from '../src/utils/managed-block.ts';

describe('managed block', () => {
  it('creates a block in an empty or missing file', () => {
    assert.equal(upsertBlock(null, 'body'), `${BLOCK_START}\nbody\n${BLOCK_END}\n`);
    assert.equal(upsertBlock('   \n', 'body'), `${BLOCK_START}\nbody\n${BLOCK_END}\n`);
  });

  it('appends to a file that has hand-written content, preserving it', () => {
    const result = upsertBlock('# Notes\n\nkeep me\n', 'body');
    assert.match(result, /^# Notes\n\nkeep me\n\n/);
    assert.equal(extractBlock(result), 'body');
  });

  it('replaces an existing block instead of adding a second one', () => {
    const once = upsertBlock('# Notes\n', 'first');
    const twice = upsertBlock(once, 'second');
    assert.equal(extractBlock(twice), 'second');
    assert.equal(twice.split(BLOCK_START).length - 1, 1, 'exactly one block');
    assert.match(twice, /^# Notes\n/);
  });

  it('is stable across repeated writes of the same body', () => {
    const once = upsertBlock('# Notes\n', 'body');
    assert.equal(upsertBlock(once, 'body'), once);
  });

  it('returns null for a file with no block', () => {
    assert.equal(extractBlock('# Notes\n'), null);
  });

  it('removes the block and keeps surrounding content', () => {
    const withBlock = upsertBlock('# Notes\n\nkeep me\n', 'body');
    assert.equal(removeBlock(withBlock), '# Notes\n\nkeep me\n');
  });

  it('signals deletion when the block was the whole file', () => {
    assert.equal(removeBlock(upsertBlock(null, 'body')), null);
  });

  it('handles a multi-line body containing markdown', () => {
    const body = '## Title\n\n- one\n- two\n\n```\ncode\n```';
    const file = upsertBlock('intro\n', body);
    assert.equal(extractBlock(file), body);
  });
});
