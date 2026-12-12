#!/usr/bin/env node
// Command line interface for the sitemap validator.

import { parseArgs } from 'node:util';
import { validateSitemap } from './index.js';

const HELP = `Usage: sitemap-validator <url-or-file> [options]

Validates an XML sitemap or sitemap index: well-formed XML, the sitemaps.org namespace,
absolute same-host <loc> URLs, W3C <lastmod> dates, duplicates, and the 50,000 URL and
50 MB (uncompressed) limits. Gzip files (.xml.gz) are supported.

Options:
  --follow             For a sitemap index, also fetch and validate each child sitemap
  --max-children <n>   Follow at most n child sitemaps
  --check-urls <n>     Check the HTTP status of an evenly spaced sample of n URLs
  --host <host>        Host that every <loc> must use (default: the sitemap's own host,
                       or the first <loc> host for local files)
  --json               Print a JSON report instead of text
  --strict             Exit with code 1 on warnings as well as errors
  --timeout <ms>       Network timeout in milliseconds (default 20000)
  -h, --help           Show this help

Exit codes: 0 no errors, 1 errors found (or warnings with --strict), 2 usage failure.`;

function fail(message) {
  console.error(message);
  process.exit(2);
}

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      follow: { type: 'boolean', default: false },
      'max-children': { type: 'string' },
      'check-urls': { type: 'string' },
      host: { type: 'string' },
      json: { type: 'boolean', default: false },
      strict: { type: 'boolean', default: false },
      timeout: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
} catch (err) {
  fail(`${err.message}\n\n${HELP}`);
}

const { values, positionals } = parsed;
if (values.help) {
  console.log(HELP);
  process.exit(0);
}
if (positionals.length !== 1) fail(HELP);

function intOption(name, min) {
  if (values[name] === undefined) return undefined;
  const n = Number(values[name]);
  if (!Number.isInteger(n) || n < min) fail(`--${name} must be an integer of at least ${min}`);
  return n;
}

const options = {
  follow: values.follow,
  maxChildren: intOption('max-children', 1),
  checkUrls: intOption('check-urls', 0) ?? 0,
  host: values.host,
  timeout: intOption('timeout', 1) ?? 20000,
};

const result = await validateSitemap(positionals[0], options);
const failed = result.totals.errors > 0 || (values.strict && result.totals.warnings > 0);

if (values.json) {
  const slim = {
    ...result,
    sitemaps: result.sitemaps.map(({ urls, ...rest }) => ({ ...rest, urls: undefined })),
  };
  console.log(JSON.stringify(slim, null, 2));
} else {
  const lines = [];
  for (const s of result.sitemaps) {
    const kind = s.type === 'sitemapindex' ? 'sitemap index' : s.type === 'urlset' ? 'sitemap' : 'unreadable';
    const size = s.bytes ? `${(s.bytes / 1024).toFixed(1)} KB${s.gzipped ? ' uncompressed' : ''}` : '';
    const count = s.type === 'sitemapindex' ? `${s.sitemapCount} sitemaps` : `${s.urlCount} URLs`;
    const status = s.fetch ? `HTTP ${s.fetch.status}, ` : '';
    lines.push(`${s.source}`);
    lines.push(`  ${kind}: ${status}${s.type ? count : ''}${size ? `, ${size}` : ''}; ${s.counts.error} error(s), ${s.counts.warning} warning(s)`);
    for (const i of s.issues) lines.push(`    ${i.severity.toUpperCase().padEnd(7)} ${i.code}: ${i.message}`);
    for (const [code, n] of Object.entries(s.hiddenIssues || {})) lines.push(`    ...and ${n} more ${code} issue(s)`);
  }
  if (result.urlChecks.length) {
    lines.push(`URL status sample (${result.urlChecks.length}):`);
    for (const c of result.urlChecks) lines.push(`  ${c.status ?? 'ERR'}  ${c.url}${c.location ? ` -> ${c.location}` : ''}`);
  }
  if (result.issues.length) {
    lines.push('Cross-sitemap and URL check issues:');
    for (const i of result.issues) lines.push(`  ${i.severity.toUpperCase().padEnd(7)} ${i.code}: ${i.message}`);
  }
  const t = result.totals;
  lines.push(`Result: ${t.sitemaps} file(s), ${t.urls} URL(s); ${t.errors} error(s), ${t.warnings} warning(s), ${t.info} notice(s)`);
  console.log(lines.join('\n'));
}

process.exitCode = failed ? 1 : 0;
