import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import io from "socket.io-client";
import { AdminShell } from "@/components/admin/AdminShell";
import { BrandSquares } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { OpsMap } from "@/components/admin/OpsMap";
import { Maximize2, MapPin, Radio } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";

import { SOCKET_URL, api, socketAuth } from "@/lib/api";
import { averageResolutionTime } from "@/lib/utils";

export const Route = createFileRoute("/live-ops")({
  head: () => ({ meta: [{ title: "Live Operations — needs2u Admin" }, { name: "description", content: "Real-time command center for workers, bookings, and incidents." }] }),
  component: LiveOps,
});

type Layer = "workers" | "bookings" | "heatmap" | "incidents";

function LiveOps() {
  const [layer, setLayer] = useState<Layer>("workers");
  const [activeWorkers, setActiveWorkers] = useState<Record<string, { lat: number, lng: number, updatedAt: number, bookingId?: string }>>({});
  const [isConnected, setIsConnected] = useState(false);

  // Same tickets query emergency.tsx uses — react-query dedupes it against
  // that page's own fetch under the shared 'tickets' key, so opening both
  // doesn't double-fetch.
  const { data: tickets = [], isLoading: ticketsLoading } = useQuery({
    queryKey: ['tickets'],
    queryFn: api.getTickets,
    refetchInterval: 5000,
  });

  useEffect(() => {
    const socket = io(SOCKET_URL, { auth: socketAuth });

    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('join_admin_room');
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('admin_worker_update', (data: { workerId: string, lat: number, lng: number, bookingId?: string }) => {
      if (!data.workerId) return;
      setActiveWorkers(prev => ({
        ...prev,
        [data.workerId]: { lat: data.lat, lng: data.lng, updatedAt: Date.now(), bookingId: data.bookingId }
      }));
    });

    // Cleanup stale workers (no update in 2 minutes)
    const cleanupInterval = setInterval(() => {
      setActiveWorkers(prev => {
        const now = Date.now();
        const next = { ...prev };
        let changed = false;
        Object.keys(next).forEach(id => {
          if (now - next[id].updatedAt > 120000) {
            delete next[id];
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 30000);

    return () => {
      clearInterval(cleanupInterval);
      socket.disconnect();
    };
  }, []);

  const cityStats: any[] = [];

  const workerCount = Object.keys(activeWorkers).length;
  const openIncidents = tickets.filter((t: any) => t.status !== 'Resolved');
  const p1Count = openIncidents.filter((t: any) => t.priority === 'P1').length;
  const p2Count = openIncidents.filter((t: any) => t.priority === 'P2').length;
  
  return (
    <AdminShell>
      <PageHeader
        title="Live Operations Center"
        description="Real-time worker positions, in-flight bookings, and active incidents across all regions."
        meta={
          <>
            <StatusBadge value={isConnected ? "Active" : "Disconnected"} />
            <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
              <Radio className={`h-3 w-3 ${isConnected ? "text-emerald-500" : "text-red-500"}`} /> 
              WebSocket {isConnected ? "connected" : "disconnected"}
            </span>
          </>
        }
        actions={
          <>
            <select onChange={(e) => toast.info(`Filtering: ${e.target.value}`)} className="h-8 rounded-md border border-input bg-background px-2 text-xs">
              <option>All cities</option>
              {cityStats.map(c => <option key={c.city}>{c.city}</option>)}
            </select>
            <button
              onClick={() => {
                const el = document.documentElement;
                if (!document.fullscreenElement) el.requestFullscreen?.().catch(() => toast.error("Full screen blocked"));
                else document.exitFullscreen?.();
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs hover:bg-accent"
            ><Maximize2 className="h-3.5 w-3.5" /> Full screen</button>
          </>
        }
      />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Online Partners" value={workerCount.toString()} delta="" trend="up" />
          <KpiCard label="Live Bookings" value={Object.values(activeWorkers).filter(w => w.bookingId).length.toString()} delta="" trend="up" />
          <KpiCard loading={ticketsLoading} label="Active Incidents" value={openIncidents.length.toString()} delta="" trend="warn" hint={`P1: ${p1Count} · P2: ${p2Count}`} />
          <KpiCard loading={ticketsLoading} label="Avg Response" value={averageResolutionTime(tickets)} delta="" trend="up" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 rounded-lg border border-border bg-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <div className="text-sm font-semibold inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-primary" /> Operational Map
              </div>
              <div className="flex gap-1 text-[11px]">
                {(["workers","bookings","heatmap","incidents"] as Layer[]).map((l) => (
                  <button
                    key={l}
                    onClick={() => setLayer(l)}
                    className={`rounded px-2 py-1 capitalize ${layer === l ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent"}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <div className="relative">
              <OpsMap layer={layer} activeWorkers={activeWorkers} />
              <div className="absolute bottom-3 left-3 z-[400] flex flex-col gap-1 rounded-md border border-border bg-card/95 backdrop-blur px-2.5 py-2 text-[11px] shadow-sm">
                <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#3b82f6]" /> Available worker</div>
                <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#ef4444]" /> Emergency / incident</div>
                <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#10b981]" /> En route</div>
                <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#f59e0b]" /> Active booking</div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card">
            <div className="border-b border-border px-4 py-2.5">
              <div className="text-sm font-semibold">Incident Queue</div>
              <div className="text-[11px] text-muted-foreground">Sorted by SLA breach risk</div>
            </div>
            <ul className="divide-y divide-border max-h-[460px] overflow-y-auto">
              {ticketsLoading ? (
                <BrandSquares label="Loading incidents" className="py-8" />
              ) : openIncidents.length === 0 ? (
                <div className="p-4 text-xs text-muted-foreground">No active incidents</div>
              ) : (
                openIncidents.map((i: any) => (
                  <li key={i.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{i.subject}</div>
                      <div className="text-[11px] text-muted-foreground">{new Date(i.createdAt).toLocaleTimeString()}</div>
                    </div>
                    <StatusBadge value={i.priority} />
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card">
          <div className="border-b border-border px-4 py-2.5 text-sm font-semibold">Event Stream</div>
          <ul className="divide-y divide-border max-h-[280px] overflow-y-auto">
            <div className="p-4 text-xs text-muted-foreground">No recent events</div>
          </ul>
        </div>
      </div>
    </AdminShell>
  );
}
