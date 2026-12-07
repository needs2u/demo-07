// Properties → PG Management: the plans PG owners pay for to use PG Management
// (backend: routes/pgPlans.ts, lib/pgPlans.ts). Each plan runs for a number of
// days and sets how many tenants, rooms and beds a PG can have and which parts
// of PG Management are on. Owners pay for them in the app only (or start the
// free trial); here admin makes the plans, sets the free trial, and can give a
// PG a plan directly (a listed one or one made for that PG alone), at no charge.
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Ban, CalendarClock, Phone } from "lucide-react";
import { apiClient } from "@/lib/api";
import { TableSkeleton } from "@/components/admin/Loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dangerButton, dateText, durationText, iconButton, money, onError, selectClass } from "@/components/admin/B2BPlansTabs";

type Feature = { key: string; label: string; hint: string };
type Features = Record<string, boolean>;
type Access = {
  state: "free" | "plan" | "trial" | "expired" | "pending";
  planName: string | null;
  endsAt: string | null;
  daysLeft: number | null;
  readOnly: boolean;
  limits: { maxTenants: number | null; maxRooms: number | null; maxBeds: number | null };
  features: Features;
  next: { planName: string; startsAt: string; endsAt: string } | null;
};

const get = (url: string) => apiClient.get(url).then((r) => r.data);
const KEYS = ["pg-plans-admin", "pg-plan-pgs", "pg-plan-subscriptions", "pg-approvals"];
const refreshAll = (qc: ReturnType<typeof useQueryClient>) => KEYS.forEach((key) => qc.invalidateQueries({ queryKey: [key] }));

const usePlansAdmin = () => useQuery({ queryKey: ["pg-plans-admin"], queryFn: () => get("/pg-plans/admin") });

const limitText = (l: { maxTenants?: number | null; maxRooms?: number | null; maxBeds?: number | null }) => {
  const parts = [
    l.maxTenants ? `${l.maxTenants} tenants` : null,
    l.maxRooms ? `${l.maxRooms} rooms` : null,
    l.maxBeds ? `${l.maxBeds} beds` : null,
  ].filter(Boolean);
  return parts.length ? `Up to ${parts.join(", ")}` : "No limit";
};
const offText = (features: Features, all: Feature[]) => {
  const off = all.filter((f) => features?.[f.key] === false).map((f) => f.label);
  return off.length ? `Without: ${off.join(", ")}` : "Everything included";
};
const limitValue = (v: unknown) => (v === null || v === undefined ? "" : String(v));

export const STATE_BADGE: Record<Access["state"], { label: string; className: string }> = {
  plan: { label: "On a plan", className: "bg-green-100 text-green-800 border-green-200" },
  trial: { label: "Free trial", className: "bg-blue-100 text-blue-800 border-blue-200" },
  expired: { label: "Ended · read-only", className: "bg-red-100 text-red-800 border-red-200" },
  free: { label: "Plans off", className: "bg-slate-100 text-slate-700 border-slate-200" },
  pending: { label: "Not started", className: "bg-amber-100 text-amber-800 border-amber-200" },
};

export function AccessBadge({ access }: { access?: Access | null }) {
  if (!access) return null;
  const s = STATE_BADGE[access.state];
  const extra = access.state === "plan" ? `${access.planName} · ${access.daysLeft}d left` : access.state === "trial" && access.daysLeft != null ? `${access.daysLeft}d left` : "";
  return <Badge variant="outline" className={s.className}>{s.label}{extra ? ` · ${extra}` : ""}</Badge>;
}

function FeatureChecks({ all, value, onChange }: { all: Feature[]; value: Features; onChange: (f: Features) => void }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
      {all.map((f) => (
        <label key={f.key} className="flex items-start gap-2 text-sm cursor-pointer" title={f.hint}>
          <input type="checkbox" className="mt-0.5" checked={value?.[f.key] !== false} onChange={(e) => onChange({ ...value, [f.key]: e.target.checked })} />
          <span>{f.label}</span>
        </label>
      ))}
    </div>
  );
}

function LimitInputs({ form, setForm }: { form: any; setForm: (f: any) => void }) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {([["maxTenants", "Tenants"], ["maxRooms", "Rooms"], ["maxBeds", "Beds"]] as const).map(([key, label]) => (
        <div key={key} className="space-y-1.5">
          <Label>Max {label.toLowerCase()}</Label>
          <Input type="number" min={1} value={form[key]} placeholder="No limit" onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------

const BLANK_PLAN = { name: "", description: "", price: "", durationDays: "30", maxTenants: "", maxRooms: "", maxBeds: "", features: {}, color: "#1D4ED8", sortOrder: "0", active: true };

export function PgPlansTab() {
  const qc = useQueryClient();
  const { data, isLoading } = usePlansAdmin();
  const [editing, setEditing] = useState<any | null>(null);
  const features: Feature[] = data?.features || [];
  const gst = data?.gstPercent ?? 18;

  const save = useMutation({
    mutationFn: (form: any) => {
      const body = { ...form, price: Number(form.price), durationDays: Number(form.durationDays), sortOrder: Number(form.sortOrder) || 0 };
      return form.id ? apiClient.put(`/pg-plans/admin/plans/${form.id}`, body) : apiClient.post("/pg-plans/admin/plans", body);
    },
    onSuccess: (_r, form) => { setEditing(null); toast.success(form.id ? "Plan saved" : "Plan created"); },
    onError,
    onSettled: () => refreshAll(qc),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/pg-plans/admin/plans/${id}`).then((r) => r.data),
    onSuccess: (r: any) => toast.success(r?.archived ? "Hidden from the app. PGs on it keep it until it ends." : "Plan deleted"),
    onError,
    onSettled: () => refreshAll(qc),
  });

  if (isLoading) return <TableSkeleton label="Loading plans" />;
  const plans: any[] = data?.plans || [];

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm text-muted-foreground max-w-3xl">
          Plans PG owners pay for to use PG Management, one PG at a time. Each runs for its number of days and can limit tenants, rooms and beds and switch parts off.
          Owners see them when they open PG Management (My Properties or Profile → PG Management) and pay in the app. Editing a plan does not change PGs already on it.
          Prices are before GST ({gst}%, the rate in Listing Costs).
        </p>
        <Button size="sm" onClick={() => setEditing({ ...BLANK_PLAN })}><Plus className="h-4 w-4 mr-1.5" />New plan</Button>
      </div>

      {plans.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          No plans yet. Until you add one, owners can only use their free trial.
        </div>
      ) : (
        <div className="rounded-lg border border-border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-muted-foreground">
                <th className="text-left font-medium px-4 py-2">Plan</th>
                <th className="text-left font-medium px-2 py-2">Days</th>
                <th className="text-left font-medium px-2 py-2">Limits</th>
                <th className="text-left font-medium px-2 py-2">Features</th>
                <th className="text-right font-medium px-2 py-2">Price</th>
                <th className="text-right font-medium px-2 py-2">With GST</th>
                <th className="text-right font-medium px-2 py-2">Running</th>
                <th className="text-right font-medium px-2 py-2">Received</th>
                <th className="w-20" />
              </tr>
            </thead>
            <tbody>
              {plans.map((p) => (
                <tr key={p.id} className="border-t border-border align-top">
                  <td className="px-4 py-2">
                    <span className="inline-flex items-center gap-1.5 font-medium"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}</span>
                    {!p.active && <span className="ml-1.5 text-xs text-muted-foreground">(not in the app)</span>}
                    {p.description && <div className="text-xs text-muted-foreground">{p.description}</div>}
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap">{durationText(p.durationDays)}</td>
                  <td className="px-2 py-2">{limitText(p)}</td>
                  <td className="px-2 py-2 text-xs text-muted-foreground max-w-[220px]">{offText(p.features, features)}</td>
                  <td className="px-2 py-2 text-right">{money(p.price)}</td>
                  <td className="px-2 py-2 text-right font-medium">{money(p.charges.total)}</td>
                  <td className="px-2 py-2 text-right">{p.running}</td>
                  <td className="px-2 py-2 text-right">{money(p.received)}</td>
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-1 justify-end">
                      <button className={iconButton} title="Edit" onClick={() => setEditing({ ...p, description: p.description || "", price: String(p.price), durationDays: String(p.durationDays), maxTenants: limitValue(p.maxTenants), maxRooms: limitValue(p.maxRooms), maxBeds: limitValue(p.maxBeds), sortOrder: String(p.sortOrder) })}><Pencil className="h-3.5 w-3.5" /></button>
                      <button className={dangerButton} title="Delete" onClick={() => { if (confirm(`Delete the ${p.name} plan? If any PG has had it, it is hidden from the app instead, and PGs on it keep it until it ends.`)) remove.mutate(p.id); }}><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-lg max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? `Edit ${editing.name}` : "New PG Management plan"}</DialogTitle>
            <DialogDescription>Leave a limit empty for no limit. Untick what this plan does not include.</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="grid gap-3 py-1">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Name</Label>
                  <Input value={editing.name} maxLength={60} placeholder="e.g. Starter" onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Days</Label>
                  <Input type="number" min={1} value={editing.durationDays} onChange={(e) => setEditing({ ...editing, durationDays: e.target.value })} />
                  <div className="flex flex-wrap gap-1">
                    {[7, 30, 90, 180, 365].map((d) => (
                      <button key={d} type="button" className="whitespace-nowrap text-[11px] rounded border border-border px-1.5 py-0.5 hover:bg-accent" onClick={() => setEditing({ ...editing, durationDays: String(d) })}>{durationText(d)}</button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Short description</Label>
                <Input value={editing.description} maxLength={500} placeholder="e.g. For small PGs up to 20 tenants" onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              </div>
              <LimitInputs form={editing} setForm={setEditing} />
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label>Price before GST (₹)</Label>
                  <Input type="number" min={0} value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} />
                  {editing.price !== "" && <div className="text-xs text-muted-foreground">{money(Number(editing.price) * (1 + gst / 100))} with GST</div>}
                </div>
                <div className="space-y-1.5">
                  <Label>Colour</Label>
                  <Input type="color" value={editing.color} onChange={(e) => setEditing({ ...editing, color: e.target.value })} className="h-9 p-1" />
                </div>
                <div className="space-y-1.5">
                  <Label>Order</Label>
                  <Input type="number" value={editing.sortOrder} onChange={(e) => setEditing({ ...editing, sortOrder: e.target.value })} />
                </div>
              </div>
              <div className="space-y-2 rounded-md border border-border p-3">
                <Label>Included</Label>
                <FeatureChecks all={features} value={editing.features} onChange={(f) => setEditing({ ...editing, features: f })} />
                <p className="text-xs text-muted-foreground">Floors, rooms, tenants and rent are always included.</p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={editing.active} onCheckedChange={(v) => setEditing({ ...editing, active: v })} />
                Offered in the app
              </label>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button disabled={save.isPending || !editing?.name || editing?.price === "" || !editing?.durationDays} onClick={() => save.mutate(editing)}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// PGs and their subscriptions
// ---------------------------------------------------------------------------

const assignFormFor = (pgId = "", plan?: any) => ({
  pgId,
  planId: plan?.id ?? "",
  planName: plan?.name ?? "",
  days: String(plan?.durationDays ?? 30),
  maxTenants: limitValue(plan?.maxTenants),
  maxRooms: limitValue(plan?.maxRooms),
  maxBeds: limitValue(plan?.maxBeds),
  features: plan?.features ?? {},
  start: "",
  note: "",
  allowSmaller: false,
});

function AssignDialog({ form, setForm, onDone }: { form: any | null; setForm: (f: any | null) => void; onDone?: () => void }) {
  const qc = useQueryClient();
  const { data } = usePlansAdmin();
  const { data: pgs = [] } = useQuery({ queryKey: ["pg-plan-pgs"], queryFn: () => get("/pg-plans/admin/pgs"), enabled: !!form });
  const plans: any[] = data?.plans || [];
  const features: Feature[] = data?.features || [];
  const pg = (pgs as any[]).find((p) => p.id === form?.pgId);
  const [tooSmall, setTooSmall] = useState<string | null>(null);

  const assign = useMutation({
    mutationFn: (f: any) => apiClient.post("/pg-plans/admin/subscriptions", {
      pgId: f.pgId,
      planId: f.planId || undefined,
      planName: f.planName,
      days: Number(f.days),
      maxTenants: f.maxTenants, maxRooms: f.maxRooms, maxBeds: f.maxBeds,
      features: f.features,
      start: f.start || undefined,
      note: f.note || undefined,
      allowSmaller: f.allowSmaller,
    }),
    onSuccess: () => { setForm(null); setTooSmall(null); toast.success("Plan given. The owner is told in the app."); onDone?.(); },
    onError: (e: any) => {
      if (e?.response?.status === 409) setTooSmall(e.response.data?.message || "This plan is smaller than the PG.");
      else onError(e);
    },
    onSettled: () => refreshAll(qc),
  });

  const pickPlan = (id: string) => {
    const plan = plans.find((p) => p.id === id);
    setForm({ ...assignFormFor(form.pgId, plan), planName: plan ? plan.name : form.planName });
  };

  return (
    <Dialog open={!!form} onOpenChange={(open) => { if (!open) { setForm(null); setTooSmall(null); } }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Give a plan</DialogTitle>
          <DialogDescription>At no charge: owners pay for plans in the app. Start from a listed plan, or set this PG its own days, limits and features. A PG not switched on yet is switched on.</DialogDescription>
        </DialogHeader>
        {form && (
          <div className="grid gap-3 py-1">
            <div className="space-y-1.5">
              <Label>PG</Label>
              <select className={selectClass} value={form.pgId} onChange={(e) => setForm({ ...form, pgId: e.target.value })}>
                <option value="">Choose a PG</option>
                {(pgs as any[]).map((p) => <option key={p.id} value={p.id}>{p.name} · {p.owner?.name || "Owner"}{p.approvalStatus === "revoked" ? " (switched off)" : ""}</option>)}
              </select>
              {pg && <div className="text-xs text-muted-foreground">Now: {STATE_BADGE[pg.access.state as Access["state"]].label}{pg.access.endsAt ? ` till ${dateText(pg.access.endsAt)}` : ""} · {pg.usage.tenants} tenants, {pg.usage.rooms} rooms, {pg.usage.beds} beds</div>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Start from plan</Label>
                <select className={selectClass} value={form.planId} onChange={(e) => pickPlan(e.target.value)}>
                  <option value="">Custom (this PG only)</option>
                  {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {money(p.charges.total)}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Name shown to the owner</Label>
                <Input value={form.planName} maxLength={60} onChange={(e) => setForm({ ...form, planName: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Days</Label>
                <Input type="number" min={1} value={form.days} onChange={(e) => setForm({ ...form, days: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Starts</Label>
                <select className={selectClass} value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })}>
                  <option value="">Automatic</option>
                  <option value="now">Now (replaces current)</option>
                  <option value="after">After current ends</option>
                </select>
                <div className="text-[11px] text-muted-foreground">Automatic: the same plan starts after the current one, another plan starts now.</div>
              </div>
            </div>
            <LimitInputs form={form} setForm={setForm} />
            <div className="space-y-2 rounded-md border border-border p-3">
              <Label>Included</Label>
              <FeatureChecks all={features} value={form.features} onChange={(f) => setForm({ ...form, features: f })} />
            </div>
            <div className="space-y-1.5">
              <Label>Note (admin only)</Label>
              <Input value={form.note} maxLength={500} onChange={(e) => setForm({ ...form, note: e.target.value })} />
            </div>
            {tooSmall && (
              <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                {tooSmall}
                <label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={form.allowSmaller} onChange={(e) => setForm({ ...form, allowSmaller: e.target.checked })} /> Assign it anyway (nothing is removed; they just cannot add more)</label>
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => { setForm(null); setTooSmall(null); }}>Cancel</Button>
          <Button disabled={assign.isPending || !form?.pgId || !form?.planName || !form?.days} onClick={() => assign.mutate(form)}>Give plan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function PgSubscriptionsTab() {
  const qc = useQueryClient();
  const { data: plansData } = usePlansAdmin();
  const features: Feature[] = plansData?.features || [];
  const { data: pgs = [], isLoading } = useQuery({ queryKey: ["pg-plan-pgs"], queryFn: () => get("/pg-plans/admin/pgs") });
  const { data: subs = [] } = useQuery({ queryKey: ["pg-plan-subscriptions"], queryFn: () => get("/pg-plans/admin/subscriptions") });
  const [assigning, setAssigning] = useState<any | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [trial, setTrial] = useState<{ pg: any; date: string } | null>(null);
  const [filter, setFilter] = useState<string>("");

  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: any }) => apiClient.put(`/pg-plans/admin/subscriptions/${id}`, body),
    onSuccess: (_r, v) => { setEditing(null); toast.success(v.body.cancel ? "Plan stopped. The owner has been told." : "Saved"); },
    onError,
    onSettled: () => refreshAll(qc),
  });
  const saveTrial = useMutation({
    mutationFn: ({ pgId, date }: { pgId: string; date: string }) => apiClient.put(`/pg-plans/admin/pgs/${pgId}/trial`, { trialEndsAt: `${date}T23:59:59+05:30` }),
    onSuccess: () => { setTrial(null); toast.success("Trial changed"); },
    onError,
    onSettled: () => refreshAll(qc),
  });

  const rows = useMemo(() => (pgs as any[]).filter((p) => !filter || p.access.state === filter), [pgs, filter]);
  const subsOf = (pgId: string) => (subs as any[]).filter((s) => s.pgId === pgId);

  if (isLoading) return <TableSkeleton label="Loading PGs" />;
  const counts = (state: string) => (pgs as any[]).filter((p) => p.access.state === state).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[["", `All (${pgs.length})`], ["plan", `On a plan (${counts("plan")})`], ["trial", `Free trial (${counts("trial")})`], ["expired", `Ended (${counts("expired")})`]].map(([v, label]) => (
            <Button key={v || "all"} size="sm" variant={filter === v ? "default" : "outline"} onClick={() => setFilter(v)}>{label}</Button>
          ))}
        </div>
        <Button size="sm" onClick={() => setAssigning(assignFormFor())}><Plus className="h-4 w-4 mr-1.5" />Give a plan</Button>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No approved PG here yet.</div>
      ) : (
        <div className="grid gap-3">
          {rows.map((pg: any) => (
            <div key={pg.id} className="rounded-lg border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold">{pg.name}</span>
                    {pg.approvalStatus === "revoked" ? <Badge variant="outline">PG Management switched off</Badge> : <AccessBadge access={pg.access} />}
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">{pg.address}</div>
                  <div className="text-xs mt-1 flex items-center gap-3">
                    <span>Owner: {pg.owner?.name || "—"}</span>
                    {pg.owner?.phone && <a className="inline-flex items-center gap-1 text-primary" href={`tel:${pg.owner.phone}`}><Phone className="h-3 w-3" />{pg.owner.phone}</a>}
                  </div>
                </div>
                <div className="text-xs text-right text-muted-foreground space-y-0.5">
                  <div>Uses {pg.usage.tenants} tenants · {pg.usage.rooms} rooms · {pg.usage.beds} beds</div>
                  {pg.access.state !== "free" && <div>Allowed: {limitText(pg.access.limits)}</div>}
                  {pg.access.endsAt && <div>{pg.access.state === "expired" ? "Ended" : "Till"} {dateText(pg.access.endsAt)}</div>}
                  {pg.access.next && <div>Next: {pg.access.next.planName} from {dateText(pg.access.next.startsAt)}</div>}
                  <div>Trial {pg.trialEndsAt ? `till ${dateText(pg.trialEndsAt)}` : "not started"}</div>
                </div>
              </div>
              {pg.access.state === "plan" && <div className="mt-1 text-xs text-muted-foreground">{offText(pg.access.features, features)}</div>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setAssigning(assignFormFor(pg.id))}><Plus className="h-3.5 w-3.5 mr-1" />Give a plan</Button>
                <Button size="sm" variant="outline" onClick={() => setTrial({ pg, date: (pg.trialEndsAt ? new Date(pg.trialEndsAt) : new Date()).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) })}><CalendarClock className="h-3.5 w-3.5 mr-1" />Free trial</Button>
              </div>

              {subsOf(pg.id).length > 0 && (
                <table className="w-full text-xs mt-3 border-t border-border">
                  <thead>
                    <tr className="text-muted-foreground">
                      <th className="text-left font-medium py-1.5">Plan</th>
                      <th className="text-left font-medium py-1.5">Period</th>
                      <th className="text-left font-medium py-1.5">Limits</th>
                      <th className="text-right font-medium py-1.5">Paid</th>
                      <th className="text-left font-medium py-1.5 pl-3">Status</th>
                      <th className="w-24" />
                    </tr>
                  </thead>
                  <tbody>
                    {subsOf(pg.id).map((s: any) => (
                      <tr key={s.id} className="border-t border-border/60">
                        <td className="py-1.5">{s.planName} <span className="text-muted-foreground">({s.source === "online" ? "paid in app" : "given by admin"})</span></td>
                        <td className="py-1.5">{dateText(s.startsAt)} – {dateText(s.endsAt)} <span className="text-muted-foreground">({s.days}d)</span></td>
                        <td className="py-1.5">{limitText(s)}</td>
                        <td className="py-1.5 text-right">{s.amountPaid > 0 ? money(s.amountPaid) : "Free"}</td>
                        <td className="py-1.5 pl-3">
                          <Badge variant="outline" className={s.status === "Active" ? "bg-green-50 text-green-800" : s.status === "Upcoming" ? "bg-blue-50 text-blue-800" : ""}>{s.status}</Badge>
                        </td>
                        <td className="py-1.5">
                          <div className="flex justify-end gap-1">
                            {!s.cancelledAt && <button className={iconButton} title="Edit" onClick={() => setEditing({ ...s, endsDate: new Date(s.endsAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }), maxTenants: limitValue(s.maxTenants), maxRooms: limitValue(s.maxRooms), maxBeds: limitValue(s.maxBeds), note: s.note || "" })}><Pencil className="h-3.5 w-3.5" /></button>}
                            {!s.cancelledAt && s.status !== "Ended" && <button className={dangerButton} title="Stop now" onClick={() => { if (confirm(`Stop ${s.planName} for ${pg.name} now? The PG goes back to its trial if any is left, otherwise read-only. Nothing is deleted.`)) update.mutate({ id: s.id, body: { cancel: true } }); }}><Ban className="h-3.5 w-3.5" /></button>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
        </div>
      )}

      <AssignDialog form={assigning} setForm={setAssigning} />

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-lg max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit {editing?.planName}</DialogTitle>
            <DialogDescription>Changes apply to this PG only. The owner is told when the end date changes.</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="grid gap-3 py-1">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Name</Label>
                  <Input value={editing.planName} maxLength={60} onChange={(e) => setEditing({ ...editing, planName: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Ends on</Label>
                  <Input type="date" value={editing.endsDate} onChange={(e) => setEditing({ ...editing, endsDate: e.target.value })} />
                </div>
              </div>
              <LimitInputs form={editing} setForm={setEditing} />
              <div className="space-y-2 rounded-md border border-border p-3">
                <Label>Included</Label>
                <FeatureChecks all={features} value={editing.features} onChange={(f) => setEditing({ ...editing, features: f })} />
              </div>
              <div className="space-y-1.5">
                <Label>Note (admin only)</Label>
                <Input value={editing.note} maxLength={500} onChange={(e) => setEditing({ ...editing, note: e.target.value })} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button disabled={update.isPending} onClick={() => {
              const sameEnd = new Date(editing.endsAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) === editing.endsDate;
              update.mutate({
                id: editing.id,
                body: {
                  planName: editing.planName, maxTenants: editing.maxTenants, maxRooms: editing.maxRooms, maxBeds: editing.maxBeds,
                  features: editing.features, note: editing.note, ...(sameEnd ? {} : { endsAt: `${editing.endsDate}T23:59:59+05:30` }),
                },
              });
            }}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!trial} onOpenChange={(open) => !open && setTrial(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Free trial for {trial?.pg.name}</DialogTitle>
            <DialogDescription>The last day of the trial. A past date ends it now. The owner is told when it is extended.</DialogDescription>
          </DialogHeader>
          {trial && <Input type="date" value={trial.date} onChange={(e) => setTrial({ ...trial, date: e.target.value })} />}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTrial(null)}>Cancel</Button>
            <Button disabled={!trial?.date || saveTrial.isPending} onClick={() => trial && saveTrial.mutate({ pgId: trial.pg.id, date: trial.date })}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export function PgPlanSettingsTab() {
  const qc = useQueryClient();
  const { data, isLoading } = usePlansAdmin();
  const [form, setForm] = useState<any | null>(null);
  const s = form ?? (data?.settings ? {
    required: data.settings.required,
    trialDays: String(data.settings.trialDays),
    maxTenants: limitValue(data.settings.trialMaxTenants),
    maxRooms: limitValue(data.settings.trialMaxRooms),
    maxBeds: limitValue(data.settings.trialMaxBeds),
    reminderDays: String(data.settings.reminderDays),
  } : null);
  const save = useMutation({
    mutationFn: (f: any) => apiClient.put("/pg-plans/admin/settings", {
      required: f.required, trialDays: Number(f.trialDays), trialMaxTenants: f.maxTenants, trialMaxRooms: f.maxRooms, trialMaxBeds: f.maxBeds, reminderDays: Number(f.reminderDays),
    }),
    onSuccess: () => { setForm(null); toast.success("Settings saved"); },
    onError,
    onSettled: () => refreshAll(qc),
  });
  if (isLoading || !s) return <TableSkeleton label="Loading settings" />;
  const set = (patch: any) => setForm({ ...s, ...patch });

  return (
    <div className="max-w-xl space-y-5">
      <div className="rounded-lg border border-border bg-card p-4 space-y-2">
        <label className="flex items-center justify-between gap-4">
          <div>
            <div className="font-medium text-sm">PGs need a plan</div>
            <div className="text-xs text-muted-foreground">Off: every approved PG has all of PG Management with no limits, and no trial or plan is checked.</div>
          </div>
          <Switch checked={s.required} onCheckedChange={(v) => set({ required: v })} />
        </label>
      </div>
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <div>
          <div className="font-medium text-sm">Free trial</div>
          <div className="text-xs text-muted-foreground">The owner starts it from the app (or it starts when you switch a PG on). Everything is included; limits below are optional. Change one PG's trial from PG Subscriptions.</div>
        </div>
        <div className="space-y-1.5 max-w-[160px]">
          <Label>Trial days</Label>
          <Input type="number" min={0} value={s.trialDays} onChange={(e) => set({ trialDays: e.target.value })} />
        </div>
        <LimitInputs form={s} setForm={(f) => setForm(f)} />
      </div>
      <div className="rounded-lg border border-border bg-card p-4 space-y-3">
        <div>
          <div className="font-medium text-sm">Reminder</div>
          <div className="text-xs text-muted-foreground">The owner is notified once, this many days before their plan or trial ends. 0: no reminder.</div>
        </div>
        <div className="space-y-1.5 max-w-[160px]">
          <Label>Days before</Label>
          <Input type="number" min={0} value={s.reminderDays} onChange={(e) => set({ reminderDays: e.target.value })} />
        </div>
      </div>
      <div className="rounded-lg border border-border bg-muted/40 p-4 text-xs text-muted-foreground space-y-1">
        <div className="font-medium text-foreground text-sm">Switching on, and when a plan or trial ends</div>
        <div>The owner switches PG Management on themselves from the app: by starting the free trial (once per PG) or paying for a plan. Payment is only in the app.</div>
        <div>The PG becomes read-only: the owner and tenants still see everything, but nothing can be added or changed until it is renewed. Nothing is ever deleted.</div>
      </div>
      <Button disabled={!form || save.isPending} onClick={() => save.mutate(s)}>Save settings</Button>
    </div>
  );
}
