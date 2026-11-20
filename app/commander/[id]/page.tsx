import { redirect } from "next/navigation"

/** Ancienne adresse : les commandes se suivent sur /suivi/[id]. */
export default async function LegacyOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(`/suivi/${id}`)
}
