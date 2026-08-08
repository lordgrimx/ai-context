import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { renderIndexHtml } from '../src/core/docs-html.ts';
import { parseFrontmatter, scanDocs, searchText } from '../src/core/docs-index.ts';

describe('parseFrontmatter', () => {
  const valid = ['---', 'title: installer', 'kind: functions', 'source: src/core/installer.ts', '---', '', '# body'].join('\n');

  it('reads the flat key: value block', () => {
    const parsed = parseFrontmatter(valid);
    assert.ok('fields' in parsed);
    assert.equal(parsed.fields.title, 'installer');
    assert.equal(parsed.fields.source, 'src/core/installer.ts');
  });

  it('accepts CRLF, so a Windows checkout is not rejected', () => {
    const parsed = parseFrontmatter(valid.replace(/\n/g, '\r\n'));
    assert.ok('fields' in parsed);
    assert.equal(parsed.fields.kind, 'functions');
  });

  it('rejects a page with no frontmatter', () => {
    const parsed = parseFrontmatter('# just a heading\n');
    assert.ok('reason' in parsed && /missing frontmatter/.test(parsed.reason));
  });

  it('rejects an unclosed block', () => {
    assert.ok('reason' in parseFrontmatter('---\ntitle: x\n'));
  });

  it('names the missing required field', () => {
    const parsed = parseFrontmatter('---\ntitle: x\nkind: usage\n---\n');
    assert.ok('reason' in parsed && /missing "source"/.test(parsed.reason));
  });

  it('rejects an unknown kind', () => {
    const parsed = parseFrontmatter('---\ntitle: x\nkind: tutorial\nsource: a.ts\n---\n');
    assert.ok('reason' in parsed && /kind must be one of/.test(parsed.reason));
  });
});

describe('searchText', () => {
  it('drops frontmatter so field values do not pollute results', () => {
    const text = searchText('---\ntitle: alpha\nkind: usage\nsource: a.ts\n---\nbravo charlie\n');
    assert.ok(!text.includes('kind'));
    assert.ok(text.includes('bravo charlie'));
  });

  it('strips markdown so a formatted term is still findable', () => {
    const text = searchText('---\ntitle: t\nkind: usage\nsource: a.ts\n---\nCall `applyPlan` and [upsertBlock](x.md).');
    assert.ok(text.includes('applyplan'), 'backticked term is searchable');
    assert.ok(text.includes('upsertblock'), 'link text is searchable');
    assert.ok(!text.includes('x.md'), 'link target is not indexed');
  });

  it('keeps code block contents', () => {
    const text = searchText('---\ntitle: t\nkind: usage\nsource: a.ts\n---\n```ts\nconst LASTEXITCODE = 1;\n```\n');
    assert.ok(text.includes('lastexitcode'));
  });
});

describe('scanDocs', () => {
  let root: string;

  beforeEach(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), 'aictx-docs-'));
    await fs.mkdir(path.join(root, 'src', 'core'), { recursive: true });
    await fs.writeFile(path.join(root, 'src', 'core', 'a.ts'), 'export const a = 1;\n');
    await fs.writeFile(path.join(root, 'src', 'core', 'b.ts'), 'export const b = 2;\n');
  });
  afterEach(async () => {
    await fs.rm(root, { recursive: true, force: true });
  });

  async function writeDoc(relative: string, fields: Record<string, string>, body = 'text'): Promise<void> {
    const front = Object.entries(fields).map(([k, v]) => `${k}: ${v}`).join('\n');
    const target = path.join(root, 'docs-sync', ...relative.split('/'));
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, `---\n${front}\n---\n\n${body}\n`);
  }

  it('reports an empty docs folder as fully undocumented', async () => {
    const report = await scanDocs(root);
    assert.equal(report.entries.length, 0);
    assert.deepEqual(report.undocumented, ['src/core/a.ts', 'src/core/b.ts']);
  });

  it('flags a file that has only some of the three pages', async () => {
    await writeDoc('src/core/a.architecture.md', { title: 'a', kind: 'architecture', source: 'src/core/a.ts' });
    const report = await scanDocs(root);
    assert.deepEqual(report.incomplete, [{ source: 'src/core/a.ts', missing: ['functions', 'usage'] }]);
    assert.deepEqual(report.undocumented, ['src/core/b.ts']);
  });

  it('reports nothing missing when all three pages exist', async () => {
    for (const kind of ['architecture', 'functions', 'usage']) {
      await writeDoc(`src/core/a.${kind}.md`, { title: 'a', kind, source: 'src/core/a.ts' });
      await writeDoc(`src/core/b.${kind}.md`, { title: 'b', kind, source: 'src/core/b.ts' });
    }
    const report = await scanDocs(root);
    assert.deepEqual(report.incomplete, []);
    assert.deepEqual(report.undocumented, []);
    assert.equal(report.entries.length, 6);
  });

  it('flags a page whose source file was deleted', async () => {
    await writeDoc('src/core/gone.architecture.md', { title: 'gone', kind: 'architecture', source: 'src/core/gone.ts' });
    const report = await scanDocs(root);
    assert.equal(report.orphans.length, 1);
    assert.equal(report.orphans[0]?.source, 'src/core/gone.ts');
    // A deleted source must not also be reported as "incomplete" — it should be deleted, not finished.
    assert.deepEqual(report.incomplete, []);
  });

  it('collects unparseable pages instead of throwing', async () => {
    await fs.mkdir(path.join(root, 'docs-sync'), { recursive: true });
    await fs.writeFile(path.join(root, 'docs-sync', 'broken.md'), '# no frontmatter\n');
    const report = await scanDocs(root);
    assert.equal(report.invalid.length, 1);
    assert.match(report.invalid[0]!.reason, /frontmatter/);
  });

  it('ignores declaration files', async () => {
    await fs.writeFile(path.join(root, 'src', 'core', 'types.d.ts'), 'export {};\n');
    const report = await scanDocs(root);
    assert.ok(!report.undocumented.includes('src/core/types.d.ts'));
  });
});

describe('renderIndexHtml', () => {
  const report = {
    entries: [
      {
        path: 'docs-sync/src/core/a.architecture.md',
        title: 'a',
        kind: 'architecture' as const,
        source: 'src/core/a.ts',
        summary: 'Does a thing.',
        related: ['src/core/b.ts'],
        text: 'some searchable body',
        sourceExists: true,
      },
    ],
    orphans: [],
    undocumented: ['src/core/b.ts'],
    incomplete: [{ source: 'src/core/a.ts', missing: ['functions' as const, 'usage' as const] }],
    invalid: [],
  };

  it('is deterministic, so staleness can be detected by comparison', () => {
    const once = renderIndexHtml(report, { projectName: 'demo' });
    const twice = renderIndexHtml(report, { projectName: 'demo' });
    assert.equal(once, twice);
    assert.ok(!/\d{4}-\d{2}-\d{2}T/.test(once), 'no timestamp — it would make every run stale');
  });

  it('embeds the search text rather than fetching it', () => {
    const html = renderIndexHtml(report, { projectName: 'demo' });
    assert.ok(html.includes('some searchable body'));
    assert.ok(!html.includes('fetch('), 'file:// pages cannot fetch');
  });

  it('surfaces coverage gaps in the page itself', () => {
    const html = renderIndexHtml(report, { projectName: 'demo' });
    assert.match(html, /Source files with no documentation \(1\)/);
    assert.match(html, /missing functions, usage/);
  });

  it('escapes untrusted text', () => {
    const html = renderIndexHtml(
      { ...report, undocumented: ['src/<script>alert(1)</script>.ts'] },
      { projectName: 'demo' },
    );
    assert.ok(!html.includes('<script>alert(1)</script>'));
    assert.ok(html.includes('&lt;script&gt;'));
  });
});
