# Scalable Programmatic SEO for Real Estate Portals

Programmatic SEO means generating many pages from structured data: every combination of
property type, purpose and location, plus useful filters. Done well, it matches thousands of
real searches. Done carelessly, it creates millions of thin, duplicate URLs that waste crawling
and weaken how search engines assess the whole site.

## The URL space problem

A portal with 6 property types, 2 purposes, 400 locations, 8 price bands, 6 bedroom options and
3 sort orders can generate over 2 million filter URLs, before pagination. Only a small
fraction match real searches and have enough listings to be useful. The job is to decide which
ones deserve to be indexable and to keep the rest out of the index without blocking discovery of
listings.

## A page qualification model

Decide indexability with explicit rules evaluated at render time and when building sitemaps:

| Dimension combination | Example | Default |
| --- | --- | --- |
| Type + purpose + city | Houses for sale in Lahore | Index |
| Type + purpose + area | Flats for rent in Clifton Karachi | Index if listings >= threshold |
| Type + purpose + sub-area (phase, block) | Houses for sale in DHA Phase 6 | Index if listings >= threshold |
| Size + type + purpose + area | 10 marla houses for sale in Bahria Town | Index only if search demand exists and listings >= threshold |
| Bedrooms + type + area | 3 bed flats for rent in Gulberg | Same as above |
| Price band | Houses under 2 crore in Lahore | Usually noindex, unless proven demand |
| Sort order, view mode | `?sort=price_asc`, `?view=map` | Never indexed; canonical to the unsorted URL |
| Multiple values of one facet | 3 or 4 bedrooms | Noindex |
| Three or more facets combined | 10 marla, 4 bed, under 3 crore, DHA | Noindex |
| Free-text search results | `/search?q=corner+plot` | Noindex |

A simple threshold such as "at least 3 active listings" works as a start; tune it with Search
Console data. Use hysteresis (for example index at 3 or more, de-index below 1) so pages do not
flip state every day as inventory changes.

```ts
// A sketch of indexability rules shared by the page and the sitemap builder.
type Facets = { type?: string; purpose: string; location: string; size?: string; beds?: number; price?: string; sort?: string };

export function isIndexable(f: Facets, listingCount: number, hasDemand: (f: Facets) => boolean) {
  if (f.sort || f.price) return false;
  const optionalFacets = [f.size, f.beds].filter((v) => v !== undefined).length;
  if (optionalFacets > 1) return false;
  if (optionalFacets === 1 && !hasDemand(f)) return false;
  return listingCount >= 3;
}
```

## Noindex rules for empty and thin filters

- **Zero results**: return the page with `<meta name="robots" content="noindex, follow">` and
  helpful links to broader searches, or return 404 if the combination can never have results
  (for example a sub-area that does not exist in that city).
- **Very few results**: `noindex, follow` until the threshold is met.
- Keep `follow` so that links to listings are still discovered.
- Never list noindexed URLs in sitemaps.
- Do not link to empty combinations from navigation; hide filter options that would return zero
  results, or render them without links.

## Faceted navigation

Faceted navigation (filters) is the main source of crawl waste on portals. Options, from most
to least control:

1. **Only create links for indexable combinations.** Render other filters as form controls or
   buttons that update results with JavaScript or a POST, so crawlers never discover their URLs.
2. **Block non-indexable parameter patterns in robots.txt** (for example `Disallow: /*?*sort=`).
   This saves crawling but blocked URLs cannot pass on signals, and they can still be indexed
   without content if linked externally. Do not combine this with `noindex` for the same URLs.
3. **`noindex, follow`** on non-indexable combinations. Crawlers still fetch them, so this
   controls indexing but not crawl volume.
4. **`rel="canonical"`** from a filtered URL to its parent. This works for near-duplicates such
   as sort orders, but not for filters that change the result set substantially.

Also:

- Use a consistent parameter order and lowercase values, and redirect variants to the
  normalised form.
- Give indexable combinations clean paths (`/10-marla-houses-for-sale-in-bahria-town-lahore`)
  and keep the rest as parameters. This makes rules and reporting much simpler.
- Avoid adding filters to URLs for state that does not change the results (for example a
  selected tab).

## Unique content at scale

Templates are fine; identical pages are not. Make each generated page differ in substance:

- Data-driven summaries: counts, median prices, price ranges by size, most common sizes,
  newest listings, share of listings with photos.
- Location-specific facts maintained by people: landmarks, access roads, development status.
- Related links computed from data: nearby areas with inventory, other property types here.
- Avoid sentence templates that only swap the place name. Vary the structure based on the data
  (for example mention rental yields only where both sale and rent data exist).

## Duplicate and near-duplicate risks

| Risk | Mitigation |
| --- | --- |
| Area page and its only sub-area page show the same listings | Do not create the sub-area page until it has distinct inventory |
| "Property for sale in Lahore" and "Houses for sale in Lahore" are nearly identical when inventory is mostly houses | Differentiate the content; keep both only if both have demand |
| City pages with copied boilerplate | Data-driven intros and human-written area notes |
| Same listing on many category pages | Normal and fine; the detail page is the canonical home of the listing |
| Location names with several spellings generating several pages | One page per location; redirect alias slugs |

## Rolling out programmatic pages

1. Start with the type + purpose + city and area pages that have inventory.
2. Publish in batches, add them to sitemaps, and watch indexing in Search Console.
3. If many pages land in "Crawled - currently not indexed", improve their content or raise the
   threshold before adding more.
4. Expand to size and bedroom combinations only where search demand data supports it.
5. Re-evaluate rules quarterly as inventory changes.

## Checking the result

- Run the [sitemap validator](../tools/sitemap-validator) with `--follow` and `--check-urls` to
  confirm sitemaps only contain live, canonical URLs.
- Spot-check generated pages with the [metadata checker](../tools/metadata-checker): a
  noindexed combination should report `noindex`; an indexable one should report a self
  canonical.
- Compare the number of URLs in sitemaps with the number of indexed pages per sitemap in
  Search Console.
