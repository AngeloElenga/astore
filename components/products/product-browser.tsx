'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, MapPin, Search, SlidersHorizontal, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { CatalogProductCard } from '@/components/products/catalog-product-card'
import type { Category, Paginated, Product, ProductFilterValues } from '@/lib/api-types'
import { useCurrency } from '@/components/providers/currency-provider'

const SORTS = [
  { value: 'newest', label: 'Plus récents' },
  { value: 'popular', label: 'Les plus vendus' },
  { value: 'rating', label: 'Mieux notés' },
  { value: 'price_asc', label: 'Prix croissant' },
  { value: 'price_desc', label: 'Prix décroissant' },
  { value: 'nearest', label: 'Les plus proches' },
]

interface Props {
  current: ProductFilterValues
  categories: Category[]
  result: Paginated<Product> | null
  error: string | null
  basePath?: string          // adresse de la page (par défaut /produits)
  lockedCategory?: boolean   // page d'une catégorie : le filtre catégorie est fixé par l'adresse
}

export function ProductBrowser({
  current, categories, result, error, basePath = '/produits', lockedCategory = false,
}: Props) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const { display, rate } = useCurrency()
  // Les prix min / max se saisissent dans la devise choisie par la personne ; toutes les boutiques sont comparées au taux du jour
  const priceUnit = current.price_currency ?? display ?? 'USD'
  const crossOk = !!rate && !rate.isStale

  const [search, setSearch] = useState(current.search ?? '')
  const [minPrice, setMinPrice] = useState(current.min_price ?? '')
  const [maxPrice, setMaxPrice] = useState(current.max_price ?? '')
  const [locating, setLocating] = useState(false)

  // Resynchronise les champs si l'adresse change (bouton « retour » du navigateur)
  useEffect(() => {
    setSearch(current.search ?? '')
    setMinPrice(current.min_price ?? '')
    setMaxPrice(current.max_price ?? '')
  }, [current.search, current.min_price, current.max_price])

  /** Change un ou plusieurs filtres ; revient à la page 1 sauf si une page est demandée. */
    function update(changes: ProductFilterValues) {
      const merged: ProductFilterValues = { ...current, page: undefined, ...changes }
      if (lockedCategory) delete merged.category

      const params = new URLSearchParams()
      for (const [key, value] of Object.entries(merged)) {
        if (value) params.set(key, value)
      }

      const query = params.toString()
      startTransition(() => router.push(query ? `${basePath}?${query}` : basePath, { scroll: false }))
    }

  // Recherche automatique 500 ms après la dernière frappe
  useEffect(() => {
    if (search.trim() === (current.search ?? '')) return

    const timer = setTimeout(() => update({ search: search.trim() || undefined }), 500)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  function clearFilters() {
    setSearch('')
    startTransition(() => router.push(basePath, { scroll: false }))
  }

  function nearMe() {
    if (!('geolocation' in navigator)) {
      toast.error("La localisation n'est pas disponible sur cet appareil.")
      return
    }

    setLocating(true)

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false)
        update({
          lat: coords.latitude.toFixed(5),
          lng: coords.longitude.toFixed(5),
          radius_km: current.radius_km ?? '10',
          sort: 'nearest',
        })
      },
      () => {
        setLocating(false)
        toast.error('Impossible de vous localiser. Autorisez la localisation dans votre navigateur.')
      },
      { timeout: 10000, maximumAge: 5 * 60 * 1000 },
    )
  }

  const activeCategory = categories.find((c) => String(c.id) === current.category)
  const isNear = Boolean(current.lat && current.lng)
  const products = result?.data ?? []
  const meta = result?.meta
  // Recherche corrigée (orthographe ou IA) quand la recherche exacte ne trouvait rien
  const correction = (result as (Paginated<Product> & { searchCorrection?: { original: string; used: string; source: 'spelling' | 'ai' } | null }) | null)?.searchCorrection ?? null

  // Variable JSX (et non composant) : les champs ne perdent pas le focus à chaque frappe
    // Variable JSX (et non composant) : les champs ne perdent pas le focus à chaque frappe
  const filters = (
    <div className="space-y-8 px-4">
      {/* Catégories */}
        {!lockedCategory && (
        <div>
          <h3 className="mb-3 font-semibold text-foreground">Catégories</h3>
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => update({ category: undefined })}
              className={`flex w-full items-center rounded-md px-4 py-2 text-left text-sm transition-colors ${
                !current.category ? 'bg-primary/10 font-medium text-primary' : 'hover:bg-muted'
              }`}
            >
              Toutes les catégories
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => update({ category: String(category.id) })}
                className={`flex w-full items-center justify-between gap-3 rounded-md px-4 py-2 text-left text-sm transition-colors ${
                  current.category === String(category.id) ? 'bg-primary/10 font-medium text-primary' : 'hover:bg-muted'
                }`}
              >
                <span className="truncate">{category.name}</span>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                  {category.productCount ?? 0}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Devise et prix */}
      <div>
        <h3 className="mb-3 font-semibold text-foreground">Prix</h3>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="number" inputMode="decimal" min={0} placeholder={`Min (${priceUnit === 'CDF' ? 'FC' : '$'})`}
              value={minPrice} onChange={(e) => setMinPrice(e.target.value)}
            />
            <Input
              type="number" inputMode="decimal" min={0} placeholder={`Max (${priceUnit === 'CDF' ? 'FC' : '$'})`}
              value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)}
            />
          </div>

          <Button
            variant="secondary" className="w-full justify-center"
            onClick={() => update({ min_price: minPrice || undefined, max_price: maxPrice || undefined, price_currency: (minPrice || maxPrice) ? priceUnit : undefined })}
          >
            Appliquer le prix
          </Button>
          <p className="px-1 text-xs text-muted-foreground">
            {crossOk
              ? `En ${priceUnit === 'CDF' ? 'francs' : 'dollars'}, toutes boutiques confondues (converties au taux du jour).`
              : `Seuls les produits vendus en ${priceUnit === 'CDF' ? 'francs' : 'dollars'} sont filtrés.`}
          </p>

          <Select
            value={current.currency ?? 'all'}
            onValueChange={(value) => update({ currency: value === 'all' ? undefined : value })}
          >
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Vendus en toutes devises</SelectItem>
              <SelectItem value="USD">Vendus en dollars seulement</SelectItem>
              <SelectItem value="CDF">Vendus en francs seulement</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Note et stock */}
      <div>
        <h3 className="mb-3 font-semibold text-foreground">Autres filtres</h3>
        <div className="space-y-4">
          <Select value={current.min_rating ?? 'all'} onValueChange={(v) => update({ min_rating: v === 'all' ? undefined : v })}>
            <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toutes les notes</SelectItem>
              <SelectItem value="4">4 étoiles et plus</SelectItem>
              <SelectItem value="3">3 étoiles et plus</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex items-center gap-3 px-1">
            <Checkbox
              id="in_stock"
              checked={current.in_stock === '1'}
              onCheckedChange={(checked) => update({ in_stock: checked === true ? '1' : undefined })}
            />
            <Label htmlFor="in_stock" className="cursor-pointer text-sm font-normal">En stock uniquement</Label>
          </div>

          <div className="flex items-center gap-3 px-1">
            <Checkbox
              id="producer"
              checked={current.producer === '1'}
              onCheckedChange={(checked) => update({ producer: checked === true ? '1' : undefined })}
            />
            <Label htmlFor="producer" className="cursor-pointer text-sm font-normal">Direct producteur</Label>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="space-y-3 border-t pt-6">
        {isNear ? (
          <Button
            variant="outline" className="w-full justify-center gap-2 bg-transparent"
            onClick={() => update({ lat: undefined, lng: undefined, radius_km: undefined, sort: undefined })}
          >
            <X className="h-4 w-4" />
            Retirer « près de moi »
          </Button>
        ) : (
          <Button variant="outline" className="w-full justify-center gap-2 bg-transparent" onClick={nearMe} disabled={locating}>
            <MapPin className="h-4 w-4" />
            {locating ? 'Localisation…' : 'Près de moi'}
          </Button>
        )}

        <Button variant="ghost" onClick={clearFilters} className="w-full justify-center">
          Réinitialiser les filtres
        </Button>
      </div>
    </div>
  )

  const chips: { label: string; clear: ProductFilterValues }[] = [
    ...(current.search ? [{ label: `Recherche : ${current.search}`, clear: { search: undefined } }] : []),
        ...(activeCategory && !lockedCategory ? [{ label: activeCategory.name, clear: { category: undefined } }] : []),
    ...(current.currency ? [{ label: current.currency === 'CDF' ? 'Vendus en francs' : 'Vendus en dollars', clear: { currency: undefined } }] : []),
    ...(current.min_price || current.max_price ? [{ label: `Prix : ${current.min_price ?? '0'} – ${current.max_price ?? '∞'} ${(current.price_currency ?? current.currency) === 'CDF' ? 'FC' : '$'}`, clear: { min_price: undefined, max_price: undefined, price_currency: undefined } }] : []),
    ...(current.min_rating ? [{ label: `${current.min_rating} étoiles et plus`, clear: { min_rating: undefined } }] : []),
    ...(current.in_stock ? [{ label: 'En stock', clear: { in_stock: undefined } }] : []),
    ...(current.producer ? [{ label: 'Direct producteur', clear: { producer: undefined } }] : []),
    ...(isNear ? [{ label: `À moins de ${current.radius_km ?? 10} km`, clear: { lat: undefined, lng: undefined, radius_km: undefined, sort: undefined } }] : []),
  ]

  return (
    <>
      {/* Recherche et tri */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Rechercher un produit..."
            className="pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && update({ search: search.trim() || undefined })}
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Effacer la recherche"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex gap-2">
          <Select value={current.sort ?? 'newest'} onValueChange={(value) => update({ sort: value === 'newest' ? undefined : value })}>
            <SelectTrigger className="w-[180px]"><SelectValue placeholder="Trier par" /></SelectTrigger>
            <SelectContent>
              {SORTS.map((sort) => (
                <SelectItem key={sort.value} value={sort.value} disabled={sort.value === 'nearest' && !isNear}>
                  {sort.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Filtres sur téléphone */}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="outline" className="gap-2 bg-transparent lg:hidden">
                <SlidersHorizontal className="h-4 w-4" />
                Filtres
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="overflow-y-auto">
              <SheetHeader>
                <SheetTitle>Filtres</SheetTitle>
                <SheetDescription>Affinez votre recherche de produits</SheetDescription>
              </SheetHeader>
              <div className="mt-6">{filters}</div>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <div className="flex gap-8">
        {/* Filtres sur ordinateur */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-24 rounded-lg border border-border bg-card p-6">
            <h2 className="mb-6 text-lg font-semibold text-foreground">Filtres</h2>
            {filters}
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          {chips.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {chips.map((chip) => (
                <Button key={chip.label} variant="secondary" size="sm" onClick={() => update(chip.clear)} className="gap-1">
                  {chip.label}
                  <X className="h-3 w-3" />
                </Button>
              ))}
            </div>
          )}

          {error ? (
            <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-destructive">{error}</p>
          ) : (
            <>
              {correction && (
                <p className="mb-3 rounded-md border bg-muted/40 px-3 py-2 text-sm text-foreground">
                  Aucun résultat pour « {correction.original} ».{' '}
                  {correction.source === 'ai'
                    ? <>Nous avons cherché ce qui correspond le mieux : <strong>{correction.used}</strong>.</>
                    : <>Résultats pour <strong>{correction.used}</strong>.</>}
                </p>
              )}
              <p className="mb-6 text-sm text-muted-foreground">
                {meta?.total ?? 0} produit{(meta?.total ?? 0) > 1 ? 's' : ''} trouvé{(meta?.total ?? 0) > 1 ? 's' : ''}
              </p>

              {products.length > 0 ? (
                <div className={`grid grid-cols-2 gap-4 transition-opacity sm:gap-6 xl:grid-cols-3 ${pending ? 'opacity-50' : ''}`}>
                  {products.map((product) => (
                    <CatalogProductCard key={product.id} product={product} />
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center">
                  <p className="text-lg font-medium text-foreground">Aucun produit trouvé</p>
                  <p className="mt-2 text-muted-foreground">Essayez de modifier vos critères de recherche</p>
                  <Button onClick={clearFilters} className="mt-4">Réinitialiser les filtres</Button>
                </div>
              )}

              {meta && meta.last_page > 1 && (
                <nav className="mt-10 flex items-center justify-center gap-4" aria-label="Pagination">
                  <Button
                    variant="outline" size="sm" className="gap-1 bg-transparent"
                    disabled={meta.current_page <= 1 || pending}
                    onClick={() => update({ page: String(meta.current_page - 1) })}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Précédent
                  </Button>
                  <span className="text-sm text-muted-foreground">Page {meta.current_page} sur {meta.last_page}</span>
                  <Button
                    variant="outline" size="sm" className="gap-1 bg-transparent"
                    disabled={meta.current_page >= meta.last_page || pending}
                    onClick={() => update({ page: String(meta.current_page + 1) })}
                  >
                    Suivant
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}