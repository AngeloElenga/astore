import { normalizeText } from '@/lib/i18n'

/**
 * Traduit la page affichée (textes et attributs) à partir d'un dictionnaire « français → langue ».
 * Tout ce qui est marqué translate="no" (noms de produits, messages, avis…) est laissé tel quel.
 * Les textes absents du dictionnaire restent en français.
 */
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'] as const
const SKIP = 'script,style,textarea,code,pre,[translate="no"],[data-no-translate]'

export function startTranslator(dict: Record<string, string>): () => void {
  const exact = new Map(Object.entries(dict))
  const patterns = Object.entries(dict)
    .filter(([k]) => /\{\d\}/.test(k))
    .map(([k, v]) => ({
      re: new RegExp('^' + k.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\?\{(\d)\\?\}/g, '(.+?)') + '$'),
      value: v,
    }))

  const translate = (raw: string): string | null => {
    const key = normalizeText(raw)
    if (!key || key.length > 600 || !/[a-zA-ZÀ-ÿ]/.test(key)) return null
    const hit = exact.get(key)
    if (hit) return hit
    for (const p of patterns) {
      const m = p.re.exec(key)
      if (m) return p.value.replace(/\{(\d)\}/g, (_, i) => m[Number(i) + 1] ?? '')
    }
    return null
  }

  const done = new WeakMap<Node, string>()            // dernier texte écrit par nous
  const doneAttr = new WeakMap<Element, Record<string, string>>()

  const skip = (el: Element | null) => !el || Boolean(el.closest(SKIP))

  const textNode = (node: Text) => {
    const value = node.nodeValue ?? ''
    if (done.get(node) === value || skip(node.parentElement)) return
    const t = translate(value)
    if (t === null) return
    const lead = value.match(/^\s*/)?.[0] ?? ''
    const trail = value.match(/\s*$/)?.[0] ?? ''
    const next = lead + t + trail
    done.set(node, next)
    if (next !== value) node.nodeValue = next
  }

  const element = (el: Element) => {
    if (skip(el)) return
    const mine = doneAttr.get(el) ?? {}
    for (const attr of ATTRS) {
      const value = el.getAttribute(attr)
      if (!value || mine[attr] === value) continue
      const t = translate(value)
      if (t !== null) {
        mine[attr] = t
        el.setAttribute(attr, t)
      }
    }
    doneAttr.set(el, mine)
  }

  const walk = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) return textNode(root as Text)
    if (root.nodeType !== Node.ELEMENT_NODE) return
    const el = root as Element
    if (skip(el)) return
    element(el)
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => (n.nodeType === Node.ELEMENT_NODE && (n as Element).matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    })
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      n.nodeType === Node.TEXT_NODE ? textNode(n as Text) : element(n as Element)
    }
  }

  walk(document.body)

  // Ce que React ajoute ou change ensuite est traduit au fil de l'eau
  let queue: Node[] = []
  let scheduled = false
  const flush = () => {
    scheduled = false
    const nodes = queue
    queue = []
    for (const n of nodes) if (n.isConnected) walk(n)
  }
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'childList') r.addedNodes.forEach((n) => queue.push(n))
      else queue.push(r.target)
    }
    if (!scheduled) {
      scheduled = true
      requestAnimationFrame(flush)
    }
  })
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] })

  return () => observer.disconnect()
}
