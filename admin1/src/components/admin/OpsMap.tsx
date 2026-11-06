import { useEffect, useMemo, useState } from "react";
import { BrandSquares } from "@/components/admin/Loading";
import { MapContainer, TileLayer, CircleMarker, Marker, Tooltip, Popup, LayerGroup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Hyderabad center
const HYD_CENTER: [number, number] = [17.385, 78.4867];

// Centralized Leaflet 3D Icon instances for Web Admin OpsMap
const getAdminWorkerMapIcon = (service?: string, category?: string) => {
  const s = (service || "").toLowerCase();
  const c = (category || "").toLowerCase();
  const combined = `${s} ${c}`;

  let iconName = "daily_worker";

  if (s.includes("bike") || combined.includes("2 wheeler")) iconName = "bike_delivery";
  else if (s.includes("auto") || combined.includes("3 wheeler")) iconName = "auto_delivery";
  else if (s.includes("mini trolley") || s.includes("mini truck") || s.includes("pickup")) iconName = "mini_trolley_delivery";
  else if (c.includes("delivery") || s.includes("delivery")) iconName = "delivery_logistics";
  else if (s.includes("ac") || s.includes("cooling")) iconName = "ac_repair";
  else if (s.includes("plumb") || s.includes("pipe") || s.includes("tap")) iconName = "plumbing";
  else if (s.includes("electric") || s.includes("wiring") || s.includes("switch")) iconName = "electrical";
  else if (s.includes("carpent") || s.includes("furniture") || s.includes("paint") || s.includes("weld") || s.includes("mason")) iconName = "carpentry";
  else if (s.includes("garden") || s.includes("lawn") || s.includes("plant")) iconName = "gardening";
  else if (s.includes("clean") || s.includes("appliance") || s.includes("chimney") || s.includes("ro") || s.includes("geyser") || s.includes("tv")) iconName = "cleaning";
  else if (c.includes("daily") || s.includes("helper")) iconName = "daily_worker";
  else if (c.includes("house") || s.includes("maid")) iconName = "house_worker";

  return L.icon({
    iconUrl: `/assets/icons/${iconName}.png`,
    iconSize: [48, 48],
    iconAnchor: [24, 48],
    popupAnchor: [0, -48],
    className: "leaflet-3d-worker-marker",
  });
};

type Layer = "workers" | "bookings" | "heatmap" | "incidents";

export function OpsMap({ layer, activeWorkers = {} }: { layer: Layer, activeWorkers?: Record<string, { lat: number, lng: number, bookingId?: string; service?: string; category?: string }> }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const points = useMemo(() => {
    // Convert real activeWorkers dictionary into array of map points
    const out: { id: string; lat: number; lng: number; zone: string; type: "worker" | "emergency" | "enroute" | "booking" | "incident"; meta: string; service?: string; category?: string }[] = [];
    
    Object.entries(activeWorkers).forEach(([id, w]) => {
      // Determine if they are busy based on whether a bookingId is attached
      const isBusy = !!w.bookingId;
      
      if (layer === "workers") {
        out.push({
          id,
          lat: w.lat,
          lng: w.lng,
          zone: isBusy ? "En route" : "Available",
          type: isBusy ? "enroute" : "worker",
          meta: isBusy ? `Booking ${w.bookingId}` : "Waiting for jobs",
          service: w.service,
          category: w.category,
        });
      } else if (layer === "bookings" && isBusy) {
        out.push({
          id,
          lat: w.lat,
          lng: w.lng,
          zone: "Active Job",
          type: "booking",
          meta: `Booking ${w.bookingId}`,
          service: w.service,
          category: w.category,
        });
      } else if (layer === "heatmap") {
        out.push({
          id,
          lat: w.lat,
          lng: w.lng,
          zone: "Density",
          type: "worker",
          meta: "Heat density node"
        });
      }
    });

    return out;
  }, [layer, activeWorkers]);

  if (!mounted) {
    return <BrandSquares label="Loading map" className="h-[460px] w-full" />;
  }

  const colorFor = (t: string) => {
    if (t === "emergency" || t === "incident") return "#ef4444";
    if (t === "enroute") return "#10b981";
    if (t === "booking") return "#f59e0b";
    return "#3b82f6";
  };

  return (
    <MapContainer
      center={HYD_CENTER}
      zoom={12}
      scrollWheelZoom
      style={{ height: 460, width: "100%", background: "var(--color-card)" }}
    >
      {/* OpenStreetMap's own tiles: free, no key. The CARTO basemap used
          before now answers every tile with an "API KEY REQUIRED" image. */}
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <LayerGroup>
        {layer === "heatmap" &&
          points.map((p) => (
            <CircleMarker
              key={p.id}
              center={[p.lat, p.lng]}
              radius={28}
              pathOptions={{ color: "transparent", fillColor: "#ef4444", fillOpacity: 0.18 }}
            />
          ))}
        {points.map((p) =>
          layer === "heatmap" ? (
            <CircleMarker
              key={p.id}
              center={[p.lat, p.lng]}
              radius={3}
              pathOptions={{
                color: colorFor(p.type),
                fillColor: colorFor(p.type),
                fillOpacity: 0.9,
                weight: 1.5,
              }}
            />
          ) : (
            <Marker
              key={p.id}
              position={[p.lat, p.lng]}
              icon={getAdminWorkerMapIcon(p.service, p.category)}
            >
              <Tooltip direction="top" offset={[0, -48]} opacity={1}>
                <div className="text-[11px] font-medium">{p.zone}</div>
                <div className="text-[10px] text-muted-foreground">{p.meta}</div>
              </Tooltip>
              <Popup>
                <div className="text-xs font-semibold">{p.zone}</div>
                <div className="text-[11px]">{p.meta}</div>
                <div className="text-[10px] text-muted-foreground mt-1 font-mono">
                  {p.lat.toFixed(4)}°N, {p.lng.toFixed(4)}°E
                </div>
              </Popup>
            </Marker>
          )
        )}
      </LayerGroup>
    </MapContainer>
  );
}
