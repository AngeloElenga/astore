import React from "react"
import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { Toaster } from 'sonner'
import { AuthProvider } from '@/components/providers/auth-provider'
import { CartProvider } from '@/components/providers/cart-provider'
import { FavoritesProvider } from '@/components/providers/favorites-provider'
import './globals.css'
import { FeaturesProvider } from "@/components/providers/features-provider"

const _geist = Geist({ subsets: ["latin"] });
const _geistMono = Geist_Mono({ subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000'),
  openGraph: { siteName: 'AStore', locale: 'fr_CD', type: 'website' },
  title: 'Astore - Créer votre boutique en ligne, vendez facilement, achetez facilement et livrez rapidement avec suivi GPS en temps réel',
  description: 'Plateforme de vente en ligne et de livraison rapide avec suivi GPS en temps reel. Achetez facilement aupres de vendeurs locaux.',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="fr">
      <body className={/* tes classes actuelles */ ""}>
      <FeaturesProvider>
        <AuthProvider>
          <FavoritesProvider>
            <CartProvider>
              {children}
              <Toaster richColors position="top-center" />
            </CartProvider>
          </FavoritesProvider>
        </AuthProvider>
        <Analytics />
      </FeaturesProvider>
        
      </body>
    </html>
  )
}
