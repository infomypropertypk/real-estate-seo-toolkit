# Example: City and Location Landing Page

This example outlines a city landing page, "Property for Sale in Lahore", and a location page
beneath it. Values are illustrative; generate real figures from your own data.

## URL

```text
https://www.example.com/properties-for-sale-in-lahore
https://www.example.com/properties-for-sale-in-dha-lahore
```

## Head

```html
<title>Property for Sale in Lahore | Example Property Portal</title>
<meta name="description" content="Browse 8,420 houses, flats, plots and commercial properties for sale in Lahore. Compare prices by area, from DHA and Bahria Town to Gulberg and Johar Town.">
<link rel="canonical" href="https://www.example.com/properties-for-sale-in-lahore">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:title" content="Property for Sale in Lahore">
<meta property="og:description" content="Houses, flats, plots and commercial property for sale across Lahore.">
<meta property="og:url" content="https://www.example.com/properties-for-sale-in-lahore">
<meta property="og:image" content="https://www.example.com/images/og/lahore-1200x630.jpg">
```

## Page outline

```text
Breadcrumb: Home > Lahore

H1: Property for Sale in Lahore

Intro (data-driven, 80 to 150 words):
  Number of active listings, split by type. Price ranges for common sizes
  (5 marla, 10 marla, 1 kanal). The areas with the most listings this month.

Section: Browse by property type
  Houses for sale in Lahore (count)
  Flats for sale in Lahore (count)
  Plots for sale in Lahore (count)
  Commercial property for sale in Lahore (count)
  Link to: Property for rent in Lahore

Section: Popular areas in Lahore
  DHA Lahore (count), Bahria Town Lahore (count), Gulberg (count), Johar Town (count), ...
  Each links to the area page.

Section: Latest listings
  12 listing cards, each an <a href> to the detail page, with photo, price, size, area.
  Link: View all property for sale in Lahore (paginated listing URL)

Section: Lahore price trends
  Short summary and link to the price index tool.

Section: Questions buyers ask (optional)
  Two to four real questions with concise answers, for example how marla size is measured
  in Lahore.

Section: Nearby cities
  Links to Sheikhupura, Kasur, Gujranwala city pages, where you have inventory.
```

## Structured data

```json
{
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  "url": "https://www.example.com/properties-for-sale-in-lahore",
  "name": "Property for Sale in Lahore",
  "description": "Houses, flats, plots and commercial property for sale across Lahore.",
  "about": {
    "@type": "City",
    "name": "Lahore"
  },
  "breadcrumb": {
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://www.example.com/" },
      { "@type": "ListItem", "position": 2, "name": "Lahore" }
    ]
  }
}
```

## Location page differences

The area page ("Property for Sale in DHA Lahore") follows the same pattern with:

- Breadcrumb: Home > Lahore > DHA Lahore.
- Phases or blocks within the area instead of popular areas, plus nearby areas.
- Area notes maintained by people: main roads, development status by phase, nearby schools and
  hospitals.
- Indexed only while it meets the listing threshold described in
  [../docs/programmatic-seo.md](../docs/programmatic-seo.md).

## Checks before publishing

```bash
node tools/metadata-checker/cli.js https://www.example.com/properties-for-sale-in-lahore
```

Expect: one title, one description, a self canonical, no `noindex`, one `<h1>`, valid JSON-LD,
and alt text on listing photos.
