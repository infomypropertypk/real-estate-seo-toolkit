# Real Estate SEO Basics

This guide explains how search works for property portals and agency websites, and where to
spend effort first. The other documents in this folder go deeper into each topic.

## How people search for property

Property searches follow a small number of patterns, and a portal's page types should map to
them directly:

| Search pattern | Example query | Page type that answers it |
| --- | --- | --- |
| Purpose + city | "property for sale in Lahore" | City landing page |
| Property type + purpose + city | "flats for rent in Karachi" | Category page (type + purpose + city) |
| Type + purpose + area | "houses for sale in DHA Lahore" | Location (area or society) page |
| Size + type + area | "10 marla house for sale in Bahria Town" | Filtered category page, only if demand and inventory exist |
| A specific listing | "3 bed apartment Gulberg III 1850 sq ft" | Property detail page |
| Research | "DHA Phase 6 plot prices", "marla to square feet" | Area guides, price trends, calculators |
| Agency search | "real estate agents in Islamabad" | Agent and agency directory pages |

The most valuable work on a portal is usually not a single page. It is making sure that each
of these page types exists, is reachable through links, returns unique and useful content, and
is described accurately to search engines.

## The four layers of a portal's SEO

1. **Crawling.** Search engines must be able to find every page you want indexed. This depends
   on internal links, XML sitemaps, robots.txt, server responses and page speed. See
   [technical-seo.md](technical-seo.md) and [internal-linking.md](internal-linking.md).
2. **Indexing.** Once found, a page is indexed only if it is not blocked (for example by
   `noindex`), is not treated as a duplicate of another URL, and offers enough unique value.
   Canonical URLs and noindex rules decide which of your many filter combinations are
   candidates. See [programmatic-seo.md](programmatic-seo.md).
3. **Understanding.** Titles, headings, descriptive copy, breadcrumbs and structured data tell
   search engines what a page is about: which city, area, property type and purpose. See
   [property-listing-seo.md](property-listing-seo.md) and the JSON-LD files in
   [`../schema`](../schema).
4. **Usefulness.** Real inventory, accurate prices, original photos, clear contact options and
   helpful area information are what make a page worth showing. No amount of markup replaces
   them.

## Page types on a property portal

- **Home page**: introduces the brand and links to the main cities, purposes (buy, rent) and
  tools.
- **City landing pages**: for example "Property for Sale in Lahore". These hub pages link to
  areas, property types and popular searches within the city. See
  [local-seo.md](local-seo.md) and [../examples/city-location-page.md](../examples/city-location-page.md).
- **Location pages**: areas, housing societies and phases, such as "DHA Phase 6, Lahore" or
  "Gulshan-e-Iqbal Block 6, Karachi".
- **Category pages**: a property type and purpose within a location, such as "Houses for Sale in
  DHA Lahore" or "Flats for Rent in Clifton Karachi". These carry most of the search demand.
- **Property detail pages**: one listing each. Their lifetime is short, which needs special
  handling (see [property-listing-seo.md](property-listing-seo.md)).
- **Agent and agency pages**: profile pages that list an agent's active inventory.
- **Content and tools**: area guides, price indexes, area unit converters, mortgage
  calculators. These attract research searches and earn links.

## What to prioritise

For an existing portal, the order below usually returns the most for the effort:

1. Make every important page return HTTP 200 with server-rendered HTML that contains the
   title, description, canonical, main heading and listing links. Pages that only render in the
   browser are slower to be processed and easier to get wrong.
2. Decide which URL patterns should be indexed and which should not, and enforce that with
   canonical tags, `noindex` and robots.txt. Most indexing problems on portals come from
   uncontrolled filter and sort parameters.
3. Generate accurate XML sitemaps for the indexable URLs only, split by city or page type, and
   referenced from a sitemap index.
4. Write unique, data-driven titles, descriptions and intro text for city, location and category
   pages.
5. Build breadcrumb navigation and internal links from hubs to categories to listings and back.
6. Add structured data that matches visible content: Organization and WebSite site-wide,
   BreadcrumbList on every page below the home page, and RealEstateListing on listing pages.
7. Optimise images and Core Web Vitals, which matter more on listing-heavy pages than on most
   sites.
8. Measure with Google Search Console and Bing Webmaster Tools: indexing reports, sitemap
   reports and search queries per page type.

## Things that do not help

- Keyword-stuffed titles such as "Houses for Sale Lahore, Houses Lahore, Cheap Houses Lahore".
- Thousands of near-identical pages that differ only by a filter value and have no listings.
- Structured data for content that is not on the page, or invented review ratings.
- The `meta keywords` tag. Google does not use it.
- Buying links or exchanging links at scale.

## What to expect

SEO changes how well search engines can find, understand and present your pages. It does not
guarantee rankings, traffic or indexing of any specific URL, and anyone who promises that is
overselling. Improvements usually show up over weeks to months, and they hold up best when the
site keeps real, current inventory.

## Glossary

- **Canonical URL**: the preferred URL for a page among duplicates, declared with
  `<link rel="canonical">`. It is a strong hint, not a directive.
- **Crawl budget**: roughly, how many URLs a search engine is willing and able to crawl on your
  site in a period. It matters for large portals with many filter combinations.
- **Facet**: a filter dimension such as bedrooms, price range or size.
- **Marla and kanal**: area units used in Pakistan. The size of a marla varies by locality and
  authority (commonly 225 or 272.25 square feet), so state the conversion you use.
- **Soft 404**: a page that returns HTTP 200 but has no real content, for example a filter page
  with zero results. Search engines treat it like a 404.
- **Thin content**: pages with little unique value, such as auto-generated pages with one listing
  and boilerplate text.
