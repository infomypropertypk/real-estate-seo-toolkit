# SEO Audit Checklist for Property Portals

Use this checklist after major releases and at least once a quarter. Each item notes how to
check it; the tools in this repository automate several checks.

## Crawling and indexing

- [ ] Every important page type returns HTTP 200 with server-rendered HTML (home, city, area,
      category, detail, agent pages).
- [ ] HTTP, non-www (or www) and trailing-slash variants 301 to one canonical form.
- [ ] Unknown locations and listing IDs return 404, not a 200 "not found" page.
- [ ] robots.txt allows all public pages, blocks private areas and duplicate-only parameters, and
      lists the sitemap index with an absolute URL.
- [ ] No production page carries an unintended `noindex` (meta tag or `X-Robots-Tag`).
      Check: `node tools/metadata-checker/cli.js <url>`.
- [ ] Search Console page indexing report reviewed: soft 404s, duplicates without a
      user-selected canonical, crawled but not indexed.

## XML sitemaps

- [ ] A sitemap index at a stable URL, submitted in Search Console and Bing Webmaster Tools.
- [ ] Every child sitemap has under 50,000 URLs and under 50 MB uncompressed.
- [ ] Correct namespace, well-formed XML, `&` escaped as `&amp;`.
- [ ] All `<loc>` URLs are absolute, on the same host, return 200 and are their own canonical.
- [ ] `<lastmod>` values are valid W3C dates and reflect real content changes.
- [ ] No noindexed, redirected or expired URLs.
      Check: `node tools/sitemap-validator/cli.js <index-url> --follow --check-urls 50`.

## Metadata

- [ ] Unique, descriptive titles generated from page data; no duplicates across templates.
- [ ] Unique meta descriptions with real figures where available.
- [ ] One absolute, self-referencing canonical per indexable page.
- [ ] Paginated pages canonicalise to themselves.
- [ ] Open Graph title, description, image and URL on all shareable pages.
- [ ] One `<h1>` per page that matches the page's purpose.
- [ ] `lang` attribute on `<html>`; hreflang on translated pages, with self references and
      `x-default`.

## Programmatic pages and facets

- [ ] Written indexability rules for each facet combination, shared by pages and sitemaps.
- [ ] Empty and thin filter pages are `noindex, follow` (or 404 when impossible).
- [ ] Sort and view parameters canonicalise to the clean URL or are blocked from crawling.
- [ ] Filters that should not be indexed do not create crawlable links.
- [ ] Generated pages contain data-driven content that differs between locations.

## Listing pages

- [ ] Readable slug plus stable ID; outdated slugs 301 to the current one.
- [ ] Price, size (with unit), bedrooms, bathrooms, location and date shown on the page.
- [ ] Expired listings handled consistently (sold state, 410 or relevant redirect) and removed
      from sitemaps.
- [ ] Duplicate listings detected and consolidated.

## Internal linking

- [ ] Every indexable page reachable within three or four clicks through `<a href>` links.
- [ ] Breadcrumbs on every page below the home page, matching BreadcrumbList markup.
- [ ] Hub pages link to child locations and categories with descriptive anchors.
- [ ] No orphan pages (compare sitemap URLs with crawled URLs).

## Structured data

- [ ] Organization and WebSite markup on the home page.
- [ ] BreadcrumbList on all pages below the home page.
- [ ] RealEstateListing with Offer and a place type on listing pages.
- [ ] All JSON-LD parses, uses real schema.org types and properties, and matches visible content.
      Check: metadata checker JSON-LD section, validator.schema.org, Rich Results Test.
- [ ] No markup for content that is not on the page (for example invented ratings).

## Images and performance

- [ ] Photos served as WebP or AVIF with `srcset`, `width` and `height`.
- [ ] Main photo not lazy-loaded; gallery photos lazy-loaded.
- [ ] Descriptive alt text on content images; empty alt on decorative images.
- [ ] Core Web Vitals (LCP, INP, CLS) within "good" thresholds for listing and category
      templates in field data.

## Local presence

- [ ] Consistent name, address and phone number for each real office on the site and on
      Google Business Profile.
- [ ] Office pages with RealEstateAgent markup and a map.

## Recording results

For each audit, record the date, the tool output (use `--json` to save reports), the issues
found and their owners. Re-run the same checks after fixes so results can be compared over time.
