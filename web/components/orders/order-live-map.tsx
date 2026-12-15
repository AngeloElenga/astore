"use client"

import { useEffect, useState } from "react"
import { Navigation } from "lucide-react"
import { MapEmbed, type ExtraMarker } from "@/components/maps/map-embed"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Order } from "@/lib/api-types"
import { useLive } from "@/lib/live"

/**
 * Vue d'ensemble d'une commande pour le vendeur et l'équipe AStore :
 * le livreur en direct, la boutique, l'adresse de livraison (équipe seulement) et la personne qui regarde.
 */
export function OrderLiveMap({ order, viewer }: { order: Order; viewer: "vendor" | "admin" }) {
  const [driverPos, setDriverPos] = useState(order.delivery?.currentLocation ?? null)

  useEffect(() => setDriverPos(order.delivery?.currentLocation ?? null), [order.delivery?.currentLocation])

  useLive(["astore:driver-moved"], (detail) => {
    const d = detail as { orderId: number; latitude: number; longitude: number }
    if (d.orderId === order.id) setDriverPos({ latitude: d.latitude, longitude: d.longitude, updatedAt: new Date().toISOString() })
  })

  const active = ["acceptee", "en_preparation", "prete", "en_livraison"].includes(order.status)
  const shop = order.pickup?.location ? { lat: order.pickup.location.latitude, lng: order.pickup.location.longitude } : null
  // Le vendeur ne voit pas l'adresse exacte du client (seulement le quartier)
  const home = viewer === "admin" && order.deliveryAddress.location
    ? { lat: order.deliveryAddress.location.latitude, lng: order.deliveryAddress.location.longitude }
    : null
  const shopName = order.pickup?.businessName ?? "Boutique"
  const toClient = order.status === "en_livraison"

  if (!active || (!shop && !driverPos)) return null

  const extras: ExtraMarker[] = []
  if (driverPos && shop && toClient) extras.push({ ...shop, kind: "shop", title: shopName })
  if (home && !(driverPos && toClient) && !(driverPos === null && shop)) extras.push({ ...home, kind: "home", title: "Adresse de livraison" })

  const title = driverPos
    ? toClient ? "Le livreur est en route vers le client" : "Le livreur arrive à la boutique"
    : "En attente d'un livreur"

  return (
    <Card>
      <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Navigation className="h-5 w-5 text-primary" />{title}</CardTitle></CardHeader>
      <CardContent>
        {driverPos ? (
          <MapEmbed
            latitude={driverPos.latitude}
            longitude={driverPos.longitude}
            title="Livreur"
            originKind="driver"
            destination={toClient ? (home ?? undefined) : (shop ?? undefined)}
            destinationKind={toClient ? "home" : "shop"}
            destinationTitle={toClient ? "Adresse de livraison" : shopName}
            extraMarkers={extras}
            fullscreenTitle={title}
            height={300}
          />
        ) : (
          <MapEmbed
            latitude={shop!.lat}
            longitude={shop!.lng}
            title={shopName}
            originKind="shop"
            destination={home ?? undefined}
            destinationTitle="Adresse de livraison"
            showTraffic={false}
            fullscreenTitle={title}
            height={260}
          />
        )}
      </CardContent>
    </Card>
  )
}
