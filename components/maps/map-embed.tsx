"use client";

import { useEffect, useRef, useState } from "react";
import { AdvancedMarker, APIProvider, Map, Pin, useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { distanceKm } from "@/lib/geo";

/** Type de lieu : chaque type a sa couleur et son symbole, partout dans l'application. */
export type MarkerKind = "driver" | "shop" | "home" | "office" | "me" | "place";

const MARKERS: Record<MarkerKind, { background: string; border: string; glyph: string }> = {
  driver: { background: "#2563eb", border: "#1e40af", glyph: "🛵" }, // livreur : bleu
  shop:   { background: "#ea580c", border: "#9a3412", glyph: "🏪" }, // boutique : orange
  home:   { background: "#16a34a", border: "#166534", glyph: "🏠" }, // adresse de livraison : vert
  office: { background: "#7c3aed", border: "#5b21b6", glyph: "🏢" }, // bureaux AStore : violet
  me:     { background: "#0891b2", border: "#155e75", glyph: "📍" }, // « vous êtes ici »
  place:  { background: "#dc2626", border: "#991b1b", glyph: "📍" }, // lieu quelconque
};

function KindMarker({ position, kind, title }: { position: { lat: number; lng: number }; kind: MarkerKind; title: string }) {
  const m = MARKERS[kind];
  return (
    <AdvancedMarker position={position} title={title}>
      <Pin background={m.background} borderColor={m.border} glyphColor="#ffffff" glyph={m.glyph} />
    </AdvancedMarker>
  );
}

// --- Trafic en temps réel ---
function TrafficLayerManager({ show }: { show: boolean }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    const layer = new google.maps.TrafficLayer();
    layer.setMap(show ? map : null);
    return () => layer.setMap(null);
  }, [map, show]);
  return null;
}

/** Recentre la carte quand le point de départ bouge (livreur en route). */
function FollowOrigin({ origin }: { origin: { lat: number; lng: number } }) {
  const map = useMap();
  useEffect(() => {
    map?.panTo(origin);
  }, [map, origin.lat, origin.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Cadre la carte pour voir tous les repères à la fois (une seule fois, puis l'utilisateur garde la main). */
function FitAll({ points }: { points: { lat: number; lng: number }[] }) {
  const map = useMap();
  const done = useRef(0);
  useEffect(() => {
    // On recadre si un nouveau repère apparaît (ex. « Vous êtes ici »)
    if (!map || points.length < 2 || done.current === points.length) return;
    const bounds = new google.maps.LatLngBounds();
    points.forEach((p) => bounds.extend(p));
    map.fitBounds(bounds, 60);
    done.current = points.length;
  }, [map, points]);
  return null;
}

export type ExtraMarker = { lat: number; lng: number; kind: MarkerKind; title: string };

// Un itinéraire n'est recalculé que si le départ a bougé d'au moins 200 m, ou après 2 minutes :
// l'API Routes est payante à chaque appel, et la page de suivi se rafraîchit toutes les 10 secondes.
const RECOMPUTE_METERS = 200;
const RECOMPUTE_MS = 2 * 60 * 1000;

function DirectionsLayer({
  origin,
  destination,
  onRouteInfo,
}: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  onRouteInfo: (info: { distance: string; duration: string } | null) => void;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary("routes");
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastRef = useRef<{ lat: number; lng: number; dLat: number; dLng: number; at: number } | null>(null);

  useEffect(() => {
    if (!routesLib || !map) return;

    const last = lastRef.current;
    const sameDestination = last && last.dLat === destination.lat && last.dLng === destination.lng;
    if (sameDestination && last) {
      const moved = distanceKm({ latitude: last.lat, longitude: last.lng }, { latitude: origin.lat, longitude: origin.lng }) * 1000;
      if (moved < RECOMPUTE_METERS && Date.now() - last.at < RECOMPUTE_MS) return;
    }

    let cancelled = false;
    const lib = routesLib;

    (async () => {
      try {
        const { routes } = await lib.Route.computeRoutes({
          origin,
          destination,
          travelMode: "DRIVING",
          fields: ["path", "distanceMeters", "durationMillis"],
        });
        if (cancelled) return;

        polylinesRef.current.forEach((p) => p.setMap(null));
        polylinesRef.current = [];
        lastRef.current = { lat: origin.lat, lng: origin.lng, dLat: destination.lat, dLng: destination.lng, at: Date.now() };

        const route = routes?.[0];
        if (!route) return onRouteInfo(null);

        // Tracé bleu ; pas de repères « A » et « B » de Google : les nôtres suffisent
        const polylines = route.createPolylines({ polylineOptions: { strokeColor: "#4285F4", strokeWeight: 5, strokeOpacity: 0.85 } });
        polylines.forEach((p) => p.setMap(map));
        polylinesRef.current = polylines;

        if (route.distanceMeters != null && route.durationMillis != null) {
          onRouteInfo({
            distance: `${(route.distanceMeters / 1000).toFixed(1)} km`,
            duration: `${Math.round(route.durationMillis / 60000)} min`,
          });
        } else {
          onRouteInfo(null);
        }
      } catch (error) {
        if (!cancelled) {
          console.error("Erreur Routes API :", error);
          onRouteInfo(null);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [routesLib, map, origin.lat, origin.lng, destination.lat, destination.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Nettoyage du tracé quand la carte disparaît
  useEffect(() => () => polylinesRef.current.forEach((p) => p.setMap(null)), []);

  return null;
}

// --- Composant principal ---
interface MapEmbedProps {
  latitude: number;
  longitude: number;
  /** Texte au survol du repère de départ */
  title?: string;
  /** Symbole du repère de départ (livreur, boutique…) */
  originKind?: MarkerKind;
  className?: string;
  /** Hauteur de la carte : nombre de pixels ou valeur CSS ("100%") */
  height?: number | string;
  zoom?: number;
  showTraffic?: boolean;
  destination?: { lat: number; lng: number };
  destinationTitle?: string;
  destinationKind?: MarkerKind;
  showRoute?: boolean;
  /** Suivre le départ quand il bouge (livreur en route) */
  follow?: boolean;
  /** Autres repères à afficher (boutique, « vous êtes ici »…) */
  extraMarkers?: ExtraMarker[];
}

export function MapEmbed({
  latitude,
  longitude,
  title = "Carte",
  originKind = "place",
  className = "",
  height = 350,
  zoom = 15,
  showTraffic = true,
  destination,
  destinationTitle = "Adresse de livraison",
  destinationKind = "home",
  showRoute,
  follow = false,
  extraMarkers = [],
}: MapEmbedProps) {
  const origin = { lat: latitude, lng: longitude };
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
  const shouldShowRoute = showRoute ?? Boolean(destination);
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);

  if (!apiKey) {
    return (
      <div className={`flex w-full items-center justify-center rounded-lg border bg-muted text-sm text-muted-foreground ${className}`} style={{ height }}>
        Carte indisponible (clé Google Maps manquante).
      </div>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden rounded-lg border ${className}`} style={{ height }}>
      <APIProvider apiKey={apiKey} region="CD" language="fr">
        <Map
          mapId={process.env.NEXT_PUBLIC_GOOGLE_MAP_ID || "DEMO_MAP_ID"}
          defaultCenter={origin}
          defaultZoom={zoom}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          style={{ width: "100%", height: "100%" }}
        >
          <KindMarker position={origin} kind={originKind} title={title} />
          {destination && <KindMarker position={destination} kind={destinationKind} title={destinationTitle} />}
          <TrafficLayerManager show={showTraffic} />
          {extraMarkers.map((m) => (
            <KindMarker key={`${m.kind}-${m.title}`} position={{ lat: m.lat, lng: m.lng }} kind={m.kind} title={m.title} />
          ))}
          <FitAll points={[origin, ...(destination ? [destination] : []), ...extraMarkers.map((m) => ({ lat: m.lat, lng: m.lng }))]} />
          {follow && <FollowOrigin origin={origin} />}
          {destination && shouldShowRoute && <DirectionsLayer origin={origin} destination={destination} onRouteInfo={setRouteInfo} />}
        </Map>

        {routeInfo && (
          <div className="absolute bottom-3 left-3 rounded-md bg-background/90 px-3 py-2 text-sm shadow">
            <p><strong>{routeInfo.distance}</strong> · {routeInfo.duration}</p>
          </div>
        )}
      </APIProvider>
    </div>
  );
}
