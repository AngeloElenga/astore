"use client"

import { Suspense } from "react"
import { DashboardShell } from "@/components/dashboard/dashboard-shell"
import { UsersContent } from "@/app/admin/utilisateurs/page"

export default function AdminValidationsPage() {
  return (
    <DashboardShell role="admin" title="Validations" description="Vendeurs et livreurs qui attendent d'être validés">
      <Suspense fallback={null}><UsersContent pendingOnly /></Suspense>
    </DashboardShell>
  )
}