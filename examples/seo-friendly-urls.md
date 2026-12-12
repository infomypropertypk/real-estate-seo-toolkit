# Example: SEO-Friendly URL Patterns

Good URLs are readable, stable, lowercase and consistent. They make indexing rules and
reporting easier. These patterns are one workable scheme; what matters most is choosing one and
keeping it.

## Recommended patterns

| Page type | Pattern | Example |
| --- | --- | --- |
| City, all types | `/properties-for-{purpose}-in-{city}` | `/properties-for-sale-in-lahore` |
| City, one type | `/{type-plural}-for-{purpose}-in-{city}` | `/flats-for-rent-in-karachi` |
| Area | `/{type-plural}-for-{purpose}-in-{area}-{city}` | `/houses-for-sale-in-dha-lahore` |
| Sub-area | `/{type-plural}-for-{purpose}-in-{subarea}-{area}-{city}` | `/houses-for-sale-in-phase-6-dha-lahore` |
| Chosen size filter | `/{size}-{type-plural}-for-{purpose}-in-{area}-{city}` | `/10-marla-houses-for-sale-in-bahria-town-lahore` |
| Listing | `/property/{slug}-{id}` | `/property/3-bed-apartment-for-sale-gulberg-lahore-10452` |
| Agent | `/agents/{agent-slug}` | `/agents/example-realty-gulberg` |
| Pagination | `?page={n}` on the category URL | `/houses-for-sale-in-dha-lahore?page=2` |
| Non-indexed filters | Query parameters | `/houses-for-sale-in-dha-lahore?beds=4&price_max=50000000` |

A nested folder scheme (`/lahore/dha/houses-for-sale/`) works equally well. Flat, keyword-style
slugs are easy to read in results; nested folders make Search Console grouping easier. Do not
mix the two for the same page type.

## Rules

- Lowercase letters, digits and hyphens only in paths. No spaces, underscores or uppercase.
- Transliterate place names consistently and keep one spelling: `gulshan-e-iqbal`, not both
  `gulshan-e-iqbal` and `gulshan-iqbal`. Redirect known alternative spellings.
- Include the listing ID in listing URLs so the slug can change without breaking the URL.
- Choose one trailing-slash policy and redirect the other form.
- Keep tracking parameters (`utm_source`) out of internal links; canonicalise them away.
- Keep parameters in a consistent order and redirect other orders, or canonicalise them.
- Never put personal data (phone numbers, email addresses) in URLs.

## Slug generation

```js
// Builds a listing slug such as "3-bed-apartment-for-sale-gulberg-lahore-10452".
export function listingSlug({ beds, type, purpose, area, city, id }) {
  const parts = [beds ? `${beds}-bed` : '', type, 'for', purpose, area, city, String(id)];
  return parts
    .filter(Boolean)
    .join(' ')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
```

Resolve listing URLs by the trailing ID and redirect when the slug differs:

```js
// Pseudo-handler for /property/:slug
export async function handleListing(slug, db) {
  const match = /-(\d+)$/.exec(slug);
  if (!match) return { status: 404 };
  const listing = await db.getListing(Number(match[1]));
  if (!listing) return { status: 404 };
  const current = listingSlug(listing);
  if (current !== slug) return { status: 301, location: `/property/${current}` };
  return { status: 200, listing };
}
```

## URLs to avoid

| Avoid | Why | Prefer |
| --- | --- | --- |
| `/Property/Lahore/DHA_Phase-6/` | Mixed case and separators create duplicates | `/houses-for-sale-in-phase-6-dha-lahore` |
| `/listing.php?id=10452&ref=home` | No description, tracking parameter | `/property/3-bed-apartment-for-sale-gulberg-lahore-10452` |
| `/search?city=lahore&type=house&purpose=sale` as the main category URL | Parameter order variants, harder rules | A clean category path |
| `/houses-for-sale-lahore-cheap-best-houses-lahore` | Keyword stuffing | `/houses-for-sale-in-lahore` |
| `/property/10452` with no slug | Valid but uninformative | Add a slug and keep the ID |

## Changing URL schemes

If you migrate to a new scheme, map every old URL to its new equivalent, return 301 redirects,
update internal links, canonicals and sitemaps at the same time, and keep the redirects in
place permanently. Validate the new sitemaps with the
[sitemap validator](../tools/sitemap-validator) before submitting them.
