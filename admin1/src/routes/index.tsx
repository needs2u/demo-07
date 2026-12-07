import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useState } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { PromptDialog } from "@/components/admin/PromptDialog";
import { ChartSkeleton } from "@/components/admin/Loading";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, Plus } from "lucide-react";
import { toast } from "sonner";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — needs2u Admin" },
      { name: "description", content: "Operational dashboard and real-time KPIs for needs2u." },
    ],
  }),
  component: Dashboard,
});

const pieColors = ["var(--color-chart-1)","var(--color-chart-2)","var(--color-chart-3)","var(--color-chart-4)","var(--color-chart-5)"];

import { DateRangePicker, DateFilter } from "@/components/admin/DateRangePicker";

const chartFile = () => import("@/components/admin/DashboardCharts");
const RevenueChart = lazy(() => chartFile().then((m) => ({ default: m.RevenueChart })));
const ServiceMixChart = lazy(() => chartFile().then((m) => ({ default: m.ServiceMixChart })));
const CityChart = lazy(() => chartFile().then((m) => ({ default: m.CityChart })));

function RingSkeleton() {
  return <div className="flex h-full items-center justify-center"><Skeleton className="h-[150px] w-[150px] rounded-full" /></div>;
}

function Dashboard() {
  const navigate = useNavigate();
  const [dateFilter, setDateFilter] = useState<DateFilter>({ range: "7D" });

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboardStats', dateFilter],
    queryFn: () => api.getDashboardStats(dateFilter),
    // Changing the date range keeps the last numbers up until the new ones arrive.
    placeholderData: keepPreviousData,
  });

  const kpis = stats?.kpis || [];
  const revenueSeries = stats?.revenueSeries || [];
  const cityStats = stats?.cityStats || [];
  const serviceMix = stats?.serviceMix || [];
  const activityFeed = stats?.activityFeed || [];

  const exportDashboard = () => {
    const rangeName = dateFilter.range === "CUSTOM" ? `${dateFilter.from}-${dateFilter.to}` : dateFilter.range;
    const blob = new Blob([JSON.stringify({ range: rangeName, kpis, revenueSeries, cityStats, serviceMix }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = `dashboard-${rangeName}.json`; a.click(); URL.revokeObjectURL(url);
    toast.success("Dashboard exported");
  };
  return (
    <AdminShell>
      <PageHeader
        title="Operational Overview"
        description="Real-time platform health, revenue, and demand across all cities."
        meta={
          <>
            <StatusBadge value="Active" />
            <span className="text-[11px] text-muted-foreground">Live Mode</span>
          </>
        }
        actions={
          <>
            <DateRangePicker value={dateFilter} onChange={setDateFilter} />
            <button onClick={exportDashboard} className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs hover:bg-accent">
              <Download className="h-3.5 w-3.5" /> Export
            </button>
            <PromptDialog
              trigger={<button className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"><Plus className="h-3.5 w-3.5" /> New action</button>}
              title="Quick action"
              description="Trigger an operational broadcast or workflow."
              submitLabel="Run"
              successMessage="Action dispatched"
              fields={[
                { name: "type", label: "Action type", required: true, placeholder: "Broadcast / Surge / Freeze city" },
                { name: "target", label: "Target", placeholder: "All cities / Hyderabad" },
                { name: "note", label: "Note" },
              ]}
              // Was no onSubmit at all — the dialog still showed "Action
              // dispatched" and closed regardless, telling the admin
              // something happened when nothing was sent anywhere. Only
              // "Broadcast" maps to a real backend action (a push
              // notification campaign); Surge/Freeze-city have no backend
              // counterpart anywhere in this codebase, so those are
              // rejected honestly instead of faking success.
              onSubmit={async (values) => {
                const type = (values.type || '').trim().toLowerCase();
                if (!type.includes('broadcast')) {
                  throw new Error(`"${values.type}" isn't wired to a real action yet — only Broadcast is currently implemented.`);
                }
                await api.createCampaign({
                  title: 'Admin Broadcast',
                  message: values.note || `Broadcast to ${values.target || 'all users'}`,
                  channel: 'Push',
                  audience: values.target || 'All',
                });
              }}
            />
          </>
        }
      />

      <div className="p-6 space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-4 gap-3">
          {kpis.map((k: any, i: number) => {
            // Give them simple navigation targets
            const target = i === 0 ? "/" : i === 1 ? "/bookings" : i === 2 ? "/live-ops" : "/users";
            return <KpiCard key={k.label} onClick={() => navigate({ to: target })} {...k} />;
          })}
          {isLoading && Array.from({ length: 4 }, (_, i) => (
            <div key={i} role={i === 0 ? "status" : undefined} aria-label={i === 0 ? "Loading dashboard" : undefined} className="space-y-3 rounded-lg border border-border bg-card p-4">
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          ))}
          {!isLoading && kpis.length === 0 && <span className="text-sm text-slate-500">No KPI data</span>}
        </div>


        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 rounded-lg border border-border bg-card p-4">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-sm font-semibold">Revenue & Bookings</div>
                <div className="text-[11px] text-muted-foreground">Revenue in ₹ (left axis), number of bookings (right axis), by day of the week</div>
              </div>
            </div>
            <div className="h-[260px]">
              <Suspense fallback={<ChartSkeleton className="h-full" />}>
                {isLoading ? <ChartSkeleton className="h-full" /> : <RevenueChart data={revenueSeries} />}
              </Suspense>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <div className="text-sm font-semibold">Service Mix</div>
            <div className="text-[11px] text-muted-foreground mb-2">Share of platform GMV</div>
            <div className="h-[200px]">
              <Suspense fallback={<RingSkeleton />}>
                {isLoading ? <RingSkeleton /> : <ServiceMixChart data={serviceMix} colors={pieColors} />}
              </Suspense>
            </div>
            <div className="space-y-1.5 mt-2">
              {serviceMix.map((s: any, i: number) => (
                <div key={s.name} className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-sm" style={{ background: pieColors[i] }} />
                    {s.name}
                  </span>
                  <span className="num text-muted-foreground">{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          <div className="lg:col-span-2 rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <div className="text-sm font-semibold">City Performance</div>
                <div className="text-[11px] text-muted-foreground">Bookings, available workers, and SLA adherence</div>
              </div>
              <button onClick={() => navigate({ to: '/analytics' })} className="text-[11px] text-primary hover:underline">View all cities →</button>
            </div>
            <div className="h-[220px] px-2 pt-2">
              <Suspense fallback={<ChartSkeleton className="h-full" />}>
                {isLoading ? <ChartSkeleton className="h-full" /> : <CityChart data={cityStats} />}
              </Suspense>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-px border-t border-border bg-border">
              {cityStats.map((c: any) => (
                <div key={c.name} className="bg-card p-2 text-center">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground truncate">{c.name}</div>
                  <div className="text-xs font-semibold num">₹{c.revenue}</div>
                  <div className="text-[10px] text-muted-foreground">Rev</div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div className="text-sm font-semibold">Live Activity</div>
              <span className="inline-flex items-center gap-1 text-[10px] text-success">
                <span className="relative flex h-1.5 w-1.5"><span className="absolute inset-0 animate-ping rounded-full bg-success/60" /><span className="relative h-1.5 w-1.5 rounded-full bg-success" /></span>
                Streaming
              </span>
            </div>
            <ul className="divide-y divide-border max-h-[340px] overflow-y-auto">
              {activityFeed.map((a: any, i: number) => (
                <li key={i} className="flex items-start gap-3 px-4 py-2.5 hover:bg-accent/40">
                  <span className="text-[10px] text-muted-foreground num pt-0.5 w-16 shrink-0">{a.t}</span>
                  <span className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                    a.type === "emergency" ? "bg-destructive" :
                    a.type === "complaint" ? "bg-warning" :
                    a.type === "kyc" || a.type === "booking" ? "bg-success" :
                    a.type === "alert" ? "bg-info" : "bg-primary"
                  }`} />
                  <span className="text-[12px] text-foreground leading-snug">{a.text}</span>
                </li>
              ))}
              {isLoading && Array.from({ length: 6 }, (_, i) => (
                <li key={i} className="flex items-center gap-3 px-4 py-3">
                  <Skeleton className="h-3 w-16 shrink-0" />
                  <Skeleton className="h-3 flex-1" />
                </li>
              ))}
              {!isLoading && activityFeed.length === 0 && <div className="p-4 text-xs text-slate-500">No recent activity</div>}
            </ul>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
