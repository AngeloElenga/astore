"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Loader2, MessageSquareWarning } from "lucide-react"
import { toast } from "sonner"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { ClaimPhotos } from "@/components/claims/claim-photos"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError } from "@/lib/api"
import type { Claim, Paginated } from "@/lib/api-types"
import { CLAIM_REASON, CLAIM_STATUS, formatDateTime } from "@/lib/labels"

export default function VendorClaimsPage() {
  const [claims, setClaims] = useState<Claim[] | null>(null)
  const [drafts, setDrafts] = useState<Record<number, string>>({})

  const load = useCallback(() => {
    api.get<Paginated<Claim>>("/vendor/claims").then((r) => setClaims(r.data)).catch(() => setClaims([]))
  }, [])

  useEffect(() => { load() }, [load])

  async function respond(claim: Claim) {
    try {
      await api.post(`/vendor/claims/${claim.id}/respond`, { response: drafts[claim.id]?.trim() })
      toast.success("Votre version a été transmise à l'équipe AStore.")
      load()
    } catch (e) {
      toast.error(e instanceof ApiError ? (Object.values(e.errors).flat()[0] ?? e.message) : "Envoi impossible.")
    }
  }

  return (
    <DashboardShell role = "vendeur" title="Réclamations" description="Les problèmes signalés par vos clients après une livraison">
      {!claims && <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />}
      {claims?.length === 0 && (
        <Card><CardContent className="py-12 text-center text-muted-foreground"><MessageSquareWarning className="mx-auto mb-3 h-10 w-10" />Aucune réclamation. Continuez comme ça !</CardContent></Card>
      )}
      <div className="space-y-4">
        {claims?.map((claim) => {
          const status = CLAIM_STATUS[claim.status] ?? { label: claim.status, className: "bg-muted" }
          return (
            <Card key={claim.id}>
              <CardContent className="space-y-3 p-5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    <Link href={`/vendeur/commandes/${claim.orderId}`} className="text-primary hover:underline">{claim.orderNumber}</Link> · {CLAIM_REASON[claim.reason]}
                  </p>
                  <Badge className={status.className}>{status.label}</Badge>
                </div>
                <p className="text-muted-foreground">{claim.client?.name} · {formatDateTime(claim.createdAt)}</p>
                <p>{claim.description}</p>
                <ClaimPhotos photos={claim.photos} />
                {claim.vendorResponse ? (
                  <p className="rounded-md bg-muted p-3"><strong>Votre version :</strong> {claim.vendorResponse}</p>
                ) : claim.status === "open" ? (
                  <div className="space-y-2">
                    <Textarea rows={3} placeholder="Votre version des faits (une seule réponse possible)" value={drafts[claim.id] ?? ""}
                      onChange={(e) => setDrafts({ ...drafts, [claim.id]: e.target.value })} />
                    <Button size="sm" disabled={(drafts[claim.id]?.trim().length ?? 0) < 5} onClick={() => respond(claim)}>Envoyer ma version</Button>
                  </div>
                ) : null}
                {claim.adminResponse && <p className="rounded-md border p-3"><strong>Décision d’AStore :</strong> {claim.adminResponse}</p>}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </DashboardShell>
  )
}