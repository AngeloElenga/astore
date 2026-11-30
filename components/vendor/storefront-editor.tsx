'use client'

import { useRef, useState } from 'react'
import { ImagePlus, Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { api, ApiError } from '@/lib/api'
import type { OpeningHours, VendorProfileData } from '@/lib/api-types'
import { compressImage } from '@/lib/image'

export const DAYS = [
  ['1', 'Lundi'], ['2', 'Mardi'], ['3', 'Mercredi'], ['4', 'Jeudi'], ['5', 'Vendredi'], ['6', 'Samedi'], ['7', 'Dimanche'],
] as const

export interface StorefrontValue {
  slogan: string
  whatsapp: string
  facebook: string
  instagram: string
  tiktok: string
  hours: OpeningHours
  closed: boolean
  closedMessage: string
  isProducer: boolean
  productionPlace: string
}

export function storefrontFrom(p: VendorProfileData | null): StorefrontValue {
  return {
    slogan: p?.slogan ?? '',
    whatsapp: p?.whatsapp ? `+${p.whatsapp}` : '',
    facebook: p?.socials?.facebook ?? '',
    instagram: p?.socials?.instagram ?? '',
    tiktok: p?.socials?.tiktok ?? '',
    hours: p?.openingHours ?? {},
    closed: p?.isTemporarilyClosed ?? false,
    closedMessage: p?.closedMessage ?? '',
    isProducer: p?.isProducer ?? false,
    productionPlace: p?.productionPlace ?? '',
  }
}

/** Ce qui part dans PUT /vendor/profile */
export function storefrontPayload(v: StorefrontValue) {
  return {
    slogan: v.slogan.trim() || null,
    whatsapp: v.whatsapp.trim() || null,
    socials: { facebook: v.facebook.trim() || null, instagram: v.instagram.trim() || null, tiktok: v.tiktok.trim() || null },
    opening_hours: v.hours,
    is_temporarily_closed: v.closed,
    closed_message: v.closed ? v.closedMessage.trim() || null : null,
    is_producer: v.isProducer,
    production_place: v.isProducer ? v.productionPlace.trim() || null : null,
  }
}

interface Props {
  value: StorefrontValue
  onChange: (v: StorefrontValue) => void
  profile: VendorProfileData | null
  onProfile: (p: VendorProfileData) => void
  errors: Record<string, string>
}

/** Vitrine de la boutique : logo, images qui défilent, slogan, horaires, contacts. */
export function StorefrontEditor({ value, onChange, profile, onProfile, errors }: Props) {
  const logoInput = useRef<HTMLInputElement>(null)
  const bannerInput = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState<'logo' | 'banners' | null>(null)
  const set = (patch: Partial<StorefrontValue>) => onChange({ ...value, ...patch })
  const err = (k: string) => errors[k] && <p className="text-xs text-destructive">{errors[k]}</p>
  const banners = profile?.banners ?? []

  async function upload(kind: 'logo' | 'banners', files: FileList | null) {
    if (!files?.length) return
    setUploading(kind)
    const body = new FormData()
    try {
      if (kind === 'logo') body.append('logo', await compressImage(files[0]))
      else for (const f of Array.from(files).slice(0, 5 - banners.length)) body.append('banners[]', await compressImage(f))
      onProfile(await api.post<VendorProfileData>(`/vendor/profile/${kind}`, body))
      toast.success(kind === 'logo' ? 'Logo enregistré.' : 'Images ajoutées.')
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : 'Envoi impossible.')
    } finally {
      setUploading(null)
    }
  }

  async function removeBanner(index: number) {
    try {
      onProfile(await api.delete<VendorProfileData>(`/vendor/profile/banners/${index}`))
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Suppression impossible.')
    }
  }

  function setDay(day: string, patch: { open?: string; close?: string } | null) {
    const current = value.hours[day as keyof OpeningHours] ?? { open: '08:00', close: '18:00' }
    set({ hours: { ...value.hours, [day]: patch === null ? null : { ...current, ...patch } } })
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Vitrine</CardTitle>
          <CardDescription>Ce que voient les clients en arrivant sur votre page : logo, images qui défilent et slogan.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {!profile && <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">Enregistrez d'abord le nom et l'adresse de la boutique pour ajouter des images.</p>}

          <div className="flex items-center gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-muted text-xs text-muted-foreground">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {profile?.logo ? <img src={profile.logo} alt="Logo" className="h-full w-full object-cover" /> : 'Logo'}
            </div>
            <div className="space-y-1">
              <Button type="button" variant="outline" size="sm" className="gap-2 bg-transparent" disabled={!profile || uploading !== null} onClick={() => logoInput.current?.click()}>
                {uploading === 'logo' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                {profile?.logo ? 'Changer le logo' : 'Ajouter un logo'}
              </Button>
              <p className="text-xs text-muted-foreground">Image carrée de préférence.</p>
            </div>
            <input ref={logoInput} type="file" accept="image/*" className="hidden" onChange={(e) => { upload('logo', e.target.files); e.target.value = '' }} />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Images de couverture ({banners.length}/5)</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {banners.map((url, i) => (
                <div key={url} className="relative aspect-[8/3] overflow-hidden rounded-md border bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="h-full w-full object-cover" />
                  <button type="button" onClick={() => removeBanner(i)} className="absolute right-1 top-1 rounded-full bg-background/90 p-1 shadow" aria-label="Retirer">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {banners.length < 5 && (
                <button type="button" disabled={!profile || uploading !== null} onClick={() => bannerInput.current?.click()}
                  className="flex aspect-[8/3] items-center justify-center rounded-md border-2 border-dashed text-sm text-muted-foreground hover:text-primary disabled:opacity-50">
                  {uploading === 'banners' ? <Loader2 className="h-5 w-5 animate-spin" /> : <><ImagePlus className="mr-2 h-4 w-4" />Ajouter</>}
                </button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Format large (paysage) : vos rayons, votre devanture, vos produits phares. Elles défilent automatiquement.</p>
            <input ref={bannerInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { upload('banners', e.target.files); e.target.value = '' }} />
          </div>

          <div className="space-y-1">
            <Label htmlFor="slogan">Slogan</Label>
            <Input id="slogan" maxLength={120} placeholder="Ex. : Les vivres frais du marché, livrés chez vous" value={value.slogan} onChange={(e) => set({ slogan: e.target.value })} />
            {err('slogan')}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Horaires d'ouverture</CardTitle>
          <CardDescription>Les clients voient si vous êtes ouvert en ce moment.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {DAYS.map(([day, label]) => {
            const h = value.hours[day]
            const open = h !== null && h !== undefined
            return (
              <div key={day} className="grid grid-cols-[6rem_auto_1fr] items-center gap-3 text-sm">
                <span>{label}</span>
                <Switch checked={open} onCheckedChange={(v) => setDay(day, v ? {} : null)} aria-label={`Ouvert le ${label}`} />
                {open ? (
                  <div className="flex items-center gap-2">
                    <Input type="time" className="h-9 w-28" value={h?.open ?? '08:00'} onChange={(e) => setDay(day, { open: e.target.value })} />
                    <span>à</span>
                    <Input type="time" className="h-9 w-28" value={h?.close ?? '18:00'} onChange={(e) => setDay(day, { close: e.target.value })} />
                  </div>
                ) : <span className="text-muted-foreground">Fermé</span>}
              </div>
            )
          })}
          {err('opening_hours')}
          <div className="mt-4 space-y-2 rounded-lg border p-3">
            <label className="flex items-center justify-between gap-4 text-sm">
              <span>
                <span className="font-medium">Fermeture temporaire</span>
                <span className="block text-xs text-muted-foreground">Vacances, inventaire… Vos produits restent visibles, avec un avertissement.</span>
              </span>
              <Switch checked={value.closed} onCheckedChange={(v) => set({ closed: v })} />
            </label>
            {value.closed && (
              <Input maxLength={200} placeholder="Ex. : Fermé jusqu'au 2 janvier, bonne fête !" value={value.closedMessage} onChange={(e) => set({ closedMessage: e.target.value })} />
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Producteur</CardTitle>
          <CardDescription>Vous vendez ce que vous cultivez, élevez ou pêchez ? Vos produits portent le badge « Direct producteur » et apparaissent dans ce filtre.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="flex items-center justify-between gap-4 text-sm">
            <span className="font-medium">Je suis producteur</span>
            <Switch checked={value.isProducer} onCheckedChange={(v) => set({ isProducer: v })} />
          </label>
          {value.isProducer && (
            <div className="space-y-1">
              <Label htmlFor="production_place">Lieu de production</Label>
              <Input id="production_place" maxLength={120} placeholder="Ex. : Kinkole, Nsele" value={value.productionPlace} onChange={(e) => set({ productionPlace: e.target.value })} />
              {err('production_place')}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Contacts et réseaux</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="whatsapp">WhatsApp de la boutique</Label>
            <Input id="whatsapp" type="tel" placeholder="+243 81 234 5678" value={value.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} />
            {err('whatsapp')}
          </div>
          {(['facebook', 'instagram', 'tiktok'] as const).map((k) => (
            <div key={k} className="space-y-1">
              <Label htmlFor={k} className="capitalize">{k === 'tiktok' ? 'TikTok' : k}</Label>
              <Input id={k} type="url" placeholder={`https://${k}.com/votre-boutique`} value={value[k]} onChange={(e) => set({ [k]: e.target.value })} />
              {err(`socials.${k}`)}
            </div>
          ))}
        </CardContent>
      </Card>
    </>
  )
}
