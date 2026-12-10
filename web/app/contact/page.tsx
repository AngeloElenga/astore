import type { Metadata } from "next"
import Link from "next/link"
import { Clock, Mail, MapPin, MessageCircle, Navigation, Phone } from "lucide-react"
import { PageHero, PublicPage } from "@/components/public/blocks"
import { ContactForm } from "@/components/public/contact-form"
import { MapEmbed } from "@/components/maps/map-embed"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { getPublicInfo } from "@/lib/server/public-info"
import { formatPhone, whatsappLink } from "@/lib/public-info"
import { directionsUrl } from "@/lib/geo"

export const metadata: Metadata = {
  title: "Contact | AStore",
  description: "Une question sur une commande, un paiement, ou pour vendre et livrer avec AStore ? Écrivez-nous ou passez nous voir à Kinshasa.",
}

const SUBJECTS = ["commande", "paiement", "vendeur", "livreur", "partenariat", "autre"]

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ sujet?: string }> }) {
  const [{ company, rules }, { sujet }] = await Promise.all([getPublicInfo(), searchParams])
  const wa = whatsappLink(company.whatsapp, `Bonjour ${company.name}, `)

  const channels = [
    wa && { icon: MessageCircle, title: "WhatsApp", value: "Le plus rapide", href: wa, external: true },
    company.phone && { icon: Phone, title: "Téléphone", value: formatPhone(company.phone)!, href: `tel:+${company.phone}` },
    company.email && { icon: Mail, title: "Email", value: company.email, href: `mailto:${company.email}` },
    company.hours && { icon: Clock, title: "Horaires", value: company.hours },
  ].filter(Boolean) as { icon: typeof Phone; title: string; value: string; href?: string; external?: boolean }[]

  return (
    <PublicPage>
      <PageHero
        eyebrow="Contact"
        title="Parlons-en"
        intro={<>Une question sur une commande, un paiement, ou envie de vendre ou livrer avec {company.name} ? Notre équipe à Kinshasa vous répond. Pour une commande, pensez à indiquer son numéro. Beaucoup de réponses sont déjà dans les <Link href="/faq" className="font-medium text-primary hover:underline">questions fréquentes</Link>.</>}
      />

      <section className="py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className={`grid gap-4 sm:grid-cols-2 ${channels.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
            {channels.map((c) => {
              const body = (
                <CardContent className="flex items-start gap-4 p-5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><c.icon className="h-5 w-5" /></span>
                  <span className="min-w-0">
                    <span className="block font-semibold text-foreground">{c.title}</span>
                    <span className="block break-words text-sm text-muted-foreground">{c.value}</span>
                  </span>
                </CardContent>
              )
              return (
                <Card key={c.title} className="transition-colors hover:border-primary/40">
                  {c.href ? <a href={c.href} target={c.external ? "_blank" : undefined} rel={c.external ? "noopener noreferrer" : undefined}>{body}</a> : body}
                </Card>
              )
            })}
          </div>

          <div className="mt-10 grid gap-8 lg:grid-cols-2">
            <Card>
              <CardContent className="p-6 sm:p-8">
                <h2 className="mb-1 text-2xl font-bold text-foreground">Écrivez-nous</h2>
                <p className="mb-6 text-sm text-muted-foreground">Nous répondons par téléphone, WhatsApp ou email.</p>
                {rules.contactForm ? (
                  <ContactForm defaultSubject={sujet && SUBJECTS.includes(sujet) ? sujet : undefined} />
                ) : (
                  <p className="rounded-lg border border-dashed p-6 text-center text-muted-foreground">
                    Le formulaire est momentanément indisponible. {wa ? "Écrivez-nous sur WhatsApp." : "Appelez-nous ou écrivez-nous par email."}
                  </p>
                )}
              </CardContent>
            </Card>

            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-foreground">Nous trouver</h2>
              {company.address && <p className="flex items-start gap-2 text-muted-foreground"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />{company.address}</p>}
              {company.location ? (
                <>
                  <MapEmbed latitude={company.location.latitude} longitude={company.location.longitude} title={`Bureaux ${company.name}`} originKind="office" showTraffic={false} height={380} />
                  <Button variant="outline" className="gap-2 bg-transparent" asChild>
                    <a href={directionsUrl(company.location)} target="_blank" rel="noopener noreferrer"><Navigation className="h-4 w-4" />Itinéraire dans Google Maps</a>
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Sur rendez-vous : contactez-nous d&apos;abord.</p>
              )}
            </div>
          </div>
        </div>
      </section>
    </PublicPage>
  )
}
