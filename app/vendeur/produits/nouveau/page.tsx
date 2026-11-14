"use client"

import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { ProductForm } from "@/components/vendor/product-form"

export default function NewProductPage() {
  return (
    <DashboardShell role = "vendeur" title="Nouveau produit" description="Les clients le verront dès que votre boutique est validée">
      <ProductForm />
    </DashboardShell>
  )
}