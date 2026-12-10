'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { api, ApiError } from '@/lib/api'
import type { Category } from '@/lib/api-types'

const MIN = 3
const MAX = 8

export default function PreferencesPage() {
  const router = useRouter()
  const [categories, setCategories] = useState<Category[]>([])
  const [selected, setSelected] = useState<number[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    Promise.all([
      api.get<Category[]>('/categories'),
      api.get<{ categoryIds: number[] }>('/me/preferences/categories'),
    ])
      .then(([all, mine]) => {
        setCategories(all)
        setSelected(mine.categoryIds)
      })
      .catch(() => toast.error('Impossible de charger les catégories.'))
      .finally(() => setLoading(false))
  }, [])

  function toggle(id: number) {
    setSelected((current) => {
      if (current.includes(id)) return current.filter((value) => value !== id)
      if (current.length >= MAX) {
        toast.info(`Au maximum ${MAX} catégories.`)
        return current
      }
      return [...current, id]
    })
  }

  async function save() {
    setSaving(true)

    try {
      await api.put('/me/preferences/categories', { category_ids: selected })
      toast.success('Préférences enregistrées.')
      router.push('/')
      router.refresh()
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Enregistrement impossible.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>Vos catégories préférées</CardTitle>
          <CardDescription>
            Choisissez entre {MIN} et {MAX} catégories : l'accueil vous proposera des produits qui vous ressemblent.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {loading ? (
            <p className="text-muted-foreground">Chargement…</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {categories.map((category) => {
                const active = selected.includes(category.id)
                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => toggle(category.id)}
                    aria-pressed={active}
                    className={`flex items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                      active ? 'border-primary bg-primary/10 text-primary' : 'hover:bg-muted'
                    }`}
                  >
                    <span className="font-medium">{category.name}</span>
                    {active && <Check className="h-4 w-4" />}
                  </button>
                )
              })}
            </div>
          )}
        </CardContent>

        <CardFooter className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">{selected.length} / {MAX} sélectionnées</p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => router.push('/')}>Plus tard</Button>
            <Button onClick={save} disabled={saving || selected.length < MIN}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </Button>
          </div>
        </CardFooter>
      </Card>
    </main>
  )
}