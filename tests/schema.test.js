// Checks every file in schema/ (and every ```json block in docs/ and examples/):
// it must parse as JSON, carry a schema.org @context, and use only types and properties from
// the allow-lists below. Each entry was checked against the schema.org vocabulary
// (https://schema.org/version/latest/schemaorg-current-https.jsonld), including that the
// property is defined for the types it is used on. Extend the lists only after the same check.

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

export const ALLOWED_TYPES = new Set([
  'Organization', 'RealEstateAgent', 'LocalBusiness', 'ProfessionalService', 'Person',
  'WebSite', 'WebPage', 'CollectionPage', 'ItemPage', 'SearchAction', 'EntryPoint',
  'BreadcrumbList', 'ItemList', 'ListItem',
  'RealEstateListing', 'Offer', 'PriceSpecification', 'UnitPriceSpecification',
  'Place', 'Accommodation', 'Residence', 'House', 'SingleFamilyResidence', 'Apartment',
  'City', 'Country', 'AdministrativeArea',
  'PostalAddress', 'GeoCoordinates', 'ContactPoint', 'OpeningHoursSpecification',
  'QuantitativeValue', 'PropertyValue', 'LocationFeatureSpecification', 'ImageObject',
  'FAQPage', 'Question', 'Answer',
]);

export const ALLOWED_PROPERTIES = new Set([
  // Thing
  'name', 'alternateName', 'description', 'url', 'image', 'sameAs', 'mainEntityOfPage',
  'additionalType', 'identifier',
  // Organization / LocalBusiness
  'legalName', 'logo', 'email', 'telephone', 'foundingDate', 'areaServed', 'address',
  'contactPoint', 'parentOrganization', 'openingHoursSpecification', 'knowsLanguage', 'geo',
  'priceRange',
  // ContactPoint
  'contactType', 'availableLanguage',
  // OpeningHoursSpecification
  'dayOfWeek', 'opens', 'closes',
  // PostalAddress
  'streetAddress', 'addressLocality', 'addressRegion', 'postalCode', 'addressCountry',
  // GeoCoordinates
  'latitude', 'longitude',
  // WebSite / WebPage / CreativeWork
  'inLanguage', 'publisher', 'potentialAction', 'about', 'mainEntity', 'breadcrumb',
  'datePosted', 'dateModified', 'datePublished', 'offers', 'leaseLength', 'primaryImageOfPage',
  // Actions
  'target', 'urlTemplate', 'query-input',
  // Lists
  'itemListElement', 'position', 'item', 'numberOfItems', 'itemListOrder',
  // Offers and prices
  'price', 'priceCurrency', 'businessFunction', 'seller', 'priceSpecification', 'availability',
  'validFrom', 'unitCode', 'unitText',
  // Accommodation and Place
  'numberOfRooms', 'numberOfBedrooms', 'numberOfBathroomsTotal', 'numberOfFullBathrooms',
  'floorLevel', 'floorSize', 'yearBuilt', 'amenityFeature', 'petsAllowed', 'additionalProperty',
  'containedInPlace', 'accommodationCategory',
  // QuantitativeValue / PropertyValue
  'value', 'minValue', 'maxValue',
  // FAQ
  'acceptedAnswer', 'text',
]);

function walk(value, visit, where = '$') {
  if (Array.isArray(value)) value.forEach((v, i) => walk(v, visit, `${where}[${i}]`));
  else if (value && typeof value === 'object') {
    visit(value, where);
    for (const [k, v] of Object.entries(value)) if (k !== '@context') walk(v, visit, `${where}.${k}`);
  }
}

/** Returns a list of problems; an empty list means the document passes. */
export function checkJsonLd(doc) {
  const problems = [];
  const top = Array.isArray(doc) ? doc : [doc];
  top.forEach((node, i) => {
    if (!node || typeof node !== 'object' || Array.isArray(node)) problems.push(`item ${i} is not an object`);
    else if (!/^https:\/\/schema\.org\/?$/.test(node['@context'] ?? '')) problems.push(`item ${i} must use "@context": "https://schema.org"`);
  });
  walk(doc, (node, where) => {
    const isReference = Object.keys(node).length === 1 && '@id' in node;
    if (!isReference && node['@type'] === undefined && !('@graph' in node)) {
      problems.push(`${where} has no @type`);
    }
    for (const t of [].concat(node['@type'] ?? [])) {
      if (!ALLOWED_TYPES.has(t)) problems.push(`${where} uses type "${t}", which is not on the allow-list`);
    }
    for (const key of Object.keys(node)) {
      if (key.startsWith('@')) {
        if (!['@context', '@type', '@id', '@graph'].includes(key)) problems.push(`${where} uses unsupported keyword ${key}`);
      } else if (!ALLOWED_PROPERTIES.has(key)) {
        problems.push(`${where} uses property "${key}", which is not on the allow-list`);
      }
    }
    if (node['@type'] === 'BreadcrumbList' || node['@type'] === 'ItemList') {
      const items = node.itemListElement;
      if (!Array.isArray(items) || items.length === 0) problems.push(`${where} has no itemListElement`);
      else items.forEach((it, idx) => {
        if (it.position !== idx + 1) problems.push(`${where} item ${idx} has position ${it.position}, expected ${idx + 1}`);
      });
    }
  });
  return problems;
}

function jsonFiles(dir) {
  return readdirSync(path.join(ROOT, dir)).filter((f) => f.endsWith('.json')).map((f) => path.join(dir, f));
}

function markdownJsonBlocks(dir) {
  const out = [];
  for (const f of readdirSync(path.join(ROOT, dir)).filter((n) => n.endsWith('.md'))) {
    const text = readFileSync(path.join(ROOT, dir, f), 'utf8');
    const re = /```json\r?\n([\s\S]*?)```/g;
    let m;
    let n = 0;
    while ((m = re.exec(text)) !== null) out.push({ name: `${dir}/${f} block ${++n}`, body: m[1] });
  }
  return out;
}

describe('schema/ files', () => {
  const files = jsonFiles('schema');

  test('the expected files exist', () => {
    const names = files.map((f) => path.basename(f)).sort();
    assert.deepEqual(names, [
      'breadcrumb-schema.json',
      'organization-schema.json',
      'property-schema-examples.json',
      'website-schema.json',
    ]);
  });

  for (const file of files) {
    test(`${file} parses and uses only allow-listed schema.org types and properties`, () => {
      const doc = JSON.parse(readFileSync(path.join(ROOT, file), 'utf8'));
      assert.deepEqual(checkJsonLd(doc), []);
    });
  }
});

describe('JSON blocks in documentation', () => {
  const blocks = [...markdownJsonBlocks('docs'), ...markdownJsonBlocks('examples')];

  test('documentation contains JSON-LD examples', () => {
    assert.ok(blocks.length > 0);
  });

  for (const block of blocks) {
    test(`${block.name} parses and passes the allow-list`, () => {
      const doc = JSON.parse(block.body);
      assert.deepEqual(checkJsonLd(doc), []);
    });
  }
});

describe('allow-list checker', () => {
  test('rejects invented types and properties', () => {
    const problems = checkJsonLd({
      '@context': 'https://schema.org',
      '@type': 'PropertyListing',
      bedrooms: 3,
    });
    assert.equal(problems.length, 2);
  });

  test('rejects a missing @context and broken breadcrumb positions', () => {
    const problems = checkJsonLd({
      '@type': 'BreadcrumbList',
      itemListElement: [{ '@type': 'ListItem', position: 2, name: 'Home' }],
    });
    assert.equal(problems.length, 2);
  });
});
