"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { BadgeCheck, Check, ExternalLink, FileText, Loader2, MapPin, X } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { VerificationBadge } from "@/components/vendor/verification-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError } from "@/lib/api"
import type { VerificationTier } from "@/lib/api-types"

interface Row {
  vendorId: number; shop: string | null; owner: string | null; tier: VerificationTier; status: string | null
  submittedAt: string | null; isValidated: boolean; phoneVerified: boolean; locationConfirmed: boolean
}
interface Dossier {
  tier: VerificationTier; status: string | null; rejectionReason: string | null; legalName: string | null
  idType: string | null; rccmNumber: string | null; taxId: string | null; idNumber: string | null
  submittedAt: string | null; reviewedAt: string | null; shopName: string | null
  locationConfirmed: boolean; locationConfirmedAt: string | null
  idTypes: { value: string; label: string }[]
  documents: { key: string; label: string; required: boolean; uploaded: boolean; mime: string | null; size: number | null; uploadedAt: string | null; expiresAt: string | null; url?: string }[]
  vendor: { id: number; name: string; phone: string | null; phoneVerified: boolean; emailVerified: boolean; isValidated: boolean; address: string; location: { latitude: number; longitude: number } | null }
}

const TABS = [
  { value: "pending", label: "Dossiers à examiner" },
  { value: "location", label: "Position à confirmer" },
  { value: "approved", label: "Vérifiées" },
  { value: "rejected", label: "Refusées" },
]

/** Vérification des boutiques : dossiers officiels (badge « Vendeur Vérifié ») et positions des échoppes. */
export default function AdminVerificationsPage() {
  const [tab, setTab] = useState("pending")
  const [search, setSearch] = useState("")
  const [rows, setRows] = useState<Row[] | null>(null)
  const [pending, setPending] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [dossier, setDossier] = useState<Dossier | null>(null)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const v = Number(new URLSearchParams(window.location.search).get("vendor"))
    if (v > 0) setSelected(v)
  }, [])

  const load = useCallback(() => {
    const q = new URLSearchParams({ status: tab })
    if (search.trim()) q.set("search", search.trim())
    api.get<{ data: Row[]; pending: number }>(`/admin/verifications?${q}`)
      .then((r) => { setRows(r.data); setPending(r.pending) })
      .catch(() => setRows([]))
  }, [tab, search])

  useEffect(() => { load() }, [load])

  const open = useCallback((id: number) => {
    setDossier(null)
    setReason("")
    api.get<Dossier>(`/admin/verifications/${id}`).then(setDossier).catch(() => toast.error("Dossier introuvable."))
  }, [])

  useEffect(() => { if (selected) open(selected) }, [selected, open])

  async function act(path: string, body?: Record<string, unknown>, ok?: string) {
    if (!selected) return
    setBusy(true)
    try {
      setDossier(await api.post<Dossier>(`/admin/verifications/${selected}/${path}`, body))
      if (ok) toast.success(ok)
      load()
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "Action impossible.")
    } finally {
      setBusy(false)
    }
  }

  const idLabel = (v: string | null) => dossier?.idTypes.find((t) => t.value === v)?.label ?? v ?? "—"

  return (
    <DashboardShell role="admin" title="Vérification des boutiques" description="Comparez chaque dossier avec les registres officiels avant d'accorder le badge « Vendeur Vérifié »">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <button key={t.value} onClick={() => setTab(t.value)}
            className={`rounded-full border px-3 py-1.5 text-sm ${tab === t.value ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted"}`}>
            {t.label}{t.value === "pending" && pending ? ` (${pending})` : ""}
          </button>
        ))}
        <Input className="h-9 max-w-xs" placeholder="Rechercher une boutique…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card>
          <CardContent className="divide-y p-0">
            {!rows && <Loader2 className="m-6 h-5 w-5 animate-spin text-muted-foreground" />}
            {rows?.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Rien ici.</p>}
            {rows?.map((r) => (
              <button key={r.vendorId} onClick={() => setSelected(r.vendorId)}
                className={`block w-full p-4 text-left text-sm hover:bg-muted/50 ${selected === r.vendorId ? "bg-muted" : ""}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium" translate="no">{r.shop ?? "Boutique sans nom"}</span>
                  <VerificationBadge tier={r.tier} size="sm" />
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  <span translate="no">{r.owner}</span>
                  {r.submittedAt && ` · envoyé le ${new Date(r.submittedAt).toLocaleDateString("fr-FR")}`}
                  {!r.phoneVerified && " · téléphone non vérifié"}
                  {!r.locationConfirmed && " · position non confirmée"}
                </p>
              </button>
            ))}
          </CardContent>
        </Card>

        <div>
          {!selected && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Choisissez une boutique dans la liste.</p>}
          {selected && !dossier && <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />}
          {dossier && (
            <Card>
              <CardHeader className="space-y-2">
                <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                  <span translate="no">{dossier.shopName}</span> <VerificationBadge tier={dossier.tier} />
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  <Link href={`/admin/utilisateurs/${dossier.vendor.id}`} className="text-primary hover:underline" translate="no">{dossier.vendor.name}</Link>
                  {dossier.vendor.phone && ` · +${dossier.vendor.phone}`}
                  {` · téléphone ${dossier.vendor.phoneVerified ? "vérifié" : "non vérifié"}`}
                  {` · email ${dossier.vendor.emailVerified ? "vérifié" : "non vérifié"}`}
                </p>
              </CardHeader>
              <CardContent className="space-y-5 text-sm">
                <section className="space-y-2">
                  <h3 className="font-semibold">Position de l&apos;échoppe</h3>
                  <p className="text-muted-foreground" translate="no">{dossier.vendor.address || "Adresse non renseignée"}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    {dossier.vendor.location && (
                      <a href={`https://www.google.com/maps?q=${dossier.vendor.location.latitude},${dossier.vendor.location.longitude}`} target="_blank" rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"><MapPin className="h-4 w-4" /> Voir sur la carte</a>
                    )}
                    {dossier.locationConfirmed
                      ? <span className="text-green-700">Confirmée le {dossier.locationConfirmedAt && new Date(dossier.locationConfirmedAt).toLocaleDateString("fr-FR")}</span>
                      : <Button size="sm" variant="outline" className="bg-transparent" disabled={busy || !dossier.vendor.location}
                          onClick={() => act("location", undefined, "Position confirmée : la boutique peut être validée.")}>Confirmer après visite</Button>}
                  </div>
                </section>

                <section className="space-y-2">
                  <h3 className="font-semibold">Dossier officiel {dossier.status === "pending" && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">à examiner</span>}</h3>
                  {!dossier.status ? (
                    <p className="text-muted-foreground">Aucun dossier envoyé : la boutique peut rester « Vendeur Approuvé ».</p>
                  ) : (
                    <>
                      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                        <dt className="text-muted-foreground">Raison sociale</dt><dd translate="no">{dossier.legalName}</dd>
                        <dt className="text-muted-foreground">RCCM</dt><dd className="font-mono" translate="no">{dossier.rccmNumber}</dd>
                        <dt className="text-muted-foreground">Identification nationale</dt><dd className="font-mono" translate="no">{dossier.taxId}</dd>
                        <dt className="text-muted-foreground">{idLabel(dossier.idType)}</dt><dd className="font-mono" translate="no">{dossier.idNumber}</dd>
                      </dl>
                      <ul className="space-y-1.5">
                        {dossier.documents.map((d) => (
                          <li key={d.key} className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2">
                            <span className="flex items-center gap-2"><FileText className="h-4 w-4 text-muted-foreground" />{d.label}</span>
                            {d.uploaded && d.url
                              ? <a href={`/bff${d.url}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                                  Ouvrir {d.expiresAt && <span className="text-xs text-muted-foreground">(valable jusqu&apos;au {new Date(d.expiresAt).toLocaleDateString("fr-FR")})</span>} <ExternalLink className="h-3.5 w-3.5" />
                                </a>
                              : <span className="text-xs text-muted-foreground">{d.required ? "manquant" : "non fourni"}</span>}
                          </li>
                        ))}
                      </ul>
                      <p className="text-xs text-muted-foreground">Les liens expirent après 10 minutes (rechargez le dossier). Chaque ouverture est notée au journal d&apos;audit.</p>
                      {dossier.status === "rejected" && dossier.rejectionReason && <p className="text-destructive">Refusé : {dossier.rejectionReason}</p>}
                    </>
                  )}
                </section>

                {dossier.status === "pending" && (
                  <section className="space-y-2 border-t pt-4">
                    <Button className="w-full gap-2" disabled={busy} onClick={() => act("approve", undefined, "Badge « Vendeur Vérifié » accordé.")}>
                      <BadgeCheck className="h-4 w-4" /> Approuver : documents conformes aux registres
                    </Button>
                    <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motif du refus (visible par le vendeur) : ex. RCCM introuvable au registre, pièce illisible…" />
                    <Button variant="outline" className="w-full gap-2 bg-transparent text-destructive" disabled={busy || reason.trim().length < 5}
                      onClick={() => act("reject", { reason: reason.trim() }, "Dossier refusé : le vendeur est prévenu.")}>
                      <X className="h-4 w-4" /> Refuser
                    </Button>
                  </section>
                )}
                {dossier.status === "approved" && (
                  <p className="flex items-center gap-2 text-green-700"><Check className="h-4 w-4" /> Vérifié le {dossier.reviewedAt && new Date(dossier.reviewedAt).toLocaleDateString("fr-FR")}</p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </DashboardShell>
  )
}
