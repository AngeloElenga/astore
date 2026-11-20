"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { ChevronLeft, Loader2, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { AddressForm } from "@/components/account/address-form"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { api } from "@/lib/api"
import type { Address } from "@/lib/api-types"

export default function AddressesPage() {
  const [addresses, setAddresses] = useState<Address[] | null>(null)
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<number | null>(null)

  const load = () => api.get<Address[]>("/addresses").then(setAddresses).catch(() => toast.error("Impossible de charger vos adresses."))

  useEffect(() => { load() }, [])

  async function makeDefault(address: Address) {
    await api.put(`/addresses/${address.id}`, { is_default: true }).catch(() => toast.error("Modification impossible."))
    load()
  }

  async function remove(address: Address) {
    if (!window.confirm(`Supprimer l'adresse « ${address.label} » ?`)) return
    await api.delete(`/addresses/${address.id}`).catch(() => toast.error("Suppression impossible."))
    load()
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <Link href="/compte/commandes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="h-4 w-4" /> Mes commandes
          </Link>
          <h1 className="text-3xl font-bold text-foreground">Mes adresses</h1>

          {!addresses && <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />}

          {addresses?.map((address) => editing === address.id ? (
            <AddressForm
              key={address.id}
              address={address}
              isFirst={false}
              onCancel={() => setEditing(null)}
              onSaved={() => { setEditing(null); load(); toast.success("Adresse modifiée.") }}
            />
          ) : (
            <Card key={address.id}>
              <CardContent className="flex items-start justify-between gap-4 p-4">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                  <div>
                    <p className="flex items-center gap-2 font-medium">
                      {address.label}
                      {address.isDefault && <Badge variant="secondary">Par défaut</Badge>}
                    </p>
                    <p className="text-sm text-muted-foreground">{[address.street, address.district, address.city].filter(Boolean).join(", ")}</p>
                    {!address.location && <p className="mt-1 text-xs text-destructive">Position manquante : modifiez l'adresse pour la placer sur la carte.</p>}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  {!address.isDefault && (
                    <Button variant="ghost" size="icon" onClick={() => makeDefault(address)} aria-label="Définir par défaut"><Star className="h-4 w-4" /></Button>
                  )}
                  <Button variant="ghost" size="icon" onClick={() => setEditing(address.id)} aria-label="Modifier"><Pencil className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="hover:text-destructive" onClick={() => remove(address)} aria-label="Supprimer"><Trash2 className="h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}

          {addresses && (adding || addresses.length === 0) ? (
            <AddressForm
              isFirst={addresses.length === 0}
              onCancel={addresses.length > 0 ? () => setAdding(false) : undefined}
              onSaved={() => { setAdding(false); load(); toast.success("Adresse enregistrée.") }}
            />
          ) : addresses && (
            <Button variant="outline" className="w-full gap-2 bg-transparent" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" /> Nouvelle adresse
            </Button>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}