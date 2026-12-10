import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { ArrowRight } from "lucide-react"
import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { Button } from "@/components/ui/button"

/** Mise en page commune des pages publiques. */
export function PublicPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  )
}

export function PageHero({
  eyebrow, title, intro, actions, aside,
}: { eyebrow?: string; title: string; intro: ReactNode; actions?: { label: string; href: string; variant?: "outline" }[]; aside?: ReactNode }) {
  return (
    <section className="bg-gradient-to-br from-primary/10 via-background to-accent/10 py-14 md:py-20">
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:px-8">
        <div>
          {eyebrow && <span className="mb-4 inline-block rounded-full bg-primary/10 px-4 py-1.5 text-sm font-medium text-primary">{eyebrow}</span>}
          <h1 className="text-balance text-4xl font-bold tracking-tight text-foreground md:text-5xl">{title}</h1>
          <div className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">{intro}</div>
          {actions && actions.length > 0 && (
            <div className="mt-8 flex flex-wrap gap-3">
              {actions.map((a) => (
                <Button key={a.href} asChild size="lg" variant={a.variant} className={a.variant ? "bg-transparent" : ""}>
                  <Link href={a.href}>{a.label}{!a.variant && <ArrowRight className="ml-2 h-4 w-4" />}</Link>
                </Button>
              ))}
            </div>
          )}
        </div>
        {aside && <div>{aside}</div>}
      </div>
    </section>
  )
}

export function Section({ id, title, intro, muted, children }: { id?: string; title: string; intro?: ReactNode; muted?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={`scroll-mt-20 py-14 ${muted ? "bg-muted/30" : ""}`}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-10 max-w-3xl">
          <h2 className="text-2xl font-bold text-foreground sm:text-3xl">{title}</h2>
          {intro && <div className="mt-3 text-muted-foreground">{intro}</div>}
        </div>
        {children}
      </div>
    </section>
  )
}

export type Step = { icon: LucideIcon; title: string; text: ReactNode }

/** Étapes numérotées, dans l'ordre réel du parcours. */
export function Steps({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {steps.map((step, i) => (
        <li key={step.title} className="relative rounded-xl border bg-card p-6">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground"><step.icon className="h-5 w-5" /></span>
            <span className="text-sm font-semibold text-primary">Étape {i + 1}</span>
          </div>
          <h3 className="mb-2 font-semibold text-foreground">{step.title}</h3>
          <div className="text-sm leading-relaxed text-muted-foreground">{step.text}</div>
        </li>
      ))}
    </ol>
  )
}

export type Feature = { icon: LucideIcon; title: string; text: ReactNode }

export function Features({ items, columns = 3 }: { items: Feature[]; columns?: 2 | 3 | 4 }) {
  const cols = { 2: "md:grid-cols-2", 3: "md:grid-cols-2 lg:grid-cols-3", 4: "md:grid-cols-2 lg:grid-cols-4" }[columns]
  return (
    <div className={`grid gap-5 ${cols}`}>
      {items.map((f) => (
        <div key={f.title} className="rounded-xl border bg-card p-6">
          <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary"><f.icon className="h-5 w-5" /></span>
          <h3 className="mb-2 font-semibold text-foreground">{f.title}</h3>
          <div className="text-sm leading-relaxed text-muted-foreground">{f.text}</div>
        </div>
      ))}
    </div>
  )
}

/** Tableau simple « libellé → valeur » (frais, règles). */
export function FactTable({ rows }: { rows: { label: string; value: ReactNode; note?: ReactNode }[] }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <dl className="divide-y">
        {rows.map((r) => (
          <div key={r.label} className="grid gap-1 px-5 py-4 sm:grid-cols-[1fr_1.3fr] sm:gap-6">
            <dt className="font-medium text-foreground">{r.label}</dt>
            <dd className="text-muted-foreground">
              <span className="font-semibold text-foreground">{r.value}</span>
              {r.note && <span className="mt-1 block text-sm">{r.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

export function CtaBand({ title, text, actions }: { title: string; text: ReactNode; actions: { label: string; href: string; variant?: "outline" }[] }) {
  return (
    <section className="py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-primary px-6 py-12 text-center text-primary-foreground md:px-12">
          <h2 className="text-2xl font-bold sm:text-3xl">{title}</h2>
          <div className="mx-auto mt-3 max-w-2xl text-primary-foreground/85">{text}</div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            {actions.map((a) => (
              <Button key={a.href} asChild size="lg" variant={a.variant ? "outline" : "secondary"}
                className={a.variant ? "border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" : ""}>
                <Link href={a.href}>{a.label}</Link>
              </Button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
