# Property Category and Detail Page Optimisation

Category pages and property detail pages make up most of a portal's URLs. This guide covers how
to make them useful, unique and well described.

## Category pages

A category page combines a property type, a purpose and a location: "Flats for Rent in DHA
Karachi". It is where most search demand lands.

### Content

- `<h1>` that states the type, purpose and location exactly.
- A short summary generated from live data: number of listings, price range, common sizes,
  most-listed sub-areas. Keep the wording varied and only show figures you can compute.
- The listing grid, with each card linking to its detail page using an `<a href>`.
- Filters that users need (price, bedrooms, size), implemented so that only chosen combinations
  create indexable URLs (see [programmatic-seo.md](programmatic-seo.md)).
- Links to related categories: the same type for the opposite purpose, other types in the same
  location, and the same type in nearby locations.
- Optional FAQ content answering real questions about the area. Note that Google limits FAQ rich
  results to well-known government and health sites, so add FAQ content for users, not for
  search features.

### Pagination

- Use crawlable links: `<a href="/flats-for-rent-in-dha-karachi?page=2">`.
- Each page has a self-referencing canonical.
- Keep titles distinct, for example by appending "- Page 2".
- Do not `noindex` page 2 and beyond by default: they are how crawlers reach older listings. If
  pagination runs very deep, improve sub-category linking instead.

## Property detail pages

### URL and title

Use a readable slug plus a stable ID, so the URL keeps working if the title changes:

```text
https://www.example.com/property/3-bed-apartment-for-sale-gulberg-lahore-10452
```

Resolve the page by ID and 301 to the current slug when the slug in the request is outdated.
See [../examples/seo-friendly-urls.md](../examples/seo-friendly-urls.md).

Title pattern: `{Beds} Bed {Type} for {Purpose} in {Area}, {City} - {Price}`.

### Content that makes a listing page useful

- Price with currency and, for rentals, the period ("PKR 185,000 per month").
- Size in the unit buyers use (marla, kanal, square feet), with the conversion basis stated.
- Bedrooms, bathrooms, floor, year built, possession status, and key features.
- An original description written for this property, not a copy of the agent's other listings.
- Original photos with descriptive alt text (see [image-seo.md](image-seo.md)).
- Location: area, block or phase, and a map. Show an approximate area if the owner does not want
  the exact address published, and keep structured data at the same precision.
- Agent or owner contact options and the date posted or updated.
- Links to the category, area and city pages, and to similar listings.

### Duplicate listings

The same property is often posted by several agents. Options:

- Detect duplicates by location, size, price and photos, and show one primary listing with the
  others as alternative contacts.
- If separate pages remain, make sure their content differs (agent, terms, photos) or set a
  canonical to the primary listing.

### Expired, sold and rented listings

Listings expire constantly, and the handling affects both users and crawling:

| Approach | When it fits |
| --- | --- |
| Keep the page, mark it "Sold" or "Rented", remove contact options, show similar listings, keep it indexable for a limited time | The page has links or traffic, and the information stays useful (recent sale price) |
| Return 410 Gone (or 404) | Short-lived listings with no links or traffic |
| 301 redirect to the category page | Only when the category is a close substitute; mass redirects of unrelated pages are treated like soft 404s |

Remove expired listings from sitemaps when they stop being indexable, and update `lastmod`
when a listing's status changes.

## Structured data for listings

Use `RealEstateListing` (a type of web page) for the listing page, `Offer` for the price, and a
place type for the property itself: `Apartment`, `House`, `SingleFamilyResidence`, or `Place`
for plots. Full examples are in
[../schema/property-schema-examples.json](../schema/property-schema-examples.json). A compact
version:

```json
{
  "@context": "https://schema.org",
  "@type": "RealEstateListing",
  "url": "https://www.example.com/property/3-bed-apartment-for-sale-gulberg-lahore-10452",
  "name": "3 Bed Apartment for Sale in Gulberg III, Lahore",
  "datePosted": "2026-11-20",
  "image": "https://www.example.com/images/listings/10452/lounge-1200x800.webp",
  "offers": {
    "@type": "Offer",
    "price": 38500000,
    "priceCurrency": "PKR"
  },
  "mainEntity": {
    "@type": "Apartment",
    "numberOfBedrooms": 3,
    "numberOfBathroomsTotal": 3,
    "floorSize": {
      "@type": "QuantitativeValue",
      "value": 1850,
      "unitCode": "FTK"
    },
    "address": {
      "@type": "PostalAddress",
      "addressLocality": "Lahore",
      "addressRegion": "Punjab",
      "addressCountry": "PK"
    }
  }
}
```

Guidelines:

- Mark up only what is visible on the page, with the same values.
- `floorSize` takes a `QuantitativeValue`. Use UN/CEFACT unit codes: `FTK` for square feet,
  `MTK` for square metres. Marla and kanal have no unit code; use `additionalProperty` with
  `unitText` for them, as in the plot example.
- For rentals, put the monthly amount in a `UnitPriceSpecification` with `unitCode` `MON`.
- Google does not currently offer a dedicated rich result for real estate listings. Structured
  data still helps search engines interpret the page, and BreadcrumbList is used in result
  display. Do not expect markup alone to change rankings.
- Validate with the [metadata checker](../tools/metadata-checker), the Schema Markup Validator
  (validator.schema.org) and Google's Rich Results Test.

## Dynamic metadata checklist

For every category and detail page, check that:

- The title and description are generated from page data and are unique.
- The canonical is absolute and points to the page itself (or the chosen primary).
- The robots meta reflects the indexing rules (for example `noindex` for zero results).
- Open Graph tags include a real photo for sharing on WhatsApp and social networks.
- Breadcrumb markup matches the visible breadcrumb trail.

Run the metadata checker on a sample of each template after every release:

```bash
node tools/metadata-checker/cli.js https://www.example.com/houses-for-sale-in-dha-lahore
```
