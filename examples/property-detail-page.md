# Example: Property Detail Page

An outline for a single listing page, with metadata and structured data that match the visible
content. Values are illustrative.

## URL

```text
https://www.example.com/property/10-marla-house-for-rent-bahria-town-rawalpindi-20817
```

The trailing number is the listing ID. The server looks up the listing by ID and returns a 301
to the current slug if the requested slug differs.

## Head

```html
<title>10 Marla House for Rent in Bahria Town Phase 4, Rawalpindi - PKR 185,000/month</title>
<meta name="description" content="Double storey 10 marla house with 4 bedrooms, servant quarter and a lawn, for rent in Bahria Town Phase 4, Rawalpindi. PKR 185,000 per month. Available from January.">
<link rel="canonical" href="https://www.example.com/property/10-marla-house-for-rent-bahria-town-rawalpindi-20817">
<meta property="og:type" content="website">
<meta property="og:title" content="10 Marla House for Rent in Bahria Town Phase 4">
<meta property="og:description" content="4 bedrooms, servant quarter, lawn. PKR 185,000 per month.">
<meta property="og:url" content="https://www.example.com/property/10-marla-house-for-rent-bahria-town-rawalpindi-20817">
<meta property="og:image" content="https://www.example.com/images/listings/20817/front-1200x630.webp">
```

## Page outline

```text
Breadcrumb: Home > Rawalpindi > Bahria Town Rawalpindi > Houses for Rent in Bahria Town > This listing

H1: 10 Marla House for Rent in Bahria Town Phase 4, Rawalpindi

Key facts (visible, and identical to the structured data):
  Rent: PKR 185,000 per month       Lease: 12 months
  Size: 10 marla (2,250 sq ft at 225 sq ft per marla)
  Bedrooms: 4   Bathrooms: 5   Pets: not allowed
  Posted: 2 December 2026

Gallery: main photo (not lazy-loaded), then lazy-loaded photos, each with its own alt text.

Description: written for this property by the agent or owner.

Features: lawn, servant quarter, double kitchen, gas, backup water tank.

Location: Street 12, Bahria Town Phase 4, with a map.

Contact: agent card with phone and WhatsApp buttons.

Similar listings: 6 active houses for rent in Bahria Town, each linked.

Links: Houses for rent in Bahria Town Rawalpindi, Houses for sale in Bahria Town Rawalpindi.
```

## Structured data

```json
{
  "@context": "https://schema.org",
  "@type": "RealEstateListing",
  "url": "https://www.example.com/property/10-marla-house-for-rent-bahria-town-rawalpindi-20817",
  "name": "10 Marla House for Rent in Bahria Town Phase 4, Rawalpindi",
  "datePosted": "2026-12-02",
  "image": "https://www.example.com/images/listings/20817/front-1200x800.webp",
  "leaseLength": {
    "@type": "QuantitativeValue",
    "value": 12,
    "unitCode": "MON"
  },
  "offers": {
    "@type": "Offer",
    "priceCurrency": "PKR",
    "priceSpecification": {
      "@type": "UnitPriceSpecification",
      "price": 185000,
      "priceCurrency": "PKR",
      "unitCode": "MON"
    }
  },
  "mainEntity": {
    "@type": "SingleFamilyResidence",
    "numberOfBedrooms": 4,
    "numberOfBathroomsTotal": 5,
    "petsAllowed": false,
    "floorSize": {
      "@type": "QuantitativeValue",
      "value": 2250,
      "unitCode": "FTK"
    },
    "address": {
      "@type": "PostalAddress",
      "streetAddress": "Street 12, Bahria Town Phase 4",
      "addressLocality": "Rawalpindi",
      "addressRegion": "Punjab",
      "addressCountry": "PK"
    }
  }
}
```

Add a separate BreadcrumbList block that matches the visible breadcrumb (see
[../schema/breadcrumb-schema.json](../schema/breadcrumb-schema.json)).

## When the listing is rented out

- Replace contact buttons with a "This house has been rented" notice and links to similar
  listings.
- Keep the page indexable for a limited period if it has traffic or links, then return 410.
- Remove it from the listing sitemap when it becomes non-indexable.

See [../docs/property-listing-seo.md](../docs/property-listing-seo.md) for the reasoning.
