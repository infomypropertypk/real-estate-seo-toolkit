// A small, strict, dependency-free XML parser for sitemap validation.
// It checks well-formedness (tag nesting, single root, quoted and unique attributes,
// valid character and entity references) and builds a minimal element tree.
// DTD internal subsets and custom entities are not supported, which is fine for sitemaps.

export class XmlError extends Error {
  constructor(message, line, column) {
    super(`${message} (line ${line}, column ${column})`);
    this.name = 'XmlError';
    this.line = line;
    this.column = column;
  }
}

const NAME_RE = /[A-Za-z_:À-￿][\w.:\-·À-￿]*/y;
const PREDEFINED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function isXmlChar(cp) {
  return cp === 0x9 || cp === 0xa || cp === 0xd || (cp >= 0x20 && cp <= 0xd7ff) ||
    (cp >= 0xe000 && cp <= 0xfffd) || (cp >= 0x10000 && cp <= 0x10ffff);
}

export function parseXml(text) {
  let i = 0;
  const len = text.length;
  if (text.charCodeAt(0) === 0xfeff) i = 1;
  const docStart = i;

  function position(index) {
    let line = 1;
    let last = -1;
    for (let k = 0; k < index && k < len; k++) {
      if (text.charCodeAt(k) === 10) {
        line++;
        last = k;
      }
    }
    return [line, index - last];
  }

  function fail(message, at = i) {
    const [line, column] = position(at);
    throw new XmlError(message, line, column);
  }

  function decode(raw, start) {
    let out = '';
    let k = 0;
    while (k < raw.length) {
      const amp = raw.indexOf('&', k);
      if (amp === -1) {
        out += raw.slice(k);
        break;
      }
      out += raw.slice(k, amp);
      const semi = raw.indexOf(';', amp);
      const ref = semi === -1 ? null : raw.slice(amp + 1, semi);
      if (ref === null || ref.length === 0 || ref.length > 12) fail('Unescaped "&" (write it as &amp;)', start + amp);
      if (ref[0] === '#') {
        const hex = ref[1] === 'x';
        const digits = hex ? ref.slice(2) : ref.slice(1);
        if (!(hex ? /^[0-9a-fA-F]+$/ : /^\d+$/).test(digits)) fail(`Invalid character reference "&${ref};"`, start + amp);
        const cp = parseInt(digits, hex ? 16 : 10);
        if (!isXmlChar(cp)) fail(`Character reference "&${ref};" is not an allowed XML character`, start + amp);
        out += String.fromCodePoint(cp);
      } else if (Object.hasOwn(PREDEFINED, ref)) {
        out += PREDEFINED[ref];
      } else if (/^[A-Za-z_][\w.-]*$/.test(ref)) {
        fail(`Undefined entity "&${ref};"`, start + amp);
      } else {
        fail('Unescaped "&" (write it as &amp;)', start + amp);
      }
      k = semi + 1;
    }
    return out;
  }

  function checkChars(segment, start) {
    for (let k = 0; k < segment.length; k++) {
      const cp = segment.codePointAt(k);
      if (cp > 0xffff) k++;
      if (!isXmlChar(cp)) fail(`Character U+${cp.toString(16).toUpperCase().padStart(4, '0')} is not allowed in XML`, start + k);
    }
  }

  function readName() {
    NAME_RE.lastIndex = i;
    const m = NAME_RE.exec(text);
    if (!m) fail('Expected a name');
    i += m[0].length;
    return m[0];
  }

  function skipWs() {
    const start = i;
    while (i < len && /[ \t\r\n]/.test(text[i])) i++;
    return i > start;
  }

  const doc = { name: '#document', children: [] };
  const stack = [doc];
  let root = null;
  let rootClosed = false;

  while (i < len) {
    const lt = text.indexOf('<', i);
    const end = lt === -1 ? len : lt;
    if (end > i) {
      const segment = text.slice(i, end);
      if (stack.length === 1) {
        if (/\S/.test(segment)) fail(root ? 'Text after the root element' : 'Text before the root element');
      } else {
        checkChars(segment, i);
        if (segment.includes(']]>')) fail('"]]>" is not allowed in text', i + segment.indexOf(']]>'));
        stack[stack.length - 1].text += decode(segment, i);
      }
    }
    if (lt === -1) break;
    i = lt;

    if (text.startsWith('<?', i)) {
      const close = text.indexOf('?>', i + 2);
      if (close === -1) fail('Unterminated processing instruction');
      const target = /^<\?([^\s?]+)/.exec(text.slice(i, close + 2));
      if (target && target[1].toLowerCase() === 'xml') {
        if (target[1] !== 'xml') fail('The XML declaration must be lowercase "<?xml"');
        if (i !== docStart) fail('The XML declaration must be at the very start of the document');
      }
      i = close + 2;
      continue;
    }
    if (text.startsWith('<!--', i)) {
      const close = text.indexOf('-->', i + 4);
      if (close === -1) fail('Unterminated comment');
      if (text.slice(i + 4, close).includes('--')) fail('"--" is not allowed inside a comment');
      i = close + 3;
      continue;
    }
    if (text.startsWith('<![CDATA[', i)) {
      if (stack.length === 1) fail('CDATA section outside the root element');
      const close = text.indexOf(']]>', i + 9);
      if (close === -1) fail('Unterminated CDATA section');
      const content = text.slice(i + 9, close);
      checkChars(content, i + 9);
      stack[stack.length - 1].text += content;
      i = close + 3;
      continue;
    }
    if (text.startsWith('<!DOCTYPE', i)) {
      if (root) fail('DOCTYPE must come before the root element');
      const close = text.indexOf('>', i);
      if (close === -1) fail('Unterminated DOCTYPE');
      if (text.slice(i, close).includes('[')) fail('DOCTYPE internal subsets are not supported in sitemaps');
      i = close + 1;
      continue;
    }
    if (text.startsWith('</', i)) {
      const tagStart = i;
      i += 2;
      const name = readName();
      skipWs();
      if (text[i] !== '>') fail(`Expected ">" to close </${name}`);
      i++;
      if (stack.length === 1) fail(`Unexpected closing tag </${name}>`, tagStart);
      const open = stack.pop();
      if (open.name !== name) fail(`Closing tag </${name}> does not match <${open.name}>`, tagStart);
      if (stack.length === 1) rootClosed = true;
      continue;
    }

    // Start tag
    const tagStart = i;
    i += 1;
    const name = readName();
    const attrs = {};
    let selfClosing = false;
    for (;;) {
      const hadWs = skipWs();
      if (i >= len) fail(`Unterminated start tag <${name}>`, tagStart);
      if (text.startsWith('/>', i)) {
        selfClosing = true;
        i += 2;
        break;
      }
      if (text[i] === '>') {
        i += 1;
        break;
      }
      if (!hadWs) fail(`Expected whitespace before an attribute in <${name}>`);
      const attrName = readName();
      skipWs();
      if (text[i] !== '=') fail(`Attribute "${attrName}" in <${name}> has no value`);
      i++;
      skipWs();
      const quote = text[i];
      if (quote !== '"' && quote !== "'") fail(`Attribute "${attrName}" value must be quoted`);
      const close = text.indexOf(quote, i + 1);
      if (close === -1) fail(`Unterminated value for attribute "${attrName}"`);
      const raw = text.slice(i + 1, close);
      if (raw.includes('<')) fail(`"<" is not allowed in attribute "${attrName}"`, i + 1 + raw.indexOf('<'));
      checkChars(raw, i + 1);
      if (Object.hasOwn(attrs, attrName)) fail(`Duplicate attribute "${attrName}" in <${name}>`);
      attrs[attrName] = decode(raw, i + 1);
      i = close + 1;
    }
    if (stack.length === 1) {
      if (root) fail(`Only one root element is allowed; found a second root <${name}>`, tagStart);
    }
    const element = { name, attrs, children: [], text: '' };
    stack[stack.length - 1].children.push(element);
    if (stack.length === 1) root = element;
    if (!selfClosing) stack.push(element);
    else if (stack.length === 1) rootClosed = true;
  }

  if (stack.length > 1) fail(`Element <${stack[stack.length - 1].name}> is not closed`, len);
  if (!root) fail('The document has no root element', len);
  void rootClosed;
  return root;
}
