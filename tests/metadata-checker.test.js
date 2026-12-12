import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { analyzeHtml, checkPage, parseRobotsDirectives } from '../tools/metadata-checker/index.js';
import { decodeEntities } from '../tools/metadata-checker/html.js';
import { startFixtureServer } from './helpers/server.js';

const fixture = (name) => fileURLToPath(new URL(`./fixtures/html/${name}`, import.meta.url));
const CLI = fileURLToPath(new URL('../tools/metadata-checker/cli.js', import.meta.url));
const codes = (report, severity) => report.issues.filter((i) => !severity || i.severity === severity).map((i) => i.code);

describe('metadata checker: valid page', () => {
  const html = readFileSync(fixture('good-page.html'), 'utf8');
  const report = analyzeHtml(html, { url: 'https://www.example.com/houses-for-sale-in-dha-lahore' });

  test('reads title and description', () => {
    assert.equal(report.title.value, 'Houses for Sale in DHA Lahore | Example Property Portal');
    assert.equal(report.title.count, 1, 'the <title> inside inline SVG must be ignored');
    assert.match(report.description.value, /^Browse 1,240 houses/);
  });

  test('canonical matches the page URL', () => {
    assert.equal(report.canonical.resolved, 'https://www.example.com/houses-for-sale-in-dha-lahore');
    assert.equal(report.canonical.matchesUrl, true);
  });

  test('robots, Open Graph, h1, hreflang and images', () => {
    assert.equal(report.robots.noindex, false);
    assert.equal(report.openGraph['og:image'], 'https://www.example.com/images/og/dha-lahore.jpg');
    assert.equal(report.h1.count, 1, 'a commented-out h1 must be ignored');
    assert.deepEqual(report.hreflang.map((h) => h.hreflang), ['en-PK', 'ur-PK', 'x-default']);
    assert.deepEqual(
      { total: report.images.total, withAlt: report.images.withAlt, emptyAlt: report.images.emptyAlt, missingAlt: report.images.missingAlt },
      { total: 3, withAlt: 2, emptyAlt: 1, missingAlt: 0 },
    );
    assert.equal(report.images.coverage, 100);
  });

  test('parses JSON-LD blocks including @graph', () => {
    assert.equal(report.jsonLd.length, 2);
    assert.ok(report.jsonLd.every((b) => b.valid));
    assert.deepEqual(report.jsonLd[0].types, ['BreadcrumbList', 'ListItem']);
    assert.deepEqual(report.jsonLd[1].types, ['Organization', 'CollectionPage']);
  });

  test('has no errors or warnings', () => {
    assert.deepEqual(codes(report, 'error'), []);
    assert.deepEqual(codes(report, 'warning'), []);
  });
});

describe('metadata checker: broken page', () => {
  const html = readFileSync(fixture('bad-page.html'), 'utf8');
  const report = analyzeHtml(html, { url: 'https://www.example.com/houses-for-sale-in-lahore' });
  const errors = codes(report, 'error');
  const warnings = codes(report, 'warning');

  test('flags duplicate title and missing description as errors', () => {
    assert.ok(errors.includes('title-duplicate'));
    assert.ok(errors.includes('description-missing'));
  });

  test('flags duplicate canonicals and a canonical mismatch', () => {
    assert.ok(errors.includes('canonical-duplicate'));
    assert.ok(warnings.includes('canonical-mismatch'));
    assert.equal(report.canonical.matchesUrl, false);
  });

  test('flags noindex, multiple h1 and short title', () => {
    assert.equal(report.robots.noindex, true);
    assert.ok(warnings.includes('noindex'));
    assert.ok(warnings.includes('h1-multiple'));
    assert.ok(warnings.includes('title-too-short'));
  });

  test('flags missing alt attributes', () => {
    assert.equal(report.images.missingAlt, 2);
    assert.ok(warnings.includes('img-alt-missing'));
    assert.equal(report.images.coverage, 33.3);
  });

  test('flags invalid hreflang code and relative hreflang URL', () => {
    assert.ok(warnings.includes('hreflang-invalid-code'));
    assert.ok(warnings.includes('hreflang-relative'));
  });

  test('flags invalid JSON, missing @context and breadcrumb problems', () => {
    assert.ok(errors.includes('jsonld-invalid-json'));
    assert.ok(errors.includes('jsonld-missing-context'));
    assert.ok(errors.includes('jsonld-breadcrumb-name'));
    assert.ok(warnings.includes('jsonld-breadcrumb-position'));
    assert.equal(report.jsonLd[0].valid, false);
  });

  test('flags missing Open Graph tags', () => {
    assert.ok(warnings.includes('og-missing'));
  });
});

describe('metadata checker: helpers', () => {
  test('robots directive parsing ignores max-image-preview:none', () => {
    assert.deepEqual(parseRobotsDirectives('index, follow, max-image-preview:none'), ['index', 'follow', 'max-image-preview:none']);
    assert.deepEqual(parseRobotsDirectives('googlebot: noindex'), ['noindex']);
  });

  test('length limits are configurable', () => {
    const html = '<html lang="en"><title>Short but fine title here</title><meta name="description" content="x"></html>';
    const report = analyzeHtml(html, { titleMax: 10 });
    assert.ok(codes(report).includes('title-too-long'));
  });

  test('expectCanonical overrides the page URL', () => {
    const html = '<title>Plots for sale in Islamabad</title><link rel="canonical" href="https://www.example.com/a">';
    const report = analyzeHtml(html, { url: 'https://www.example.com/a?sort=price', expectCanonical: 'https://www.example.com/a' });
    assert.equal(report.canonical.matchesUrl, true);
  });

  test('relative canonical resolves against <base href>', () => {
    const html = '<base href="https://www.example.com/lahore/"><link rel="canonical" href="houses">';
    const report = analyzeHtml(html, { url: 'https://www.example.com/lahore/houses' });
    assert.equal(report.canonical.resolved, 'https://www.example.com/lahore/houses');
    assert.ok(codes(report).includes('canonical-relative'));
  });

  test('decodes HTML entities', () => {
    assert.equal(decodeEntities('Buy &amp; Sell &#8212; &#x41;&quot;'), 'Buy & Sell — A"');
  });
});

describe('metadata checker: HTTP (local server)', () => {
  let server;
  before(async () => { server = await startFixtureServer(); });
  after(async () => { await server.close(); });

  test('fetches a page and uses the final URL', async () => {
    const report = await checkPage(`${server.base}/old-page`);
    assert.equal(report.fetch.status, 200);
    assert.equal(report.fetch.finalUrl, `${server.base}/page-ok`);
    assert.equal(report.canonical.matchesUrl, true);
    assert.ok(codes(report, 'info').includes('redirected'));
  });

  test('reads the X-Robots-Tag header', async () => {
    const report = await checkPage(`${server.base}/noindex-header`);
    assert.equal(report.robots.noindex, true);
    assert.ok(codes(report, 'warning').includes('noindex-header'));
  });

  test('reports HTTP errors', async () => {
    const report = await checkPage(`${server.base}/does-not-exist`);
    assert.ok(codes(report, 'error').includes('http-status'));
  });
});

describe('metadata checker: CLI', () => {
  test('exit code 0 and JSON output for a valid page', () => {
    const r = spawnSync(process.execPath, [CLI, fixture('good-page.html'), '--url', 'https://www.example.com/houses-for-sale-in-dha-lahore', '--json'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const json = JSON.parse(r.stdout);
    assert.equal(json.summary.errors, 0);
    assert.equal(json.canonical.matchesUrl, true);
  });

  test('exit code 1 for a page with errors', () => {
    const r = spawnSync(process.execPath, [CLI, fixture('bad-page.html')], { encoding: 'utf8' });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /ERROR\s+title-duplicate/);
  });

  test('--strict fails on warnings', () => {
    const r = spawnSync(process.execPath, [CLI, fixture('good-page.html'), '--strict', '--url', 'https://www.example.com/other'], { encoding: 'utf8' });
    assert.equal(r.status, 1, 'canonical mismatch is a warning, so --strict should fail');
  });

  test('exit code 2 for a missing file and for no arguments', () => {
    assert.equal(spawnSync(process.execPath, [CLI, fixture('nope.html')], { encoding: 'utf8' }).status, 2);
    assert.equal(spawnSync(process.execPath, [CLI], { encoding: 'utf8' }).status, 2);
  });
});
