/**
 * Allowlist HTML sanitizer for note and journal bodies (no DOM required, works on Hermes).
 * Mirrors the prototype's final sanitize (l.167):
 *  - allowed tags only; any other element is replaced by its text content
 *  - script/style/iframe/etc. are dropped together with their content
 *  - every attribute is removed except: img[src] (data:image png/jpeg/webp/gif base64, or a local
 *    file: URI for native attachments), input[type=checkbox][checked], a[href] (http/https only)
 */

const ALLOWED = new Set([
  'b', 'strong', 'i', 'em', 'u', 'br', 'div', 'p', 'ul', 'ol', 'li', 'img', 'span', 'h1', 'h2', 'h3',
  'blockquote', 'table', 'tbody', 'thead', 'tr', 'th', 'td', 'details', 'summary', 'pre', 'code', 'hr', 'input', 'a',
]);
const VOID = new Set(['br', 'img', 'hr', 'input']);
/** Elements whose content is never shown as text. */
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'svg', 'math', 'head', 'title', 'textarea', 'select', 'xmp', 'noembed', 'noframes']);

const IMG_SRC = /^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=\s]*$/i;
const FILE_SRC = /^file:\/\/\/[^"'<>\s]+$/i;
const HREF = /^https?:\/\/[^\s"'<>]+$/i;

const escText = (s: string) => s.replace(/&(?![a-z]+;|#\d+;|#x[0-9a-f]+;)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function decodeEntities(s: string) {
  return s
    .replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(amp|lt|gt|quot|apos|#39);/g, (m) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&#39;': "'" })[m]!);
}

function parseAttrs(src: string) {
  const attrs: Record<string, string> = {};
  const re = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  return attrs;
}

function cleanAttrs(tag: string, attrs: Record<string, string>): string | null {
  if (tag === 'img') {
    const s = (attrs.src || '').trim();
    if (!IMG_SRC.test(s) && !FILE_SRC.test(s)) return null; // drop the image entirely
    return ` src="${escAttr(s)}"`;
  }
  if (tag === 'input') return ' type="checkbox"' + ('checked' in attrs ? ' checked=""' : '');
  if (tag === 'a') {
    const h = (attrs.href || '').trim();
    return HREF.test(h) ? ` href="${escAttr(h)}" rel="noopener noreferrer" target="_blank"` : '';
  }
  return '';
}

export function sanitizeHtml(html: string | null | undefined): string {
  const src = String(html ?? '');
  let out = '';
  let i = 0;
  const open: string[] = []; // stack of allowed open tags
  let dropDepth = 0; // > 0 while inside a dropped-with-content element
  let dropTag = '';

  while (i < src.length) {
    const lt = src.indexOf('<', i);
    if (lt < 0) {
      if (!dropDepth) out += escText(src.slice(i));
      break;
    }
    if (!dropDepth) out += escText(src.slice(i, lt));

    // comments, doctype, CDATA, processing instructions
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4);
      i = end < 0 ? src.length : end + 3;
      continue;
    }
    if (src[lt + 1] === '!' || src[lt + 1] === '?') {
      const end = src.indexOf('>', lt);
      i = end < 0 ? src.length : end + 1;
      continue;
    }

    const m = /^<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/.exec(src.slice(lt));
    if (!m) {
      // a stray '<' that isn't a tag: keep it as text
      if (!dropDepth) out += '&lt;';
      i = lt + 1;
      continue;
    }
    i = lt + m[0].length;
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();

    if (dropDepth) {
      if (tag === dropTag) dropDepth += closing ? -1 : m[3].trim().endsWith('/') ? 0 : 1;
      continue;
    }
    if (DROP_WITH_CONTENT.has(tag)) {
      if (!closing && !m[3].trim().endsWith('/')) {
        dropDepth = 1;
        dropTag = tag;
      }
      continue;
    }
    if (!ALLOWED.has(tag)) continue; // unwrap: the text inside is kept, the tag is not

    if (closing) {
      if (VOID.has(tag)) continue;
      const at = open.lastIndexOf(tag);
      if (at < 0) continue;
      while (open.length > at) out += `</${open.pop()}>`;
      continue;
    }
    const attrs = cleanAttrs(tag, parseAttrs(m[3]));
    if (attrs === null) continue;
    out += `<${tag}${attrs}>`;
    if (!VOID.has(tag)) open.push(tag);
  }
  while (open.length) out += `</${open.pop()}>`;
  return out;
}

/** Only http(s) URLs are ever stored as links. */
export const isSafeWebUrl = (url: string) => HREF.test(url.trim());
