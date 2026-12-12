import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { validateSitemap, validateSitemapContent, parseW3cDate, LIMITS } from '../tools/sitemap-validator/index.js';
import { parseXml, XmlError } from '../tools/sitemap-validator/xml.js';
import { startFixtureServer } from './helpers/server.js';

const fixture = (name) => fileURLToPath(new URL(`./fixtures/sitemaps/${name}`, import.meta.url));
const read = (name) => readFileSync(fixture(name));
const CLI = fileURLToPath(new URL('../tools/sitemap-validator/cli.js', import.meta.url));
const NOW = '2026-12-11T00:00:00Z';
const codes = (report, severity) => report.issues.filter((i) => !severity || i.severity === severity).map((i) => i.code);

function urlset(count, host = 'https://www.example.com') {
  const parts = ['<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
  for (let i = 0; i < count; i++) parts.push(`<url><loc>${host}/listing-${i}</loc></url>`);
  parts.push('</urlset>');
  return parts.join('\n');
}

describe('XML parser', () => {
  test('parses elements, attributes, entities and CDATA', () => {
    const root = parseXml('<?xml version="1.0"?><a x="1" y=\'2\'><b>&amp;&#65;&#x42;</b><c><![CDATA[<raw>]]></c><d/></a>');
    assert.equal(root.name, 'a');
    assert.deepEqual(root.attrs, { x: '1', y: '2' });
    assert.equal(root.children[0].text, '&AB');
    assert.equal(root.children[1].text, '<raw>');
    assert.equal(root.children[2].name, 'd');
  });

  const bad = {
    'mismatched tags': '<a><b></a></b>',
    'unclosed element': '<a><b></b>',
    'two roots': '<a/><b/>',
    'unescaped ampersand': '<a>x & y</a>',
    'undefined entity': '<a>&nbsp;</a>',
    'unquoted attribute': '<a x=1/>',
    'duplicate attribute': '<a x="1" x="2"/>',
    'late XML declaration': ' <?xml version="1.0"?><a/>',
    'text after root': '<a/>junk',
    'empty document': '   ',
  };
  for (const [name, xml] of Object.entries(bad)) {
    test(`rejects ${name}`, () => assert.throws(() => parseXml(xml), XmlError));
  }

  test('reports line and column', () => {
    try {
      parseXml('<a>\n  <b>\n</a>');
      assert.fail('should throw');
    } catch (err) {
      assert.equal(err.line, 3);
    }
  });
});

describe('W3C Datetime (lastmod)', () => {
  for (const ok of ['2026', '2026-12', '2026-12-01', '2026-12-01T09:30Z', '2026-12-01T09:30:00+05:00', '2026-12-01T09:30:00.123-03:00', '2024-02-29']) {
    test(`accepts ${ok}`, () => assert.ok(parseW3cDate(ok)));
  }
  for (const bad of ['01/12/2026', '2026-13-01', '2026-02-30', '2025-02-29', '2026-12-01T09:30:00', '2026-12-01 09:30:00Z', '2026-12-01T25:00Z', 'yesterday', '']) {
    test(`rejects "${bad}"`, () => assert.equal(parseW3cDate(bad), null));
  }
});

describe('sitemap validator: valid files', () => {
  test('valid urlset has no errors or warnings', () => {
    const r = validateSitemapContent(read('valid-urlset.xml'), { now: NOW });
    assert.equal(r.type, 'urlset');
    assert.equal(r.urlCount, 4);
    assert.deepEqual(codes(r, 'error'), []);
    assert.deepEqual(codes(r, 'warning'), []);
    assert.ok(r.urls.includes('https://www.example.com/houses-for-sale-in-dha-lahore?page=2&sort=new'));
    assert.ok(r.urls.includes('https://www.example.com/plots-for-sale-in-bahria-town-lahore'));
  });

  test('valid sitemap index lists child sitemaps', () => {
    const r = validateSitemapContent(read('valid-index.xml'), { now: NOW, expectedHost: 'www.example.com' });
    assert.equal(r.type, 'sitemapindex');
    assert.equal(r.sitemapCount, 3);
    assert.equal(r.sitemaps[2], 'https://www.example.com/sitemap-karachi.xml.gz');
    assert.deepEqual(codes(r, 'error'), []);
  });

  test('gzip-compressed sitemap is decompressed and validated', () => {
    const r = validateSitemapContent(gzipSync(read('valid-urlset.xml')), { now: NOW });
    assert.equal(r.gzipped, true);
    assert.equal(r.urlCount, 4);
    assert.deepEqual(codes(r, 'error'), []);
  });
});

describe('sitemap validator: invalid files', () => {
  test('malformed XML', () => {
    const r = validateSitemapContent(read('malformed.xml'));
    assert.deepEqual(codes(r, 'error'), ['xml-malformed']);
    assert.match(r.issues[0].message, /line 7/);
  });

  test('unescaped ampersand in <loc>', () => {
    const r = validateSitemapContent(read('unescaped-ampersand.xml'));
    assert.deepEqual(codes(r, 'error'), ['xml-malformed']);
    assert.match(r.issues[0].message, /&amp;/);
  });

  test('wrong and missing namespace', () => {
    assert.ok(codes(validateSitemapContent(read('wrong-namespace.xml')), 'error').includes('namespace-invalid'));
    assert.ok(codes(validateSitemapContent(read('missing-namespace.xml')), 'error').includes('namespace-missing'));
  });

  test('wrong root element', () => {
    assert.deepEqual(codes(validateSitemapContent(read('wrong-root.xml')), 'error'), ['root-element']);
  });

  test('entry-level problems', () => {
    const r = validateSitemapContent(read('invalid-entries.xml'), { now: NOW, expectedHost: 'www.example.com', expectedProtocol: 'https:' });
    const errors = codes(r, 'error');
    const warnings = codes(r, 'warning');
    assert.ok(errors.includes('loc-not-absolute'), 'relative URL');
    assert.ok(errors.includes('loc-other-host'), 'other host');
    assert.equal(errors.filter((c) => c === 'lastmod-invalid').length, 3, 'three invalid lastmod values');
    assert.ok(errors.includes('changefreq-invalid'));
    assert.ok(errors.includes('priority-invalid'));
    assert.ok(errors.includes('loc-missing'));
    assert.ok(warnings.includes('duplicate-url'));
    assert.ok(warnings.includes('lastmod-future'));
    assert.ok(warnings.includes('loc-protocol-mismatch'));
  });

  test('more than 50,000 URLs is an error', () => {
    const r = validateSitemapContent(urlset(LIMITS.maxUrls + 1));
    assert.ok(codes(r, 'error').includes('too-many-urls'));
    const ok = validateSitemapContent(urlset(LIMITS.maxUrls));
    assert.ok(!codes(ok, 'error').includes('too-many-urls'));
  });

  test('size limit is enforced on uncompressed bytes', () => {
    const xml = urlset(50);
    const r = validateSitemapContent(xml, { limits: { maxBytes: 1000 } });
    assert.ok(codes(r, 'error').includes('too-large'));
    const gz = validateSitemapContent(gzipSync(Buffer.from(xml)), { limits: { maxBytes: 1000 } });
    assert.ok(codes(gz, 'error').includes('too-large'));
    assert.equal(LIMITS.maxBytes, 52428800);
  });

  test('the host is inferred from the first <loc> for local files', () => {
    const xml = urlset(1).replace('</urlset>', '<url><loc>https://example.org/x</loc></url></urlset>');
    const r = validateSitemapContent(xml);
    assert.ok(codes(r, 'info').includes('host-inferred'));
    assert.ok(codes(r, 'error').includes('loc-other-host'));
  });
});

describe('sitemap validator: HTTP (local server)', () => {
  let server;
  before(async () => { server = await startFixtureServer(); });
  after(async () => { await server.close(); });

  test('validates an index without following', async () => {
    const r = await validateSitemap(`${server.base}/sitemap-index.xml`);
    assert.equal(r.sitemaps.length, 1);
    assert.equal(r.sitemaps[0].sitemapCount, 4);
    assert.equal(r.totals.errors, 0);
  });

  test('--follow validates children, flags nested indexes, 404s and cross-sitemap duplicates', async () => {
    const r = await validateSitemap(`${server.base}/sitemap-index.xml`, { follow: true });
    assert.equal(r.sitemaps.length, 5);
    const bySource = Object.fromEntries(r.sitemaps.map((s) => [s.source.replace(server.base, ''), s]));
    assert.equal(bySource['/sitemap-a.xml'].urlCount, 3);
    assert.ok(codes(bySource['/nested-index.xml'], 'error').includes('nested-index'));
    assert.ok(codes(bySource['/missing-sitemap.xml'], 'error').includes('http-status'));
    assert.ok(r.issues.some((i) => i.code === 'duplicate-across-sitemaps'));
    assert.equal(r.totals.urls, 5);
  });

  test('--check-urls reports redirects and errors and falls back to GET on 405', async () => {
    const r = await validateSitemap(`${server.base}/sitemap-index.xml`, { follow: true, checkUrls: 10 });
    const status = Object.fromEntries(r.urlChecks.map((c) => [c.url.replace(server.base, ''), c.status]));
    assert.equal(status['/page-ok'], 200);
    assert.equal(status['/page-redirect'], 301);
    assert.equal(status['/page-missing'], 404);
    assert.equal(status['/page-head-not-allowed'], 200);
    assert.ok(r.issues.some((i) => i.code === 'url-redirect'));
    assert.ok(r.issues.some((i) => i.code === 'url-status'));
  });

  test('--check-urls samples at most N URLs', async () => {
    const r = await validateSitemap(`${server.base}/sitemap-a.xml`, { checkUrls: 2 });
    assert.equal(r.urlChecks.length, 2);
  });

  test('unreachable source is reported, not thrown', async () => {
    const r = await validateSitemap('http://127.0.0.1:1/sitemap.xml', { timeout: 3000 });
    assert.ok(codes(r.sitemaps[0], 'error').includes('fetch-failed'));
  });
});

describe('sitemap validator: CLI', () => {
  test('exit 0 for a valid sitemap, with JSON output', () => {
    const r = spawnSync(process.execPath, [CLI, fixture('valid-urlset.xml'), '--json'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const json = JSON.parse(r.stdout);
    assert.equal(json.totals.urls, 4);
    assert.equal(json.totals.errors, 0);
  });

  test('exit 1 for an invalid sitemap', () => {
    const r = spawnSync(process.execPath, [CLI, fixture('invalid-entries.xml'), '--host', 'www.example.com'], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /ERROR\s+lastmod-invalid/);
  });

  test('exit 2 for bad usage', () => {
    assert.equal(spawnSync(process.execPath, [CLI], { encoding: 'utf8' }).status, 2);
    assert.equal(spawnSync(process.execPath, [CLI, fixture('valid-urlset.xml'), '--check-urls', 'abc'], { encoding: 'utf8' }).status, 2);
  });
});
