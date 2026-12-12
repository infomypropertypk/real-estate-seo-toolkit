// Metadata checker: reads an HTML page and reports the SEO metadata that matters for property
// portals, with issues graded as error, warning or info.

import { IssueCollector, loadSource } from '../shared/load-source.js';
import { decodeEntities, findElements, findTags, prepareDocument, textContent } from './html.js';
import { KNOWN_SCHEMA_TYPES } from './known-types.js';

export const DEFAULTS = {
  titleMin: 15,
  titleMax: 60,
  descriptionMin: 50,
  descriptionMax: 160,
};

const ROBOTS_KEYED_DIRECTIVES = new Set([
  'max-snippet', 'max-image-preview', 'max-video-preview', 'unavailable_after',
]);

/** Parse robots directives from a meta content value or an X-Robots-Tag header. */
export function parseRobotsDirectives(value) {
  const directives = [];
  for (const raw of String(value || '').split(',')) {
    let token = raw.trim().toLowerCase();
    if (!token) continue;
    const prefixed = /^([a-z0-9_-]+)\s*:\s*(\S.*)$/.exec(token);
    if (prefixed && !ROBOTS_KEYED_DIRECTIVES.has(prefixed[1])) token = prefixed[2].trim();
    directives.push(token);
  }
  return directives;
}

function isNoindex(directives) {
  return directives.includes('noindex') || directives.includes('none');
}

function isNofollow(directives) {
  return directives.includes('nofollow') || directives.includes('none');
}

function normalizeUrl(value) {
  try {
    const u = new URL(value);
    u.hash = '';
    return u.href;
  } catch {
    return null;
  }
}

function resolveUrl(value, base) {
  try {
    return base ? new URL(value, base).href : new URL(value).href;
  } catch {
    return null;
  }
}

const HREFLANG_RE = /^(x-default|[a-z]{2,3}(-[a-z]{4})?(-([a-z]{2}|\d{3}))?)$/i;

/** Collect @type values from a JSON-LD value, recursively. */
function collectTypes(value, out = []) {
  if (Array.isArray(value)) {
    for (const item of value) collectTypes(item, out);
  } else if (value && typeof value === 'object') {
    const t = value['@type'];
    if (t !== undefined) for (const one of [].concat(t)) out.push({ type: String(one), node: value });
    for (const [key, child] of Object.entries(value)) {
      if (key !== '@type' && key !== '@context') collectTypes(child, out);
    }
  }
  return out;
}

function shortType(type) {
  return type.replace(/^https?:\/\/schema\.org\//, '').replace(/^schema:/, '');
}

function hasSchemaContext(context) {
  if (typeof context === 'string') return /^https?:\/\/schema\.org\/?$/.test(context.trim());
  if (Array.isArray(context)) return context.some(hasSchemaContext);
  if (context && typeof context === 'object') {
    return Object.values(context).some((v) => typeof v === 'string' && /schema\.org/.test(v));
  }
  return false;
}

function checkBreadcrumb(node, label, issues) {
  const items = node.itemListElement;
  if (!Array.isArray(items) || items.length === 0) {
    issues.error('jsonld-breadcrumb-empty', `${label}: BreadcrumbList has no itemListElement entries`);
    return;
  }
  items.forEach((item, i) => {
    const where = `${label}: breadcrumb item ${i + 1}`;
    if (!item || typeof item !== 'object') {
      issues.error('jsonld-breadcrumb-item', `${where} is not an object`);
      return;
    }
    if (item.position !== i + 1 && Number(item.position) !== i + 1) {
      issues.warning('jsonld-breadcrumb-position', `${where} has position ${JSON.stringify(item.position)}, expected ${i + 1}`);
    }
    const itemObj = item.item && typeof item.item === 'object' ? item.item : null;
    if (!item.name && !(itemObj && itemObj.name)) {
      issues.error('jsonld-breadcrumb-name', `${where} has no name`);
    }
    const isLast = i === items.length - 1;
    if (!item.item && !isLast) {
      issues.warning('jsonld-breadcrumb-item-url', `${where} has no item URL (only the last item may omit it)`);
    }
  });
}

function analyzeJsonLd(blocks, issues) {
  return blocks.map((body, index) => {
    const label = `JSON-LD block ${index + 1}`;
    const result = { index: index + 1, valid: false, types: [] };
    let data;
    try {
      data = JSON.parse(body.trim());
    } catch (err) {
      result.error = err.message;
      issues.error('jsonld-invalid-json', `${label} is not valid JSON: ${err.message}`);
      return result;
    }
    result.valid = true;
    const topLevel = Array.isArray(data) ? data : [data];
    topLevel.forEach((node, i) => {
      const where = topLevel.length > 1 ? `${label}, item ${i + 1}` : label;
      if (!node || typeof node !== 'object' || Array.isArray(node)) {
        issues.error('jsonld-not-object', `${where} is not a JSON object`);
        result.valid = false;
        return;
      }
      if (!hasSchemaContext(node['@context'])) {
        issues.error('jsonld-missing-context', `${where} has no schema.org @context`);
        result.valid = false;
      }
      const graph = Array.isArray(node['@graph']) ? node['@graph'] : null;
      if (!graph && node['@type'] === undefined) {
        issues.error('jsonld-missing-type', `${where} has no @type`);
        result.valid = false;
      }
      if (graph) {
        graph.forEach((g, gi) => {
          if (!g || typeof g !== 'object' || g['@type'] === undefined) {
            issues.error('jsonld-missing-type', `${where}, @graph item ${gi + 1} has no @type`);
            result.valid = false;
          }
        });
      }
    });
    const found = collectTypes(data);
    result.types = [...new Set(found.map((f) => shortType(f.type)))];
    for (const type of result.types) {
      if (!KNOWN_SCHEMA_TYPES.has(type)) {
        issues.info('jsonld-unknown-type', `${label} uses type "${type}", which is not in this tool's list; confirm it exists at https://schema.org/${type}`);
      }
    }
    for (const f of found) {
      if (shortType(f.type) === 'BreadcrumbList') checkBreadcrumb(f.node, label, issues);
    }
    return result;
  });
}

/**
 * Analyse an HTML string.
 * @param {string} html
 * @param {object} options url (page URL), headers (response headers), expectCanonical, limits
 */
export function analyzeHtml(html, options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const issues = new IssueCollector({ maxPerCode: 25 });
  const { markup, jsonLd } = prepareDocument(html);
  const pageUrl = opts.url ? normalizeUrl(opts.url) : null;

  const baseTag = findTags(markup, 'base').find((b) => b.href);
  const baseUrl = baseTag && pageUrl ? resolveUrl(baseTag.href, pageUrl) : pageUrl;

  const htmlTag = findTags(markup, 'html')[0];
  const htmlLang = htmlTag && htmlTag.lang ? htmlTag.lang : null;
  if (!htmlLang) issues.info('html-lang-missing', 'The <html> element has no lang attribute');

  // Title
  const titles = findElements(markup, 'title').map((t) => textContent(t.inner));
  const title = { value: titles[0] ?? null, length: titles[0]?.length ?? 0, count: titles.length };
  if (titles.length === 0) issues.error('title-missing', 'No <title> element');
  else {
    if (titles.length > 1) issues.error('title-duplicate', `Found ${titles.length} <title> elements; keep exactly one`);
    if (!title.value) issues.error('title-empty', 'The <title> element is empty');
    else if (title.length > opts.titleMax) issues.warning('title-too-long', `Title is ${title.length} characters (over ${opts.titleMax}); it may be truncated in results`);
    else if (title.length < opts.titleMin) issues.warning('title-too-short', `Title is ${title.length} characters (under ${opts.titleMin})`);
  }

  // Meta tags
  const metas = findTags(markup, 'meta');
  const metaByName = (name) => metas.filter((m) => (m.name || '').toLowerCase() === name);

  const descriptions = metaByName('description').map((m) => (m.content || '').replace(/\s+/g, ' ').trim());
  const description = { value: descriptions[0] ?? null, length: descriptions[0]?.length ?? 0, count: descriptions.length };
  if (descriptions.length === 0) issues.error('description-missing', 'No meta description');
  else {
    if (descriptions.length > 1) issues.error('description-duplicate', `Found ${descriptions.length} meta descriptions; keep exactly one`);
    if (!description.value) issues.error('description-empty', 'The meta description is empty');
    else if (description.length > opts.descriptionMax) issues.warning('description-too-long', `Meta description is ${description.length} characters (over ${opts.descriptionMax})`);
    else if (description.length < opts.descriptionMin) issues.warning('description-too-short', `Meta description is ${description.length} characters (under ${opts.descriptionMin})`);
  }

  // Robots
  const robotsMeta = [...metaByName('robots'), ...metaByName('googlebot')].map((m) => ({
    name: m.name.toLowerCase(),
    content: m.content || '',
  }));
  const headerEntries = Object.entries(opts.headers || {});
  const xRobotsTag = headerEntries.find(([k]) => k.toLowerCase() === 'x-robots-tag')?.[1] ?? null;
  const metaDirectives = robotsMeta.flatMap((m) => parseRobotsDirectives(m.content));
  const headerDirectives = parseRobotsDirectives(xRobotsTag);
  const robots = {
    meta: robotsMeta,
    xRobotsTag,
    noindex: isNoindex(metaDirectives) || isNoindex(headerDirectives),
    nofollow: isNofollow(metaDirectives) || isNofollow(headerDirectives),
  };
  if (isNoindex(metaDirectives)) issues.warning('noindex', 'A robots meta tag contains noindex; this page will be kept out of search results');
  if (isNoindex(headerDirectives)) issues.warning('noindex-header', 'The X-Robots-Tag header contains noindex; this page will be kept out of search results');
  if (robots.nofollow) issues.info('nofollow', 'Robots directives contain nofollow; links on this page will not pass signals');

  // Canonical
  const links = findTags(markup, 'link');
  const relHas = (l, rel) => (l.rel || '').toLowerCase().split(/\s+/).includes(rel);
  const canonicalLinks = links.filter((l) => relHas(l, 'canonical'));
  const canonical = {
    href: canonicalLinks[0]?.href ?? null,
    resolved: null,
    count: canonicalLinks.length,
    all: canonicalLinks.map((l) => l.href ?? ''),
    matchesUrl: null,
  };
  if (canonicalLinks.length === 0) {
    issues.warning('canonical-missing', 'No rel="canonical" link');
  } else {
    if (canonicalLinks.length > 1) issues.error('canonical-duplicate', `Found ${canonicalLinks.length} canonical links; search engines may ignore all of them`);
    const href = (canonical.href || '').trim();
    if (!href) issues.error('canonical-empty', 'The canonical link has an empty href');
    else {
      const isAbsolute = /^https?:\/\//i.test(href);
      if (!isAbsolute) issues.warning('canonical-relative', `Canonical "${href}" is relative; use an absolute URL`);
      canonical.resolved = resolveUrl(href, baseUrl);
      if (!canonical.resolved) issues.error('canonical-invalid', `Canonical "${href}" is not a valid URL`);
      const expected = opts.expectCanonical ? normalizeUrl(opts.expectCanonical) : pageUrl;
      if (canonical.resolved && expected) {
        canonical.matchesUrl = normalizeUrl(canonical.resolved) === expected;
        if (!canonical.matchesUrl) {
          issues.warning('canonical-mismatch', `Canonical ${canonical.resolved} does not match ${opts.expectCanonical ? 'the expected URL' : 'the page URL'} ${expected}`);
        }
      }
    }
  }

  // Open Graph
  const openGraph = {};
  for (const m of metas) {
    const key = (m.property || m.name || '').toLowerCase();
    if (key.startsWith('og:') && !Object.hasOwn(openGraph, key)) openGraph[key] = m.content ?? '';
  }
  const missingOg = ['og:title', 'og:description', 'og:image', 'og:url'].filter((k) => !openGraph[k]);
  if (missingOg.length) issues.warning('og-missing', `Missing Open Graph tags: ${missingOg.join(', ')}`);
  if (!openGraph['og:type']) issues.info('og-type-missing', 'Missing og:type (defaults to "website")');
  if (openGraph['og:image'] && !/^https?:\/\//i.test(openGraph['og:image'])) {
    issues.warning('og-image-relative', 'og:image should be an absolute URL');
  }
  if (openGraph['og:url'] && canonical.resolved && normalizeUrl(openGraph['og:url']) !== normalizeUrl(canonical.resolved)) {
    issues.info('og-url-mismatch', `og:url ${openGraph['og:url']} differs from the canonical URL`);
  }
  const twitterCard = metaByName('twitter:card')[0]?.content ?? null;

  // Headings
  const h1Values = findElements(markup, 'h1').map((h) => textContent(h.inner));
  const h1 = { count: h1Values.length, values: h1Values };
  if (h1.count === 0) issues.warning('h1-missing', 'No <h1> element');
  else if (h1.count > 1) issues.warning('h1-multiple', `Found ${h1.count} <h1> elements; one clear main heading is easier to interpret`);
  if (h1Values.some((v) => !v)) issues.warning('h1-empty', 'An <h1> element has no text');

  // hreflang
  const hreflang = links
    .filter((l) => relHas(l, 'alternate') && l.hreflang !== undefined)
    .map((l) => ({ hreflang: l.hreflang, href: l.href ?? '', resolved: resolveUrl(l.href ?? '', baseUrl) }));
  if (hreflang.length) {
    const seen = new Set();
    for (const alt of hreflang) {
      if (!HREFLANG_RE.test(alt.hreflang)) issues.warning('hreflang-invalid-code', `hreflang "${alt.hreflang}" is not a valid language (or language-region) code`);
      if (!/^https?:\/\//i.test(alt.href)) issues.warning('hreflang-relative', `hreflang "${alt.hreflang}" uses a relative URL "${alt.href}"`);
      const key = alt.hreflang.toLowerCase();
      if (seen.has(key)) issues.warning('hreflang-duplicate', `hreflang "${alt.hreflang}" appears more than once`);
      seen.add(key);
    }
    if (!seen.has('x-default')) issues.info('hreflang-no-x-default', 'hreflang set has no x-default entry');
    if (pageUrl && !hreflang.some((a) => a.resolved && normalizeUrl(a.resolved) === pageUrl)) {
      issues.warning('hreflang-no-self', 'hreflang set does not include a self-referencing entry for this URL');
    }
  }

  // Images
  const imgs = findTags(markup, 'img');
  const images = { total: imgs.length, withAlt: 0, emptyAlt: 0, missingAlt: 0, coverage: 100, missingSamples: [] };
  for (const img of imgs) {
    if (!Object.hasOwn(img, 'alt')) {
      images.missingAlt += 1;
      if (images.missingSamples.length < 10) images.missingSamples.push(img.src || img['data-src'] || '(no src)');
    } else if (img.alt.trim() === '') images.emptyAlt += 1;
    else images.withAlt += 1;
  }
  if (images.total) images.coverage = Math.round(((images.total - images.missingAlt) / images.total) * 1000) / 10;
  if (images.missingAlt) issues.warning('img-alt-missing', `${images.missingAlt} of ${images.total} images have no alt attribute`);

  // Structured data
  const jsonLdReport = analyzeJsonLd(jsonLd, issues);
  if (jsonLd.length === 0) issues.info('jsonld-none', 'No JSON-LD structured data found');

  return {
    url: pageUrl,
    htmlLang,
    title,
    description,
    canonical,
    robots,
    openGraph,
    twitterCard,
    h1,
    hreflang,
    images,
    jsonLd: jsonLdReport,
    issues: issues.items,
    summary: { errors: issues.counts.error, warnings: issues.counts.warning, info: issues.counts.info },
  };
}

/**
 * Load a page from a URL or local file and analyse it.
 * For local files, pass options.url to enable the canonical and hreflang self checks.
 */
export async function checkPage(input, options = {}) {
  const source = await loadSource(input, { timeout: options.timeout });
  const pageUrl = source.kind === 'url' ? source.finalUrl : options.url || null;
  const html = source.body.toString('utf8');
  const report = analyzeHtml(html, { ...options, url: pageUrl, headers: source.headers });
  report.input = input;
  if (source.kind === 'url') {
    report.fetch = {
      status: source.status,
      finalUrl: source.finalUrl,
      redirected: source.redirected,
      contentType: source.headers['content-type'] ?? null,
    };
    if (source.status < 200 || source.status >= 300) {
      report.issues.unshift({ severity: 'error', code: 'http-status', message: `The page returned HTTP ${source.status}` });
      report.summary.errors += 1;
    }
    if (source.redirected) {
      report.issues.push({ severity: 'info', code: 'redirected', message: `Request was redirected to ${source.finalUrl}` });
      report.summary.info += 1;
    }
  }
  return report;
}

export { decodeEntities };
