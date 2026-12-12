# Technical SEO for Property Portals

Property portals have more URLs, more duplication and more churn than most websites. This guide
covers the technical foundations: rendering, status codes, dynamic metadata, canonical URLs,
XML sitemaps, robots.txt, hreflang and performance.

The code samples use the Next.js App Router (`generateMetadata`, `sitemap.ts`, `robots.ts`)
because it is a common stack for new portals. They are generic illustrations; the same ideas
apply to any framework or to static HTML.

## 1. Rendering and HTML

- Serve the important content in the initial HTML: `<title>`, meta description, canonical,
  robots meta, `<h1>`, intro text, listing cards with links, breadcrumbs and JSON-LD.
  Server-side rendering, static generation or incremental regeneration all work.
- Listing cards must link with real anchors: `<a href="/property/...">`. Search engines do not
  click buttons or run `onClick` handlers to discover URLs.
- Pagination links must be crawlable anchors too (`<a href="?page=2">`), not "Load more"
  buttons alone. If you use infinite scroll, also expose paginated URLs.
- Keep one URL per piece of content. Decide on `https`, one host (`www` or not), and a trailing
  slash policy, then redirect every other variant with a 301.

## 2. HTTP status codes

| Situation | Response |
| --- | --- |
| Page exists | 200 |
| URL changed permanently (renamed area slug, merged categories) | 301 to the new URL |
| Listing removed and will not return | 410 or 404, or keep the page with a clear "no longer available" state and links to similar listings (see [property-listing-seo.md](property-listing-seo.md)) |
| Unknown city, area or listing ID | 404, never a 200 page saying "not found" |
| Filter combination with zero results | 200 with `noindex`, or 404 when the combination can never have results |
| Temporary maintenance | 503 with a `Retry-After` header |

A soft 404 (a 200 page with no content) wastes crawling and can drag down how a site is
assessed overall. Use the [metadata checker](../tools/metadata-checker) to spot pages that
return unexpected statuses.

## 3. Dynamic metadata

Every indexable page needs a unique title and meta description built from its data.

**Title patterns** (aim for roughly 50 to 60 characters; Google truncates by pixel width):

```text
City page:      Property for Sale in {City} | {Brand}
Category page:  {Type plural} for {Purpose} in {Location}, {City} | {Brand}
Size filter:    {Size} {Type} for {Purpose} in {Location} | {Brand}
Detail page:    {Beds} Bed {Type} for {Purpose} in {Area}, {City} - {Price}
Agent page:     {Agent name} - Real Estate Agent in {City} | {Brand}
```

**Description patterns** (roughly 120 to 160 characters) should use real numbers from the page:

```text
Browse {count} {type plural} for {purpose} in {location}, priced from {min price} to
{max price}. Photos, sizes in marla and kanal, and verified agent contacts.
```

If a count is zero or very small, do not show it in the description; the page is probably a
`noindex` candidate anyway.

### Next.js: `generateMetadata`

```tsx
// app/[purposeSlug]/[locationSlug]/page.tsx
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCategoryPage } from '@/lib/listings';

type Props = { params: Promise<{ purposeSlug: string; locationSlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { purposeSlug, locationSlug } = await params;
  const page = await getCategoryPage(purposeSlug, locationSlug);
  if (!page) notFound();

  const path = `/${purposeSlug}/${locationSlug}`;
  const title = `${page.typePlural} for ${page.purpose} in ${page.locationName}, ${page.cityName}`;
  const description =
    page.count > 0
      ? `Browse ${page.count} ${page.typePlural.toLowerCase()} for ${page.purpose.toLowerCase()} in ` +
        `${page.locationName}, from ${page.minPriceLabel} to ${page.maxPriceLabel}. Photos and verified agents.`
      : `${page.typePlural} for ${page.purpose.toLowerCase()} in ${page.locationName}, ${page.cityName}.`;

  return {
    title,
    description,
    alternates: { canonical: path },
    // Empty or very thin pages stay crawlable but out of the index.
    robots: page.count >= 3 ? { index: true, follow: true } : { index: false, follow: true },
    openGraph: {
      type: 'website',
      url: path,
      title,
      description,
      images: page.coverImage ? [{ url: page.coverImage, width: 1200, height: 630 }] : undefined,
    },
  };
}
```

Set `metadataBase` once in the root layout so relative canonical and Open Graph URLs become
absolute, and set a title template:

```tsx
// app/layout.tsx
import type { Metadata } from 'next';

export const metadata: Metadata = {
  metadataBase: new URL('https://www.example.com'),
  title: { default: 'Example Property Portal', template: '%s | Example Property Portal' },
};
```

## 4. Canonical URLs

A canonical tag tells search engines which URL is the preferred version of a page.

Rules that work well for portals:

- Every indexable page has a **self-referencing, absolute** canonical:
  `<link rel="canonical" href="https://www.example.com/houses-for-sale-in-dha-lahore">`.
- Sort orders, view modes (`?view=map`), tracking parameters (`utm_*`, `fbclid`) and session
  IDs canonicalise to the clean URL.
- Paginated pages (`?page=2`) canonicalise to **themselves**, not to page 1. Page 2 lists
  different listings; pointing it to page 1 hides those listings' links.
- Filter combinations you have chosen to index (see
  [programmatic-seo.md](programmatic-seo.md)) get a clean path and a self canonical. Filter
  combinations you have not chosen to index get `noindex` or a canonical to the closest indexed
  parent.
- Use one canonical per page. Two different canonicals usually means both are ignored.
- Keep canonicals consistent with internal links, sitemaps, hreflang and redirects. If your
  sitemap lists URL A but the page declares URL B as canonical, search engines receive mixed
  signals.
- Canonical is a hint. If page content differs a lot from the canonical target, search engines
  may choose their own canonical. Use redirects when a URL should not exist at all.

Duplicate content patterns that are common on portals:

| Pattern | Fix |
| --- | --- |
| Same listing reachable at `/property/123` and `/lahore/dha/property/123` | One canonical path; 301 the other |
| Same listing posted by several agents | Pick one primary listing as canonical, or keep both if they genuinely differ (price, agent, photos) |
| Upper and lower case paths, trailing slashes | 301 to the normalised form |
| Search result URLs with query strings in any order | Normalise parameter order, or `noindex` free-text search pages |

## 5. XML sitemaps

Sitemaps list the URLs you want crawled and indexed. They do not force indexing, but they speed
up discovery and give you per-sitemap indexing reports in Search Console.

### Limits and rules (sitemaps.org protocol)

- At most **50,000 URLs** per sitemap file.
- At most **50 MB (52,428,800 bytes) uncompressed** per file. Gzip compression is allowed for
  transfer, but the limit applies to the uncompressed size.
- A **sitemap index** lists sitemap files, also up to 50,000 entries and 50 MB. An index must not
  list other index files.
- Files must be UTF-8. Characters such as `&` must be escaped as `&amp;`.
- The root element must declare `xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"`.
- `<loc>` values must be absolute URLs on the same host (and protocol) as the sitemap, under
  2,048 characters.
- `<lastmod>` uses the W3C Datetime format: `2026-12-01` or `2026-12-01T09:30:00+05:00`.
  Update it only when the page's main content changes (price, status, photos, description), not
  on every build. Google uses `lastmod` when it proves to be consistently accurate.
- Google ignores `<changefreq>` and `<priority>`. They are harmless but optional.

### Splitting sitemaps for a portal

Split by something stable and meaningful so that Search Console reports are useful:

```text
/sitemap.xml                    sitemap index
/sitemap-pages.xml              home, about, tools, guides
/sitemap-cities.xml             city and location hub pages
/sitemap-lahore.xml             category pages and listings for Lahore
/sitemap-karachi.xml            category pages and listings for Karachi
/sitemap-listings-0.xml.gz      listing pages, chunked at well under 50,000 per file
/sitemap-listings-1.xml.gz
```

Include only URLs that return 200, are indexable (no `noindex`) and are their own canonical.
Remove sold or expired listings promptly.

### Next.js: `sitemap.ts`

A single sitemap for static and hub pages:

```ts
// app/sitemap.ts
import type { MetadataRoute } from 'next';
import { getCities } from '@/lib/locations';

const BASE = 'https://www.example.com';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const cities = await getCities();
  return [
    { url: `${BASE}/`, lastModified: new Date() },
    ...cities.map((city) => ({
      url: `${BASE}/properties-for-sale-in-${city.slug}`,
      lastModified: city.updatedAt,
    })),
  ];
}
```

For large listing sets, `generateSitemaps` splits one route into many files:

```ts
// app/listings/sitemap.ts  ->  /listings/sitemap/0.xml, /listings/sitemap/1.xml, ...
import type { MetadataRoute } from 'next';
import { countActiveListings, getActiveListings } from '@/lib/listings';

const BASE = 'https://www.example.com';
const PER_FILE = 45000; // stay safely under the 50,000 URL limit

export async function generateSitemaps() {
  const total = await countActiveListings();
  return Array.from({ length: Math.ceil(total / PER_FILE) }, (_, id) => ({ id }));
}

export default async function sitemap(props: { id: unknown }): Promise<MetadataRoute.Sitemap> {
  // Recent Next.js versions pass id as a Promise; awaiting also works when it is a plain value.
  const id = Number(await props.id);
  const listings = await getActiveListings({ offset: id * PER_FILE, limit: PER_FILE });
  return listings.map((l) => ({ url: `${BASE}/property/${l.slug}`, lastModified: l.updatedAt }));
}
```

`generateSitemaps` does not create a sitemap index for you. Serve one from a route handler and
submit that index in Search Console:

```ts
// app/sitemap-index.xml/route.ts
import { countActiveListings } from '@/lib/listings';

const BASE = 'https://www.example.com';
const PER_FILE = 45000;

export async function GET() {
  const files = Math.ceil((await countActiveListings()) / PER_FILE);
  const locs = [`${BASE}/sitemap.xml`];
  for (let id = 0; id < files; id++) locs.push(`${BASE}/listings/sitemap/${id}.xml`);

  const body =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    locs.map((loc) => `  <sitemap><loc>${loc}</loc></sitemap>`).join('\n') +
    '\n</sitemapindex>\n';

  return new Response(body, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
}
```

If your URLs can contain `&`, `<`, `>` or quotes, escape them before writing XML. Validate the
output with the [sitemap validator](../tools/sitemap-validator):

```bash
node tools/sitemap-validator/cli.js https://www.example.com/sitemap-index.xml --follow --check-urls 25
```

## 6. robots.txt

robots.txt controls **crawling**, not indexing. A disallowed URL can still be indexed (without
its content) if other pages link to it. To keep a page out of search results, allow crawling
and use `noindex`; a page blocked in robots.txt cannot show its `noindex` to the crawler.

Typical portal rules:

```text
User-agent: *
Allow: /
Disallow: /agent/
Disallow: /account/
Disallow: /api/
Disallow: /*?*sort=
Disallow: /*?*view=map

Sitemap: https://www.example.com/sitemap.xml
```

- Block private areas (dashboards, account pages, internal APIs) and parameter patterns that
  only create duplicates, such as sort orders.
- Do not block CSS, JavaScript or image paths needed to render pages.
- Do not block a URL pattern and also rely on `noindex` for it; pick one mechanism per pattern.
- List the sitemap index with an absolute URL.

### Next.js: `robots.ts`

```ts
// app/robots.ts
import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/agent/', '/account/', '/api/', '/*?*sort=', '/*?*view=map'],
      },
    ],
    sitemap: 'https://www.example.com/sitemap.xml',
  };
}
```

## 7. Robots meta and X-Robots-Tag

- `<meta name="robots" content="noindex, follow">` keeps a page out of the index while letting
  crawlers follow its links. Use it for empty filter pages, internal search results and
  low-value combinations.
- `X-Robots-Tag: noindex` does the same in an HTTP header and works for non-HTML files such as
  PDF brochures.
- `max-image-preview:large` allows large image previews, which suits property photos.
- Do not ship `noindex` to production by accident. A common cause is a staging setting that is
  copied to the live site; the metadata checker flags it.

## 8. hreflang (multiple languages)

If you publish English and Urdu versions of pages, link them with hreflang:

```html
<link rel="alternate" hreflang="en-PK" href="https://www.example.com/houses-for-sale-in-lahore">
<link rel="alternate" hreflang="ur-PK" href="https://www.example.com/ur/houses-for-sale-in-lahore">
<link rel="alternate" hreflang="x-default" href="https://www.example.com/houses-for-sale-in-lahore">
```

- Every version lists all versions, including itself.
- Use absolute URLs that are each version's canonical.
- Only use hreflang for real translations or regional variants, not for the same English page.

In Next.js, set `alternates.languages` in `generateMetadata`.

## 9. Structured data delivery

Output JSON-LD in the server-rendered HTML. In Next.js, render a script tag in the page
component and escape `<` so that listing text cannot break out of the script element:

```tsx
export default async function ListingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const listing = await getListing(slug);
  const jsonLd = buildListingJsonLd(listing); // see schema/property-schema-examples.json

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      {/* page content */}
    </>
  );
}
```

Structured data must describe what is visible on the page. See
[property-listing-seo.md](property-listing-seo.md#structured-data-for-listings) and the files in
[`../schema`](../schema).

## 10. Performance and Core Web Vitals

Listing pages are image-heavy and often slow. Focus on:

- **Largest Contentful Paint (LCP)**: usually the main photo. Serve it in a modern format at the
  right size, do not lazy-load it, and consider `fetchpriority="high"`.
- **Interaction to Next Paint (INP)**: keep filter and gallery JavaScript light; avoid long
  tasks when users tap filters.
- **Cumulative Layout Shift (CLS)**: set `width` and `height` (or `aspect-ratio`) on images,
  map placeholders and ad slots.
- Cache category and city pages at the edge, and revalidate them when inventory changes.

See [image-seo.md](image-seo.md) for image details.

## 11. Monitoring

- Submit the sitemap index in Google Search Console and Bing Webmaster Tools.
- Watch the page indexing report for "Crawled - currently not indexed", "Duplicate without
  user-selected canonical" and "Soft 404". On portals these usually point to thin filter pages.
- Check server logs for crawl activity on parameter URLs you meant to block.
- Run the [audit checklist](seo-audit-checklist.md) after major releases.
