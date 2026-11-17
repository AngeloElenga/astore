"use client";

import React from "react";
import { APIProvider, Map, Marker, useMap } from "@vis.gl/react-google-maps";

// Sous-composant pour gérer l'affichage du trafic en temps réel
function TrafficLayerManager({ show }: { show: boolean }) {
  const map = useMap();

  React.useEffect(() => {
    if (!map) return;

    // `google.maps` est typé grâce à @types/google.maps
    const trafficLayer = new google.maps.TrafficLayer();

    if (show) {
      trafficLayer.setMap(map);
    } else {
      trafficLayer.setMap(null);
    }

    return () => {
      trafficLayer.setMap(null);
    };
  }, [map, show]);

  return null;
}

interface MapEmbedProps {
  latitude: number;
  longitude: number;
  title?: string;
  className?: string;
  zoom?: number;
  showTraffic?: boolean;
}

export function MapEmbed({
  latitude,
  longitude,
  title = "Carte",
  className = "",
  zoom = 15,
  showTraffic = true,
}: MapEmbedProps) {
  const position = { lat: latitude, lng: longitude };
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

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
          defaultCenter={position}
          defaultZoom={zoom}
          gestureHandling="greedy"
          disableDefaultUI={false}
          style={{ width: "100%", height: "350px" }}
        >
          {/* Marqueur positionné sur la carte */}
          <Marker position={position} title={title} />

          {/* Affichage du trafic routier en temps réel */}
          <TrafficLayerManager show={showTraffic} />
        </Map>
      </APIProvider>
    </div>
  );
}