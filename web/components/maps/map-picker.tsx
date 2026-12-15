"use client"

import { useCallback, useEffect, useState } from "react"
import { AdvancedMarker, APIProvider, Map, Pin, useMap, type MapMouseEvent } from "@vis.gl/react-google-maps"
import { LocateFixed, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useCities } from "@/components/providers/city-provider"
import { FullscreenMap, FullscreenMapResizeSync } from "@/components/maps/fullscreen-map"

type Point = { latitude: number; longitude: number }

/** Recentre la carte quand le point change (recherche ou « ma position »), ou sur la ville choisie s'il n'y a pas encore de point. */
function Recenter({ point, center }: { point: Point | null; center: { lat: number; lng: number } }) {
  const map = useMap()
  useEffect(() => {
    if (map && point) map.panTo({ lat: point.latitude, lng: point.longitude })
  }, [map, point])
  useEffect(() => {
    if (map && !point) map.panTo(center)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, center.lat, center.lng])
  return null
}

/** Recherche d'un lieu par son nom (quartier, avenue, repère connu). */
function PlaceSearch({ onFound, city, query, onQueryChange }: {
  onFound: (p: Point) => void
  city: string
  query: string
  onQueryChange: (query: string) => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function search() {
    if (!query.trim() || typeof google === "undefined") return
    setBusy(true)
    setError(null)
    try {
      const { Geocoder } = (await google.maps.importLibrary("geocoding")) as google.maps.GeocodingLibrary
      const { results } = await new Geocoder().geocode({ address: `${query}, ${city}`, region: "cd" })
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
        <Input placeholder="Rechercher : quartier, avenue, repère…" value={query} onChange={(e) => onQueryChange(e.target.value)}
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
export function MapPicker({ value, onChange, city }: { value: Point | null; onChange: (p: Point) => void; city?: string | null }) {
  const cities = useCities()
  const cityName = city && cities.cities.some((c) => c.name === city) ? city : cities.city
  const center = cities.centerFor(cityName)
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || ""
  const [locating, setLocating] = useState(false)
  const [query, setQuery] = useState("")
  const [resizeNonce, setResizeNonce] = useState(0)
  const requestMapResize = useCallback(() => setResizeNonce((n) => n + 1), [])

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
        <PlaceSearch onFound={onChange} city={cityName} query={query} onQueryChange={setQuery} />
        <FullscreenMap
          className="rounded-lg border"
          height={280}
          label="Choisir la position sur la carte"
          headerContent={<PlaceSearch onFound={onChange} city={cityName} query={query} onQueryChange={setQuery} />}
          footerContent={(
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">{value ? "Faites glisser le repère pour l'ajuster." : "Touchez la carte pour choisir le point."}</p>
              <Button type="button" variant="outline" size="sm" className="shrink-0 gap-2 bg-transparent" onClick={locate} disabled={locating}>
                <LocateFixed className="h-4 w-4" />{locating ? "Localisation…" : "Ma position"}
              </Button>
            </div>
          )}
          onResize={requestMapResize}
        >
          <Map
            mapId={process.env.NEXT_PUBLIC_GOOGLE_MAP_ID || "DEMO_MAP_ID"}
            defaultCenter={value ? { lat: value.latitude, lng: value.longitude } : center}
            defaultZoom={value ? 17 : 12}
            gestureHandling="greedy"
            clickableIcons={false}
            streetViewControl={false}
            mapTypeControl={false}
            onClick={pick}
            style={{ width: "100%", height: "100%" }}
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
            <Recenter point={value} center={center} />
            <FullscreenMapResizeSync nonce={resizeNonce} />
          </Map>
        </FullscreenMap>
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
