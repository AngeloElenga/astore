'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MapPicker } from '@/components/maps/map-picker'
import { CityField } from '@/components/layout/city-picker'
import { useCities } from '@/components/providers/city-provider'
import { api, ApiError } from '@/lib/api'
import type { Address } from '@/lib/api-types'

interface Props {
  onSaved: (a: Address) => void
  onCancel?: () => void
  isFirst: boolean
  /** Adresse à modifier ; absente = nouvelle adresse */
  address?: Address
}

export function AddressForm({ onSaved, onCancel, isFirst, address }: Props) {
  const { city: currentCity } = useCities()
  const [form, setForm] = useState({
    label: address?.label ?? 'Domicile',
    street: address?.street ?? '',
    district: address?.district ?? '',
    city: address?.city ?? currentCity,
  })
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(address?.location ?? null)
  const [saving, setSaving] = useState(false)

  async function save() {
    if (!form.street.trim() || !form.city.trim()) return toast.error('Indiquez au moins la rue et la ville.')
    if (!position) return toast.error('Placez le point sur la carte : il sert au livreur et au calcul de la livraison.')

    setSaving(true)
    const body = { ...form, district: form.district || null, latitude: position.latitude, longitude: position.longitude }
    try {
      onSaved(address
        ? await api.put<Address>(`/addresses/${address.id}`, body)
        : await api.post<Address>('/addresses', { ...body, is_default: isFirst }))
    } catch (error) {
      toast.error(error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : 'Enregistrement impossible.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4 rounded-lg border border-dashed p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="a-label">Nom de l'adresse</Label>
          <Input id="a-label" placeholder="Domicile, Bureau, Chez maman…" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="a-district">Commune / quartier</Label>
          <Input id="a-district" list="kinshasa-communes" autoComplete="off" placeholder="Limete" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="a-street">Avenue, numéro et repère</Label>
        <Input id="a-street" placeholder="Av. de la Paix 12, près de l'église" value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="a-city">Ville</Label>
        <CityField id="a-city" value={form.city} onChange={(city) => setForm({ ...form, city })} />
      </div>
      <div className="space-y-2">
        <Label>Position exacte de livraison</Label>
        <MapPicker value={position} onChange={setPosition} city={form.city} />
      </div>
      <div className="flex justify-end gap-2">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Annuler</Button>}
        <Button onClick={save} disabled={saving}>{saving ? 'Enregistrement…' : "Enregistrer l'adresse"}</Button>
      </div>
    </div>
  )
}
