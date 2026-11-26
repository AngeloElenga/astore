import Link from "next/link"
import { Check, X } from "lucide-react"
import type { SubscriptionPlan } from "@/lib/api-types"
import { formatMoney } from "@/lib/format"

/** Formules des boutiques (page « Vendre sur AStore »), prix au mois en dollars et en francs. */
export function PlansTable({ plans }: { plans: SubscriptionPlan[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {plans.map((p) => {
        const free = p.code === "free"
        const usd = p.prices.monthly?.USD
        const cdf = p.prices.monthly?.CDF
        return (
          <div key={p.id} className="flex flex-col rounded-xl border bg-card p-5">
            <p className="text-lg font-semibold">{p.name}</p>
            {p.tagline && <p className="mt-1 text-sm text-muted-foreground">{p.tagline}</p>}
            <p className="mt-4 text-2xl font-bold">
              {free ? "Gratuit" : usd ? <>{formatMoney(usd, "USD")} <span className="text-sm font-normal text-muted-foreground">/ mois</span></> : "—"}
            </p>
            {!free && cdf ? <p className="text-sm text-muted-foreground">ou {formatMoney(cdf, "CDF")} / mois · aussi à la semaine ou à l&apos;année</p> : null}
            <p className="mt-2 text-sm">Commission : <strong>{p.commissionPercent.toLocaleString("fr-FR")} %</strong> par vente livrée</p>
            {p.trialDays > 0 && <p className="text-sm text-green-700">Essai gratuit {p.trialDays} jours</p>}
            <ul className="mt-4 flex-1 space-y-1.5 text-sm">
              <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" />{p.maxProducts === null ? "Produits illimités" : `${p.maxProducts} produits en vente`}</li>
              <li className="flex gap-2">
                {p.maxStaff ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                <span className={p.maxStaff ? "" : "text-muted-foreground"}>{p.maxStaff === null ? "Employés illimités" : p.maxStaff ? `${p.maxStaff} employé(s)` : "Pas d'employé"}</span>
              </li>
              {p.features.map((f) => (
                <li key={f.key} className="flex gap-2">
                  {f.included ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-green-600" /> : <X className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />}
                  <span className={f.included ? "" : "text-muted-foreground"}>{f.label}</span>
                </li>
              ))}
            </ul>
            <Link href="/inscription?role=vendeur" className="mt-5 inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90">
              {free ? "Commencer gratuitement" : p.trialDays > 0 ? "Essayer gratuitement" : "Choisir"}
            </Link>
          </div>
        )
      })}
    </div>
  )
}
