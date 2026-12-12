// Small, dependency-free HTML helpers. This is not a full HTML parser: it is tuned for
// reading the metadata that search engines care about (title, meta, link, h1, img, JSON-LD).

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’',
  ldquo: '“', rdquo: '”', hellip: '…', copy: '©',
  reg: '®', trade: '™', middot: '·', bull: '•',
  laquo: '«', raquo: '»', rarr: '→', larr: '←', times: '×',
};

export function decodeEntities(text) {
  return text.replace(/&(#[xX][0-9a-fA-F]+|#\d+|[a-zA-Z][a-zA-Z0-9]*);/g, (match, entity) => {
    if (entity[0] === '#') {
      const hex = entity[1] === 'x' || entity[1] === 'X';
      const codePoint = hex ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      try {
        return String.fromCodePoint(codePoint);
      } catch {
        return match;
      }
    }
    const value = NAMED_ENTITIES[entity] ?? NAMED_ENTITIES[entity.toLowerCase()];
    return value ?? match;
  });
}

export function parseAttributes(source) {
  const attrs = {};
  const re = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(source)) !== null) {
    const name = m[1].toLowerCase();
    if (Object.hasOwn(attrs, name)) continue; // first occurrence wins, as in browsers
    attrs[name] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

/**
 * Split a document into JSON-LD script bodies and the remaining markup with comments,
 * scripts, styles, templates, noscript blocks and inline SVG removed.
 */
export function prepareDocument(html) {
  let rest = html.replace(/<!--[\s\S]*?-->/g, '');
  const jsonLd = [];
  rest = rest.replace(/<script\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/script\s*>/gi, (all, attrSrc, body) => {
    const attrs = parseAttributes(attrSrc);
    const type = (attrs.type || '').trim().toLowerCase();
    if (type === 'application/ld+json') jsonLd.push(body);
    return ' ';
  });
  rest = rest
    .replace(/<style\b[\s\S]*?<\/style\s*>/gi, ' ')
    .replace(/<template\b[\s\S]*?<\/template\s*>/gi, ' ')
    .replace(/<noscript\b[\s\S]*?<\/noscript\s*>/gi, ' ')
    .replace(/<svg\b[\s\S]*?<\/svg\s*>/gi, ' ');
  return { markup: rest, jsonLd };
}

/** Attributes of every start tag with the given name. */
export function findTags(markup, tagName) {
  const re = new RegExp(`<${tagName}\\b((?:[^>"']|"[^"]*"|'[^']*')*)>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(markup)) !== null) out.push(parseAttributes(m[1].replace(/\/\s*$/, '')));
  return out;
}

/** Elements with inner content, for non-void tags such as title and h1. */
export function findElements(markup, tagName) {
  const re = new RegExp(`<${tagName}\\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\\s\\S]*?)<\\/${tagName}\\s*>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(markup)) !== null) out.push({ attrs: parseAttributes(m[1]), inner: m[2] });
  return out;
}

export function textContent(inner) {
  return decodeEntities(inner.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}
