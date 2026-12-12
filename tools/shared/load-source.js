// Shared helpers for loading a page or sitemap from a URL or a local file.
// Uses only Node.js built-ins (global fetch, fs, zlib).

import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';

export const USER_AGENT =
  'real-estate-seo-toolkit/1.0 (+https://github.com/infomypropertypk/real-estate-seo-toolkit)';

export function isHttpUrl(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value);
}

/**
 * Load a resource from an http(s) URL or a local file path.
 * Network errors are thrown; HTTP error statuses are returned, not thrown.
 */
export async function loadSource(input, { timeout = 20000, method = 'GET' } = {}) {
  if (isHttpUrl(input)) {
    const res = await fetch(input, {
      method,
      redirect: 'follow',
      headers: { 'user-agent': USER_AGENT, accept: '*/*' },
      signal: AbortSignal.timeout(timeout),
    });
    const body = Buffer.from(await res.arrayBuffer());
    return {
      kind: 'url',
      input,
      finalUrl: res.url || input,
      redirected: Boolean(res.redirected),
      status: res.status,
      headers: Object.fromEntries(res.headers),
      body,
    };
  }
  const body = await readFile(input);
  return { kind: 'file', input, finalUrl: null, redirected: false, status: null, headers: {}, body };
}

/**
 * Decompress a gzip buffer (for example sitemap.xml.gz). Returns the original buffer when it is
 * not gzip data. maxOutputLength guards against decompression bombs.
 */
export function maybeGunzip(buffer, maxOutputLength) {
  if (buffer.length > 2 && buffer[0] === 0x1f && buffer[1] === 0x8b) {
    const opts = maxOutputLength ? { maxOutputLength } : {};
    return { body: gunzipSync(buffer, opts), gzipped: true };
  }
  return { body: buffer, gzipped: false };
}

/** Run an async mapper over items with a concurrency limit, preserving order. */
export async function mapLimit(items, limit, mapper) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await mapper(items[index], index);
    }
  }
  const workers = Array.from({ length: Math.min(limit, items.length) }, worker);
  await Promise.all(workers);
  return results;
}

/** Collects issues, keeping totals per severity and a capped number of examples per code. */
export class IssueCollector {
  constructor({ maxPerCode = 50 } = {}) {
    this.maxPerCode = maxPerCode;
    this.items = [];
    this.perCode = new Map();
    this.counts = { error: 0, warning: 0, info: 0 };
  }

  add(severity, code, message, extra = {}) {
    this.counts[severity] += 1;
    const seen = this.perCode.get(code) || 0;
    this.perCode.set(code, seen + 1);
    if (seen < this.maxPerCode) this.items.push({ severity, code, message, ...extra });
  }

  error(code, message, extra) { this.add('error', code, message, extra); }
  warning(code, message, extra) { this.add('warning', code, message, extra); }
  info(code, message, extra) { this.add('info', code, message, extra); }

  /** Number of issues with this code that were not stored because of the cap. */
  hidden() {
    const out = {};
    for (const [code, total] of this.perCode) {
      if (total > this.maxPerCode) out[code] = total - this.maxPerCode;
    }
    return out;
  }

  has(code) { return this.perCode.has(code); }
}
