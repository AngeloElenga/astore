import Link from "next/link"
import { Truck, Facebook, Twitter, Instagram, Mail, Phone, MapPin } from "lucide-react"

export function Footer() {
  const currentYear = new Date().getFullYear()

  const footerLinks = {
    plateforme: [
      { name: "Comment ca marche", href: "/comment-ca-marche" },
      { name: "Devenir vendeur", href: "/devenir-vendeur" },
      { name: "Devenir livreur", href: "/devenir-livreur" },
      { name: "Tarifs", href: "/tarifs" },
    ],
    support: [
      { name: "Centre d'aide", href: "/aide" },
      { name: "FAQ", href: "/faq" },
      { name: "Contactez-nous", href: "/contact" },
      { name: "Signaler un probleme", href: "/signaler" },
    ],
    legal: [
      { name: "Conditions d'utilisation", href: "/conditions" },
      { name: "Politique de confidentialite", href: "/confidentialite" },
      { name: "Mentions legales", href: "/mentions-legales" },
      { name: "Politique de cookies", href: "/cookies" },
    ],
  }

  return (
    <footer className="bg-sidebar text-sidebar-foreground mt-4">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Main Footer */}
        <div className="py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Brand */}
          <div className="lg:col-span-2">
            <Link href="/" className="flex items-center gap-2 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary">
                <Truck className="h-6 w-6 text-primary-foreground" />
              </div>
              <span className="text-2xl font-bold">AStore</span>
            </Link>
            <p className="text-sidebar-foreground/70 mb-6 max-w-sm">
              La plateforme de vente en ligne et de livraison rapide avec suivi GPS en temps reel. 
              Connectez-vous avec les meilleurs vendeurs et recevez vos commandes rapidement.
            </p>
            <div className="flex gap-4">
              <a 
                href="#" 
                className="flex h-10 w-10 items-center justify-center rounded-full bg-sidebar-accent hover:bg-sidebar-primary transition-colors"
                aria-label="Facebook"
              >
                <Facebook className="h-5 w-5" />
              </a>
              <a 
                href="#" 
                className="flex h-10 w-10 items-center justify-center rounded-full bg-sidebar-accent hover:bg-sidebar-primary transition-colors"
                aria-label="Twitter"
              >
                <Twitter className="h-5 w-5" />
              </a>
              <a 
                href="#" 
                className="flex h-10 w-10 items-center justify-center rounded-full bg-sidebar-accent hover:bg-sidebar-primary transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="h-5 w-5" />
              </a>
            </div>
          </div>

          {/* Links */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider mb-4">
              Plateforme
            </h3>
            <ul className="space-y-3">
              {footerLinks.plateforme.map((link) => (
                <li key={link.name}>
                  <Link 
                    href={link.href} 
                    className="text-sidebar-foreground/70 hover:text-sidebar-foreground transition-colors"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider mb-4">
              Support
            </h3>
            <ul className="space-y-3">
              {footerLinks.support.map((link) => (
                <li key={link.name}>
                  <Link 
                    href={link.href} 
                    className="text-sidebar-foreground/70 hover:text-sidebar-foreground transition-colors"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider mb-4">
              Contact
            </h3>
            <ul className="space-y-3">
              <li className="flex items-center gap-2 text-sidebar-foreground/70">
                <Mail className="h-4 w-4" />
                <span>contact@astore.com</span>
              </li>
              <li className="flex items-center gap-2 text-sidebar-foreground/70">
                <Phone className="h-4 w-4" />
                <span>+243 813 761 498</span>
              </li>
              <li className="flex items-start gap-2 text-sidebar-foreground/70">
                <MapPin className="h-4 w-4 mt-0.5" />
                <span>Kinshasa, Gombe<br />RDC</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-sidebar-border py-6 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-sm text-sidebar-foreground/60">
            {currentYear} Code4living. Tous droits reserves.
          </p>
          <div className="flex gap-6">
            {footerLinks.legal.map((link) => (
              <Link 
                key={link.name}
                href={link.href} 
                className="text-sm text-sidebar-foreground/60 hover:text-sidebar-foreground transition-colors"
              >
                {link.name}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  )
}
