import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/api";
import { AdminShell } from "@/components/admin/AdminShell";
import { CardsSkeleton } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { RequirePermission } from "@/components/admin/RequirePermission";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

// How people use the customer app, partner app and admin panel — screens and
// time spent, button taps, searches, interest in each service — next to the
// real bookings, to understand demand. Data: GET /api/analytics/summary.

export const Route = createFileRoute("/app-analytics")({
  head: () => ({ meta: [{ title: "App Analytics — needs2u Admin" }, { name: "description", content: "Usage and demand analytics for the customer and partner apps." }] }),
  component: AppAnalyticsPage,
});

const APP_LABEL: Record<string, string> = { customer: "Customer app", partner: "Partner app", admin: "Admin panel" };
const APP_COLOR: Record<string, string> = { customer: "var(--color-chart-1)", partner: "var(--color-chart-2)", admin: "var(--color-chart-3)" };
const ALL = "__all__";
const iso = (d: Date) => d.toISOString().slice(0, 10);
const daysAgo = (n: number) => iso(new Date(Date.now() - n * 86_400_000));
const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");
const nf = (v: number) => Number(v || 0).toLocaleString("en-IN");
const fmtSecs = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);
const tooltipStyle = { background: "var(--color-popover)", border: "1px solid var(--color-border)", borderRadius: 6, fontSize: 12 };
const axis = { fontSize: 11, fill: "var(--color-muted-foreground)" };

function Card({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-4 py-3">
        <div className="text-sm font-semibold">{title}</div>
        {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function Table({ head, rows, empty = "No data in this period yet." }: { head: string[]; rows: React.ReactNode[][]; empty?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-xs text-muted-foreground">
          <tr>{head.map((h, i) => <th key={h} className={`font-medium py-2 px-2 ${i === 0 ? "text-left" : "text-right"}`}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-border">
              {r.map((c, j) => <td key={j} className={`py-2 px-2 ${j === 0 ? "text-left" : "text-right tabular-nums"}`}>{c}</td>)}
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={head.length} className="py-8 text-center text-muted-foreground">{empty}</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold mt-1 tabular-nums">{value}</div>
      {sub && <div className="text-[11px] text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

function AppAnalyticsPage() {
  const [from, setFrom] = useState(daysAgo(6));
  const [to, setTo] = useState(iso(new Date()));
  const [app, setApp] = useState(ALL);
  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ["appAnalytics", from, to, app],
    queryFn: () => api.getAppAnalytics({ from, to, app: app === ALL ? undefined : app }),
  });

  const daily = useMemo(() => {
    const byDay: Record<string, any> = {};
    (data?.daily || []).forEach((d: any) => { byDay[d.day] = { ...(byDay[d.day] || { day: d.day.slice(5) }), [d.app]: d.devices }; });
    return Object.values(byDay);
  }, [data]);
  const apps: string[] = Array.from(new Set((data?.daily || []).map((d: any) => d.app)));
  const bookings = data?.bookings;
  const totalBookings = (bookings?.byService || []).reduce((s: number, b: any) => s + b.bookings, 0);
  const unmet = (bookings?.byService || []).reduce((s: number, b: any) => s + b.noPartnerFound, 0);

  const preset = (days: number) => { setFrom(daysAgo(days - 1)); setTo(iso(new Date())); };

  return (
    <RequirePermission permission="page.analytics">
      <AdminShell>
        <PageHeader
          title="App Analytics"
          description="How customers, partners and admins use the apps — screens, time spent, taps, searches — next to real bookings, to understand demand."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {[7, 30, 90].map((d) => <Button key={d} size="sm" variant="outline" onClick={() => preset(d)}>{d}d</Button>)}
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-8 w-[140px]" aria-label="From" />
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-8 w-[140px]" aria-label="To" />
              <Select value={app} onValueChange={setApp}>
                <SelectTrigger className="h-8 w-[150px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All apps</SelectItem>
                  <SelectItem value="customer">Customer app</SelectItem>
                  <SelectItem value="partner">Partner app</SelectItem>
                  <SelectItem value="admin">Admin panel</SelectItem>
                </SelectContent>
              </Select>
              <Button size="sm" variant="outline" onClick={() => refetch()} disabled={isFetching} aria-label="Refresh">
                <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
              </Button>
            </div>
          }
        />
        <div className="p-6">
          <Tabs defaultValue="overview" className="space-y-4">
            <TabsList className="flex-wrap h-auto">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="screens">Screens & Time</TabsTrigger>
              <TabsTrigger value="taps">Button Taps</TabsTrigger>
              <TabsTrigger value="searches">Searches</TabsTrigger>
              <TabsTrigger value="demand">Service Demand</TabsTrigger>
              <TabsTrigger value="patterns">Booking Patterns</TabsTrigger>
            </TabsList>

            {/* OVERVIEW */}
            <TabsContent value="overview" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {(data?.overview || []).map((o: any) => (
                  <div key={o.app} className="rounded-lg border border-border bg-card p-4">
                    <div className="text-sm font-semibold">{APP_LABEL[o.app] || o.app}</div>
                    <div className="grid grid-cols-2 gap-3 mt-3 text-sm">
                      <div><div className="text-xs text-muted-foreground">Devices</div><div className="text-xl font-semibold tabular-nums">{nf(o.devices)}</div></div>
                      <div><div className="text-xs text-muted-foreground">Signed-in people</div><div className="text-xl font-semibold tabular-nums">{nf(o.signedInUsers)}</div></div>
                      <div><div className="text-xs text-muted-foreground">Sessions</div><div className="tabular-nums">{nf(o.sessions)}</div></div>
                      <div><div className="text-xs text-muted-foreground">Screen views</div><div className="tabular-nums">{nf(o.screenViews)}</div></div>
                      <div><div className="text-xs text-muted-foreground">Total time</div><div className="tabular-nums">{nf(o.totalMinutes)} min</div></div>
                      <div><div className="text-xs text-muted-foreground">Avg. session</div><div className="tabular-nums">{o.avgSessionMinutes} min</div></div>
                    </div>
                  </div>
                ))}
                {isLoading && <CardsSkeleton count={3} label="Loading app activity" />}
                {!isLoading && (data?.overview || []).length === 0 && (
                  <div className="md:col-span-3 rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                    No app activity in this period yet. Data starts arriving once the new app versions are installed.
                  </div>
                )}
              </div>
              <Card title="Daily active devices" sub="Distinct devices that opened each app per day (India time)">
                <div className="h-[260px]">
                  <ResponsiveContainer>
                    <LineChart data={daily} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
                      <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="day" tick={axis} axisLine={false} tickLine={false} />
                      <YAxis tick={axis} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      {apps.map((a) => <Line key={a} dataKey={a} name={APP_LABEL[a] || a} stroke={APP_COLOR[a]} strokeWidth={2} dot={{ r: 2 }} />)}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <Kpi label="Bookings in period" value={nf(totalBookings)} />
                <Kpi label="No partner found" value={nf(unmet)} sub={`${pct(unmet, totalBookings)} of bookings — unmet demand`} />
                <Kpi label="Searches" value={nf((data?.searches || []).reduce((s: number, q: any) => s + q.searches, 0))} />
                <Kpi label="Searches with no results" value={nf((data?.searches || []).reduce((s: number, q: any) => s + q.noResults, 0))} sub="Services people want but can't find" />
              </div>
            </TabsContent>

            {/* SCREENS */}
            <TabsContent value="screens">
              <Card title="Screens & time spent" sub="Each time a screen is opened, and how long people stay on it">
                <Table
                  head={["Screen", "App", "Views", "Devices", "Avg. time", "Total time"]}
                  rows={(data?.screens || []).map((s: any) => [s.screen, APP_LABEL[s.app] || s.app, nf(s.views), nf(s.devices), fmtSecs(s.avgSeconds), `${nf(s.totalMinutes)} min`])}
                />
              </Card>
            </TabsContent>

            {/* TAPS */}
            <TabsContent value="taps">
              <Card title="Button taps" sub="Key buttons and actions, by screen">
                <Table
                  head={["Button / action", "Screen", "App", "Taps", "Devices"]}
                  rows={(data?.clicks || []).map((c: any) => [c.name.replace(/_/g, " "), c.screen, APP_LABEL[c.app] || c.app, nf(c.taps), nf(c.devices)])}
                />
                <div className="mt-4 text-xs text-muted-foreground">
                  All events by type:{" "}
                  {(data?.eventTypes || []).map((e: any) => `${APP_LABEL[e.app] || e.app} · ${e.type.replace(/_/g, " ")}: ${nf(e.count)}`).join("  ·  ") || "—"}
                </div>
              </Card>
            </TabsContent>

            {/* SEARCHES */}
            <TabsContent value="searches">
              <Card title="What customers search for" sub="Searches with no results are services people want that the app doesn't offer or show">
                <Table
                  head={["Search", "Searches", "No results"]}
                  rows={(data?.searches || []).map((s: any) => [
                    s.query, nf(s.searches),
                    s.noResults > 0 ? <span className="text-destructive font-medium">{nf(s.noResults)}</span> : "0",
                  ])}
                />
              </Card>
            </TabsContent>

            {/* DEMAND */}
            <TabsContent value="demand" className="space-y-4">
              <Card title="Bookings by service" sub="Real bookings in this period. “No partner found” is demand you couldn't serve — add partners there.">
                <Table
                  head={["Service", "Category", "Bookings", "Completed", "Cancelled", "No partner found", "Revenue"]}
                  rows={(bookings?.byService || []).map((b: any) => [
                    b.service, b.category, nf(b.bookings), nf(b.completed), nf(b.cancelled),
                    b.noPartnerFound > 0 ? <span className="text-destructive font-medium">{nf(b.noPartnerFound)}</span> : "0",
                    `₹${nf(b.revenue)}`,
                  ])}
                />
              </Card>
              <Card title="Interest → booking funnel" sub="From the customer app: how many looked at a service, added it to the cart, opened checkout and booked">
                <Table
                  head={["Service", "Viewed", "Added to cart", "Opened checkout", "Booked", "View → book"]}
                  rows={(data?.serviceInterest || []).map((s: any) => [s.name, nf(s.views), nf(s.addedToCart), nf(s.bookingStarted), nf(s.bookingPlaced), pct(s.bookingPlaced, s.views)])}
                />
              </Card>
            </TabsContent>

            {/* PATTERNS */}
            <TabsContent value="patterns" className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <Card title="When bookings are placed" sub="Hour of day the booking was made (India time)">
                  <div className="h-[240px]">
                    <ResponsiveContainer>
                      <BarChart data={bookings?.byHour || []} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
                        <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="hour" tick={axis} axisLine={false} tickLine={false} />
                        <YAxis tick={axis} axisLine={false} tickLine={false} allowDecimals={false} />
                        <Tooltip contentStyle={tooltipStyle} labelFormatter={(h) => `${h}:00`} />
                        <Bar dataKey="bookings" fill="var(--color-chart-1)" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
                <Card title="When the service is wanted" sub="Hour of the time slot customers picked — use it to plan partners and peak pricing">
                  <div className="h-[240px]">
                    <ResponsiveContainer>
                      <BarChart data={bookings?.bySlotHour || []} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
                        <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="hour" tick={axis} axisLine={false} tickLine={false} />
                        <YAxis tick={axis} axisLine={false} tickLine={false} allowDecimals={false} />
                        <Tooltip contentStyle={tooltipStyle} labelFormatter={(h) => `${h}:00`} />
                        <Bar dataKey="bookings" fill="var(--color-chart-2)" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
                <Card title="Bookings by weekday">
                  <div className="h-[220px]">
                    <ResponsiveContainer>
                      <BarChart data={bookings?.byWeekday || []} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
                        <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="day" tick={axis} axisLine={false} tickLine={false} />
                        <YAxis tick={axis} axisLine={false} tickLine={false} allowDecimals={false} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Bar dataKey="bookings" fill="var(--color-chart-3)" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
                <Card title="Bookings by status">
                  <Table head={["Status", "Bookings", "Share"]} rows={(bookings?.byStatus || []).map((s: any) => [s.status, nf(s.bookings), pct(s.bookings, totalBookings)])} />
                </Card>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </AdminShell>
    </RequirePermission>
  );
}
