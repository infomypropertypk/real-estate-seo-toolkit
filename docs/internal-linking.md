# Internal Linking and Breadcrumb Architecture

Internal links decide how crawlers discover listings and how importance flows through a portal.
On a site with thousands of short-lived listings, link architecture matters more than on most
sites.

## Target structure

```text
Home
├── City hubs (Lahore, Karachi, Islamabad, ...)
│   ├── Purpose + type categories for the city (Houses for Sale in Lahore)
│   └── Area and society hubs (DHA Lahore, Bahria Town Lahore)
│       ├── Purpose + type categories for the area (Houses for Sale in DHA Lahore)
│       │   └── Property detail pages
│       └── Sub-area pages (DHA Phase 6)
├── Tools and guides (price index, area converter, area guides)
└── Agent and agency directory
```

Aim for every indexable page to be reachable within three or four clicks from the home page,
through plain `<a href>` links.

## Link types and where to use them

| Link type | Purpose | Example |
| --- | --- | --- |
| Main navigation | Reach top cities and purposes | Buy, Rent, Lahore, Karachi |
| Breadcrumbs | Show hierarchy; link each level upward | Home > Lahore > DHA Lahore > Houses for Sale |
| Hub lists | Link from a city or area to its children, with listing counts | "Popular areas in Lahore" |
| Sideways links | Connect related categories and nearby areas | "Flats for rent in DHA Lahore", "Houses for sale in Askari" |
| Listing cards | Connect categories to detail pages | Each card links to its listing |
| Detail page links | Link back up and to similar listings | "More houses in DHA Phase 6" |
| Content links | Link from guides and tools to relevant categories | Area guide links to its for-sale and for-rent pages |

## Anchor text

- Use descriptive anchors that match the target page: "Houses for sale in DHA Lahore", not
  "click here" or "view more".
- Keep anchors natural. Repeating the exact same keyword-rich anchor dozens of times in a
  footer adds little.
- Footer link blocks with hundreds of city and area links help little and dilute pages; link to
  the most important hubs and let hub pages carry the rest.

## Breadcrumb architecture

Breadcrumbs should follow the location and category hierarchy, not the user's click path, so
every page has one stable trail:

```text
Home > Lahore > DHA Lahore > Houses for Sale in DHA Lahore > 10 Marla House in DHA Phase 6
```

Rules:

- Every page below the home page has a breadcrumb trail.
- Each item except the last links to its page. The last item is the current page.
- The visible breadcrumb and the BreadcrumbList structured data match exactly: same names,
  same order, same URLs.
- Use canonical URLs in breadcrumb links.
- A listing appears under one breadcrumb trail, even if it shows on many category pages.

Visible HTML:

```html
<nav aria-label="Breadcrumb">
  <ol>
    <li><a href="https://www.example.com/">Home</a></li>
    <li><a href="https://www.example.com/properties-for-sale-in-lahore">Lahore</a></li>
    <li><a href="https://www.example.com/houses-for-sale-in-dha-lahore">Houses for Sale in DHA Lahore</a></li>
    <li aria-current="page">10 Marla House for Sale in DHA Phase 6</li>
  </ol>
</nav>
```

Matching structured data:

```json
{
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "itemListElement": [
    { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.example.com/" },
    { "@type": "ListItem", "position": 2, "name": "Lahore", "item": "https://www.example.com/properties-for-sale-in-lahore" },
    { "@type": "ListItem", "position": 3, "name": "Houses for Sale in DHA Lahore", "item": "https://www.example.com/houses-for-sale-in-dha-lahore" },
    { "@type": "ListItem", "position": 4, "name": "10 Marla House for Sale in DHA Phase 6" }
  ]
}
```

A longer example is in [../schema/breadcrumb-schema.json](../schema/breadcrumb-schema.json).

## Linking to listings that churn

- Category pages should show the newest or most relevant listings first, so new listings get
  links quickly.
- Detail pages should link to similar active listings, which helps crawlers move through
  inventory.
- Listing sitemaps complement links but do not replace them.
- When a listing expires, remove links to it from categories and similar-listing blocks.

## Orphan pages

An orphan page has no internal links pointing to it. Common causes on portals are listings
that dropped off page 50 of a category, and location pages not linked from any hub. To find
them, compare the URLs in your sitemaps with the URLs found by a crawler starting from the home
page. Fix orphans by adding hub links or by removing the page from the index if it is not
worth linking.

## Nofollow

Use `rel="nofollow"` (or `rel="sponsored"` for paid placements) for links you do not vouch for,
such as user-submitted external links. Do not use nofollow on internal links to control crawling;
use the techniques in [programmatic-seo.md](programmatic-seo.md) instead.
