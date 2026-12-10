"use client"

import { use, useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Ban, CheckCircle2, ChevronLeft, Circle, Loader2, Mail, MapPin, Phone, ShieldCheck, ShieldOff } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { MapEmbed } from "@/components/maps/map-embed"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { api, ApiError, fileUrl } from "@/lib/api"
import type { User } from "@/lib/api-types"
import { ID_DOCUMENTS, ROLE, VEHICLE, formatDateTime, operatorLabel } from "@/lib/labels"
import { DriverMoneyCard } from "@/components/admin/driver-money-card"
import { WalletAdjustment } from "@/components/admin/wallet-adjustment"

export default function AdminUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [user, setUser] = useState<User | null>(null)
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refusal, setRefusal] = useState<string | null>(null)

  const load = useCallback(() => {
    api.get<User>(`/admin/users/${id}`).then(setUser).catch(() => setMissing(true))
  }, [id])

  useEffect(() => { load() }, [load])

  async function update(payload: Record<string, boolean>, success: string) {
    setBusy(true)
    setRefusal(null)
    try {
      setUser(await api.patch<User>(`/admin/users/${id}`, payload))
      toast.success(success)
    } catch (error) {
      const message = error instanceof ApiError ? (Object.values(error.errors).flat()[0] ?? error.message) : "Action impossible."
      setRefusal(message)
    } finally {
      setBusy(false)
    }
  }

  if (missing) return <DashboardShell role="admin" title="Utilisateur introuvable"><Button asChild><Link href="/admin/utilisateurs">Retour</Link></Button></DashboardShell>
  if (!user) return <DashboardShell role="admin" title="Utilisateur"><Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" /></DashboardShell>

  const vendor = user.vendorProfile
  const driver = user.driverProfile
  const partner = user.role === "vendeur" || user.role === "livreur"

  const checks = [
    { ok: !!user.phoneVerified, label: "Téléphone vérifié" },
    { ok: !!user.emailVerified, label: "Email vérifié" },
    ...(user.role === "vendeur" ? [
      { ok: !!vendor, label: "Boutique renseignée" },
      { ok: !!vendor?.businessAddress.location, label: "Position de la boutique" },
    ] : []),
    ...(user.role === "livreur" ? [
      { ok: !!driver?.vehicleType, label: "Véhicule renseigné" },
      { ok: !!driver?.hasIdDocumentPhoto, label: "Photo de la pièce d'identité" },
      { ok: !!driver?.guarantorName, label: "Garant renseigné" },
      { ok: !!driver?.mobileMoneyNumber, label: "Numéro mobile money" },
    ] : []),
  ]

  return (
    <DashboardShell role="admin" title={vendor?.businessName ?? user.name} description={`${ROLE[user.role].label} · inscrit le ${formatDateTime(user.createdAt)}`}>
      <Link href={partner && !user.isValidated ? "/admin/validations" : "/admin/utilisateurs"} className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" />Retour
      </Link>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Colonne principale */}
        <div className="space-y-6 lg:col-span-2">
          {/* Identité */}
          <Card>
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
              <Avatar className="h-16 w-16">
                {user.avatar && <AvatarImage src={user.avatar} alt="" />}
                <AvatarFallback className="text-xl">{user.name.charAt(0)}</AvatarFallback>
              </Avatar>
              <div className="flex-1 space-y-1 text-sm">
                <p className="text-lg font-semibold">{user.name}</p>
                <p className="flex items-center gap-2 text-muted-foreground"><Mail className="h-4 w-4" />{user.email}</p>
                <p className="flex items-center gap-2 text-muted-foreground"><Phone className="h-4 w-4" />{user.phone ?? "Aucun numéro"}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge className={ROLE[user.role].className}>{ROLE[user.role].label}</Badge>
                {!user.isActive && <Badge className="bg-red-100 text-red-700">Suspendu</Badge>}
                {partner && <Badge className={user.isValidated ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}>{user.isValidated ? "Validé" : "Non validé"}</Badge>}
              </div>
            </CardContent>
          </Card>

          {/* Boutique */}
          {user.role === "vendeur" && (
            <Card>
              <CardHeader><CardTitle>Boutique</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                {!vendor ? <p className="text-muted-foreground">Le vendeur n'a pas encore renseigné sa boutique.</p> : (
                  <>
                    <p className="text-lg font-semibold">{vendor.businessName}</p>
                    {vendor.businessDescription && <p className="text-muted-foreground">{vendor.businessDescription}</p>}
                    <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />{[vendor.businessAddress.street, vendor.businessAddress.district, vendor.businessAddress.city].filter(Boolean).join(", ")}</p>
                    {vendor.businessAddress.location &&
                      <MapEmbed
                        latitude={vendor.businessAddress.location.latitude}
                        longitude={vendor.businessAddress.location.longitude}
                        title="Position de la boutique" originKind="shop" height={224} showTraffic={false} />}
                    <Button variant="outline" size="sm" className="bg-transparent" asChild><Link href={`/vendeurs/${user.id}`} target="_blank">Voir la page publique</Link></Button>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {/* Dossier livreur */}
          {user.role === "livreur" && (
            <Card>
              <CardHeader><CardTitle>Dossier du livreur</CardTitle></CardHeader>
              <CardContent className="space-y-4 text-sm">
                {!driver ? <p className="text-muted-foreground">Le livreur n'a pas encore envoyé son dossier.</p> : (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <p><span className="text-muted-foreground">Véhicule : </span>{VEHICLE[driver.vehicleType ?? ""] ?? driver.vehicleType ?? "—"}{driver.licensePlate && ` · ${driver.licensePlate}`}</p>
                      <p><span className="text-muted-foreground">Pièce : </span>{ID_DOCUMENTS.find((d) => d.value === driver.idDocumentType)?.label ?? "—"} n° {driver.idDocumentNumber ?? "—"}</p>
                      <p><span className="text-muted-foreground">Garant : </span>{driver.guarantorName ?? "—"} {driver.guarantorPhone && <a href={`tel:+${driver.guarantorPhone}`} className="text-primary">+{driver.guarantorPhone}</a>}</p>
                      <p><span className="text-muted-foreground">Mobile money : </span>{driver.mobileMoneyProvider ? operatorLabel(driver.mobileMoneyProvider) : "—"} {driver.mobileMoneyNumber && `+${driver.mobileMoneyNumber}`}</p>
                    </div>
                    {driver.idDocumentPhotoUrl ? (
                      <a href={fileUrl(driver.idDocumentPhotoUrl)} target="_blank" rel="noopener noreferrer" className="block">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={fileUrl(driver.idDocumentPhotoUrl)} alt="Pièce d'identité" className="max-h-80 rounded-lg border object-contain" />
                        <span className="mt-1 block text-xs text-primary">Ouvrir en grand</span>
                      </a>
                    ) : <p className="text-muted-foreground">Aucune photo de pièce d'identité.</p>}
                    <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
                      Avant de valider : comparez la photo avec la personne en face de vous, appelez le garant, et enregistrez la caution reçue (50 USD ou 140 000 FC minimum).
                    </p>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {user.role === "livreur" && <DriverMoneyCard driverId={user.id} onChange={load} />}
        </div>

        {/* Colonne latérale : chaque carte est indépendante */}
        <div className="space-y-6">
          {/* Validation (si partenaire) */}
          {partner && (
            <Card>
              <CardHeader><CardTitle className="text-base">Validation</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm">
                  {checks.map((check) => (
                    <li key={check.label} className="flex items-center gap-2">
                      {check.ok ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <Circle className="h-4 w-4 text-muted-foreground" />}
                      <span className={check.ok ? "" : "text-muted-foreground"}>{check.label}</span>
                    </li>
                  ))}
                </ul>

                {refusal && <p role="alert" className="rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm text-destructive">{refusal}</p>}

                {user.isValidated ? (
                  <Button variant="outline" className="w-full gap-2 bg-transparent" disabled={busy}
                    onClick={() => update({ is_validated: false }, "Validation retirée.")}>
                    <ShieldOff className="h-4 w-4" />Retirer la validation
                  </Button>
                ) : (
                  <Button className="w-full gap-2" disabled={busy || !user.isActive}
                    onClick={() => update({ is_validated: true }, user.role === "vendeur" ? "Boutique validée : ses produits sont en vente." : "Livreur validé : il peut prendre des commandes.")}>
                    <ShieldCheck className="h-4 w-4" />{user.role === "vendeur" ? "Valider la boutique" : "Valider le livreur"}
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Accès au compte — carte indépendante */}
          {user.role !== "admin" && (
            <Card>
              <CardHeader><CardTitle className="text-base">Accès au compte</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  {user.isActive ? "Suspendre ferme toutes ses connexions. Il ne pourra plus se connecter." : "Ce compte est suspendu."}
                </p>
                {user.isActive ? (
                  <Button variant="destructive" className="w-full gap-2" disabled={busy} onClick={() => update({ is_active: false }, "Compte suspendu.")}>
                    <Ban className="h-4 w-4" />Suspendre le compte
                  </Button>
                ) : (
                  <Button className="w-full gap-2" disabled={busy} onClick={() => update({ is_active: true }, "Compte réactivé.")}>
                    <CheckCircle2 className="h-4 w-4" />Réactiver le compte
                  </Button>
                )}
              </CardContent>
            </Card>
          )}

          {/* Ajuster le portefeuille — carte indépendante, sœur de la précédente */}
          {partner && <WalletAdjustment userId={user.id} />}
        </div>
      </div>
    </DashboardShell>
  )
}