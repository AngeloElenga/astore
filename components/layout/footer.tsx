import Link from "next/link"
import {
  Truck,
  Facebook,
  Twitter,
  Instagram,
  Mail,
  Phone,
  MapPin,
  MessageCircle,
} from "lucide-react"

const footerLinks = {
  plateforme: [
    { name: "Comment ça marche", href: "/comment-ca-marche" },
    { name: "Devenir vendeur", href: "/devenir-vendeur" },
    { name: "Devenir livreur", href: "/devenir-livreur" },
    { name: "À propos", href: "/a-propos" },
    { name: "Tarifs", href: "/tarifs" },
  ],
  support: [
    { name: "Centre d'aide", href: "/aide" },
    { name: "FAQ", href: "/faq" },
    { name: "Contactez-nous", href: "/contact" },
    { name: "Signaler un problème", href: "/signaler" },
  ],
  legal: [
    { name: "Conditions d'utilisation", href: "/conditions" },
    { name: "Politique de confidentialité", href: "/confidentialite" },
    { name: "Mentions légales", href: "/mentions-legales" },
    { name: "Politique de cookies", href: "/cookies" },
  ],
}

const socials = [
  { name: "Facebook", icon: Facebook, href: "https://facebook.com/" },
  { name: "Twitter", icon: Twitter, href: "https://twitter.com/" },
  { name: "Instagram", icon: Instagram, href: "https://instagram.com/" },
]

// Numéro WhatsApp au format international sans "+"
const WHATSAPP_NUMBER = "243813761498"

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="mt-4 bg-sidebar text-sidebar-foreground">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Main Footer */}
        <div className="grid grid-cols-1 gap-10 py-12 sm:grid-cols-2 lg:grid-cols-5 lg:gap-8">
          {/* Brand */}
          <div className="sm:col-span-2 lg:col-span-2">
            <Link
              href="/"
              className="mb-4 inline-flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="AStore — Accueil"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
                <Truck className="h-6 w-6 text-primary-foreground" aria-hidden="true" />
              </span>
              <span className="text-2xl font-bold">AStore</span>
            </Link>

            <p className="mb-6 max-w-sm text-sm leading-relaxed text-sidebar-foreground/70">
              La plateforme de vente en ligne et de livraison rapide à Kinshasa, avec
              suivi GPS en temps réel. Connectez-vous avec les meilleurs vendeurs de
              votre ville et recevez vos commandes rapidement.
            </p>

            <ul className="flex gap-3" aria-label="Réseaux sociaux">
              {socials.map(({ name, icon: Icon, href }) => (
                <li key={name}>
                  <a
                    href={href}
                    aria-label={name}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex h-10 w-10 items-center justify-center rounded-full bg-sidebar-accent transition-colors hover:bg-sidebar-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Plateforme */}
          <nav aria-label="Plateforme">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider">
              Plateforme
            </h3>
            <ul className="space-y-3">
              {footerLinks.plateforme.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-sm text-sidebar-foreground/70 transition-colors hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Support */}
          <nav aria-label="Support">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider">
              Support
            </h3>
            <ul className="space-y-3">
              {footerLinks.support.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-sm text-sidebar-foreground/70 transition-colors hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact */}
          <div>
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider">
              Contact
            </h3>
            <ul className="space-y-3">
              <li>
                <a
                  href="mailto:contact@astore.cd"
                  className="flex items-center gap-2 text-sm text-sidebar-foreground/70 transition-colors hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
                >
                  <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>contact@astore.cd</span>
                </a>
              </li>
              <li>
                <a
                  href={`tel:+${WHATSAPP_NUMBER}`}
                  className="flex items-center gap-2 text-sm text-sidebar-foreground/70 transition-colors hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
                >
                  <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>+243 813 761 498</span>
                </a>
              </li>
              <li>
                <a
                  href={`https://wa.me/${WHATSAPP_NUMBER}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-sidebar-foreground/70 transition-colors hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              </li>
              <li className="flex items-start gap-2 text-sm text-sidebar-foreground/70">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  Kinshasa, Gombe
                  <br />
                  République Démocratique du Congo
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-sidebar-border py-6 md:flex-row">
          <p className="text-center text-sm text-sidebar-foreground/60 md:text-left">
            © {currentYear} AStore. Tous droits réservés.
          </p>
          <nav aria-label="Mentions légales">
            <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
              {footerLinks.legal.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-sm text-sidebar-foreground/60 transition-colors hover:text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  )
}