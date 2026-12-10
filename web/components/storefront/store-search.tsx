'use client'

import { useState, useTransition } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Search } from 'lucide-react'
import { Input } from '@/components/ui/input'

/** Recherche et tri dans les produits d'une seule boutique (gardés dans l'adresse de la page). */
export function StoreSearch() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [pending, start] = useTransition()
  const [value, setValue] = useState(params.get('search') ?? '')

  function push(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString())
    for (const [k, v] of Object.entries(changes)) v ? next.set(k, v) : next.delete(k)
    next.delete('page')
    start(() => router.push(`${pathname}?${next.toString()}#produits`, { scroll: false }))
  }

  return (
    <div className={`flex flex-col gap-2 sm:flex-row ${pending ? 'opacity-60' : ''}`}>
      <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); push({ search: value.trim() || null }) }}>
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" placeholder="Rechercher dans cette boutique…" className="pl-10" value={value}
          onChange={(e) => { setValue(e.target.value); if (!e.target.value) push({ search: null }) }} />
      </form>
      <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={params.get('sort') ?? ''}
        onChange={(e) => push({ sort: e.target.value || null })}>
        <option value="">Plus récents</option>
        <option value="popular">Les plus vendus</option>
        <option value="rating">Mieux notés</option>
        <option value="price_asc">Prix croissant</option>
        <option value="price_desc">Prix décroissant</option>
      </select>
    </div>
  )
}
