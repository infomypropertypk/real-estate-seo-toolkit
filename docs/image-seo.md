# Image Optimisation for Property Portals

Photos are the most important content on a listing page for users and the largest cost for
page speed. This guide covers file handling, markup, accessibility and discovery.

## File formats and sizes

- Serve WebP or AVIF, with JPEG as a fallback where needed.
- Generate several widths (for example 400, 800, 1200 and 1600 pixels) and let the browser
  choose with `srcset` and `sizes`.
- Compress to a sensible quality (for example 70 to 80 for WebP photos). Check visually.
- Strip unneeded metadata, but keep orientation correct.
- Serve images from a CDN with long cache lifetimes and versioned file names.

## Markup

```html
<img
  src="https://www.example.com/images/listings/10452/lounge-800.webp"
  srcset="https://www.example.com/images/listings/10452/lounge-400.webp 400w,
          https://www.example.com/images/listings/10452/lounge-800.webp 800w,
          https://www.example.com/images/listings/10452/lounge-1200.webp 1200w"
  sizes="(max-width: 768px) 100vw, 800px"
  width="800"
  height="533"
  alt="Lounge with large windows and wooden flooring in a 3 bed apartment, Gulberg III"
  fetchpriority="high">
```

- Always set `width` and `height` (or CSS `aspect-ratio`) to prevent layout shift.
- Do not lazy-load the main listing photo; it is usually the Largest Contentful Paint element.
  Lazy-load gallery images below it with `loading="lazy"`.
- Use real `<img>` elements for photos you want indexed. Images set only as CSS backgrounds are
  not indexed as images.

In Next.js, `next/image` handles `srcset`, sizes and lazy loading; set `priority` on the main
photo.

## Alt text

Alt text describes the image for people using screen readers and helps search engines
understand it.

- Describe what the photo shows, with useful specifics: "Front elevation of a double storey
  10 marla house with a car porch in DHA Phase 6".
- Do not repeat the same alt text on every photo in a gallery. Describe each room or view.
- Do not stuff keywords ("house for sale lahore house dha house").
- Decorative images (icons, dividers) should have an empty `alt=""` so screen readers skip them.
- If alt text is generated from listing data, combine the room or view label with the
  property summary, and let agents edit it.

The [metadata checker](../tools/metadata-checker) reports how many images lack an alt
attribute.

## File names and URLs

- Use descriptive, stable file names: `/images/listings/10452/master-bedroom-1200.webp` is
  better than `/img/IMG_8823.jpg`.
- Keep image URLs stable. If a URL changes on every deploy, search engines need to rediscover
  every image.

## Open Graph images

Listings are shared heavily on WhatsApp and social networks. Provide:

- `og:image` with an absolute URL to a 1200 x 630 pixel (or similar) photo.
- `og:image:alt` describing it.
- A fallback image per city or category when a listing has no photo.

## Image sitemaps

For portals with many listing photos, image sitemap extensions help discovery:

```xml
<url>
  <loc>https://www.example.com/property/3-bed-apartment-for-sale-gulberg-lahore-10452</loc>
  <image:image>
    <image:loc>https://www.example.com/images/listings/10452/lounge-1200.webp</image:loc>
  </image:image>
</url>
```

Declare `xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"` on the `<urlset>`
element. The [sitemap validator](../tools/sitemap-validator) accepts extension elements such as
`image:image` and validates the standard elements around them.

## Watermarks and duplicates

- Keep watermarks small and away from the centre of the photo, so photos remain useful in image
  search.
- The same photo reused across many listings by an agent weakens the uniqueness of those pages.
  Encourage original photos per listing.

## Structured data

Include the main listing photos in the `image` property of the `RealEstateListing` markup (see
[../schema/property-schema-examples.json](../schema/property-schema-examples.json)). Use the same
URLs that appear on the page.
