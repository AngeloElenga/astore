import { ImageResponse } from "next/og"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { getProduct } from "@/lib/server/catalog"
import { priceLine } from "@/lib/share"

/** Image de l'aperçu WhatsApp / Facebook : photo du produit, nom, prix et boutique. */
export const alt = "Produit sur AStore"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"
export const runtime = "nodejs"

const LARAVEL = (process.env.API_URL ?? "http://127.0.0.1:8000/api").replace(/\/+$/, "")

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const product = await getProduct((await params).id)
  const logo = await readFile(path.join(process.cwd(), "public", "logo-horizontal-500.png"))
  const logoData = "data:image/png;base64," + logo.toString("base64")

  // Photo en JPEG (le WebP n'est pas lu par le générateur d'image)
  let photo: string | null = null
  if (product && product.images.length > 0) {
    try {
      const res = await fetch(`${LARAVEL}/products/${product.id}/share.jpg`)
      if (res.ok) photo = `data:image/jpeg;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`
    } catch {
      photo = null
    }
  }

  return new ImageResponse(
    (
      <div style={{ display: "flex", width: "100%", height: "100%", background: "#ffffff", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", width: 630, height: 630, background: "#f3f4f6", alignItems: "center", justifyContent: "center" }}>
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photo} width={630} height={630} style={{ objectFit: "cover" }} alt="" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoData} width={400} height={173} style={{ objectFit: "contain" }} alt="AStore" />
          )}
        </div>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 48, width: 570 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            {product?.onSale && product.salePercent ? (
              <div style={{ display: "flex", alignSelf: "flex-start", background: "#dc2626", color: "white", fontSize: 30, fontWeight: 700, padding: "6px 18px", borderRadius: 999 }}>
                -{product.salePercent} %
              </div>
            ) : null}
            <div style={{ display: "flex", fontSize: 50, fontWeight: 700, color: "#111827", lineHeight: 1.15 }}>
              {(product?.name ?? "Produit introuvable").slice(0, 70)}
            </div>
            {product && <div style={{ display: "flex", fontSize: 44, fontWeight: 700, color: "#2563eb" }}>{priceLine(product)}</div>}
            {product?.vendor?.name && <div style={{ display: "flex", fontSize: 28, color: "#6b7280" }}>🏪 {product.vendor.name}</div>}
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 26, color: "#374151" }}>
            <div style={{ display: "flex" }}>🚚 Livraison suivie à Kinshasa</div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logoData} width={170} height={74} style={{ objectFit: "contain" }} alt="AStore" />
          </div>
        </div>
      </div>
    ),
    size,
  )
}
