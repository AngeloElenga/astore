import type { MetadataRoute } from 'next'

/** Fiche de l'application installable (Android, iOS, ordinateur). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'AStore — Achetez et faites-vous livrer à Kinshasa',
    short_name: 'AStore',
    description: 'Les commerçants de Kinshasa, livrés chez vous. Paiement protégé, livreur suivi en direct.',
    lang: 'fr',
    dir: 'ltr',
    start_url: '/?source=app',
    scope: '/',
    display: 'standalone',
    display_override: ['standalone', 'minimal-ui'],
    orientation: 'portrait',
    background_color: '#f6f7fb',
    theme_color: '#d0392a',
    categories: ['shopping', 'food', 'lifestyle'],
    icons: [
      { src: '/icons/astore.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
      { src: '/icons/astore-maskable.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'maskable' },
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Mes commandes', url: '/compte/commandes', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Mon panier', url: '/panier', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Espace vendeur', url: '/vendeur', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Espace livreur', url: '/livreur', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  }
}
