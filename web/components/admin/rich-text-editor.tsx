'use client'

import { useEffect, useRef, useState } from 'react'
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Eraser, Heading2, Heading3, Highlighter, Italic, Link2,
  List, ListOrdered, Pilcrow, Quote, Redo2, Strikethrough, Underline, Undo2, Unlink,
} from 'lucide-react'
import { cleanRichHtml } from '@/lib/rich-text'

const COLORS = ['#111827', '#dc2626', '#ea580c', '#ca8a04', '#16a34a', '#2563eb', '#7c3aed', '#db2777', '#6b7280']
const HIGHLIGHTS = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fecaca', '#e9d5ff']

/**
 * Éditeur de texte mis en forme, comme dans Word : gras, italique, souligné, couleurs, surlignage, titres,
 * listes, citations, alignement et liens. Le HTML est nettoyé au collage (depuis Word ou un site), puis
 * à nouveau par le serveur avant publication.
 */
export function RichTextEditor({ value, onChange, placeholder, minHeight = 420 }: {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  minHeight?: number
}) {
  const ref = useRef<HTMLDivElement>(null)
  const last = useRef(value)
  const [linkOpen, setLinkOpen] = useState(false)
  const [link, setLink] = useState('https://')
  const saved = useRef<Range | null>(null)
  const [, force] = useState(0)

  // Valeur changée de l'extérieur (autre document chargé) : on remplace le contenu
  useEffect(() => {
    if (ref.current && value !== last.current) {
      ref.current.innerHTML = value
      last.current = value
    }
  }, [value])

  useEffect(() => {
    if (ref.current && ref.current.innerHTML === '' && value) ref.current.innerHTML = value
    try { document.execCommand('styleWithCSS', false, 'true') } catch { /* navigateur ancien */ }
    const update = () => force((n) => n + 1)
    document.addEventListener('selectionchange', update)
    return () => document.removeEventListener('selectionchange', update)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const emit = () => {
    const html = ref.current?.innerHTML ?? ''
    last.current = html
    onChange(html)
  }

  const run = (command: string, arg?: string) => {
    ref.current?.focus()
    if (saved.current) {
      const sel = window.getSelection()
      sel?.removeAllRanges()
      sel?.addRange(saved.current)
      saved.current = null
    }
    document.execCommand(command, false, arg)
    emit()
  }

  const active = (command: string) => {
    try { return document.queryCommandState(command) } catch { return false }
  }
  const block = () => {
    try { return String(document.queryCommandValue('formatBlock')).toLowerCase().replace(/[<>]/g, '') } catch { return '' }
  }

  const keepSelection = () => {
    const sel = window.getSelection()
    if (sel && sel.rangeCount > 0 && ref.current?.contains(sel.anchorNode)) saved.current = sel.getRangeAt(0).cloneRange()
  }

  function onPaste(e: React.ClipboardEvent<HTMLDivElement>) {
    const html = e.clipboardData.getData('text/html')
    const text = e.clipboardData.getData('text/plain')
    e.preventDefault()
    if (html) document.execCommand('insertHTML', false, cleanRichHtml(html))
    else document.execCommand('insertText', false, text)
    emit()
  }

  function applyLink() {
    const url = link.trim()
    setLinkOpen(false)
    if (!/^(https?:\/\/|mailto:|tel:|\/)/i.test(url) || url === 'https://') return
    run('createLink', url)
  }

  const Btn = ({ title, on, onClick, children }: { title: string; on?: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button type="button" title={title} aria-label={title} aria-pressed={on}
      onMouseDown={(e) => { e.preventDefault(); onClick() }}
      className={`flex h-8 w-8 items-center justify-center rounded-md text-sm transition-colors ${on ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}>
      {children}
    </button>
  )
  const Sep = () => <span className="mx-1 h-6 w-px bg-border" aria-hidden />

  const b = block()

  return (
    <div className="overflow-hidden rounded-md border bg-background focus-within:ring-2 focus-within:ring-ring">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b bg-muted/40 p-1.5">
        <Btn title="Annuler" onClick={() => run('undo')}><Undo2 className="h-4 w-4" /></Btn>
        <Btn title="Rétablir" onClick={() => run('redo')}><Redo2 className="h-4 w-4" /></Btn>
        <Sep />
        <Btn title="Paragraphe" on={b === 'p' || b === 'div'} onClick={() => run('formatBlock', '<p>')}><Pilcrow className="h-4 w-4" /></Btn>
        <Btn title="Titre" on={b === 'h2'} onClick={() => run('formatBlock', '<h2>')}><Heading2 className="h-4 w-4" /></Btn>
        <Btn title="Sous-titre" on={b === 'h3'} onClick={() => run('formatBlock', '<h3>')}><Heading3 className="h-4 w-4" /></Btn>
        <Btn title="Citation" on={b === 'blockquote'} onClick={() => run('formatBlock', '<blockquote>')}><Quote className="h-4 w-4" /></Btn>
        <Sep />
        <Btn title="Gras" on={active('bold')} onClick={() => run('bold')}><Bold className="h-4 w-4" /></Btn>
        <Btn title="Italique" on={active('italic')} onClick={() => run('italic')}><Italic className="h-4 w-4" /></Btn>
        <Btn title="Souligné" on={active('underline')} onClick={() => run('underline')}><Underline className="h-4 w-4" /></Btn>
        <Btn title="Barré" on={active('strikeThrough')} onClick={() => run('strikeThrough')}><Strikethrough className="h-4 w-4" /></Btn>
        <Sep />
        <div className="flex items-center gap-0.5" role="group" aria-label="Couleur du texte">
          {COLORS.map((c) => (
            <button key={c} type="button" title={`Couleur ${c}`} aria-label={`Couleur ${c}`}
              onMouseDown={(e) => { e.preventDefault(); run('foreColor', c) }}
              className="h-5 w-5 rounded-full border border-black/10" style={{ backgroundColor: c }} />
          ))}
          <label title="Autre couleur" className="relative ml-0.5 flex h-6 w-6 cursor-pointer items-center justify-center overflow-hidden rounded-full border bg-gradient-to-br from-red-500 via-green-500 to-blue-500">
            <input type="color" className="absolute inset-0 cursor-pointer opacity-0" onMouseDown={keepSelection} onChange={(e) => run('foreColor', e.target.value)} />
          </label>
        </div>
        <Sep />
        <div className="flex items-center gap-0.5" role="group" aria-label="Surligner">
          <Highlighter className="mx-1 h-4 w-4 text-muted-foreground" aria-hidden />
          {HIGHLIGHTS.map((c) => (
            <button key={c} type="button" title="Surligner" aria-label={`Surligner ${c}`}
              onMouseDown={(e) => { e.preventDefault(); run('hiliteColor', c) }}
              className="h-5 w-5 rounded border border-black/10" style={{ backgroundColor: c }} />
          ))}
        </div>
        <Sep />
        <Btn title="Liste à puces" on={active('insertUnorderedList')} onClick={() => run('insertUnorderedList')}><List className="h-4 w-4" /></Btn>
        <Btn title="Liste numérotée" on={active('insertOrderedList')} onClick={() => run('insertOrderedList')}><ListOrdered className="h-4 w-4" /></Btn>
        <Sep />
        <Btn title="Aligner à gauche" on={active('justifyLeft')} onClick={() => run('justifyLeft')}><AlignLeft className="h-4 w-4" /></Btn>
        <Btn title="Centrer" on={active('justifyCenter')} onClick={() => run('justifyCenter')}><AlignCenter className="h-4 w-4" /></Btn>
        <Btn title="Aligner à droite" on={active('justifyRight')} onClick={() => run('justifyRight')}><AlignRight className="h-4 w-4" /></Btn>
        <Btn title="Justifier" on={active('justifyFull')} onClick={() => run('justifyFull')}><AlignJustify className="h-4 w-4" /></Btn>
        <Sep />
        <Btn title="Ajouter un lien" onClick={() => { keepSelection(); setLinkOpen((o) => !o) }}><Link2 className="h-4 w-4" /></Btn>
        <Btn title="Retirer le lien" onClick={() => run('unlink')}><Unlink className="h-4 w-4" /></Btn>
        <Btn title="Effacer la mise en forme" onClick={() => run('removeFormat')}><Eraser className="h-4 w-4" /></Btn>
      </div>

      {linkOpen && (
        <div className="flex gap-2 border-b bg-muted/20 p-2">
          <input autoFocus value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyLink() } }}
            className="h-8 flex-1 rounded-md border bg-background px-2 text-sm" placeholder="https://… ou mailto:…" aria-label="Adresse du lien" />
          <button type="button" onClick={applyLink} className="h-8 rounded-md bg-primary px-3 text-sm text-primary-foreground">Ajouter</button>
        </div>
      )}

      <div
        ref={ref}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={placeholder ?? 'Texte'}
        data-placeholder={placeholder}
        onInput={emit}
        onBlur={emit}
        onPaste={onPaste}
        className="rich-text max-w-none overflow-y-auto p-4 outline-none empty:before:pointer-events-none empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]"
        style={{ minHeight }}
      />
    </div>
  )
}
