"use client"

import Link from "next/link"
import { Facebook, Instagram, Mail, MapPin, MessageCircle, Music2, Phone, Truck } from "lucide-react"
import { usePublicInfo } from "@/hooks/use-public-info"
import { formatPhone, whatsappLink } from "@/lib/public-info"

const footerLinks = {
  plateforme: [
    { name: "Comment ça marche", href: "/comment-ca-marche" },
    { name: "Devenir vendeur", href: "/devenir-vendeur" },
    { name: "Devenir livreur", href: "/devenir-livreur" },
    { name: "À propos", href: "/a-propos" },
    { name: "Frais et tarifs", href: "/faq#frais" },
    { name: "Installer l'application", href: "/application" },
  ],
  support: [
    { name: "Questions fréquentes", href: "/faq" },
    { name: "Contactez-nous", href: "/contact" },
    { name: "Suivre ma commande", href: "/compte/commandes" },
    { name: "Signaler un problème", href: "/faq#probleme" },
  ],
  legal: [
    { name: "Conditions d'utilisation", href: "/legal/cgu" },
    { name: "Politique de confidentialité", href: "/legal/confidentialite" },
  ],
}

const linkClass =
  "text-sm text-sidebar-foreground/70 transition-colors hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"

export function Footer() {
  const { company } = usePublicInfo()
  const currentYear = new Date().getFullYear()
  const wa = whatsappLink(company.whatsapp, `Bonjour ${company.name}, `)

  const socials = [
    { name: "Facebook", icon: Facebook, href: company.socials.facebook },
    { name: "Instagram", icon: Instagram, href: company.socials.instagram },
    { name: "TikTok", icon: Music2, href: company.socials.tiktok },
  ].filter((s) => s.href)

  return (
    <footer className="mt-4 bg-sidebar text-sidebar-foreground">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 py-12 sm:grid-cols-2 lg:grid-cols-5 lg:gap-8">
          {/* Marque */}
          <div className="sm:col-span-2 lg:col-span-2">
            <Link href="/" className="mb-4 inline-flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label={`${company.name} — Accueil`}>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
                <Truck className="h-6 w-6 text-primary-foreground" aria-hidden="true" />
              </span>
              <span className="text-2xl font-bold">{company.name}</span>
            </Link>

            <p className="mb-6 max-w-sm text-sm leading-relaxed text-sidebar-foreground/70">
              {company.tagline ?? "Les commerçants de Kinshasa, livrés chez vous."} Paiement protégé jusqu&apos;à la livraison, livreur suivi en direct.
            </p>

            {socials.length > 0 && (
              <ul className="flex gap-3" aria-label="Réseaux sociaux">
                {socials.map(({ name, icon: Icon, href }) => (
                  <li key={name}>
                    <a href={href} aria-label={name} target="_blank" rel="noopener noreferrer"
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-sidebar-accent transition-colors hover:bg-sidebar-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {(["plateforme", "support"] as const).map((group) => (
            <nav key={group} aria-label={group === "plateforme" ? "Plateforme" : "Aide"}>
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider">{group === "plateforme" ? "Plateforme" : "Aide"}</h3>
              <ul className="space-y-3">
                {footerLinks[group].map((link) => (
                  <li key={link.name}><Link href={link.href} className={linkClass}>{link.name}</Link></li>
                ))}
              </ul>
            </nav>
          ))}

          {/* Contact : modifiable dans Admin → Paramètres → Entreprise */}
          <div>
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider">Contact</h3>
            <ul className="space-y-3">
              {company.email && (
                <li><a href={`mailto:${company.email}`} className={`flex items-center gap-2 ${linkClass}`}><Mail className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="break-all">{company.email}</span></a></li>
              )}
              {company.phone && (
                <li><a href={`tel:+${company.phone}`} className={`flex items-center gap-2 ${linkClass}`}><Phone className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{formatPhone(company.phone)}</span></a></li>
              )}
              {wa && (
                <li><a href={wa} target="_blank" rel="noopener noreferrer" className={`flex items-center gap-2 ${linkClass}`}><MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" /><span>WhatsApp</span></a></li>
              )}
              {company.address && (
                <li className="flex items-start gap-2 text-sm text-sidebar-foreground/70"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span>{company.address}</span></li>
              )}
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-4 border-t border-sidebar-border py-6 md:flex-row">
          <p className="text-center text-sm text-sidebar-foreground/60 md:text-left">© {currentYear} {company.name}. Tous droits réservés.</p>
          <nav aria-label="Mentions légales">
            <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              {footerLinks.legal.map((link) => (
                <li key={link.name}><Link href={link.href} className="text-sm text-sidebar-foreground/60 transition-colors hover:text-sidebar-foreground">{link.name}</Link></li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  )
}
