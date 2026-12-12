# Local SEO: City and Location Landing Pages

Property search is local by nature. People search for a purpose and a place: "flats for rent in
Clifton Karachi", "plots for sale in Bahria Town Rawalpindi". This guide covers the pages and
signals that answer those searches.

## The location hierarchy

Model locations as a tree and give each level its own page:

```text
Country (Pakistan)
└── City (Lahore)
    └── Area or housing society (DHA Lahore)
        └── Phase, sector or block (DHA Phase 6)
```

Store each location once, with a stable ID, a display name, a URL slug, its parent, its
coordinates and any common alternative spellings ("Gulshan-e-Iqbal", "Gulshan e Iqbal"). The
URL slug should be chosen once and kept; if it has to change, 301 the old URL.

## City landing pages

A city page such as "Property for Sale in Lahore" is a hub. It should:

- Have a clear `<h1>` and title that match the main query, for example
  "Property for Sale in Lahore".
- Open with a short, factual introduction written for that city: which areas have the most
  inventory, typical price ranges by property type, and what buyers commonly look for. Generate
  numbers from your data and refresh them regularly.
- Link to the most important areas and societies, with listing counts.
- Link to property type pages for the city (houses, flats, plots, commercial) for both sale and
  rent.
- Show a sample of current listings with crawlable links.
- Link to helpful tools and guides for the city: price trends, area guides, an area unit
  converter.
- Include BreadcrumbList structured data (Home > Lahore).

See [../examples/city-location-page.md](../examples/city-location-page.md) for a full page
outline.

## Area and society pages

Area pages ("Houses for Sale in DHA Lahore") usually match the highest-intent searches. Make
each one genuinely different from its neighbours:

- Listing counts and price ranges for that area, by property type and size.
- The phases, sectors or blocks within the area, with links.
- Nearby areas, with links, so users and crawlers can move sideways.
- Short area notes that are true and useful: access roads, nearby schools and hospitals,
  development status, possession status for plots. Avoid generic filler that could describe any
  area.
- A map, with the area's coordinates in `Place` markup if you describe the place.

## Avoiding doorway pages

Pages created only to rank for a place name, with the same text and no real inventory, are
treated as doorway pages and can harm the whole site. Signs of a doorway page:

- The same paragraph with only the city or area name swapped.
- No listings, or the same listings as the parent page.
- A page exists for every town in the country but you have inventory in only a few.

Create a location page when you have inventory or genuinely useful information for it. See
[programmatic-seo.md](programmatic-seo.md) for thresholds.

## Google Business Profile and agency offices

If you or the agencies you list have physical offices:

- Create a Google Business Profile for each real office, with the same name, address and phone
  number (NAP) used on the website.
- Give each office its own page on the website with the address, opening hours, map and
  contact details, and `RealEstateAgent` markup (see
  [../schema/organization-schema.json](../schema/organization-schema.json)).
- Do not create profiles or pages for addresses where you have no staffed office.
- Encourage genuine client reviews on the profile. Do not mark up reviews on your own site
  that you collected yourself as third-party ratings.

## Consistent naming

Local search depends on recognising place names. For each location:

- Use the most common spelling in titles and headings, and mention common alternatives in the
  body text where natural.
- Keep names consistent between URL, title, `<h1>`, breadcrumbs and structured data.
- Use the same city names that appear in addresses (`addressLocality`) in structured data.

## Multilingual local pages

If you offer Urdu versions of city and area pages, translate the content properly rather than
machine-translating templates, and connect the versions with hreflang (see
[technical-seo.md](technical-seo.md#8-hreflang-multiple-languages)).

## Measuring local performance

In Search Console, group pages by city with URL filters (for example pages containing
`-in-lahore`) and compare impressions, clicks and indexing per city. Splitting sitemaps by city
gives the same view in the sitemap indexing reports.
