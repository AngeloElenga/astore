/**
 * Nettoyage du HTML collé dans l'éditeur (depuis Word, Google Docs ou un site) : mêmes règles que le serveur
 * (App\Support\HtmlSanitizer), qui refait de toute façon le nettoyage avant publication.
 */
const TAGS: Record<string, string[]> = {
  p: ['style'], br: [], hr: [], h2: ['style'], h3: ['style'], h4: ['style'],
  strong: [], b: [], em: [], i: [], u: [], s: [], strike: [], sub: [], sup: [],
  span: ['style'], font: ['color'], mark: ['style'], ul: [], ol: [], li: ['style'],
  blockquote: [], a: ['href'], div: ['style'],
  table: [], thead: [], tbody: [], tr: [], th: [], td: [],
}
const DROP = new Set(['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'svg', 'math', 'noscript', 'template', 'link', 'meta', 'head', 'title', 'o:p', 'xml'])
const CSS = ['color', 'background-color', 'text-align']

const safeColor = (v: string) =>
  /^#[0-9a-f]{3,8}$/i.test(v) || /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/i.test(v) || /^[a-z]{3,20}$/i.test(v)

function cleanStyle(style: string): string {
  return style.split(';').map((rule) => {
    const [prop, ...rest] = rule.split(':')
    const p = (prop ?? '').trim().toLowerCase()
    const v = rest.join(':').trim()
    if (!CSS.includes(p) || !v) return null
    if (p === 'text-align') return ['left', 'right', 'center', 'justify'].includes(v.toLowerCase()) ? `text-align: ${v.toLowerCase()}` : null
    return safeColor(v) ? `${p}: ${v}` : null
  }).filter(Boolean).join('; ')
}

function walk(node: Node) {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === Node.COMMENT_NODE) { child.remove(); continue }
    if (!(child instanceof Element)) continue
    const tag = child.tagName.toLowerCase()
    if (DROP.has(tag) || tag.includes(':')) { child.remove(); continue }
    walk(child)
    const allowed = TAGS[tag === 'h1' ? 'h2' : tag]
    if (!allowed) {
      child.replaceWith(...Array.from(child.childNodes))
      continue
    }
    let el = child
    if (tag === 'h1') {
      const h2 = document.createElement('h2')
      h2.append(...Array.from(child.childNodes))
      child.replaceWith(h2)
      el = h2
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      if (!allowed.includes(name)) { el.removeAttribute(attr.name); continue }
      if (name === 'style') {
        const s = cleanStyle(attr.value)
        if (s) el.setAttribute('style', s)
        else el.removeAttribute('style')
      } else if (name === 'color' && !safeColor(attr.value.trim())) {
        el.removeAttribute('color')
      } else if (name === 'href' && !/^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(attr.value.trim())) {
        el.removeAttribute('href')
      }
    }
  }
}

export function cleanRichHtml(html: string): string {
  if (typeof window === 'undefined') return ''
  const doc = new DOMParser().parseFromString(html, 'text/html')
  walk(doc.body)
  return doc.body.innerHTML
}

/** Le texte lisible d'un HTML (pour compter les caractères). */
export function richTextLength(html: string): number {
  if (typeof window === 'undefined') return html.length
  const div = document.createElement('div')
  div.innerHTML = html
  return (div.textContent ?? '').trim().length
}
