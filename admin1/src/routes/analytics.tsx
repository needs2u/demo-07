import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { ChartSkeleton } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

import { DateRangePicker, DateFilter } from "@/components/admin/DateRangePicker";
import { useState } from "react";

export const Route = createFileRoute("/analytics")({
  head: () => ({ meta: [{ title: "Analytics — needs2u Admin" }, { name: "description", content: "Business intelligence, growth and operational KPIs." }] }),
  component: Analytics,
});

function Analytics() {
  const navigate = useNavigate();
  const [dateFilter, setDateFilter] = useState<DateFilter>({ range: "7D" });

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboardStats', dateFilter],
    queryFn: () => api.getDashboardStats(dateFilter),
    // Changing the date range keeps the last numbers up until the new ones arrive.
    placeholderData: keepPreviousData,
  });

  const cityStats = stats?.cityStats?.map((c: any) => ({ city: c.name, bookings: c.bookings })) || [];
  // Backend returns { date, revenue, bookings } per point — this was
  // reading a `.value` field that doesn't exist, so `rev` was always
  // undefined and `bookings` always NaN, rendering an empty/broken line
  // chart regardless of date range.
  const revenueSeries = stats?.revenueSeries?.map((r: any) => ({ d: r.date, rev: r.revenue, bookings: r.bookings })) || [];
  const heatmapMatrix = stats?.heatmapMatrix || {};
  const heatmapCounts = Object.values(heatmapMatrix).flat() as number[];
  const heatmapMax = heatmapCounts.length > 0 ? Math.max(...heatmapCounts, 1) : 1;

  return (
    <AdminShell>
      <PageHeader 
        title="Analytics & Reporting" 
        description="Cross-city performance, growth, and operational KPIs." 
        actions={<DateRangePicker value={dateFilter} onChange={setDateFilter} />}
      />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard onClick={() => navigate({ to: "/" })} loading={isLoading} label="Total Revenue" value={stats?.kpis?.[0]?.value || "₹0"} delta={stats?.kpis?.[0]?.delta || "0%"} trend="up" />
          <KpiCard onClick={() => navigate({ to: "/bookings" })} loading={isLoading} label="Total Bookings" value={stats?.kpis?.[1]?.value || "0"} delta={stats?.kpis?.[1]?.delta || "0%"} trend="up" />
          <KpiCard onClick={() => navigate({ to: "/live-ops" })} loading={isLoading} label="Active Partners" value={stats?.kpis?.[2]?.value || "0"} delta={stats?.kpis?.[2]?.delta || "0"} trend="up" />
          <KpiCard onClick={() => navigate({ to: "/users" })} loading={isLoading} label="Total Users" value={stats?.kpis?.[3]?.value || "0"} delta={stats?.kpis?.[3]?.delta || "0"} trend="up" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="text-sm font-semibold">Bookings by City</div>
            <div className="h-[260px] mt-2">
              {isLoading ? <ChartSkeleton className="h-full" /> : <ResponsiveContainer>
                <BarChart data={cityStats} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="city" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: "var(--color-popover)", border: "1px solid var(--color-border)", borderRadius: 6, fontSize: 12 }} />
                  <Bar dataKey="bookings" fill="var(--color-chart-1)" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="text-sm font-semibold">Revenue Trajectory</div>
            <div className="h-[260px] mt-2">
              {isLoading ? <ChartSkeleton className="h-full" /> : <ResponsiveContainer>
                <LineChart data={revenueSeries} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
                  <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="d" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ background: "var(--color-popover)", border: "1px solid var(--color-border)", borderRadius: 6, fontSize: 12 }} />
                  <Line dataKey="rev" stroke="var(--color-chart-1)" strokeWidth={2} dot={{ r: 3 }} />
                  <Line dataKey="bookings" stroke="var(--color-chart-2)" strokeWidth={2} dot={{ r: 3 }} yAxisId={0} />
                </LineChart>
              </ResponsiveContainer>}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card">
          <div className="border-b border-border px-4 py-3 text-sm font-semibold">Demand Heatmap (hourly)</div>
          <div className="p-4 overflow-x-auto">
            <div className="grid gap-1" style={{ gridTemplateColumns: "60px repeat(24, 1fr)" }}>
              <div></div>
              {Array.from({ length: 24 }).map((_, h) => (
                <div key={h} className="text-[10px] text-muted-foreground text-center">{h}</div>
              ))}
              {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].flatMap((d, di) => [
                <div key={`${d}-label`} className="text-[11px] text-muted-foreground py-1">{d}</div>,
                ...Array.from({ length: 24 }).map((_, h) => {
                  const heatmapMatrix = stats?.heatmapMatrix || {};
                  const allCounts = Object.values(heatmapMatrix).flat() as number[];
                  const maxCount = allCounts.length > 0 ? Math.max(...allCounts, 1) : 1;
                  
                  const count = heatmapMatrix[d]?.[h] || 0;
                  // Base intensity of 0.05 for 0 bookings, scale up to 1 based on maxCount
                  const intensity = count > 0 ? 0.2 + (count / maxCount) * 0.8 : 0.05;
                  
                  return (
                    <div 
                      key={`${d}-${h}`} 
                      className="h-5 rounded-sm transition-colors hover:ring-1 hover:ring-primary/50" 
                      style={{ background: `oklch(0.45 0.16 258 / ${intensity})` }} 
                      title={`${count} bookings at ${h}:00 on ${d}`}
                    />
                  );
                }),
              ])}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
