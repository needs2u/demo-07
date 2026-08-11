import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, CircleMarker, Tooltip, Popup, LayerGroup } from "react-leaflet";
import "leaflet/dist/leaflet.css";

// Hyderabad center
const HYD_CENTER: [number, number] = [17.385, 78.4867];

// Key neighborhoods for realistic distribution
const ZONES: { name: string; c: [number, number] }[] = [
  { name: "Banjara Hills", c: [17.4156, 78.4347] },
  { name: "Jubilee Hills", c: [17.4239, 78.4078] },
  { name: "Hitec City", c: [17.4435, 78.3772] },
  { name: "Gachibowli", c: [17.4401, 78.3489] },
  { name: "Madhapur", c: [17.4483, 78.3915] },
  { name: "Kondapur", c: [17.4647, 78.3635] },
  { name: "Kukatpally", c: [17.4849, 78.4138] },
  { name: "Secunderabad", c: [17.4399, 78.4983] },
  { name: "Begumpet", c: [17.4434, 78.4665] },
  { name: "Ameerpet", c: [17.4374, 78.4487] },
  { name: "Charminar", c: [17.3616, 78.4747] },
  { name: "Mehdipatnam", c: [17.3947, 78.4376] },
  { name: "Dilsukhnagar", c: [17.3687, 78.5247] },
  { name: "LB Nagar", c: [17.3457, 78.5505] },
  { name: "Uppal", c: [17.4057, 78.5594] },
  { name: "Tarnaka", c: [17.4259, 78.5379] },
  { name: "Miyapur", c: [17.4969, 78.3711] },
  { name: "Manikonda", c: [17.4044, 78.3811] },
];

function seededJitter(seed: number) {
  const s = Math.sin(seed * 9301 + 49297) * 233280;
  return (s - Math.floor(s) - 0.5) * 0.014; // ~1.5km radius
}

type Layer = "workers" | "bookings" | "heatmap" | "incidents";

export function OpsMap({ layer, activeWorkers = {} }: { layer: Layer, activeWorkers?: Record<string, { lat: number, lng: number, bookingId?: string }> }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const points = useMemo(() => {
    // Convert real activeWorkers dictionary into array of map points
    const out: { id: string; lat: number; lng: number; zone: string; type: "worker" | "emergency" | "enroute" | "booking" | "incident"; meta: string }[] = [];
    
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
          meta: isBusy ? `Booking ${w.bookingId}` : "Waiting for jobs"
        });
      } else if (layer === "bookings" && isBusy) {
        out.push({
          id,
          lat: w.lat,
          lng: w.lng,
          zone: "Active Job",
          type: "booking",
          meta: `Booking ${w.bookingId}`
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
    
    // If there are literally zero active workers in the entire system, show a fallback mock for demonstration purposes
    if (out.length === 0 && layer !== "heatmap") {
       // Return empty array instead of mock data so it doesn't confuse the admin into thinking there are real workers
       // We can just leave out empty
    }

    return out;
  }, [layer, activeWorkers]);

  if (!mounted) {
    return <div className="h-[460px] w-full grid place-items-center text-xs text-muted-foreground">Loading map…</div>;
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
      <TileLayer
        attribution='&copy; OpenStreetMap &copy; CARTO'
        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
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
        {points.map((p) => (
          <CircleMarker
            key={p.id}
            center={[p.lat, p.lng]}
            radius={layer === "heatmap" ? 3 : p.type === "emergency" || p.type === "incident" ? 7 : 5}
            pathOptions={{
              color: colorFor(p.type),
              fillColor: colorFor(p.type),
              fillOpacity: 0.9,
              weight: 1.5,
            }}
          >
            <Tooltip direction="top" offset={[0, -4]} opacity={1}>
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
          </CircleMarker>
        ))}
      </LayerGroup>
    </MapContainer>
  );
}
