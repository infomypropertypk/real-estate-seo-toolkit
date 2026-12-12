# Metadata Checker

A command line tool that reads a web page (by URL or local HTML file) and reports the SEO
metadata that matters for property portals:

- `<title>`: presence, duplicates, length
- Meta description: presence, duplicates, length
- Canonical: presence, duplicates, relative URLs, mismatch with the page URL (resolving `<base href>`)
- Robots meta (`robots`, `googlebot`) and the `X-Robots-Tag` header, including `noindex`
- Open Graph tags (`og:title`, `og:description`, `og:image`, `og:url`, `og:type`)
- `<h1>` count and text
- hreflang alternates: language code format, absolute URLs, duplicates, `x-default`, self reference
- Image alt coverage: images with alt text, empty alt, and missing alt
- JSON-LD: every `application/ld+json` block is parsed; invalid JSON, a missing schema.org
  `@context` or `@type`, and broken BreadcrumbList positions are reported. Types outside the
  tool's known list are reported as notices so you can confirm them at schema.org.

It has no dependencies beyond Node.js.

## Installation

Requires Node.js 20 or later.

```bash
git clone https://github.com/infomypropertypk/real-estate-seo-toolkit.git
cd real-estate-seo-toolkit
npm test   # optional: run the test suite
```

There are no packages to install. To use the command globally, run `npm link` in the
repository folder, which installs a `metadata-checker` command.

## Usage

```bash
node tools/metadata-checker/cli.js <url-or-file> [more urls or files] [options]
```

Examples:

```bash
# A live page
node tools/metadata-checker/cli.js https://www.example.com/houses-for-sale-in-dha-lahore

# A local build output, telling the tool which URL the file will be served at
node tools/metadata-checker/cli.js dist/houses-for-sale-in-dha-lahore.html --url https://www.example.com/houses-for-sale-in-dha-lahore

# Machine-readable output, failing on warnings too (useful in CI)
node tools/metadata-checker/cli.js https://www.example.com/ --json --strict

# Through npm
npm run check:metadata -- https://www.example.com/
```

Options:

| Option | Description |
| --- | --- |
| `--url <url>` | Page URL to assume for a local file; enables canonical and hreflang self checks |
| `--expect-canonical <url>` | The canonical URL the page should declare (instead of the page URL) |
| `--json` | Print a JSON report |
| `--strict` | Exit with code 1 on warnings as well as errors |
| `--title-max <n>` | Maximum title length in characters (default 60) |
| `--description-max <n>` | Maximum description length in characters (default 160) |
| `--timeout <ms>` | Network timeout (default 20000) |

Exit codes: `0` no errors, `1` errors found (or warnings with `--strict`), `2` usage error or a
page could not be loaded.

## Severity levels

| Severity | Examples |
| --- | --- |
| Error | Missing, empty or duplicate title or description; several canonical links; invalid JSON-LD; missing `@context` or `@type`; HTTP error status |
| Warning | Title or description too long or short; missing or relative canonical; canonical mismatch; `noindex`; missing or multiple `<h1>`; missing Open Graph tags; images without alt; hreflang problems |
| Info | Missing `lang`, `nofollow`, redirects, unknown JSON-LD types, no JSON-LD |

`noindex` and canonical mismatch are warnings because they are sometimes intentional (for
example on filter pages). Use `--strict` on templates that must be indexable.

Length limits are in characters. Search engines truncate titles and snippets by pixel width, so
treat the limits as guidance.

## Programmatic use

```js
import { analyzeHtml, checkPage } from './tools/metadata-checker/index.js';

const report = await checkPage('https://www.example.com/');
console.log(report.summary, report.issues);

const offline = analyzeHtml('<title>Plots for sale</title>', { url: 'https://www.example.com/plots' });
```

## Limitations

- The tool reads the HTML returned by the server. It does not run JavaScript, so metadata added
  only in the browser is not seen (search engines may render it later, but server-rendered
  metadata is more reliable).
- HTML is read with a focused, lightweight parser, not a full browser parser. Very unusual
  markup may be read differently from a browser.
- JSON-LD checks cover syntax, context, types and breadcrumbs. For full validation use the
  Schema Markup Validator (validator.schema.org) and Google's Rich Results Test.
