'use client'

import { useState } from 'react'
import { MapPin } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { api, ApiError } from '@/lib/api'
import type { Address } from '@/lib/api-types'

export function AddressForm({ onSaved, onCancel, isFirst }: { onSaved: (a: Address) => void; onCancel?: () => void; isFirst: boolean }) {
  const [form, setForm] = useState({ label: 'Domicile', street: '', district: '', city: 'Kinshasa' })
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [saving, setSaving] = useState(false)

  function locate() {
    if (!('geolocation' in navigator)) {
      toast.error("La localisation n'est pas disponible sur cet appareil.")
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setPosition({ latitude: coords.latitude, longitude: coords.longitude }); setLocating(false) },
      () => { setLocating(false); toast.error('Impossible de vous localiser. Autorisez la localisation.') },
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  async function save() {
    if (!form.street.trim() || !form.city.trim()) return toast.error('Indiquez au moins la rue et la ville.')
    if (!position) return toast.error('Ajoutez la position : elle sert au livreur et au calcul de la livraison.')

    setSaving(true)
    try {
      onSaved(await api.post<Address>('/addresses', { ...form, district: form.district || null, ...position, is_default: isFirst }))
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
          <Input id="a-label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="a-district">Commune / quartier</Label>
          <Input id="a-district" placeholder="Limete" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="a-street">Avenue, numéro et repère</Label>
        <Input id="a-street" placeholder="Av. de la Paix 12, près de l'église" value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="a-city">Ville</Label>
        <Input id="a-city" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
      </div>
      <div className="flex flex-col gap-2 rounded-md bg-muted/50 p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {position ? `Position enregistrée (${position.latitude.toFixed(4)}, ${position.longitude.toFixed(4)})` : "Placez-vous à l'adresse, puis enregistrez la position."}
        </p>
        <Button type="button" variant="outline" size="sm" className="gap-2 bg-transparent" onClick={locate} disabled={locating}>
          <MapPin className="h-4 w-4" />
          {locating ? 'Localisation…' : position ? 'Recommencer' : "J'y suis maintenant"}
        </Button>
      </div>
      <div className="flex justify-end gap-2">
        {onCancel && <Button variant="ghost" onClick={onCancel}>Annuler</Button>}
        <Button onClick={save} disabled={saving}>{saving ? 'Enregistrement…' : "Enregistrer l'adresse"}</Button>
      </div>
    </div>
  )
}