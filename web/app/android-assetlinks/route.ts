/**
 * Lien de confiance entre le site et l'application Android (APK / Play Store) générée depuis la PWA
 * (Bubblewrap ou PWABuilder). Sans lui, l'APK afficherait une barre d'adresse en haut.
 * À renseigner dans .env.local : ANDROID_PACKAGE_NAME et ANDROID_CERT_SHA256 (empreintes séparées par des virgules).
 */
export function GET() {
  const pkg = process.env.ANDROID_PACKAGE_NAME
  const fingerprints = (process.env.ANDROID_CERT_SHA256 ?? '').split(',').map((s) => s.trim()).filter(Boolean)

  const body = pkg && fingerprints.length
    ? [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: fingerprints } }]
    : []

  return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=3600' } })
}
