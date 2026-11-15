/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },

  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "http", hostname: "127.0.0.1", port: "8000" },
      { protocol: "http", hostname: "localhost", port: "8000" },
      { protocol: "http", hostname: "172.20.10.5", port: "8000" },
      // { protocol: "http", hostname: "192.168.1.167", port: "3000" },
    ],
  },

  // Autorise les requêtes venant d'une IP LAN en développement (Next 15.3+)
  allowedDevOrigins: ["192.168.1.167", "localhost", "127.0.0.1", "172.20.10.5"],

  async rewrites() {
    const apiBase = process.env.API_URL ?? "http://127.0.0.1:8000/api"
    // On retire /api pour retrouver l'origine réelle du backend
    const backendOrigin = new URL(apiBase).origin

    return [
      // Les images stockées par Laravel, servies via le domaine Next
      {
        source: "/storage/:path*",
        destination: `${backendOrigin}/storage/:path*`,
      },
    ]
  },
}

export default nextConfig