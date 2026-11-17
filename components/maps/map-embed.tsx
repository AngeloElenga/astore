"use client";

import React, { useEffect, useRef, useState } from "react";
import { APIProvider, Map, Marker, useMap, useMapsLibrary } from "@vis.gl/react-google-maps";

/* -------------------------------------------------------------------------- */
/*  1. Trafic en temps réel                                                   */
/* -------------------------------------------------------------------------- */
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

/* -------------------------------------------------------------------------- */
/*  2. Itinéraire (Directions API)                                            */
/* -------------------------------------------------------------------------- */
function DirectionsLayer({
  origin,
  destination,
  showRoute,
}: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
  showRoute: boolean;
}) {
  const map = useMap();
  const routesLib = useMapsLibrary("routes");
  const [routeInfo, setRouteInfo] = useState<{ distance: string; duration: string } | null>(null);
  const rendererRef = useRef<google.maps.DirectionsRenderer | null>(null);

  useEffect(() => {
    if (!routesLib || !map) return;

    // Nettoyage de l'ancien tracé
    if (rendererRef.current) {
      rendererRef.current.setMap(null);
      rendererRef.current = null;
    }

    if (!showRoute) {
      setRouteInfo(null);
      return;
    }

    const service = new routesLib.DirectionsService();
    const renderer = new routesLib.DirectionsRenderer({
      map,
      suppressMarkers: false,
      polylineOptions: {
        strokeColor: "#4285F4", // bleu Google Maps
        strokeWeight: 5,
        strokeOpacity: 0.85,
      },
    });
    rendererRef.current = renderer;

    service.route(
      {
        origin,
        destination,
        travelMode: google.maps.TravelMode.DRIVING,
      },
      (result, status) => {
        if (status === "OK" && result) {
          renderer.setDirections(result);
          const leg = result.routes[0]?.legs[0];
          if (leg) {
            setRouteInfo({
              distance: leg.distance?.text ?? "",
              duration: leg.duration?.text ?? "",
            });
          }
        } else {
          console.error("Directions error:", status);
          if (status === "REQUEST_DENIED") {
            console.error(
              "→ Active l'API Directions dans Google Cloud Console " +
                "(APIs & Services → Library → Directions API).",
            );
          }
        }
      },
    );

    return () => {
      if (rendererRef.current) {
        rendererRef.current.setMap(null);
        rendererRef.current = null;
      }
    };
  }, [routesLib, map, origin.lat, origin.lng, destination.lat, destination.lng, showRoute]);

  if (!routeInfo) return null;

  return (
    <div className="absolute bottom-3 left-3 rounded-md bg-background/90 px-3 py-2 text-sm shadow">
      <p>
        <strong>{routeInfo.distance}</strong> · {routeInfo.duration}
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  3. Composant principal                                                    */
/* -------------------------------------------------------------------------- */
interface MapEmbedProps {
  latitude: number;
  longitude: number;
  title?: string;
  className?: string;
  zoom?: number;
  showTraffic?: boolean;
  /** Si fourni, trace l'itinéraire entre (latitude, longitude) et ce point. */
  destination?: { lat: number; lng: number };
  /** Affiche ou masque l'itinéraire (par défaut : true si destination fournie). */
  showRoute?: boolean;
}

export function MapEmbed({
  latitude,
  longitude,
  title = "Carte",
  className = "",
  zoom = 15,
  showTraffic = true,
  destination,
  showRoute,
}: MapEmbedProps) {
  const origin = { lat: latitude, lng: longitude };
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
  const shouldShowRoute = showRoute ?? Boolean(destination);

  if (!apiKey) {
    return (
      <div
        className={`flex w-full items-center justify-center rounded-lg border bg-muted text-sm text-muted-foreground ${className}`}
        style={{ minHeight: "350px" }}
      >
        Clé Google Maps manquante (NEXT_PUBLIC_GOOGLE_MAPS_API_KEY).
      </div>
    );
  }

  return (
    <div
      className={`relative w-full overflow-hidden rounded-lg border ${className}`}
      style={{ minHeight: "350px" }}
    >
      <APIProvider apiKey={apiKey}>
        <Map
          defaultCenter={origin}
          defaultZoom={zoom}
          gestureHandling="greedy"
          disableDefaultUI={false}
          style={{ width: "100%", height: "350px" }}
        >
          {/* Marqueur d'origine */}
          <Marker position={origin} title={title} />

          {/* Marqueur de destination (si fourni) */}
          {destination && <Marker position={destination} title="Destination" />}

          {/* Trafic en temps réel */}
          <TrafficLayerManager show={showTraffic} />

          {/* Itinéraire bleu */}
          {destination && shouldShowRoute && (
            <DirectionsLayer
              origin={origin}
              destination={destination}
              showRoute={shouldShowRoute}
            />
          )}
        </Map>
      </APIProvider>
    </div>
  );
}