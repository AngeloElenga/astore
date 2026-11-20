"use client"

import { useEffect, useState } from "react"
import { AdvancedMarker, APIProvider, Map, Pin, useMap, type MapMouseEvent } from "@vis.gl/react-google-maps"
import { LocateFixed, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

type Point = { latitude: number; longitude: number }

const KINSHASA = { lat: -4.3217, lng: 15.3125 }

/** Recentre la carte quand le point change (recherche ou « ma position »). */
function Recenter({ point }: { point: Point | null }) {
  const map = useMap()
  useEffect(() => {
    if (map && point) map.panTo({ lat: point.latitude, lng: point.longitude })
  }, [map, point])
  return null
}

/** Recherche d'un lieu par son nom (quartier, avenue, repère connu). */
function PlaceSearch({ onFound }: { onFound: (p: Point) => void }) {
  const [query, setQuery] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function search() {
    if (!query.trim() || typeof google === "undefined") return
    setBusy(true)
    setError(null)
    try {
      const { Geocoder } = (await google.maps.importLibrary("geocoding")) as google.maps.GeocodingLibrary
      const { results } = await new Geocoder().geocode({ address: `${query}, Kinshasa`, region: "cd" })
      const loc = results[0]?.geometry.location
      if (loc) onFound({ latitude: loc.lat(), longitude: loc.lng() })
      else setError("Lieu introuvable : placez le point à la main.")
    } catch {
      setError("Lieu introuvable : placez le point à la main.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <Input placeholder="Rechercher : quartier, avenue, repère…" value={query} onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search() } }} />
        <Button type="button" variant="outline" size="icon" className="shrink-0 bg-transparent" onClick={search} disabled={busy} aria-label="Rechercher">
          <Search className="h-4 w-4" />
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
}

/**
 * Choisir une position sur la carte : touchez la carte ou faites glisser le repère.
 * Permet de faire livrer ailleurs que là où l'on se trouve (bureau, chez un parent…).
 */
export function MapPicker({ value, onChange }: { value: Point | null; onChange: (p: Point) => void }) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ""
  const [locating, setLocating] = useState(false)

  function locate() {
    if (!("geolocation" in navigator)) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { onChange({ latitude: coords.latitude, longitude: coords.longitude }); setLocating(false) },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 15000 },
    )
  }

  if (!apiKey) {
    return <p className="rounded-md bg-muted p-3 text-sm text-muted-foreground">Carte indisponible (clé Google Maps manquante).</p>
  }

  const pick = (e: MapMouseEvent) => {
    const ll = e.detail.latLng
    if (ll) onChange({ latitude: ll.lat, longitude: ll.lng })
  }

  return (
    <APIProvider apiKey={apiKey} region="CD" language="fr">
      <div className="space-y-2">
        <PlaceSearch onFound={onChange} />
        <div className="overflow-hidden rounded-lg border">
          <Map
            mapId={process.env.NEXT_PUBLIC_GOOGLE_MAP_ID || "DEMO_MAP_ID"}
            defaultCenter={value ? { lat: value.latitude, lng: value.longitude } : KINSHASA}
            defaultZoom={value ? 17 : 12}
            gestureHandling="greedy"
            clickableIcons={false}
            streetViewControl={false}
            mapTypeControl={false}
            onClick={pick}
            style={{ width: "100%", height: 280 }}
          >
            {value && (
              <AdvancedMarker
                position={{ lat: value.latitude, lng: value.longitude }}
                title="Position choisie"
                draggable
                onDragEnd={(e) => {
                  const ll = e.latLng
                  if (ll) onChange({ latitude: ll.lat(), longitude: ll.lng() })
                }}
              >
                <Pin background="#dc2626" borderColor="#991b1b" glyphColor="#ffffff" glyph="📍" />
              </AdvancedMarker>
            )}
            <Recenter point={value} />
          </Map>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">
            {value ? "Faites glisser le repère pour l'ajuster au portail exact." : "Touchez la carte à l'endroit de la livraison."}
          </p>
          <Button type="button" variant="outline" size="sm" className="gap-2 bg-transparent" onClick={locate} disabled={locating}>
            <LocateFixed className="h-4 w-4" />{locating ? "Localisation…" : "Ma position"}
          </Button>
        </div>
      </div>
    </APIProvider>
  )
}
