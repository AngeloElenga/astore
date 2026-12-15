"use client";

import { useDataSaver } from "@/components/providers/data-saver-provider";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AdvancedMarker, APIProvider, Map, Pin, useMap, useMapsLibrary } from "@vis.gl/react-google-maps";
import { distanceKm } from "@/lib/geo";
import { FullscreenMap, FullscreenMapResizeSync } from "@/components/maps/fullscreen-map";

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

/** Cadre la carte pour voir tous les repères à la fois (quand un repère apparaît, ou sur « Tout voir »). */
function FitAll({ points, nonce }: { points: { lat: number; lng: number }[]; nonce: number }) {
  const map = useMap();
  const done = useRef("");
  useEffect(() => {
    const key = `${points.length}-${nonce}`;
    if (!map || done.current === key) return;
    done.current = key;
    if (points.length < 2) {
      if (nonce > 0 && points[0]) map.panTo(points[0]);
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    points.forEach((p) => bounds.extend(p));
    map.fitBounds(bounds, 60);
  }, [map, points, nonce]);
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

// --- Position de la personne qui regarde la carte ---
function useViewerPosition(enabled: boolean) {
  const [on, setOn] = useState(false);
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Si la localisation est déjà autorisée, on montre la personne tout de suite
  useEffect(() => {
    if (!enabled || typeof navigator === "undefined" || !navigator.permissions) return;
    navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((status) => { if (status.state === "granted") setOn(true); })
      .catch(() => null);
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !on) return;
    if (!("geolocation" in navigator)) {
      setError("Localisation indisponible sur cet appareil.");
      setOn(false);
      return;
    }
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => { setPos({ lat: coords.latitude, lng: coords.longitude }); setError(null); },
      () => { setError("Autorisez la localisation pour vous voir sur la carte."); setOn(false); },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [enabled, on]);

  return {
    on,
    pos: on ? pos : null,
    error,
    locating: on && pos === null,
    toggle: () => { setError(null); setOn((v) => !v); },
  };
}

const LEGEND: Record<MarkerKind, string> = {
  driver: "Livreur", shop: "Boutique", home: "Livraison", office: "AStore", me: "Vous", place: "Lieu",
};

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
  /** Autres repères à afficher (boutique, client…) */
  extraMarkers?: ExtraMarker[];
  /** Montrer la personne qui regarde la carte (bouton « Me situer ») ; à couper quand elle est déjà le départ */
  locateViewer?: boolean;
  /** Légende des repères sous la carte */
  legend?: boolean;
  fullscreenTitle?: string;
  fullscreenHeader?: ReactNode;
  fullscreenFooter?: ReactNode;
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
  locateViewer = true,
  legend = true,
  fullscreenTitle,
  fullscreenHeader,
  fullscreenFooter,
}: MapEmbedProps) {
  const origin = { lat: latitude, lng: longitude };
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
  const shouldShowRoute = showRoute ?? Boolean(destination);
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);
  const [fitNonce, setFitNonce] = useState(0);
  const [resizeNonce, setResizeNonce] = useState(0);
  const { saving } = useDataSaver();
  const [showAnyway, setShowAnyway] = useState(false);
  const viewer = useViewerPosition(locateViewer);
  const requestMapResize = useCallback(() => setResizeNonce((n) => n + 1), []);

  const markers: ExtraMarker[] = [
    ...extraMarkers,
    ...(viewer.pos ? [{ ...viewer.pos, kind: "me" as const, title: "Vous êtes ici" }] : []),
  ];
  const kinds = Array.from(new Set<MarkerKind>([originKind, ...(destination ? [destinationKind] : []), ...markers.map((m) => m.kind)]));

  // Sans itinéraire : distance à vol d'oiseau entre la personne et le lieu
  const crowKm = viewer.pos && !destination
    ? distanceKm({ latitude: viewer.pos.lat, longitude: viewer.pos.lng }, { latitude, longitude })
    : null;

  // Économie de données : la carte (lourde) ne se charge qu'à la demande
  if (saving && !showAnyway) {
    const target = destination ?? origin;
    return (
      <div className={`flex w-full flex-col items-center justify-center gap-3 rounded-lg border bg-muted/60 p-4 text-center text-sm text-muted-foreground ${className}`} style={{ height: typeof height === "number" ? Math.min(height, 220) : 220 }}>
        <p>Mode économie de données : la carte n’est pas chargée.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => setShowAnyway(true)} className="rounded-md border bg-background px-3 py-1.5 text-foreground hover:bg-muted">Afficher la carte</button>
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`} target="_blank" rel="noreferrer"
            className="rounded-md border bg-background px-3 py-1.5 text-foreground hover:bg-muted">Ouvrir dans Google Maps</a>
        </div>
      </div>
    );
  }

  if (!apiKey) {
    return (
      <div className={`flex w-full items-center justify-center rounded-lg border bg-muted text-sm text-muted-foreground ${className}`} style={{ height }}>
        Carte indisponible (clé Google Maps manquante).
      </div>
    );
  }

  return (
    <div className={className}>
      <FullscreenMap
        className="rounded-lg border"
        height={height}
        label={fullscreenTitle ?? "Carte en plein écran"}
        headerContent={fullscreenHeader}
        footerContent={fullscreenFooter}
        onResize={requestMapResize}
      >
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
            <FullscreenMapResizeSync nonce={resizeNonce} />
            {markers.map((m) => (
              <KindMarker key={`${m.kind}-${m.title}`} position={{ lat: m.lat, lng: m.lng }} kind={m.kind} title={m.title} />
            ))}
            <FitAll nonce={fitNonce} points={[origin, ...(destination ? [destination] : []), ...markers.map((m) => ({ lat: m.lat, lng: m.lng }))]} />
            {follow && <FollowOrigin origin={origin} />}
            {destination && shouldShowRoute && <DirectionsLayer origin={origin} destination={destination} onRouteInfo={setRouteInfo} />}
          </Map>

          {(routeInfo || crowKm !== null) && (
            <div className="absolute bottom-3 left-3 rounded-md bg-background/90 px-3 py-2 text-sm shadow">
              {routeInfo
                ? <p><strong>{routeInfo.distance}</strong> · {routeInfo.duration}</p>
                : <p>À <strong>{crowKm! < 1 ? `${Math.round(crowKm! * 1000)} m` : `${crowKm!.toFixed(1)} km`}</strong> de vous (à vol d&apos;oiseau)</p>}
            </div>
          )}

          <div className="absolute right-3 top-16 flex flex-col gap-2 group-data-[fullscreen=true]:top-3">
            {locateViewer && (
              <button
                type="button"
                onClick={viewer.toggle}
                className={`rounded-md px-3 py-1.5 text-xs font-medium shadow ${viewer.on ? "bg-cyan-600 text-white" : "bg-background/95 text-foreground"}`}
              >
                {viewer.locating ? "Localisation…" : viewer.on ? "📍 Vous êtes visible" : "📍 Me situer"}
              </button>
            )}
            <button type="button" onClick={() => setFitNonce((n) => n + 1)} className="rounded-md bg-background/95 px-3 py-1.5 text-xs font-medium shadow">
              ⤢ Tout voir
            </button>
          </div>
        </APIProvider>
      </FullscreenMap>

      {(legend || viewer.error) && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {legend && kinds.map((k) => <span key={k}>{MARKERS[k].glyph} {LEGEND[k]}</span>)}
          {viewer.error && <span className="text-destructive">{viewer.error}</span>}
        </div>
      )}
    </div>
  );
}
