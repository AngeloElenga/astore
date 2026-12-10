"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2, MapPin, Navigation, RotateCcw } from "lucide-react"
import { MapEmbed } from "@/components/maps/map-embed"
import { Button } from "@/components/ui/button"
import { directionsUrl } from "@/lib/geo"

interface UserLocationPanelProps {
  /** Coordonnées cibles (boutique, livreur, client…). */
  target: { latitude: number; longitude: number } | null | undefined
  /** Libellé affiché sur le marqueur et dans le bouton. */
  label: string
  /** Classe CSS optionnelle pour le conteneur. */
  className?: string
  /** Hauteur de la carte (par défaut 14rem = 224px). */
  mapHeight?: string
}

type Coords = { lat: number; lng: number }

export function UserLocationPanel({
  target,
  label,
  className,
  mapHeight = "14rem",
}: UserLocationPanelProps) {
  const [myPosition, setMyPosition] = useState<Coords | null>(null)
  const [locating, setLocating] = useState(true)
  const [geoError, setGeoError] = useState<string | null>(null)

  const locate = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setGeoError("La géolocalisation n'est pas disponible sur cet appareil.")
      setLocating(false)
      return
    }

    setLocating(true)
    setGeoError(null)

    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setMyPosition({ lat: coords.latitude, lng: coords.longitude })
        setLocating(false)
      },
      (err) => {
        setLocating(false)
        setGeoError(
          err.code === err.PERMISSION_DENIED
            ? "Vous avez refusé la localisation. Autorisez-la pour voir l'itinéraire."
            : "Impossible de vous localiser. Vérifiez votre connexion et réessayez.",
        )
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    )
  }, [])

  useEffect(() => {
    locate()
  }, [locate])

  // Aucune position cible : on affiche un message, pas une carte vide.
  if (!target || typeof target.latitude !== "number" || typeof target.longitude !== "number") {
    return (
      <div
        className={`flex items-start gap-2 rounded-lg border bg-muted/50 p-4 text-sm text-muted-foreground ${
          className ?? ""
        }`}
      >
        <MapPin className="mt-0.5 h-5 w-5 shrink-0" />
        <span>Position non renseignée pour cet utilisateur.</span>
      </div>
    )
  }

  const destination: Coords = { lat: target.latitude, lng: target.longitude }

  // Première géolocalisation en cours : on évite de monter la carte inutilement.
  if (locating && !myPosition) {
    return (
      <div
        className={`flex items-center justify-center rounded-lg border bg-muted ${className ?? ""}`}
        style={{ height: mapHeight }}
      >
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className={`space-y-3 ${className ?? ""}`}>
      {geoError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-xs text-destructive"
        >
          <span>{geoError}</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 shrink-0 gap-1 px-2 text-destructive hover:text-destructive"
            onClick={locate}
          >
            <RotateCcw className="h-3 w-3" />
            Réessayer
          </Button>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border" style={{ height: mapHeight }}>
        <MapEmbed
          latitude={myPosition?.lat ?? destination.lat}
          longitude={myPosition?.lng ?? destination.lng}
          destination={myPosition ? destination : undefined}
          title={myPosition ? "Vous êtes ici" : label}
          originKind={myPosition ? "me" : "place"}
          destinationTitle={label}
          destinationKind="place"
          height="100%"
          locateViewer={false}
          legend={false}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" className="gap-2 bg-transparent" asChild>
          <a
            href={directionsUrl({ latitude: destination.lat, longitude: destination.lng })}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Navigation className="h-4 w-4" />
            Itinéraire dans Google Maps
          </a>
        </Button>
        {myPosition && (
          <p className="text-xs text-muted-foreground">
            Depuis votre position ({myPosition.lat.toFixed(4)}, {myPosition.lng.toFixed(4)})
          </p>
        )}
        {!myPosition && !geoError && (
          <Button type="button" variant="ghost" size="sm" className="gap-1" onClick={locate}>
            <RotateCcw className="h-3 w-3" />
            Me localiser
          </Button>
        )}
      </div>
    </div>
  )
}