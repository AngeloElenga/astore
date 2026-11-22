/** @type {import('next').NextConfig} */
const nextConfig = {
  // Le site entier passe la vérification des types : une erreur bloque désormais la construction
  typescript: {
    ignoreBuildErrors: false,
  },

  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "http", hostname: "127.0.0.1", port: "8000" },
      { protocol: "http", hostname: "localhost", port: "8000" },
      { protocol: "http", hostname: "192.168.1.168", port: "3000" },
    ],
  },

  // Autorise les requêtes venant d'une IP LAN en développement (Next 15.3+)
  allowedDevOrigins: [
    "192.168.1.168", // IP LAN de mon PC
    "localhost",
    "127.0.0.1",
    // Tunnels Cloudflare : l'adresse change à chaque lancement, on les autorise toutes
    "*.trycloudflare.com",
  ],

  poweredByHeader: false,

  // En-têtes de sécurité sur toutes les pages
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Position (cartes, livreurs) et appareil photo (preuve de livraison) : seulement pour notre site
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(self), microphone=()" },
          ...(process.env.NODE_ENV === "production"
            ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]
            : []),
        ],
      },
    ]
  },

  async rewrites() {
    const apiBase = process.env.API_URL ?? "http://127.0.0.1:8000/api"
    // On retire /api pour retrouver l'origine réelle du backend
    const backendOrigin = new URL(apiBase).origin

    return [
      // Lien de confiance avec l'application Android (APK générée depuis la PWA)
      { source: "/.well-known/assetlinks.json", destination: "/android-assetlinks" },
      // Les images stockées par Laravel, servies via le domaine Next
      {
        source: "/storage/:path*",
        destination: `${backendOrigin}/storage/:path*`,
      }, 
    ]
  },
}

export default nextConfig