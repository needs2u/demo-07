import { useEffect, useState } from "react";
import { TableSkeleton } from "@/components/admin/Loading";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, CalendarClock, Ban, FileSpreadsheet, AlertTriangle, IndianRupee } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/lib/api";
import { DataTable, Column } from "@/components/admin/DataTable";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

// B2B packages (backend: routes/b2bPlans.ts): the plans and what each
// includes, the Top positions, the businesses on them, and how they are
// doing. They are set from the packages Excel and changed here. Owners see
// them on the customer app's Subscriptions page and send a request; admin takes
// the payment outside the app, assigns the package and records the payment here.

type FeatureInfo = { key: string; label: string; limitLabel: string | null; limitHint: string | null; doesSomething: boolean };
type FeatureValue = { enabled: boolean; limit: number | null };
type Plan = {
  id: string; kind: string; rank: number | null; name: string; description?: string | null; targetCustomer?: string | null;
  price: number; platformFee: number; gstPercent: number; durationDays: number; bonusDays: number; validityDays: number;
  charges: { listingPrice: number; platformFee: number; taxable: number; gstAmount: number; total: number };
  color: string; sortOrder: number; isFree: boolean; active: boolean; features: Record<string, FeatureValue>;
  activeSubscribers?: number; purchases?: number; revenue?: number;
};

export const money = (v: unknown) => `₹${(Number(v) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
export const durationText = (days: number) =>
  days % 365 === 0 ? `${days / 365} year${days === 365 ? "" : "s"}`
  : days % 30 === 0 ? `${days / 30} month${days === 30 ? "" : "s"}`
  : `${days} days`;
const lengthText = (p: { durationDays: number; bonusDays: number }) =>
  p.bonusDays > 0 ? `${p.durationDays} days + ${p.bonusDays} free` : `${p.durationDays} days`;
export const dateText = (v: unknown) => (v ? new Date(String(v)).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const dayLabel = (day: string) => new Date(`${day}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
export const onError = (e: any) => toast.error(e?.response?.data?.message || "Something went wrong");
export const selectClass = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
// The same list as the backend's lib/manualPayment.ts.
export const PAYMENT_METHODS = ["Cash", "UPI", "Bank transfer", "Cheque", "Other"];
export const todayInIndia = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
export const paidAtFrom = (day: string) => (day ? `${day}T12:00:00+05:30` : undefined);
export const amountFrom = (value: string) => (value === "" || value == null ? undefined : Number(value));
const tooltipStyle = { background: "var(--color-popover)", border: "1px solid var(--color-border)", borderRadius: 6, fontSize: 12 };
const axis = { fontSize: 11, fill: "var(--color-muted-foreground)" };
export const iconButton = "h-7 w-7 rounded hover:bg-accent inline-flex items-center justify-center text-muted-foreground hover:text-foreground";
export const dangerButton = "h-7 w-7 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive";

// Paid visibility makes no sense for a business without a package.
const NOT_FOR_NO_PACKAGE = new Set(["enhancedVisibility", "priorityListing", "featuredListing", "premiumPromotion", "prioritySupport"]);

const planPayload = (plan: Plan) => ({
  kind: plan.kind, rank: plan.rank, name: plan.name, description: plan.description, targetCustomer: plan.targetCustomer,
  price: plan.price, platformFee: plan.platformFee, gstPercent: plan.gstPercent, durationDays: plan.durationDays, bonusDays: plan.bonusDays,
  color: plan.color, sortOrder: plan.sortOrder, active: plan.active, features: plan.features,
});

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

// ---------------------------------------------------------------------------
// Import from Excel
// ---------------------------------------------------------------------------

function ImportDialog({ open, onClose, onApplied }: { open: boolean; onClose: () => void; onApplied: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any | null>(null);

  const reset = () => { setFile(null); setPreview(null); };
  const check = useMutation({
    mutationFn: (chosen: File) => api.importB2BPackages(chosen, false),
    onSuccess: (result: any) => setPreview(result.preview),
    onError: (e: any) => { setPreview(null); onError(e); },
  });
  const apply = useMutation({
    mutationFn: () => api.importB2BPackages(file!, true),
    onSuccess: (result: any) => {
      const s = result.summary;
      toast.success(`Set ${s.plans} plans, ${s.topPackages} Top packages and ${s.features} features from the file. They show in the app now.`);
      reset();
      onApplied();
      onClose();
    },
    onError,
  });

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) { reset(); onClose(); } }}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import packages from Excel</DialogTitle>
          <DialogDescription>
            Choose the packages file. You will see what it sets before anything changes. Tables are found by their headings: Package, Duration, Listing Price and Platform Fee for prices; Feature for benefits; Target Customer and Positioning for descriptions.
          </DialogDescription>
        </DialogHeader>
        <Input
          type="file"
          accept=".xlsx"
          onChange={(e) => {
            const chosen = e.target.files?.[0] || null;
            setFile(chosen);
            setPreview(null);
            if (chosen) check.mutate(chosen);
          }}
        />
        {check.isPending && <div className="text-sm text-muted-foreground">Reading the file...</div>}
        {preview && (
          <div className="space-y-4 text-sm">
            {preview.errors.length > 0 && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 space-y-1">
                <div className="font-medium text-destructive">This file cannot be applied</div>
                {preview.errors.map((m: string) => <div key={m} className="text-xs">{m}</div>)}
              </div>
            )}
            {preview.removedFeatures?.length > 0 && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs">
                <div className="font-medium text-destructive mb-1">These features are not in this file</div>
                {preview.removedFeatures.join(" · ")}
                <div className="mt-1">Applying takes them off every plan, and they stop working for businesses already paying for them. Add their rows to the file to keep them.</div>
              </div>
            )}
            {preview.warnings.length > 0 && (
              <div className="rounded-md border border-warning/40 bg-warning/10 p-3 space-y-1">
                {preview.warnings.map((m: string) => (
                  <div key={m} className="text-xs flex gap-1.5"><AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-px" />{m}</div>
                ))}
              </div>
            )}
            <div>
              <div className="font-medium mb-1.5">Plans (GST {preview.gstPercent}%)</div>
              <table className="w-full text-xs">
                <thead><tr className="text-muted-foreground"><th className="text-left font-medium pb-1">Plan</th><th className="text-left font-medium pb-1">Length</th><th className="text-right font-medium pb-1">Listing + fee</th><th className="text-right font-medium pb-1">Customer pays</th><th className="text-right font-medium pb-1"></th></tr></thead>
                <tbody>
                  {preview.plans.map((p: any) => (
                    <tr key={p.name} className="border-t border-border">
                      <td className="py-1.5 font-medium">{p.name}</td>
                      <td className="py-1.5">{lengthText(p)}</td>
                      <td className="py-1.5 text-right">{money(p.price)} + {money(p.platformFee)}</td>
                      <td className="py-1.5 text-right font-medium">{money(p.total)}</td>
                      <td className="py-1.5 text-right text-muted-foreground">{p.change === "new" ? "New" : "Update"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <span className="font-medium">Top positions: </span>
              {preview.topPackages.count} packages, {preview.topPackages.positions} positions at {preview.topPackages.durations.map(durationText).join(", ")}.
            </div>
            <div>
              <div className="font-medium mb-1">{preview.features.length} features</div>
              <div className="text-xs text-muted-foreground">{preview.features.map((f: any) => f.label).join(" · ")}</div>
            </div>
            {preview.removed.length > 0 && (
              <div>
                <span className="font-medium">No longer in the file: </span>
                {preview.removed.join(", ")}. These leave the app; businesses on them keep them until their time ends.
              </div>
            )}
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => { reset(); onClose(); }}>Cancel</Button>
          <Button onClick={() => apply.mutate()} disabled={!preview || preview.errors.length > 0 || apply.isPending}>
            {apply.isPending ? "Applying..." : "Apply and show in the app"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------

export function B2BPlansTab() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["b2b-plans"], queryFn: api.getB2BPlans });
  const plans: Plan[] = data?.plans || [];
  const topPackages: Plan[] = data?.topPackages || [];
  const featureList: FeatureInfo[] = data?.features || [];
  // Ticks, limits and "On sale" changed in the table, saved together.
  const [drafts, setDrafts] = useState<Record<string, Plan>>({});
  // The package form: a package's values, or a new one's.
  const [editing, setEditing] = useState<any | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  // Adding a feature ({ label }) or renaming one ({ key, label }).
  const [featureForm, setFeatureForm] = useState<{ key?: string; label: string } | null>(null);

  const shown = plans.map((p) => drafts[p.id] || p);
  const dirtyIds = Object.keys(drafts).filter((id) => plans.some((p) => p.id === id));
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["b2b-plans"] });
    queryClient.invalidateQueries({ queryKey: ["b2b-plans-overview"] });
  };

  const change = (plan: Plan, update: Partial<Plan>) => setDrafts((d) => ({ ...d, [plan.id]: { ...(d[plan.id] || plan), ...update } }));
  const setFeature = (plan: Plan, key: string, value: Partial<FeatureValue>) =>
    change(plan, { features: { ...plan.features, [key]: { ...(plan.features[key] || { enabled: false, limit: null }), ...value } } });

  const saveAll = useMutation({
    mutationFn: async () => {
      for (const id of dirtyIds) await api.updateB2BPlan(id, planPayload(drafts[id]));
    },
    onSuccess: () => { setDrafts({}); toast.success("Plans saved. Businesses on them get the changes at once."); },
    onError,
    onSettled: refresh,
  });

  const saveForm = useMutation({
    mutationFn: (form: any) => {
      const values = {
        kind: form.kind,
        rank: form.kind === "top" ? Number(form.rank) : null,
        name: form.name,
        description: form.description,
        targetCustomer: form.targetCustomer,
        price: Number(form.price),
        platformFee: Number(form.platformFee) || 0,
        gstPercent: Number(form.gstPercent) || 0,
        durationDays: Number(form.durationDays),
        bonusDays: Number(form.bonusDays) || 0,
        color: form.color,
        sortOrder: Number(form.sortOrder) || 0,
        active: form.active,
      };
      if (!form.id) return api.createB2BPlan({ ...values, features: {} });
      const current = [...shown, ...topPackages].find((p) => p.id === form.id)!;
      return api.updateB2BPlan(form.id, planPayload({ ...current, ...values }));
    },
    onSuccess: (_result, form) => {
      if (form.id) setDrafts(({ [form.id]: _saved, ...rest }) => rest);
      setEditing(null);
      toast.success(form.id ? "Package saved" : form.kind === "top" ? "Top package created" : "Plan created. Tick what it includes below, then save.");
    },
    onError,
    onSettled: refresh,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteB2BPlan(id),
    onSuccess: (result: any) => toast.success(result?.archived ? "Hidden from the app. Businesses on it keep it until their time ends." : "Package deleted"),
    onError,
    onSettled: refresh,
  });

  const featureMutation = useMutation({
    mutationFn: (form: { key?: string; label: string }) => (form.key ? api.renameB2BFeature(form.key, form.label) : api.addB2BFeature(form.label)),
    onSuccess: () => { setFeatureForm(null); toast.success("Feature saved"); },
    onError,
    onSettled: refresh,
  });
  const deleteFeature = useMutation({
    mutationFn: (key: string) => api.deleteB2BFeature(key),
    onSuccess: () => toast.success("Feature removed from every plan"),
    onError,
    onSettled: refresh,
  });

  const gstDefault = shown.find((p) => !p.isFree)?.gstPercent ?? 18;
  const openForm = (plan?: Plan, kind: "plan" | "top" = "plan") => setEditing(plan
    ? {
        id: plan.id, kind: plan.kind, rank: String(plan.rank ?? ""), isFree: plan.isFree, name: plan.name, description: plan.description || "", targetCustomer: plan.targetCustomer || "",
        price: String(plan.price), platformFee: String(plan.platformFee), gstPercent: String(plan.gstPercent), durationDays: String(plan.durationDays), bonusDays: String(plan.bonusDays),
        color: plan.color, sortOrder: String(plan.sortOrder), active: plan.active,
      }
    : {
        kind, rank: "", name: kind === "top" ? "Top" : "", description: "", targetCustomer: "", price: "", platformFee: "0", gstPercent: String(gstDefault),
        durationDays: "30", bonusDays: "0", color: "#1D4ED8", sortOrder: String(plans.length), active: false,
      });

  const limitInput = (raw: string): number | null => {
    const n = Math.floor(Number(raw));
    return raw !== "" && Number.isFinite(n) && n >= 1 ? n : null;
  };

  const formTotal = editing && !editing.isFree
    ? ((Number(editing.price) || 0) + (Number(editing.platformFee) || 0)) * (1 + (Number(editing.gstPercent) || 0) / 100)
    : 0;

  // Top packages: a row per position, a column per length.
  const topLengths = [...new Set(topPackages.map((p) => p.durationDays))].sort((a, b) => a - b);
  const topRanks = [...new Set(topPackages.map((p) => p.rank || 0))].sort((a, b) => a - b);

  if (isLoading) return <TableSkeleton label="Loading plans" />;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm text-muted-foreground max-w-3xl">
          A business needs a package for buyers to see it, unless it is a free listing: every business listed before packages is one, and so is anything an agent posts (change it on the business). Tick what each plan includes and set its limits; a blank limit means no limit.
          <b> No package</b> is what a business without one gets: tick Listing there to bring free listing back. Changes apply to businesses already on a plan as soon as you save.
        </p>
        <div className="flex items-center gap-2 shrink-0">
          <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}><FileSpreadsheet className="h-4 w-4 mr-1.5" />Import from Excel</Button>
          <Button size="sm" variant="outline" onClick={() => setFeatureForm({ label: "" })}><Plus className="h-4 w-4 mr-1.5" />Feature</Button>
          <Button size="sm" onClick={() => openForm()}><Plus className="h-4 w-4 mr-1.5" />New plan</Button>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border align-top">
              <th className="text-left p-3 font-medium text-muted-foreground min-w-[200px]">Feature</th>
              {shown.map((plan) => (
                <th key={plan.id} className="text-left p-3 font-normal min-w-[160px]">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ background: plan.color }} />
                    <span className="font-semibold">{plan.name}</span>
                  </div>
                  {plan.isFree ? (
                    <div className="text-xs text-muted-foreground mt-0.5">Businesses without a package</div>
                  ) : (
                    <div className="text-xs text-muted-foreground mt-0.5 space-y-0.5">
                      <div>{money(plan.price)} + {money(plan.platformFee)} fee + {plan.gstPercent}% GST</div>
                      <div className="font-medium text-foreground">{money(plan.charges.total)} · {lengthText(plan)}</div>
                    </div>
                  )}
                  <div className="flex items-center gap-1 mt-2">
                    {!plan.isFree && (
                      <label className="flex items-center gap-1.5 text-xs mr-1" title="Shown on the app's Subscriptions page, for owners to request">
                        <Switch checked={plan.active} onCheckedChange={(v) => change(plan, { active: v })} />
                        In app
                      </label>
                    )}
                    <button onClick={() => openForm(plan)} className={iconButton} title="Edit name and price"><Pencil className="h-3.5 w-3.5" /></button>
                    {!plan.isFree && (
                      <button
                        onClick={() => { if (confirm(`Delete the ${plan.name} plan? If any business has had it, it is hidden instead, and businesses on it keep it until their time ends.`)) deleteMutation.mutate(plan.id); }}
                        className={dangerButton}
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {featureList.map((feature) => (
              <tr key={feature.key} className="border-b border-border align-top group">
                <td className="p-3">
                  <div className="flex items-start gap-1">
                    <div className="flex-1">
                      <div className="font-medium">{feature.label}</div>
                      {feature.limitLabel && <div className="text-xs text-muted-foreground mt-0.5">{feature.limitLabel}: {feature.limitHint}</div>}
                      {!feature.doesSomething && <div className="text-xs text-warning-foreground/90 mt-0.5">Shown on the package only: the app does nothing for it.</div>}
                    </div>
                    <button onClick={() => setFeatureForm({ key: feature.key, label: feature.label })} className={iconButton} title="Rename"><Pencil className="h-3 w-3" /></button>
                    <button
                      onClick={() => { if (confirm(`Remove "${feature.label}" from every plan? It stops working as well as showing.`)) deleteFeature.mutate(feature.key); }}
                      className={dangerButton}
                      title="Remove"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </td>
                {shown.map((plan) => {
                  const value = plan.features[feature.key] || { enabled: false, limit: null };
                  const blocked = plan.isFree && NOT_FOR_NO_PACKAGE.has(feature.key);
                  return (
                    <td key={plan.id} className="p-3">
                      <label className={`flex items-center gap-2 ${blocked ? "opacity-50" : "cursor-pointer"}`} title={blocked ? "Only for businesses with a package" : undefined}>
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={value.enabled && !blocked}
                          disabled={blocked}
                          onChange={(e) => setFeature(plan, feature.key, { enabled: e.target.checked })}
                        />
                        <span className={value.enabled && !blocked ? "" : "text-muted-foreground"}>{value.enabled && !blocked ? "Included" : "Not included"}</span>
                      </label>
                      {feature.limitLabel && (
                        <Input
                          type="number"
                          min={1}
                          className="h-8 mt-2 w-28"
                          disabled={!value.enabled || blocked}
                          placeholder={feature.key === "analytics" ? "365" : "No limit"}
                          value={value.limit ?? ""}
                          onChange={(e) => setFeature(plan, feature.key, { limit: limitInput(e.target.value) })}
                          aria-label={`${plan.name}: ${feature.limitLabel}`}
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="bg-muted/30 align-top">
              <td className="p-3 text-xs text-muted-foreground">Businesses on it now · assigned so far · money received</td>
              {shown.map((plan) => (
                <td key={plan.id} className="p-3 text-xs">
                  {plan.isFree ? "—" : `${plan.activeSubscribers || 0} now · ${plan.purchases || 0} assigned · ${money(plan.revenue)}`}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {dirtyIds.length > 0 && (
        <div className="flex items-center justify-end gap-2">
          <span className="text-xs text-muted-foreground">Unsaved changes to {dirtyIds.length} plan{dirtyIds.length === 1 ? "" : "s"}</span>
          <Button variant="ghost" size="sm" onClick={() => setDrafts({})} disabled={saveAll.isPending}>Discard</Button>
          <Button size="sm" onClick={() => saveAll.mutate()} disabled={saveAll.isPending}>{saveAll.isPending ? "Saving..." : "Save changes"}</Button>
        </div>
      )}

      <Card title="Top positions" sub="A fixed place at the top of a category's results. One business per position in each category. What the customer pays, with GST. Click a price to change it.">
        <div className="flex justify-end mb-2">
          <Button size="sm" variant="outline" onClick={() => openForm(undefined, "top")}><Plus className="h-4 w-4 mr-1.5" />New Top package</Button>
        </div>
        {topPackages.length === 0 ? (
          <div className="text-sm text-muted-foreground">No Top packages. Import the packages Excel to set them.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-muted-foreground">
                  <th className="text-left font-medium pb-2 pr-4">Position</th>
                  {topLengths.map((d) => <th key={d} className="text-right font-medium pb-2 pl-4">{durationText(d)}</th>)}
                </tr>
              </thead>
              <tbody>
                {topRanks.map((rank) => (
                  <tr key={rank} className="border-t border-border">
                    <td className="py-1.5 pr-4 font-medium">Top{rank}</td>
                    {topLengths.map((d) => {
                      const p = topPackages.find((row) => row.rank === rank && row.durationDays === d);
                      return (
                        <td key={d} className="py-1.5 pl-4 text-right">
                          {p ? (
                            <button onClick={() => openForm(p)} className={`hover:underline ${p.active ? "" : "text-muted-foreground line-through"}`} title={`${money(p.price)} + ${money(p.platformFee)} fee + ${p.gstPercent}% GST${p.activeSubscribers ? ` · ${p.activeSubscribers} running` : ""}`}>
                              {money(p.charges.total)}
                            </button>
                          ) : "—"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} onApplied={() => { setDrafts({}); refresh(); }} />

      <Dialog open={!!featureForm} onOpenChange={(open) => !open && setFeatureForm(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{featureForm?.key ? "Rename feature" : "New feature"}</DialogTitle>
            <DialogDescription>
              {featureForm?.key ? "What it does in the app stays the same." : "Shown on the packages you tick it for. The app only acts on features it knows, such as Priority Listing."}
            </DialogDescription>
          </DialogHeader>
          {featureForm && <Input value={featureForm.label} maxLength={80} onChange={(e) => setFeatureForm({ ...featureForm, label: e.target.value })} placeholder="e.g. Free banner design" />}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setFeatureForm(null)}>Cancel</Button>
            <Button onClick={() => featureMutation.mutate(featureForm!)} disabled={!featureForm?.label.trim() || featureMutation.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? `Edit ${editing.name || "package"}` : editing?.kind === "top" ? "New Top package" : "New plan"}</DialogTitle>
            <DialogDescription>
              {editing?.kind === "top" ? "A position in the business's category, one holder at a time." : editing?.id ? "What the plan includes is set in the table." : "Starts with nothing ticked. Set what it includes in the table after creating it."}
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="grid gap-3 py-1">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Name</Label>
                  <Input value={editing.name} maxLength={40} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder={editing.kind === "top" ? "e.g. Top1" : "e.g. Gold"} />
                </div>
                {editing.kind === "top" ? (
                  <div className="space-y-1.5">
                    <Label>Position</Label>
                    <Input type="number" min={1} value={editing.rank} onChange={(e) => setEditing({ ...editing, rank: e.target.value })} placeholder="1 is first" />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label>For</Label>
                    <Input value={editing.targetCustomer} maxLength={200} onChange={(e) => setEditing({ ...editing, targetCustomer: e.target.value })} placeholder="e.g. Growing businesses" />
                  </div>
                )}
              </div>
              {editing.kind !== "top" && (
                <div className="space-y-1.5">
                  <Label>Short description</Label>
                  <Input value={editing.description} maxLength={500} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="Shown under the name in the app" />
                </div>
              )}
              {!editing.isFree && (
                <>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <Label>Listing price (₹)</Label>
                      <Input type="number" min={1} value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Platform fee (₹)</Label>
                      <Input type="number" min={0} value={editing.platformFee} onChange={(e) => setEditing({ ...editing, platformFee: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>GST (%)</Label>
                      <Input type="number" min={0} value={editing.gstPercent} onChange={(e) => setEditing({ ...editing, gstPercent: e.target.value })} />
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground -mt-1">The customer pays <b>{money(formTotal)}</b>.</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Length (days)</Label>
                      <Input type="number" min={1} value={editing.durationDays} onChange={(e) => setEditing({ ...editing, durationDays: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Free bonus days</Label>
                      <Input type="number" min={0} value={editing.bonusDays} onChange={(e) => setEditing({ ...editing, bonusDays: e.target.value })} />
                    </div>
                  </div>
                </>
              )}
              {editing.kind !== "top" && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Colour</Label>
                    <Input type="color" className="h-9 p-1" value={editing.color} onChange={(e) => setEditing({ ...editing, color: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Order</Label>
                    <Input type="number" value={editing.sortOrder} onChange={(e) => setEditing({ ...editing, sortOrder: e.target.value })} />
                  </div>
                </div>
              )}
              {!editing.isFree && (
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={editing.active} onCheckedChange={(v) => setEditing({ ...editing, active: v })} />
                  Shown in the app
                </label>
              )}
            </div>
          )}
          <DialogFooter className="sm:justify-between">
            {editing?.id && editing.kind === "top" ? (
              <Button
                variant="ghost"
                className="text-destructive"
                onClick={() => { if (confirm(`Delete ${editing.name} for ${durationText(Number(editing.durationDays))}? If any business has had it, it is hidden instead.`)) { deleteMutation.mutate(editing.id); setEditing(null); } }}
              >
                Delete
              </Button>
            ) : <span />}
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              <Button onClick={() => saveForm.mutate(editing)} disabled={!editing?.name?.trim() || saveForm.isPending}>
                {editing?.id ? "Save" : "Create"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Subscriptions
// ---------------------------------------------------------------------------

// Puts a business on a package and records the payment taken outside the app.
const BLANK_GIVE = { businessId: "", planId: "", requestId: "", days: "", amountDue: "", amountPaid: "", paymentMethod: "", paymentReference: "", paidDate: "", note: "" };

function GivePackageDialog({ start, onClose }: { start: any | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data: planData } = useQuery({ queryKey: ["b2b-plans"], queryFn: api.getB2BPlans });
  const { data: businesses = [] } = useQuery({ queryKey: ["b2b"], queryFn: api.getB2BBusinesses });
  const [form, setForm] = useState<any>(BLANK_GIVE);
  useEffect(() => {
    if (start) setForm({ ...BLANK_GIVE, paidDate: todayInIndia(), ...start });
  }, [start]);

  const paidPlans: Plan[] = (planData?.plans || []).filter((p: Plan) => !p.isFree);
  const topPackages: Plan[] = planData?.topPackages || [];
  const chosenPlan = [...paidPlans, ...topPackages].find((p) => p.id === form.planId);
  const listed = (businesses as any[]).filter((b) => !b.archivedAt).sort((a, b) => String(a.name).localeCompare(String(b.name)));

  const give = useMutation({
    mutationFn: () => api.giveB2BPlan({
      businessId: form.businessId,
      planId: form.planId,
      requestId: form.requestId || undefined,
      days: Number(form.days) || undefined,
      amountDue: amountFrom(form.amountDue),
      amountPaid: amountFrom(form.amountPaid),
      paymentMethod: form.paymentMethod || undefined,
      paymentReference: form.paymentReference || undefined,
      paidAt: Number(form.amountPaid) > 0 ? paidAtFrom(form.paidDate) : undefined,
      note: form.note || undefined,
    }),
    onSuccess: () => { onClose(); toast.success("Package assigned. The owner is told in the app."); },
    onError,
    onSettled: () => {
      for (const key of ["b2b-subscriptions", "b2b-plans", "b2b-plans-overview", "b2b-plan-requests"]) queryClient.invalidateQueries({ queryKey: [key] });
    },
  });

  return (
    <Dialog open={!!start} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Assign a package</DialogTitle>
          <DialogDescription>
            It starts now. If the business is already on this package, the days are added after it ends; a different package replaces the current one. A Top position must be free in the business's category. No money moves here: you are recording what was paid outside the app.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-1">
          <div className="space-y-1.5">
            <Label>Business</Label>
            <select className={selectClass} value={form.businessId} disabled={!!form.requestId} onChange={(e) => setForm({ ...form, businessId: e.target.value })}>
              <option value="">Choose a business</option>
              {listed.map((b) => <option key={b.id} value={b.id}>{b.name}{b.location ? ` — ${b.location}` : ""}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-[1fr_110px] gap-3">
            <div className="space-y-1.5">
              <Label>Package</Label>
              <select className={selectClass} value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })}>
                <option value="">Choose a package</option>
                <optgroup label="Plans">
                  {paidPlans.map((p) => <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (not in the app)"}</option>)}
                </optgroup>
                <optgroup label="Top positions">
                  {topPackages.map((p) => <option key={p.id} value={p.id}>{p.name} · {durationText(p.durationDays)}{p.active ? "" : " (not in the app)"}</option>)}
                </optgroup>
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Days</Label>
              <Input type="number" min={1} value={form.days} placeholder={chosenPlan ? String(chosenPlan.validityDays) : ""} onChange={(e) => setForm({ ...form, days: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Amount agreed (₹)</Label>
              <Input type="number" min={0} value={form.amountDue} placeholder={chosenPlan ? String(chosenPlan.charges.total) : ""} onChange={(e) => setForm({ ...form, amountDue: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Amount received (₹)</Label>
              <Input type="number" min={0} value={form.amountPaid} placeholder="0" onChange={(e) => setForm({ ...form, amountPaid: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Paid by</Label>
              <select className={selectClass} value={form.paymentMethod} onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                <option value="">Not paid yet</option>
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Payment date</Label>
              <Input type="date" value={form.paidDate} onChange={(e) => setForm({ ...form, paidDate: e.target.value })} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Reference</Label>
            <Input value={form.paymentReference} maxLength={100} onChange={(e) => setForm({ ...form, paymentReference: e.target.value })} placeholder="UPI or bank reference, receipt number" />
          </div>
          <div className="space-y-1.5">
            <Label>Note</Label>
            <Input value={form.note} maxLength={300} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={() => give.mutate()} disabled={!form.businessId || !form.planId || give.isPending}>Assign package</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Requests from owners
// ---------------------------------------------------------------------------

const REQUEST_LABEL: Record<string, string> = { Assigned: "Package assigned" };

export function B2BPlanRequestsTab() {
  const queryClient = useQueryClient();
  const { data: requests = [], isLoading } = useQuery({ queryKey: ["b2b-plan-requests"], queryFn: api.getB2BPlanRequests });
  const [assigning, setAssigning] = useState<any | null>(null);
  const [updating, setUpdating] = useState<any | null>(null);

  const update = useMutation({
    mutationFn: (form: any) => api.updateB2BPlanRequest(form.id, { status: form.status === "Assigned" ? undefined : form.status, adminNote: form.adminNote }),
    onSuccess: (_r, form) => { setUpdating(null); toast.success(form.status === "Declined" ? "Declined. The owner is told in the app." : "Request updated"); },
    onError,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["b2b-plan-requests"] }),
  });

  const isOpen = (r: any) => r.status === "New" || r.status === "Contacted";
  const rows = [...(requests as any[])].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)));

  const cols: Column<any>[] = [
    {
      key: "business", label: "Business",
      render: (r) => (
        <div>
          <div className="font-medium">{r.business?.name || "—"}</div>
          <div className="text-xs text-muted-foreground">{[r.business?.category, r.business?.location].filter(Boolean).join(" · ")}</div>
          {r.business && !r.business.isVerified && <div className="text-xs text-warning-foreground/90">Waiting for approval: buyers cannot see it yet</div>}
        </div>
      ),
    },
    {
      key: "planName", label: "Package",
      render: (r) => (
        <div>
          <div className="font-medium">{r.planName}</div>
          <div className="text-xs text-muted-foreground">{money(r.planTotal)} with GST</div>
        </div>
      ),
    },
    {
      key: "contactName", label: "Contact",
      render: (r) => (
        <div>
          <div>{r.contactName}</div>
          <div className="text-xs"><a className="hover:underline" href={`tel:${r.contactPhone}`}>{r.contactPhone}</a></div>
          {r.contactEmail && <div className="text-xs text-muted-foreground">{r.contactEmail}</div>}
        </div>
      ),
    },
    { key: "message", label: "Message", render: (r) => <div className="max-w-[220px] text-xs whitespace-pre-wrap">{r.message || "—"}</div> },
    { key: "createdAt", label: "Sent", render: (r) => dateText(r.createdAt) },
    {
      key: "status", label: "Status", status: true,
      render: (r) => (
        <div>
          <StatusBadge value={REQUEST_LABEL[r.status] || r.status} />
          {r.adminNote && <div className="text-xs text-muted-foreground mt-0.5 max-w-[180px]">{r.adminNote}</div>}
        </div>
      ),
    },
    {
      key: "actions", label: "Actions", className: "w-[130px]",
      render: (r) => (
        <div className="flex items-center gap-1 justify-end">
          {isOpen(r) && (
            <Button size="sm" onClick={() => setAssigning({ businessId: r.b2bBusinessId, planId: r.planId || "", requestId: r.id })}>Assign</Button>
          )}
          <button onClick={() => setUpdating({ id: r.id, status: r.status, adminNote: r.adminNote || "", name: r.business?.name, planName: r.planName })} className={iconButton} title="Update status or note"><Pencil className="h-3.5 w-3.5" /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground max-w-3xl">
        Owners send these from the customer app's Subscriptions page. Call them, take the payment outside the app, then assign the package and record what you received.
      </p>
      {isLoading ? (
        <TableSkeleton label="Loading requests" />
      ) : (
        <DataTable title="Plan Requests" columns={cols} rows={rows} />
      )}

      <GivePackageDialog start={assigning} onClose={() => setAssigning(null)} />

      <Dialog open={!!updating} onOpenChange={(open) => !open && setUpdating(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Update request</DialogTitle>
            <DialogDescription>{updating?.name}: {updating?.planName}. Declining tells the owner in the app; your note stays here.</DialogDescription>
          </DialogHeader>
          {updating && (
            <div className="grid gap-3 py-1">
              {updating.status !== "Assigned" && (
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <select className={selectClass} value={updating.status} onChange={(e) => setUpdating({ ...updating, status: e.target.value })}>
                    <option value="New">New</option>
                    <option value="Contacted">Contacted</option>
                    <option value="Declined">Declined</option>
                  </select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label>Note</Label>
                <Input value={updating.adminNote} maxLength={500} onChange={(e) => setUpdating({ ...updating, adminNote: e.target.value })} placeholder="e.g. Called, will pay on Friday" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setUpdating(null)}>Cancel</Button>
            <Button onClick={() => update.mutate(updating)} disabled={update.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Subscriptions, and the payments recorded on them
// ---------------------------------------------------------------------------

// The form for what has been paid outside the app, for any plan assigned by hand.
export const paymentFormFrom = (row: any, name?: string, planName?: string) => ({
  id: row.id,
  name,
  planName,
  amountDue: String(row.amountDue ?? row.amountPaid ?? ""),
  amountPaid: String(row.amountPaid ?? ""),
  paymentMethod: row.paymentMethod || "",
  paymentReference: row.paymentReference || "",
  paidDate: row.paidAt ? new Date(row.paidAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }) : todayInIndia(),
});
export const paymentFromForm = (form: any) => ({
  amountDue: amountFrom(form.amountDue),
  amountPaid: amountFrom(form.amountPaid),
  paymentMethod: form.paymentMethod,
  paymentReference: form.paymentReference,
  paidAt: Number(form.amountPaid) > 0 ? paidAtFrom(form.paidDate) : null,
});

export function RecordPaymentDialog({ paying, setPaying, onSave, saving }: { paying: any | null; setPaying: (form: any | null) => void; onSave: (form: any) => void; saving: boolean }) {
  return (
    <Dialog open={!!paying} onOpenChange={(open) => !open && setPaying(null)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record a payment</DialogTitle>
          <DialogDescription>{paying?.name}: {paying?.planName}. Enter the total received so far. No money moves here.</DialogDescription>
        </DialogHeader>
        {paying && (
          <div className="grid gap-3 py-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Amount agreed (₹)</Label>
                <Input type="number" min={0} value={paying.amountDue} onChange={(e) => setPaying({ ...paying, amountDue: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Total received (₹)</Label>
                <Input type="number" min={0} value={paying.amountPaid} onChange={(e) => setPaying({ ...paying, amountPaid: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Paid by</Label>
                <select className={selectClass} value={paying.paymentMethod} onChange={(e) => setPaying({ ...paying, paymentMethod: e.target.value })}>
                  <option value="">Not paid yet</option>
                  {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Payment date</Label>
                <Input type="date" value={paying.paidDate} onChange={(e) => setPaying({ ...paying, paidDate: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Reference</Label>
              <Input value={paying.paymentReference} maxLength={100} onChange={(e) => setPaying({ ...paying, paymentReference: e.target.value })} placeholder="UPI or bank reference, receipt number" />
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="ghost" onClick={() => setPaying(null)}>Cancel</Button>
          <Button onClick={() => onSave(paying)} disabled={saving}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function B2BSubscriptionsTab() {
  const queryClient = useQueryClient();
  const { data: subs = [], isLoading } = useQuery({ queryKey: ["b2b-subscriptions"], queryFn: api.getB2BSubscriptions });
  const [giving, setGiving] = useState<any | null>(null);
  const [changing, setChanging] = useState<any | null>(null);
  const [paying, setPaying] = useState<any | null>(null);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["b2b-subscriptions"] });
    queryClient.invalidateQueries({ queryKey: ["b2b-plans"] });
    queryClient.invalidateQueries({ queryKey: ["b2b-plans-overview"] });
  };

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { endsAt?: string; cancel?: boolean } }) => api.updateB2BSubscription(id, data),
    onSuccess: (_r, v) => { setChanging(null); toast.success(v.data.cancel ? "Subscription cancelled" : "End date changed"); },
    onError,
    onSettled: refresh,
  });
  const paymentMutation = useMutation({
    mutationFn: (form: any) => api.updateB2BSubscription(form.id, paymentFromForm(form)),
    onSuccess: () => { setPaying(null); toast.success("Payment recorded"); },
    onError,
    onSettled: refresh,
  });

  const openPayment = (r: any) => setPaying(paymentFormFrom(r, r.business?.name, r.plan?.name));

  const cols: Column<any>[] = [
    {
      key: "business", label: "Business",
      render: (r) => (
        <div>
          <div className="font-medium">{r.business?.name || "—"}</div>
          <div className="text-xs text-muted-foreground">{[r.business?.user?.name, r.business?.user?.phone].filter(Boolean).join(" · ") || "No owner account"}</div>
        </div>
      ),
    },
    {
      key: "plan", label: "Package",
      render: (r) => (
        <div>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: r.plan?.color }} />{r.plan?.name}
          </span>
          {r.categoryName && <div className="text-xs text-muted-foreground">in {r.categoryName}</div>}
        </div>
      ),
    },
    { key: "status", label: "Status", status: true, render: (r) => <StatusBadge value={r.status} /> },
    { key: "startsAt", label: "From", render: (r) => dateText(r.startsAt) },
    { key: "endsAt", label: "Until", render: (r) => dateText(r.cancelledAt || r.endsAt) },
    {
      key: "paymentStatus", label: "Payment",
      render: (r) => (
        <div>
          <StatusBadge value={r.paymentStatus} />
          <div className="text-xs mt-0.5">{money(r.amountPaid)}{r.amountDue != null ? ` of ${money(r.amountDue)}` : ""}</div>
          {(r.paymentMethod || r.paymentReference || r.paidAt) && (
            <div className="text-xs text-muted-foreground">{[r.paymentMethod, r.paymentReference, r.paidAt ? dateText(r.paidAt) : null].filter(Boolean).join(" · ")}</div>
          )}
        </div>
      ),
    },
    { key: "note", label: "Note", render: (r) => <span className="text-xs text-muted-foreground">{r.note || ""}</span> },
    {
      key: "actions", label: "Actions", className: "w-[120px]",
      render: (r) => (
        <div className="flex items-center gap-1 justify-end">
          <button onClick={() => openPayment(r)} className={iconButton} title="Record a payment"><IndianRupee className="h-3.5 w-3.5" /></button>
          {(r.status === "Active" || r.status === "Scheduled") && (
            <>
              <button onClick={() => setChanging({ id: r.id, name: r.business?.name, endsAt: new Date(r.endsAt).toISOString().slice(0, 10) })} className={iconButton} title="Change end date"><CalendarClock className="h-3.5 w-3.5" /></button>
              <button
                onClick={() => { if (confirm(`Cancel ${r.business?.name}'s ${r.plan?.name} package now? Nothing is refunded automatically, and without a package buyers can no longer see the business unless it is a free listing.`)) updateMutation.mutate({ id: r.id, data: { cancel: true } }); }}
                className={dangerButton}
                title="Cancel"
              >
                <Ban className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  const received = (subs as any[]).reduce((sum, s) => sum + (s.amountPaid || 0), 0);
  const toCollect = (subs as any[]).filter((s) => !s.cancelledAt).reduce((sum, s) => sum + Math.max(0, (s.amountDue ?? s.amountPaid ?? 0) - (s.amountPaid || 0)), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="text-sm text-muted-foreground max-w-2xl">
          <p>Every package assigned, and what has been paid for it outside the app. A business on two plans at once gets the higher one.</p>
          <p className="mt-1">Received <b className="text-foreground">{money(received)}</b> · Still to collect <b className="text-foreground">{money(toCollect)}</b></p>
        </div>
        <Button size="sm" onClick={() => setGiving({})}>
          <Plus className="h-4 w-4 mr-1.5" />Assign a package
        </Button>
      </div>

      {isLoading ? (
        <TableSkeleton label="Loading subscriptions" />
      ) : (
        <DataTable title="B2B Subscriptions" columns={cols} rows={subs} />
      )}

      <GivePackageDialog start={giving} onClose={() => setGiving(null)} />

      <RecordPaymentDialog paying={paying} setPaying={setPaying} onSave={(form) => paymentMutation.mutate(form)} saving={paymentMutation.isPending} />

      <Dialog open={!!changing} onOpenChange={(open) => !open && setChanging(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Change end date</DialogTitle>
            <DialogDescription>{changing?.name}: the package runs until the end of this day.</DialogDescription>
          </DialogHeader>
          {changing && (
            <Input type="date" value={changing.endsAt} onChange={(e) => setChanging({ ...changing, endsAt: e.target.value })} />
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setChanging(null)}>Cancel</Button>
            <Button
              onClick={() => updateMutation.mutate({ id: changing.id, data: { endsAt: `${changing.endsAt}T23:59:59+05:30` } })}
              disabled={!changing?.endsAt || updateMutation.isPending}
            >
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

const RANGES = [7, 30, 90, 365];

export function B2BPlanAnalyticsTab() {
  const [days, setDays] = useState(30);
  const { data, isLoading } = useQuery({ queryKey: ["b2b-plans-overview", days], queryFn: () => api.getB2BPlansOverview(days) });
  const { data: planData } = useQuery({ queryKey: ["b2b-plans"], queryFn: api.getB2BPlans });
  const plans: Plan[] = (planData?.plans || []).filter((p: Plan) => !p.isFree);
  const topPackages: Plan[] = planData?.topPackages || [];
  const topSum = (field: "activeSubscribers" | "purchases" | "revenue") => topPackages.reduce((n, p) => n + (p[field] || 0), 0);
  const kpis = data?.kpis;
  const series = (data?.series || []).map((r: any) => ({ ...r, label: dayLabel(r.day) }));
  const period = days === 365 ? "last 12 months" : `last ${days} days`;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Packages assigned, money recorded and how buyers find businesses, for the {period}.</p>
        <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period">
          {RANGES.map((d) => <option key={d} value={d}>{d === 365 ? "Last 12 months" : `Last ${d} days`}</option>)}
        </select>
      </div>

      {isLoading || !kpis ? (
        <TableSkeleton label="Loading analytics" />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            <KpiCard label="Businesses with a package" value={`${kpis.premiumBusinesses}`} hint={`of ${kpis.listedBusinesses} listed`} />
            <KpiCard label="Top positions running" value={`${kpis.topPositions}`} />
            <KpiCard label="Money received" value={money(kpis.revenue)} hint={`${kpis.purchases} assigned, ${period}`} />
            <KpiCard label="Still to collect" value={money(kpis.toCollect)} hint={`${money(kpis.revenueAllTime)} received all time`} />
            <KpiCard label="Business page views" value={`${kpis.views}`} hint={period} />
            <KpiCard label="Search appearances" value={`${kpis.searches}`} hint={period} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Page views and search appearances" sub="Signed-in buyers; a repeat within half an hour counts once">
              <div className="h-64">
                <ResponsiveContainer>
                  <LineChart data={series} margin={{ top: 4, right: 8, bottom: 0, left: -10 }}>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} minTickGap={16} />
                    <YAxis tick={axis} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line dataKey="views" name="Page views" stroke="var(--color-chart-1)" strokeWidth={2} dot={false} />
                    <Line dataKey="searches" name="Search appearances" stroke="var(--color-chart-2)" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </Card>
            <Card title="Money received" sub="As recorded by admin, by the day it came in">
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={series} margin={{ top: 4, right: 8, bottom: 0, left: -4 }}>
                    <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={axis} axisLine={false} tickLine={false} minTickGap={16} />
                    <YAxis tick={axis} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: any, name: any) => (name === "Revenue" ? money(v) : v)} />
                    <Bar dataKey="revenue" name="Revenue" fill="var(--color-chart-3)" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card title="Packages" sub="Now, and all time">
              {plans.length === 0 ? <div className="text-sm text-muted-foreground">No paid plans.</div> : (
                <table className="w-full text-sm">
                  <thead><tr className="text-xs text-muted-foreground"><th className="text-left font-medium pb-2">Package</th><th className="text-right font-medium pb-2">On it now</th><th className="text-right font-medium pb-2">Assigned</th><th className="text-right font-medium pb-2">Received</th></tr></thead>
                  <tbody>
                    {plans.map((p) => (
                      <tr key={p.id} className="border-t border-border">
                        <td className="py-2"><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}{!p.active && <span className="text-xs text-muted-foreground">(not in the app)</span>}</span></td>
                        <td className="py-2 text-right">{p.activeSubscribers || 0}</td>
                        <td className="py-2 text-right">{p.purchases || 0}</td>
                        <td className="py-2 text-right">{money(p.revenue)}</td>
                      </tr>
                    ))}
                    {topPackages.length > 0 && (
                      <tr className="border-t border-border">
                        <td className="py-2">Top positions</td>
                        <td className="py-2 text-right">{topSum("activeSubscribers")}</td>
                        <td className="py-2 text-right">{topSum("purchases")}</td>
                        <td className="py-2 text-right">{money(topSum("revenue"))}</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </Card>
            <Card title="Most searched" sub={`What buyers searched, ${period}`}>
              {(data.topQueries || []).length === 0 ? <div className="text-sm text-muted-foreground">No searches yet.</div> : (
                <ol className="space-y-1.5 text-sm">
                  {data.topQueries.map((q: any) => (
                    <li key={q.query} className="flex justify-between gap-3"><span className="truncate capitalize">{q.query}</span><span className="text-muted-foreground">{q.count}</span></li>
                  ))}
                </ol>
              )}
            </Card>
            <Card title="Most viewed businesses" sub={period}>
              {(data.topViewed || []).length === 0 ? <div className="text-sm text-muted-foreground">No page views yet.</div> : (
                <ol className="space-y-1.5 text-sm">
                  {data.topViewed.map((b: any) => (
                    <li key={b.businessId} className="flex justify-between gap-3"><span className="truncate">{b.name}</span><span className="text-muted-foreground">{b.views}</span></li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
