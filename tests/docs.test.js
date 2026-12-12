// Repository hygiene: required files exist, relative Markdown links (and #anchors) resolve,
// ```js code blocks are syntactically valid, and the docs contain no placeholders.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

const REQUIRED = [
  'README.md', 'LICENSE', 'CONTRIBUTING.md', 'package.json', '.gitignore', 'docs/LICENSE',
  'docs/real-estate-seo-basics.md', 'docs/technical-seo.md', 'docs/local-seo.md',
  'docs/property-listing-seo.md', 'docs/programmatic-seo.md', 'docs/internal-linking.md',
  'docs/image-seo.md', 'docs/seo-audit-checklist.md',
  'schema/organization-schema.json', 'schema/website-schema.json', 'schema/breadcrumb-schema.json',
  'schema/property-schema-examples.json',
  'examples/city-location-page.md', 'examples/property-detail-page.md', 'examples/seo-friendly-urls.md',
  'tools/metadata-checker/README.md', 'tools/metadata-checker/cli.js', 'tools/metadata-checker/index.js',
  'tools/sitemap-validator/README.md', 'tools/sitemap-validator/cli.js', 'tools/sitemap-validator/index.js',
];

function markdownFiles(dir = ROOT, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) markdownFiles(full, out);
    else if (name.endsWith('.md')) out.push(full);
  }
  return out;
}

/** GitHub-style heading anchor. */
function slugify(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

function anchorsOf(file) {
  const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
  return new Set([...text.matchAll(/^#{1,6}\s+(.+)$/gm)].map((m) => slugify(m[1])));
}

const files = markdownFiles();
const rel = (f) => path.relative(ROOT, f).replaceAll('\\', '/');

describe('repository structure', () => {
  for (const f of REQUIRED) {
    test(`${f} exists`, () => assert.ok(existsSync(path.join(ROOT, f))));
  }

  test('package.json is valid and declares the test script', () => {
    const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    assert.equal(pkg.license, 'MIT');
    assert.match(pkg.scripts.test, /node --test/);
  });
});

describe('Markdown links', () => {
  for (const file of files) {
    test(`relative links resolve in ${rel(file)}`, () => {
      const text = readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
      const broken = [];
      for (const m of text.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
        const target = m[1];
        if (/^(https?:|mailto:)/i.test(target)) continue;
        const [p, anchor] = target.split('#');
        const resolved = p ? path.resolve(path.dirname(file), p) : file;
        if (!existsSync(resolved)) {
          broken.push(`${target} (missing file)`);
          continue;
        }
        if (anchor && resolved.endsWith('.md') && !anchorsOf(resolved).has(anchor)) {
          broken.push(`${target} (missing anchor)`);
        }
      }
      assert.deepEqual(broken, []);
    });
  }
});

describe('documentation quality', () => {
  for (const file of files) {
    test(`no placeholders or emojis in ${rel(file)}`, () => {
      const text = readFileSync(file, 'utf8');
      assert.doesNotMatch(text, /\b(TODO|TBD|FIXME|lorem ipsum)\b/i);
      assert.doesNotMatch(text, /\p{Extended_Pictographic}/u);
    });
  }

  test('no ranking or indexing guarantees are made', () => {
    const promise = /\b(guaranteed (rankings?|indexing|results)|we guarantee|guarantees? (first|top|#1))/i;
    const negated = /\b(not|no|never|without)\b/i; // "does not guarantee", "do not promise ..."
    for (const file of files) {
      for (const line of readFileSync(file, 'utf8').split('\n')) {
        if (promise.test(line) && !negated.test(line)) assert.fail(`${rel(file)}: ${line.trim()}`);
      }
    }
  });
});

describe('JavaScript code blocks', () => {
  const blocks = [];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    let n = 0;
    for (const m of text.matchAll(/```js\r?\n([\s\S]*?)```/g)) blocks.push({ name: `${rel(file)} js block ${++n}`, code: m[1] });
  }

  test('there are JavaScript examples to check', () => assert.ok(blocks.length > 0));

  const dir = mkdtempSync(path.join(tmpdir(), 'resk-'));
  for (const [i, block] of blocks.entries()) {
    test(`${block.name} has valid syntax`, () => {
      const file = path.join(dir, `block-${i}.mjs`);
      writeFileSync(file, block.code);
      const r = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      assert.equal(r.status, 0, r.stderr);
    });
  }
  test('cleanup', () => rmSync(dir, { recursive: true, force: true }));
});
