# Sitemap Validator

A command line tool that validates an XML sitemap or sitemap index from a URL or a local file.

It checks:

- Well-formed XML (tag nesting, a single root, quoted attributes, escaped `&`), with line and
  column numbers for errors
- UTF-8 encoding
- Root element `<urlset>` or `<sitemapindex>` and the namespace
  `http://www.sitemaps.org/schemas/sitemap/0.9`
- Every entry has exactly one `<loc>` that is an absolute http(s) URL, under 2,048 characters,
  on the same host as the sitemap (and the same protocol)
- `<lastmod>` values in W3C Datetime format (`2026-12-01`, `2026-12-01T09:30:00+05:00`), with
  real calendar dates; future dates are warned about
- `<changefreq>` and `<priority>` values, when present
- Duplicate URLs, within a file and across followed child sitemaps
- The limits of 50,000 entries and 50 MB (52,428,800 bytes) uncompressed per file
- Gzip files (`.xml.gz`) are decompressed before checking; the size limit applies to the
  uncompressed data

Optional network checks:

- `--follow`: fetch and validate every child sitemap of an index, and flag child files that are
  themselves indexes (not allowed) or that do not return HTTP 200
- `--check-urls N`: request an evenly spaced sample of N URLs (HEAD, falling back to GET) without
  following redirects, and report redirects and error statuses

Extension elements such as `image:image`, `xhtml:link` and `news:news` are allowed and skipped.

## Installation

Requires Node.js 20 or later. No packages to install.

```bash
git clone https://github.com/infomypropertypk/real-estate-seo-toolkit.git
cd real-estate-seo-toolkit
```

Run `npm link` in the repository folder to get a global `sitemap-validator` command.

## Usage

```bash
node tools/sitemap-validator/cli.js <url-or-file> [options]
```

Examples:

```bash
# Validate an index and every child sitemap, and check 25 sampled URLs
node tools/sitemap-validator/cli.js https://www.example.com/sitemap.xml --follow --check-urls 25

# Validate a local file before deploying; every <loc> must be on www.example.com
node tools/sitemap-validator/cli.js public/sitemap-lahore.xml --host www.example.com

# JSON output for CI
node tools/sitemap-validator/cli.js https://www.example.com/sitemap.xml --follow --json

# Through npm
npm run check:sitemap -- https://www.example.com/sitemap.xml --follow
```

Options:

| Option | Description |
| --- | --- |
| `--follow` | Validate each child sitemap of a sitemap index |
| `--max-children <n>` | Follow at most n child sitemaps |
| `--check-urls <n>` | Check the HTTP status of a sample of n URLs |
| `--host <host>` | Host every `<loc>` must use. Defaults to the sitemap's own host, or the first `<loc>` host for local files |
| `--json` | Print a JSON report (URL lists are omitted to keep it small) |
| `--strict` | Exit with code 1 on warnings as well as errors |
| `--timeout <ms>` | Network timeout (default 20000) |

Exit codes: `0` no errors, `1` errors found (or warnings with `--strict`), `2` usage error.

## Severity levels

| Severity | Examples |
| --- | --- |
| Error | Malformed XML, wrong namespace or root, missing or relative `<loc>`, other host, invalid `<lastmod>`, invalid `<changefreq>` or `<priority>`, over 50,000 entries or 50 MB, nested index, HTTP error, sampled URL returning 4xx or 5xx |
| Warning | Duplicate URLs, future `<lastmod>`, protocol mismatch, unencoded characters, fragments, unknown elements, sampled URL redirecting |
| Info | Host inferred from the first `<loc>`, redirected sitemap URL |

When a file has many issues of one kind, the text output shows the first 50 and a count of the
rest.

## Programmatic use

```js
import { validateSitemap, validateSitemapContent, parseW3cDate } from './tools/sitemap-validator/index.js';

const result = await validateSitemap('https://www.example.com/sitemap.xml', { follow: true, checkUrls: 10 });
console.log(result.totals);

const single = validateSitemapContent('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>');
```

## Limitations

- `--check-urls` checks HTTP status only. It does not check whether each page is indexable or
  self-canonical; use the metadata checker on a sample for that.
- `--follow` works for both URL and file inputs, but child sitemaps are always fetched over the
  network from their `<loc>` URLs.
- DOCTYPE internal subsets and custom entities are rejected; they are not used in sitemaps.
