"use client"

import { use, useEffect, useState } from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { ProductForm } from "@/components/vendor/product-form"
import { Button } from "@/components/ui/button"
import { api } from "@/lib/api"
import type { VendorProduct } from "@/lib/api-types"

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const [product, setProduct] = useState<VendorProduct | null>(null)
  const [missing, setMissing] = useState(false)

  useEffect(() => {
    api.get<VendorProduct>(`/vendor/products/${id}`).then(setProduct).catch(() => setMissing(true))
  }, [id])

  return (
    <DashboardShell role="vendeur" title={product ? product.name : "Modifier le produit"} description="Modifiez les informations, le stock ou les photos">
      {missing ? (
        <div className="py-12 text-center">
          <p className="text-muted-foreground">Ce produit est introuvable.</p>
          <Button className="mt-4" asChild><Link href="/vendeur/produits">Retour à mes produits</Link></Button>
        </div>
      ) : product ? (
        <ProductForm product={product} />   // affiché une fois chargé, pour que le formulaire parte des bonnes valeurs
      ) : (
        <Loader2 className="mx-auto my-12 h-8 w-8 animate-spin text-muted-foreground" />
      )}
    </DashboardShell>
  )
}