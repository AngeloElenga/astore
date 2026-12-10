// Usage : OUT=strings.json node scripts/i18n-extract.cjs $(find app components lib -name '*.tsx')
const ts = require(process.cwd() + '/node_modules/typescript')
const fs = require('fs'), path = require('path')
const files = process.argv.slice(2)
const out = new Map()
const FRENCH = /[A-Za-zÀ-ÿ]{2,}/
const ENT = { '&apos;': "'", '&quot;': '"', '&amp;': '&', '&nbsp;': ' ', '&rsquo;': '’', '&laquo;': '«', '&raquo;': '»', '&lt;': '<', '&gt;': '>' }
const add = (s, f) => {
  s = s.replace(/&[a-z]+;/g, (e) => ENT[e] ?? e).replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim()
  if (!s || !FRENCH.test(s) || s.length > 400) return
  if (/^[a-z0-9_.\-\/:#@?=&%]+$/i.test(s) && !/\s/.test(s) && !/[éèêàçùôî]/.test(s) && s.length < 25 && s === s.toLowerCase()) return // identifiants
  if (/^(className|text-|bg-|flex|grid|h-|w-|px-|py-|rounded)/.test(s)) return
  if (/^[\/@]/.test(s) || /^https?:/.test(s)) return
  if (!out.has(s)) out.set(s, new Set())
  out.get(s).add(f)
}
const ATTRS = new Set(['placeholder', 'title', 'aria-label', 'alt', 'label', 'description', 'emptyHint', 'thanks'])
const PROPS = new Set(['label', 'title', 'description', 'hint', 'name', 'placeholder', 'text', 'message', 'body', 'subtitle', 'tagline', 'cta'])
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8')
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const visit = (n) => {
    if (ts.isJsxText(n)) add(n.getText(), f)
    else if (ts.isJsxAttribute(n) && n.initializer && ts.isStringLiteral(n.initializer) && ATTRS.has(n.name.getText())) add(n.initializer.text, f)
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const p = n.parent
      const text = n.text
      if (p && ts.isPropertyAssignment(p) && PROPS.has(p.name.getText().replace(/['"]/g, ''))) add(text, f)
      else if (p && ts.isJsxExpression(p)) add(text, f)
      else if (p && ts.isCallExpression(p) && /toast|confirm|prompt|Error|setError|setMessage/.test(p.expression.getText())) add(text, f)
      else if (p && (ts.isConditionalExpression(p) || ts.isBinaryExpression(p)) && / /.test(text) && /[a-zéè]/.test(text) && !/[{}<>]/.test(text) && !/^[a-z\-:\/0-9 ]+$/.test(text)) add(text, f)
    } else if (ts.isTemplateExpression(n) && ts.isJsxExpression(n.parent)) {
      // gabarit avec variables : on garde les morceaux de texte
      let t = n.head.text; n.templateSpans.forEach((s, i) => { t += `{${i}}` + s.literal.text })
      if (/[A-Za-zÀ-ÿ]{3,}/.test(t.replace(/\{\d\}/g, ''))) add(t, f)
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
}
const result = [...out.entries()].map(([s, fs]) => ({ s, n: fs.size }))
fs.writeFileSync(process.env.OUT, JSON.stringify(result.map((r) => r.s), null, 0))
console.log('strings', result.length, 'chars', result.reduce((a, r) => a + r.s.length, 0))
