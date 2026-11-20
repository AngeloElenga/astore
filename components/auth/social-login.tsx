'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/components/providers/auth-provider'
import { useFeature } from '@/components/providers/features-provider'
import { api, ApiError } from '@/lib/api'
import type { User } from '@/lib/api-types'

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window { google?: any; AppleID?: any }
}

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''
const APPLE_CLIENT_ID = process.env.NEXT_PUBLIC_APPLE_CLIENT_ID || ''
const APPLE_REDIRECT = process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI || ''

type Provider = 'google' | 'apple'
type Pending = { provider: Provider; idToken: string; name: string | null; email: string | null; termsRequired: boolean }

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve()
    const s = document.createElement('script')
    s.src = src
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('script'))
    document.head.appendChild(s)
  })
}

/** « 0812 345 678 », « +243 81… » → « 243812345678 » */
function normalizePhone(raw: string): string {
  let d = raw.replace(/\D/g, '')
  if (d.startsWith('00')) d = d.slice(2)
  if (d.startsWith('0')) d = '243' + d.slice(1)
  if (d.length === 9) d = '243' + d
  return d
}

/**
 * Connexion et inscription avec Google ou Apple.
 * Le jeton est vérifié par Laravel (/auth/social) ; un nouveau compte doit encore donner son numéro.
 */
export function SocialLogin({ onDone, defaultRole = 'client' }: { onDone: (u: User) => void; defaultRole?: 'client' | 'vendeur' | 'livreur' }) {
  const { refresh } = useAuth()
  const googleOn = useFeature('login_google') && GOOGLE_CLIENT_ID !== ''
  const appleOn = useFeature('login_apple') && APPLE_CLIENT_ID !== '' && APPLE_REDIRECT !== ''
  const googleDiv = useRef<HTMLDivElement>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Formulaire de fin d'inscription
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState(defaultRole)
  const [whatsapp, setWhatsapp] = useState(defaultRole !== 'client')
  const [terms, setTerms] = useState(false)

  const send = useCallback(async (p: { provider: Provider; idToken: string; name: string | null }, extra: Record<string, unknown> = {}) => {
    setBusy(true)
    setError(null)
    try {
      await api.post('/session/social', { provider: p.provider, id_token: p.idToken, name: p.name, ...extra })
      const user = await refresh()
      if (user) onDone(user)
    } catch (e) {
      if (e instanceof ApiError && e.code === 'signup_required') {
        const data = (e.data ?? {}) as { profile?: { email?: string; name?: string }; termsRequired?: boolean }
        setPending({ ...p, email: data.profile?.email ?? null, name: data.profile?.name ?? p.name, termsRequired: Boolean(data.termsRequired) })
      } else if (e instanceof ApiError && e.code === 'account_exists') {
        setError(e.message)
      } else {
        setError(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : 'Connexion impossible. Réessayez.')
      }
    } finally {
      setBusy(false)
    }
  }, [refresh, onDone])

  // Bouton officiel Google
  useEffect(() => {
    if (!googleOn || pending) return
    let cancelled = false
    loadScript('https://accounts.google.com/gsi/client')
      .then(() => {
        if (cancelled || !window.google || !googleDiv.current) return
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (response: { credential: string }) => send({ provider: 'google', idToken: response.credential, name: null }),
          ux_mode: 'popup',
          locale: 'fr',
        })
        window.google.accounts.id.renderButton(googleDiv.current, {
          theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', locale: 'fr',
          width: Math.min(googleDiv.current.offsetWidth || 320, 400),
        })
      })
      .catch(() => !cancelled && setError('Google est inaccessible pour le moment.'))
    return () => { cancelled = true }
  }, [googleOn, pending, send])

  async function apple() {
    setError(null)
    try {
      await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/fr_FR/appleid.auth.js')
      window.AppleID.auth.init({ clientId: APPLE_CLIENT_ID, scope: 'name email', redirectURI: APPLE_REDIRECT, usePopup: true })
      const res = await window.AppleID.auth.signIn()
      // Apple ne donne le nom qu'à la toute première connexion
      const n = res.user?.name
      await send({ provider: 'apple', idToken: res.authorization.id_token, name: n ? `${n.firstName ?? ''} ${n.lastName ?? ''}`.trim() || null : null })
    } catch (e: any) {
      if (e?.error !== 'popup_closed_by_user') setError('Connexion Apple impossible. Réessayez.')
    }
  }

  async function complete(event: React.FormEvent) {
    event.preventDefault()
    if (!pending) return
    const normalized = normalizePhone(phone)
    if (!/^243\d{9}$/.test(normalized)) return setError('Numéro invalide. Exemple : 081 234 5678.')
    if (pending.termsRequired && !terms) return setError("Acceptez les conditions d'utilisation pour continuer.")
    if (role !== 'client' && !whatsapp) return setError('Les vendeurs et livreurs reçoivent les commandes par WhatsApp : cette case est obligatoire.')
    await send(pending, { phone: normalized, role, accept_whatsapp: whatsapp, accept_terms: terms })
    toast.success('Compte créé. Un code de vérification vous a été envoyé.')
  }

  if (!googleOn && !appleOn) return null

  // Nouveau compte : il manque le numéro (et l'accord sur les conditions)
  if (pending) {
    return (
      <form onSubmit={complete} className="space-y-4 rounded-lg border p-4" noValidate>
        <div>
          <p className="font-medium">Dernière étape</p>
          <p className="text-sm text-muted-foreground">
            {pending.name ? `${pending.name}, ` : ''}votre compte {pending.provider === 'google' ? 'Google' : 'Apple'}{pending.email ? ` (${pending.email})` : ''} est reconnu. Il nous faut votre numéro WhatsApp pour les livraisons.
          </p>
        </div>
        {error && <p role="alert" className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{error}</p>}
        <div className="space-y-1">
          <Label htmlFor="social-phone">Téléphone (WhatsApp)</Label>
          <Input id="social-phone" type="tel" inputMode="tel" placeholder="+243 81 234 5678" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(['client', 'vendeur', 'livreur'] as const).map((r) => (
            <Button key={r} type="button" size="sm" variant={role === r ? 'default' : 'outline'} className={role === r ? '' : 'bg-transparent'}
              onClick={() => { setRole(r); if (r !== 'client') setWhatsapp(true) }}>
              {r === 'client' ? 'Client' : r === 'vendeur' ? 'Vendeur' : 'Livreur'}
            </Button>
          ))}
        </div>
        <label className="flex items-start gap-2 text-sm">
          <Checkbox checked={whatsapp} onCheckedChange={(v) => setWhatsapp(v === true)} className="mt-0.5" />
          J'accepte de recevoir les messages importants (commandes, livraisons) sur WhatsApp.
        </label>
        {pending.termsRequired && (
          <label className="flex items-start gap-2 text-sm">
            <Checkbox checked={terms} onCheckedChange={(v) => setTerms(v === true)} className="mt-0.5" />
            <span>J'accepte les <Link href="/legal/cgu" target="_blank" className="text-primary hover:underline">conditions d'utilisation</Link> et la <Link href="/legal/confidentialite" target="_blank" className="text-primary hover:underline">politique de confidentialité</Link>.</span>
          </label>
        )}
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={() => { setPending(null); setError(null) }}>Annuler</Button>
          <Button type="submit" className="flex-1" disabled={busy}>{busy ? 'Création…' : 'Créer mon compte'}</Button>
        </div>
      </form>
    )
  }

  return (
    <div className="space-y-3">
      <div className="relative py-1 text-center text-xs uppercase text-muted-foreground">
        <span className="relative z-10 bg-card px-2">ou</span>
        <span className="absolute inset-x-0 top-1/2 border-t" />
      </div>
      {error && <p role="alert" className="rounded-md bg-destructive/10 p-2 text-sm text-destructive">{error}</p>}
      {googleOn && <div ref={googleDiv} className="flex min-h-[44px] w-full justify-center" />}
      {appleOn && (
        <Button type="button" className="h-11 w-full gap-2 bg-black text-white hover:bg-black/90" onClick={apple} disabled={busy}>
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden><path d="M16.37 1.43c0 1.14-.42 2.2-1.24 3.08-.98 1.04-2.17 1.64-3.46 1.54-.16-1.1.4-2.26 1.18-3.08.86-.92 2.33-1.6 3.52-1.54ZM20.5 17.1c-.56 1.3-.83 1.88-1.55 3.03-1 1.6-2.42 3.6-4.18 3.6-1.56.02-1.96-1.02-4.08-1.01-2.12.01-2.56 1.03-4.12 1.02-1.76-.02-3.1-1.83-4.1-3.43C-.33 15.96-.6 10.7 1.24 8c1.3-1.92 3.36-3.05 5.3-3.05 1.97 0 3.2 1.08 4.84 1.08 1.58 0 2.55-1.08 4.83-1.08 1.72 0 3.55.94 4.85 2.56-4.27 2.34-3.57 8.43.44 9.6Z" /></svg>
          Continuer avec Apple
        </Button>
      )}
    </div>
  )
}
