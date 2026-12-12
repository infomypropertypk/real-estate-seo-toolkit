# Real Estate SEO Toolkit

Documentation, JSON-LD examples and command line tools for the search engine optimisation of
property portals and real estate websites.

Published by [My Property](https://www.myproperty.com.pk), a Pakistan property portal that also
runs a real estate marketing agency. The guides use Pakistani cities, housing societies and
area units (marla, kanal) in their examples, but the techniques apply to property portals in
any market.

## What is included

| Folder | Contents |
| --- | --- |
| [`docs/`](docs) | Guides to technical, local, listing, programmatic and image SEO, internal linking, and an audit checklist |
| [`schema/`](schema) | Valid JSON-LD examples using schema.org types: Organization, RealEstateAgent, WebSite, BreadcrumbList, RealEstateListing |
| [`examples/`](examples) | Worked examples of a city page, a property detail page and URL patterns |
| [`tools/metadata-checker/`](tools/metadata-checker) | CLI that checks a page's title, description, canonical, robots, Open Graph, h1, hreflang, image alt text and JSON-LD |
| [`tools/sitemap-validator/`](tools/sitemap-validator) | CLI that validates XML sitemaps and sitemap indexes, optionally following child sitemaps and checking URL status |
| [`tests/`](tests) | Tests for the tools and the JSON-LD files, using local fixtures only |

### Documentation

- [Real estate SEO basics](docs/real-estate-seo-basics.md): page types, priorities and glossary
- [Technical SEO](docs/technical-seo.md): rendering, status codes, dynamic metadata, canonical
  URLs, XML sitemaps and sitemap indexes, robots.txt, hreflang, Core Web Vitals, with Next.js
  App Router examples (`generateMetadata`, `sitemap.ts`, `robots.ts`, JSON-LD)
- [Local SEO](docs/local-seo.md): city and location landing pages
- [Property listing SEO](docs/property-listing-seo.md): category pages, detail pages, expired
  listings and listing structured data
- [Programmatic SEO](docs/programmatic-seo.md): scaling pages safely, faceted navigation,
  thin and duplicate page risks, noindex rules for empty filters
- [Internal linking](docs/internal-linking.md): link architecture and breadcrumbs
- [Image SEO](docs/image-seo.md): formats, alt text, performance, image sitemaps
- [SEO audit checklist](docs/seo-audit-checklist.md)

The Next.js samples are generic illustrations of each technique. They are not taken from the
My Property website, which is a static site.

## Installation

Requires [Node.js](https://nodejs.org/) 20 or later. The tools have no dependencies.

```bash
git clone https://github.com/infomypropertypk/real-estate-seo-toolkit.git
cd real-estate-seo-toolkit
npm test
```

Optionally run `npm link` to install the `metadata-checker` and `sitemap-validator` commands
globally.

## Quick start

Check a page:

```bash
node tools/metadata-checker/cli.js https://www.example.com/houses-for-sale-in-dha-lahore
```

Validate a sitemap index and all of its child sitemaps, and check the status of 20 sampled URLs:

```bash
node tools/sitemap-validator/cli.js https://www.example.com/sitemap.xml --follow --check-urls 20
```

Both tools accept local files, support `--json` output and `--strict` mode, and return a
non-zero exit code when errors are found, so they can run in CI. See each tool's README for
all options:

- [Metadata checker](tools/metadata-checker/README.md)
- [Sitemap validator](tools/sitemap-validator/README.md)

## npm scripts

| Script | What it does |
| --- | --- |
| `npm test` | Runs all tests with the built-in Node.js test runner |
| `npm run check:metadata -- <url-or-file>` | Runs the metadata checker |
| `npm run check:sitemap -- <url-or-file>` | Runs the sitemap validator |
| `npm run validate:schema` | Checks every file in `schema/` and every JSON block in the docs |

## Structured data policy

All JSON-LD in this repository uses real schema.org types and properties only. The test suite
parses every file in `schema/` and every JSON block in `docs/` and `examples/`, and checks them
against an allow-list of types and properties that were verified against the schema.org
vocabulary. Example data uses `example.com` and placeholder phone numbers.

Structured data helps search engines understand a page. It does not guarantee rich results,
rankings or indexing.

## What this toolkit does not do

It does not promise rankings, traffic or guaranteed indexing. It helps you find and fix
technical and content problems that make pages harder for search engines to crawl and
understand.

## Professional help

If you would like a real estate SEO audit or ongoing support, My Property offers
[real estate SEO services](https://www.myproperty.com.pk/services/real-estate-seo-services).
Contact: info@myproperty.com.pk.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

This repository uses two licenses:

- **Code** (everything in `tools/`, `tests/` and other source files) is licensed under the
  [MIT License](LICENSE).
- **Documentation** (the `docs/` and `examples/` folders, the JSON-LD examples in `schema/`,
  and the README files) is licensed under
  [Creative Commons Attribution 4.0 International (CC BY 4.0)](docs/LICENSE). You may share
  and adapt it, including commercially, as long as you give appropriate credit to My Property
  and link to the license.

The My Property name, logo and other trademarks are not licensed under either license and may
not be used to imply endorsement or for branding without written permission.

Copyright (c) 2026 My Property.
