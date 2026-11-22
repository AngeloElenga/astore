"use client"

import { useMemo, useState } from "react"
import { Search } from "lucide-react"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Input } from "@/components/ui/input"

export type FaqGroup = { id: string; title: string; items: { q: string; a: string }[] }

/** Sans accents ni majuscules, pour une recherche tolérante (« livraison » trouve « Livraison »). */
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()

export function FaqList({ groups }: { groups: FaqGroup[] }) {
  const [query, setQuery] = useState("")

  const filtered = useMemo(() => {
    const words = norm(query).split(/\s+/).filter(Boolean)
    if (words.length === 0) return groups
    return groups
      .map((g) => ({ ...g, items: g.items.filter((i) => words.every((w) => norm(`${i.q} ${i.a}`).includes(w))) }))
      .filter((g) => g.items.length > 0)
  }, [groups, query])

  const count = filtered.reduce((n, g) => n + g.items.length, 0)

  return (
    <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
      <nav className="hidden lg:block" aria-label="Rubriques">
        <ul className="sticky top-24 space-y-1 text-sm">
          {groups.map((g) => (
            <li key={g.id}><a href={`#${g.id}`} className="block rounded-md px-3 py-2 text-muted-foreground hover:bg-muted hover:text-foreground">{g.title}</a></li>
          ))}
        </ul>
      </nav>

      <div>
        <div className="relative mb-8">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher : livraison, remboursement, espèces…" className="h-12 pl-10" aria-label="Rechercher dans les questions" />
          {query && <p className="mt-2 text-sm text-muted-foreground">{count} réponse{count > 1 ? "s" : ""}</p>}
        </div>

        {filtered.length === 0 && (
          <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">Aucune réponse pour « {query} ». Écrivez-nous depuis la page Contact.</p>
        )}

        <div className="space-y-10">
          {filtered.map((g) => (
            <section key={g.id} id={g.id} className="scroll-mt-24">
              <h2 className="mb-3 text-xl font-semibold text-foreground">{g.title}</h2>
              <Accordion type="multiple" className="rounded-xl border bg-card px-5" defaultValue={query ? g.items.map((_, i) => `${g.id}-${i}`) : undefined}>
                {g.items.map((item, i) => (
                  <AccordionItem key={item.q} value={`${g.id}-${i}`}>
                    <AccordionTrigger className="text-left">{item.q}</AccordionTrigger>
                    <AccordionContent className="whitespace-pre-line leading-relaxed text-muted-foreground">{item.a}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
