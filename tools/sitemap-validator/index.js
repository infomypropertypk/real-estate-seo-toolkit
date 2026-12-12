// Sitemap validator: checks XML sitemaps and sitemap index files against the sitemaps.org
// protocol and the limits search engines document (50,000 URLs and 50 MB uncompressed per file).

import { IssueCollector, USER_AGENT, loadSource, mapLimit, maybeGunzip } from '../shared/load-source.js';
import { parseXml, XmlError } from './xml.js';

export const SITEMAP_NS = 'http://www.sitemaps.org/schemas/sitemap/0.9';
export const LIMITS = Object.freeze({
  maxUrls: 50000,
  maxBytes: 50 * 1024 * 1024, // 52,428,800 bytes, uncompressed
  maxLocLength: 2048,
});

const CHANGEFREQ = new Set(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never']);
const W3C_DATETIME = /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-](\d{2}):(\d{2})))?)?)?$/;

/**
 * Parse a W3C Datetime value (https://www.w3.org/TR/NOTE-datetime) as used by <lastmod>.
 * Returns a Date for valid values and null otherwise.
 */
export function parseW3cDate(value) {
  const m = W3C_DATETIME.exec(String(value).trim());
  if (!m) return null;
  const [, y, mo = '01', d = '01', hh = '00', mi = '00', ss = '00', frac = '', tz, tzh, tzm] = m;
  const year = Number(y);
  const month = Number(mo);
  const day = Number(d);
  if (month < 1 || month > 12) return null;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (day < 1 || day > daysInMonth) return null;
  if (Number(hh) > 23 || Number(mi) > 59 || Number(ss) > 59) return null;
  if (tz && tz !== 'Z' && (Number(tzh) > 14 || Number(tzm) > 59)) return null;
  const iso = `${y}-${mo}-${d}T${hh}:${mi}:${ss}${frac ? `.${frac.slice(0, 3)}` : ''}${tz || 'Z'}`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

function localName(name) {
  return name.includes(':') ? null : name;
}

function childText(el, name) {
  const found = el.children.filter((c) => c.name === name);
  return { count: found.length, value: found[0]?.text ?? null };
}

/**
 * Validate one sitemap or sitemap index document.
 * @param {Buffer|string} content
 * @param {object} options sourceUrl, expectedHost, limits, now, maxIssuesPerCode
 */
export function validateSitemapContent(content, options = {}) {
  const limits = { ...LIMITS, ...(options.limits || {}) };
  const issues = new IssueCollector({ maxPerCode: options.maxIssuesPerCode ?? 50 });
  const now = options.now ? new Date(options.now) : new Date();
  const report = {
    source: options.sourceUrl || null,
    type: null,
    bytes: 0,
    gzipped: false,
    urlCount: 0,
    sitemapCount: 0,
    expectedHost: null,
    urls: [],
    sitemaps: [],
    issues: issues.items,
    hiddenIssues: {},
    counts: issues.counts,
  };
  const finish = () => {
    report.hiddenIssues = issues.hidden();
    return report;
  };

  let buffer = Buffer.isBuffer(content) ? content : Buffer.from(String(content), 'utf8');
  try {
    const unzipped = maybeGunzip(buffer, limits.maxBytes + 1);
    buffer = unzipped.body;
    report.gzipped = unzipped.gzipped;
  } catch (err) {
    if (err.code === 'ERR_BUFFER_TOO_LARGE' || err instanceof RangeError) {
      issues.error('too-large', `Uncompressed size is over the ${limits.maxBytes.toLocaleString('en-US')} byte limit`);
    } else {
      issues.error('gzip-invalid', `Could not decompress gzip data: ${err.message}`);
    }
    return finish();
  }
  report.bytes = buffer.length;
  if (buffer.length > limits.maxBytes) {
    issues.error('too-large', `Uncompressed size is ${buffer.length.toLocaleString('en-US')} bytes; the limit is ${limits.maxBytes.toLocaleString('en-US')} bytes (50 MB)`);
  }

  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    issues.error('encoding', 'The file is not valid UTF-8; sitemaps must be UTF-8 encoded');
    return finish();
  }

  let root;
  try {
    root = parseXml(text);
  } catch (err) {
    if (err instanceof XmlError) {
      issues.error('xml-malformed', `XML is not well-formed: ${err.message}`);
      return finish();
    }
    throw err;
  }

  if (root.name !== 'urlset' && root.name !== 'sitemapindex') {
    issues.error('root-element', `Root element is <${root.name}>; expected <urlset> or <sitemapindex>`);
    return finish();
  }
  report.type = root.name;
  const ns = root.attrs.xmlns;
  if (ns === undefined) {
    issues.error('namespace-missing', `<${root.name}> has no xmlns attribute; expected xmlns="${SITEMAP_NS}"`);
  } else if (ns !== SITEMAP_NS) {
    issues.error('namespace-invalid', `Namespace is "${ns}"; expected "${SITEMAP_NS}"`);
  }

  let expectedHost = options.expectedHost ? options.expectedHost.toLowerCase() : null;
  let expectedProtocol = null;
  if (!expectedHost && options.sourceUrl) {
    try {
      const u = new URL(options.sourceUrl);
      expectedHost = u.host.toLowerCase();
      expectedProtocol = u.protocol;
    } catch { /* ignore */ }
  }
  if (options.expectedProtocol) expectedProtocol = options.expectedProtocol;

  const isIndex = root.name === 'sitemapindex';
  const entryName = isIndex ? 'sitemap' : 'url';
  const seen = new Map();
  let entryIndex = 0;

  for (const child of root.children) {
    const name = localName(child.name);
    if (name === null) continue; // extension namespaces such as image:, xhtml:, news:, video:
    if (name !== entryName) {
      issues.warning('unknown-element', `Unexpected <${child.name}> inside <${root.name}>`);
      continue;
    }
    entryIndex += 1;
    const where = `${entryName} #${entryIndex}`;
    const loc = childText(child, 'loc');
    if (loc.count === 0) {
      issues.error('loc-missing', `${where} has no <loc>`);
      continue;
    }
    if (loc.count > 1) issues.error('loc-multiple', `${where} has ${loc.count} <loc> elements; exactly one is allowed`);

    const raw = loc.value;
    const value = raw.trim();
    if (value !== raw) issues.warning('loc-whitespace', `${where}: <loc> has leading or trailing whitespace`, { loc: value });
    if (!value) {
      issues.error('loc-empty', `${where}: <loc> is empty`);
      continue;
    }
    let url;
    try {
      url = new URL(value);
    } catch {
      issues.error('loc-not-absolute', `${where}: "${value}" is not an absolute URL`, { loc: value });
      continue;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      issues.error('loc-protocol', `${where}: "${value}" must use http or https`, { loc: value });
      continue;
    }
    if (value.length >= limits.maxLocLength) {
      issues.error('loc-too-long', `${where}: URL is ${value.length} characters; it must be under ${limits.maxLocLength}`, { loc: value });
    }
    if (/[\s<>"{}|\\^`]/.test(value) || /[^\x00-\x7F]/.test(value)) {
      issues.warning('loc-not-encoded', `${where}: URL contains characters that should be percent-encoded`, { loc: value });
    }
    if (url.hash) issues.warning('loc-fragment', `${where}: URL contains a #fragment, which search engines ignore`, { loc: value });

    if (!expectedHost) {
      expectedHost = url.host.toLowerCase();
      expectedProtocol = url.protocol;
      issues.info('host-inferred', `Host not given; using ${expectedHost} from the first <loc> for same-host checks`);
    }
    if (url.host.toLowerCase() !== expectedHost) {
      issues.error('loc-other-host', `${where}: ${value} is not on ${expectedHost}`, { loc: value });
    } else if (expectedProtocol && url.protocol !== expectedProtocol) {
      issues.warning('loc-protocol-mismatch', `${where}: ${value} uses ${url.protocol.slice(0, -1)} but the sitemap uses ${expectedProtocol.slice(0, -1)}`, { loc: value });
    }

    const key = url.href;
    if (seen.has(key)) {
      issues.warning('duplicate-url', `${where}: ${value} is a duplicate of ${entryName} #${seen.get(key)}`, { loc: value });
    } else {
      seen.set(key, entryIndex);
      (isIndex ? report.sitemaps : report.urls).push(value);
    }

    const lastmod = childText(child, 'lastmod');
    if (lastmod.count > 1) issues.warning('lastmod-multiple', `${where} has more than one <lastmod>`, { loc: value });
    if (lastmod.count) {
      const date = parseW3cDate(lastmod.value);
      if (!date) {
        issues.error('lastmod-invalid', `${where}: <lastmod> "${lastmod.value.trim()}" is not a valid W3C Datetime (for example 2026-12-01 or 2026-12-01T09:30:00+05:00)`, { loc: value });
      } else if (date.getTime() > now.getTime() + 24 * 60 * 60 * 1000) {
        issues.warning('lastmod-future', `${where}: <lastmod> ${lastmod.value.trim()} is in the future`, { loc: value });
      }
    }

    if (!isIndex) {
      const changefreq = childText(child, 'changefreq');
      if (changefreq.count && !CHANGEFREQ.has(changefreq.value.trim())) {
        issues.error('changefreq-invalid', `${where}: <changefreq> "${changefreq.value.trim()}" is not one of ${[...CHANGEFREQ].join(', ')}`, { loc: value });
      }
      const priority = childText(child, 'priority');
      if (priority.count) {
        const p = priority.value.trim();
        if (!/^(0(\.\d+)?|1(\.0+)?)$/.test(p)) {
          issues.error('priority-invalid', `${where}: <priority> "${p}" must be between 0.0 and 1.0`, { loc: value });
        }
      }
    }
    for (const sub of child.children) {
      const subName = localName(sub.name);
      if (subName === null) continue;
      const allowed = isIndex ? ['loc', 'lastmod'] : ['loc', 'lastmod', 'changefreq', 'priority'];
      if (!allowed.includes(subName)) issues.warning('unknown-element', `${where}: unexpected <${sub.name}>`, { loc: value });
    }
  }

  report.expectedHost = expectedHost;
  report.urlCount = isIndex ? 0 : entryIndex;
  report.sitemapCount = isIndex ? entryIndex : 0;
  if (entryIndex === 0) issues.warning('empty', `<${root.name}> contains no <${entryName}> entries`);
  if (entryIndex > limits.maxUrls) {
    issues.error(isIndex ? 'too-many-sitemaps' : 'too-many-urls', `Contains ${entryIndex.toLocaleString('en-US')} entries; the limit is ${limits.maxUrls.toLocaleString('en-US')} per file`);
  }
  return finish();
}

async function loadAndValidate(input, options, extra = {}) {
  let source;
  try {
    source = await loadSource(input, { timeout: options.timeout ?? 20000 });
  } catch (err) {
    const issues = new IssueCollector();
    const detail = err.cause ? `${err.message} (${err.cause.code || err.cause.message})` : err.message;
    issues.error('fetch-failed', `Could not load ${input}: ${detail}`);
    return { source: input, type: null, urls: [], sitemaps: [], urlCount: 0, sitemapCount: 0, bytes: 0, issues: issues.items, hiddenIssues: {}, counts: issues.counts };
  }
  const sourceUrl = source.kind === 'url' ? source.finalUrl : null;
  const report = validateSitemapContent(source.body, {
    ...options,
    sourceUrl,
    expectedHost: extra.expectedHost ?? options.host,
    expectedProtocol: extra.expectedProtocol,
  });
  report.source = input;
  if (source.kind === 'url') {
    report.fetch = { status: source.status, finalUrl: source.finalUrl, contentType: source.headers['content-type'] ?? null };
    const add = (severity, code, message) => {
      report.issues.unshift({ severity, code, message });
      report.counts[severity] += 1;
    };
    if (source.status !== 200) add('error', 'http-status', `Fetching ${input} returned HTTP ${source.status}; sitemaps should return 200`);
    const ct = (source.headers['content-type'] || '').toLowerCase();
    if (ct.includes('text/html')) add('warning', 'content-type', `Served as "${source.headers['content-type']}"; expected an XML content type`);
    if (source.redirected) add('info', 'redirected', `Redirected to ${source.finalUrl}`);
  }
  return report;
}

function evenSample(items, n) {
  if (n >= items.length) return [...items];
  const step = items.length / n;
  return Array.from({ length: n }, (_, k) => items[Math.floor(k * step)]);
}

/** Check the HTTP status of one URL without following redirects. */
export async function checkUrlStatus(url, { timeout = 15000 } = {}) {
  const request = (method) => fetch(url, {
    method,
    redirect: 'manual',
    headers: { 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(timeout),
  });
  try {
    let res = await request('HEAD');
    if (res.status === 405 || res.status === 501) {
      res = await request('GET');
    }
    if (res.body) await res.body.cancel().catch(() => {});
    return { url, status: res.status, location: res.headers.get('location') };
  } catch (err) {
    return { url, status: null, error: err.cause ? `${err.message} (${err.cause.code || err.cause.message})` : err.message };
  }
}

/**
 * Validate a sitemap or sitemap index from a URL or file, optionally following child sitemaps
 * and checking the HTTP status of a sample of URLs.
 * @param {string} input URL or file path
 * @param {object} options follow, checkUrls, host, maxChildren, timeout, limits, concurrency
 */
export async function validateSitemap(input, options = {}) {
  const concurrency = options.concurrency ?? 4;
  const result = { input, sitemaps: [], urlChecks: [], issues: [], totals: {} };
  const root = await loadAndValidate(input, options);
  result.sitemaps.push(root);

  if (root.type === 'sitemapindex' && options.follow) {
    const children = root.sitemaps.slice(0, options.maxChildren ?? Infinity);
    let rootProtocol;
    try { rootProtocol = root.fetch ? new URL(root.fetch.finalUrl).protocol : undefined; } catch { /* ignore */ }
    const childReports = await mapLimit(children, concurrency, async (loc) => {
      const r = await loadAndValidate(loc, options, { expectedHost: root.expectedHost ?? undefined, expectedProtocol: rootProtocol });
      if (r.type === 'sitemapindex') {
        r.issues.unshift({ severity: 'error', code: 'nested-index', message: `${loc} is a sitemap index; a sitemap index may only list sitemaps, not other indexes` });
        r.counts.error += 1;
      }
      return r;
    });
    result.sitemaps.push(...childReports);

    const firstSeen = new Map();
    let crossDupes = 0;
    for (const r of childReports) {
      for (const u of r.urls) {
        if (firstSeen.has(u) && firstSeen.get(u) !== r.source) {
          crossDupes += 1;
          if (crossDupes <= 20) result.issues.push({ severity: 'warning', code: 'duplicate-across-sitemaps', message: `${u} is listed in both ${firstSeen.get(u)} and ${r.source}` });
        } else if (!firstSeen.has(u)) firstSeen.set(u, r.source);
      }
    }
    if (crossDupes > 20) result.issues.push({ severity: 'warning', code: 'duplicate-across-sitemaps', message: `...and ${crossDupes - 20} more URLs listed in more than one sitemap` });
  }

  const allUrls = result.sitemaps.flatMap((s) => s.urls);
  if (options.checkUrls > 0) {
    const sample = evenSample(allUrls, options.checkUrls);
    result.urlChecks = await mapLimit(sample, concurrency, (u) => checkUrlStatus(u, { timeout: options.timeout ?? 15000 }));
    for (const c of result.urlChecks) {
      if (c.status === null) result.issues.push({ severity: 'error', code: 'url-unreachable', message: `${c.url}: ${c.error}` });
      else if (c.status >= 300 && c.status < 400) result.issues.push({ severity: 'warning', code: 'url-redirect', message: `${c.url} redirects (${c.status}) to ${c.location}; list the final URL instead` });
      else if (c.status >= 400) result.issues.push({ severity: 'error', code: 'url-status', message: `${c.url} returned HTTP ${c.status}` });
    }
  }

  const totals = { sitemaps: result.sitemaps.length, urls: allUrls.length, errors: 0, warnings: 0, info: 0 };
  for (const s of result.sitemaps) {
    totals.errors += s.counts.error;
    totals.warnings += s.counts.warning;
    totals.info += s.counts.info;
  }
  for (const i of result.issues) totals[i.severity === 'error' ? 'errors' : i.severity === 'warning' ? 'warnings' : 'info'] += 1;
  result.totals = totals;
  return result;
}
