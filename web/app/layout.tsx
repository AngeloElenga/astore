import React from "react"
import type { Metadata, Viewport } from 'next'
import { Analytics } from '@vercel/analytics/next'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/components/providers/auth-provider'
import { CartProvider } from '@/components/providers/cart-provider'
import { FavoritesProvider } from '@/components/providers/favorites-provider'
import './globals.css'
import { CityProvider } from "@/components/providers/city-provider"
import { AssistantChat } from "@/components/ai/assistant-chat"
import { FeaturesProvider } from "@/components/providers/features-provider"
import { RealtimeProvider } from "@/components/providers/realtime-provider"
import { PromoPopup } from "@/components/promo/promo-popup"
import { AppearanceProvider } from "@/components/providers/appearance-provider"
import { CurrencyProvider } from "@/components/providers/currency-provider"
import { WelcomeAppearance } from "@/components/layout/welcome-appearance"
import { ReferralCapture } from "@/components/layout/referral-capture"
import { CommunesDatalist } from "@/components/communes/communes-datalist"
import { PwaProvider } from "@/components/pwa/pwa-provider"
import { PALETTE_BOOT_SCRIPT } from "@/lib/appearance"
import { LANG_BOOT_SCRIPT, isLang } from "@/lib/i18n"
import { SAVER_BOOT_SCRIPT } from "@/lib/data-saver"
import { DataSaverProvider } from "@/components/providers/data-saver-provider"
import { LanguageProvider } from "@/components/providers/language-provider"
import { cookies } from "next/headers"
import { siteUrl } from "@/lib/server/site-url"


// Adresse du site calculée à chaque requête : les aperçus WhatsApp pointent vers le tunnel ou le vrai domaine
export async function generateMetadata(): Promise<Metadata> {
  return { ...baseMetadata, metadataBase: await siteUrl() }
}

const baseMetadata: Metadata = {
  openGraph: { siteName: 'AStore', locale: 'fr_CD', type: 'website' },
  title: 'Astore - Créer votre boutique en ligne, vendez facilement, achetez facilement et livrez rapidement avec suivi GPS en temps réel',
  description: 'Plateforme de vente en ligne et de livraison rapide avec suivi GPS en temps reel. Achetez facilement aupres de vendeurs locaux.',
  applicationName: 'AStore',
  appleWebApp: { capable: true, title: 'AStore', statusBarStyle: 'default' },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32 48x48', type: 'image/x-icon' },
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }],
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // Couleur de la barre d'état : remplacée ensuite par la couleur choisie (AppearanceProvider)
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#d0392a' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0f1a' },
  ],
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const saved = (await cookies()).get('astore_lang')?.value
  const lang = isLang(saved) ? saved : 'fr'

  return (
    <html lang={lang} data-palette="rouge" suppressHydrationWarning>
      <head>
        {/* Couleur choisie appliquée avant l'affichage (pas de flash de rouge) */}
        <script dangerouslySetInnerHTML={{ __html: PALETTE_BOOT_SCRIPT }} />
        {/* Langue choisie : la page reste masquée le temps de la traduire (1,5 s au plus) */}
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: SAVER_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased">
        <AppearanceProvider>
          <FeaturesProvider>
          <LanguageProvider>
          <DataSaverProvider>
          <CityProvider>
            <AuthProvider>
              <CurrencyProvider>
              <FavoritesProvider>
                <CartProvider>
                  <RealtimeProvider>
                    {children}
                    <Toaster richColors position="top-center" />
                  </RealtimeProvider>
                </CartProvider>
              </FavoritesProvider>
              <WelcomeAppearance />
              <ReferralCapture />
              <PromoPopup />
              <AssistantChat />
              <CommunesDatalist />
              </CurrencyProvider>
            </AuthProvider>
            <Analytics />
          </CityProvider>
          </DataSaverProvider>
          </LanguageProvider>
          </FeaturesProvider>
          <PwaProvider />
        </AppearanceProvider>
      </body>
    </html>
  )
}
