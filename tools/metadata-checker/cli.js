#!/usr/bin/env node
// Command line interface for the metadata checker.

import { parseArgs } from 'node:util';
import { checkPage, DEFAULTS } from './index.js';

const HELP = `Usage: metadata-checker <url-or-file> [more...] [options]

Checks title, meta description, canonical, robots, Open Graph, h1, hreflang,
image alt coverage and JSON-LD for one or more pages.

Options:
  --url <url>               Page URL to assume for a local file (enables canonical checks)
  --expect-canonical <url>  Canonical URL the page should declare
  --json                    Print a JSON report instead of text
  --strict                  Exit with code 1 on warnings as well as errors
  --title-max <n>           Maximum title length in characters (default ${DEFAULTS.titleMax})
  --description-max <n>     Maximum description length (default ${DEFAULTS.descriptionMax})
  --timeout <ms>            Network timeout in milliseconds (default 20000)
  -h, --help                Show this help

Exit codes: 0 no errors, 1 errors found (or warnings with --strict), 2 usage or load failure.`;

function fail(message) {
  console.error(message);
  process.exit(2);
}

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      url: { type: 'string' },
      'expect-canonical': { type: 'string' },
      json: { type: 'boolean', default: false },
      strict: { type: 'boolean', default: false },
      'title-max': { type: 'string' },
      'description-max': { type: 'string' },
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
if (positionals.length === 0) fail(HELP);

function numberOption(name) {
  if (values[name] === undefined) return undefined;
  const n = Number(values[name]);
  if (!Number.isFinite(n) || n <= 0) fail(`--${name} must be a positive number`);
  return n;
}

const options = {
  url: values.url,
  expectCanonical: values['expect-canonical'],
  titleMax: numberOption('title-max'),
  descriptionMax: numberOption('description-max'),
  timeout: numberOption('timeout') ?? 20000,
};
for (const key of Object.keys(options)) if (options[key] === undefined) delete options[key];

function show(value) {
  return value === null || value === undefined || value === '' ? '(none)' : value;
}

function printText(r) {
  const lines = [];
  lines.push(`Metadata report: ${r.input}`);
  if (r.fetch) lines.push(`  HTTP status:      ${r.fetch.status}${r.fetch.redirected ? ` (final URL ${r.fetch.finalUrl})` : ''}`);
  lines.push(`  Title (${r.title.length}):       ${show(r.title.value)}`);
  lines.push(`  Description (${r.description.length}): ${show(r.description.value)}`);
  lines.push(`  Canonical:        ${show(r.canonical.resolved || r.canonical.href)}${r.canonical.matchesUrl === false ? '  [mismatch]' : ''}`);
  const robotsMeta = r.robots.meta.map((m) => `${m.name}="${m.content}"`).join('; ');
  lines.push(`  Robots meta:      ${show(robotsMeta)}`);
  if (r.robots.xRobotsTag) lines.push(`  X-Robots-Tag:     ${r.robots.xRobotsTag}`);
  lines.push(`  Indexable:        ${r.robots.noindex ? 'no (noindex)' : 'yes'}`);
  const og = Object.keys(r.openGraph);
  lines.push(`  Open Graph:       ${og.length ? og.join(', ') : '(none)'}`);
  lines.push(`  H1 (${r.h1.count}):           ${r.h1.values.map((v) => `"${v}"`).join(' | ') || '(none)'}`);
  lines.push(`  hreflang:         ${r.hreflang.length ? r.hreflang.map((h) => h.hreflang).join(', ') : '(none)'}`);
  const im = r.images;
  lines.push(`  Images:           ${im.total} total, ${im.withAlt} with alt text, ${im.emptyAlt} empty alt, ${im.missingAlt} missing alt (${im.coverage}% have an alt attribute)`);
  const ld = r.jsonLd.map((b) => (b.valid ? b.types.join(', ') || '(no types)' : 'INVALID'));
  lines.push(`  JSON-LD:          ${r.jsonLd.length} block(s)${ld.length ? `: ${ld.join(' / ')}` : ''}`);
  if (r.issues.length) {
    lines.push('  Issues:');
    for (const i of r.issues) lines.push(`    ${i.severity.toUpperCase().padEnd(7)} ${i.code}: ${i.message}`);
  }
  lines.push(`  Result: ${r.summary.errors} error(s), ${r.summary.warnings} warning(s), ${r.summary.info} notice(s)`);
  console.log(lines.join('\n'));
}

let exitCode = 0;
const reports = [];
for (const input of positionals) {
  try {
    const report = await checkPage(input, options);
    reports.push(report);
    if (report.summary.errors > 0 || (values.strict && report.summary.warnings > 0)) exitCode = Math.max(exitCode, 1);
    if (!values.json) {
      printText(report);
      if (positionals.length > 1) console.log('');
    }
  } catch (err) {
    exitCode = 2;
    const message = err.cause ? `${err.message} (${err.cause.code || err.cause.message})` : err.message;
    reports.push({ input, failed: true, error: message });
    if (!values.json) console.error(`Could not load ${input}: ${message}`);
  }
}

if (values.json) console.log(JSON.stringify(reports.length === 1 ? reports[0] : reports, null, 2));
process.exitCode = exitCode;
