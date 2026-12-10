"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"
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

export default function AdminClaimsPage() {
  const [status, setStatus] = useState("open")
  const [claims, setClaims] = useState<Claim[] | null>(null)
  const [drafts, setDrafts] = useState<Record<number, string>>({})

  const load = useCallback(() => {
    setClaims(null)
    api
      .get<Paginated<Claim>>(`/admin/claims${status ? `?status=${status}` : ""}`)
      .then((r) => setClaims(r.data))
      .catch(() => setClaims([]))
  }, [status])

  useEffect(() => {
    load()
  }, [load])

  async function resolve(claim: Claim, decision: "resolved" | "rejected") {
    try {
      await api.post(`/admin/claims/${claim.id}/resolve`, {
        decision,
        response: drafts[claim.id]?.trim(),
      })
      toast.success("Décision envoyée au client.")
      load()
    } catch (e) {
      toast.error(
        e instanceof ApiError
          ? Object.values(e.errors).flat()[0] ?? e.message
          : "Action impossible.",
      )
    }
  }

  return (
    <DashboardShell
      role="admin"
      title="Réclamations"
      description="Problèmes signalés par les clients après livraison"
    >
      <div className="mb-6 flex flex-wrap gap-2">
        {[
          ["open", "À traiter"],
          ["resolved", "Fondées"],
          ["rejected", "Non fondées"],
          ["", "Toutes"],
        ].map(([value, label]) => (
          <Button
            key={value}
            size="sm"
            variant={status === value ? "default" : "outline"}
            className={status === value ? "" : "bg-transparent"}
            onClick={() => setStatus(value)}
          >
            {label}
          </Button>
        ))}
      </div>

      {!claims && (
        <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />
      )}

      {claims?.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Aucune réclamation.
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {claims?.map((claim) => {
          const st = CLAIM_STATUS[claim.status] ?? {
            label: claim.status,
            className: "bg-muted",
          }

          return (
            <Card key={claim.id}>
              <CardContent className="space-y-3 p-5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">
                    <Link
                      href={`/admin/commandes/${claim.orderId}`}
                      className="text-primary hover:underline"
                    >
                      {claim.orderNumber}
                    </Link>{" "}
                    · {CLAIM_REASON[claim.reason]}
                  </p>
                  <Badge className={st.className}>{st.label}</Badge>
                </div>

                <p className="text-muted-foreground">
                  {claim.client && (
                    <Link
                      href={`/admin/utilisateurs/${claim.client.id}`}
                      className="hover:underline"
                    >
                      {claim.client.name}
                    </Link>
                  )}
                  {" → "}
                  {claim.vendor && (
                    <Link
                      href={`/admin/utilisateurs/${claim.vendor.id}`}
                      className="hover:underline"
                    >
                      {claim.vendor.name}
                    </Link>
                  )}
                  {" · "}
                  {formatDateTime(claim.createdAt)}
                </p>

                <p>{claim.description}</p>

                <ClaimPhotos photos={claim.photos} />

                <p className="rounded-md bg-muted p-3">
                  <strong>Version de la boutique :</strong>{" "}
                  {claim.vendorResponse ?? (
                    <span className="text-muted-foreground">pas encore répondu</span>
                  )}
                </p>

                {claim.status === "open" ? (
                  <div className="space-y-2 border-t pt-3">
                    <p className="text-xs text-muted-foreground">
                      Pour rembourser, ouvrez la commande (photo de remise,
                      répartition) et utilisez « Rembourser le client », puis
                      revenez clore ici.
                    </p>
                    <Textarea
                      rows={2}
                      placeholder="Réponse au client (visible par lui et par la boutique)"
                      value={drafts[claim.id] ?? ""}
                      onChange={(e) =>
                        setDrafts({ ...drafts, [claim.id]: e.target.value })
                      }
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        disabled={(drafts[claim.id]?.trim().length ?? 0) < 5}
                        onClick={() => resolve(claim, "resolved")}
                      >
                        Fondée
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="bg-transparent"
                        disabled={(drafts[claim.id]?.trim().length ?? 0) < 5}
                        onClick={() => resolve(claim, "rejected")}
                      >
                        Non fondée
                      </Button>
                    </div>
                  </div>
                ) : (
                  claim.adminResponse && (
                    <p className="rounded-md border p-3">
                      <strong>Décision :</strong> {claim.adminResponse}
                    </p>
                  )
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </DashboardShell>
  )
}

