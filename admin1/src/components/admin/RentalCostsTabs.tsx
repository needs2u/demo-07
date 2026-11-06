import { useEffect, useState } from "react";
import { TableSkeleton } from "@/components/admin/Loading";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, CalendarClock, Ban, IndianRupee } from "lucide-react";
import { api } from "@/lib/api";
import { DataTable, Column } from "@/components/admin/DataTable";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { RecordPaymentDialog, paymentFormFrom, paymentFromForm, PAYMENT_METHODS, amountFrom, dangerButton, dateText, durationText, iconButton, money, onError, paidAtFrom, selectClass, todayInIndia } from "@/components/admin/B2BPlansTabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

// What owners pay to list a rental (backend: routes/rentalCosts.ts). Per-property
// prices and PG / coliving plans are paid in the app. Apartment plans are asked
// for with a form, assigned here, and their payment is recorded here.

const costKey = (type: string, band: string) => `${type}|${band}`;
const withGst = (amount: number, gst: number) => Math.round(amount * (1 + gst / 100) * 100) / 100;
const planTypeLabel: Record<string, string> = { "PG/Hostel": "PG / Hostel", Coliving: "Coliving", Apartment: "Apartment" };
const planLimits = (p: any) => {
  if (p.propertyType === "Apartment") return p.maxFlats ? `Up to ${p.maxFlats} flats` : "Any number of flats";
  const parts = [p.maxRooms ? `${p.maxRooms} rooms` : null, p.maxBeds ? `${p.maxBeds} beds` : null].filter(Boolean);
  return parts.length > 0 ? `Up to ${parts.join(", ")}` : "No limit";
};

const refreshAll = (queryClient: ReturnType<typeof useQueryClient>) => {
  for (const key of ["rental-costs", "rental-subscriptions", "rental-plan-requests", "properties"]) queryClient.invalidateQueries({ queryKey: [key] });
};

// ---------------------------------------------------------------------------
// The price table
// ---------------------------------------------------------------------------

export function RentalListingCostsTab() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["rental-costs"], queryFn: api.getRentalCosts });
  const [gst, setGst] = useState("");
  const [prices, setPrices] = useState<Record<string, { price: string; minimum: string }>>({});
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (!data || dirty) return;
    setGst(String(data.gstPercent));
    const next: Record<string, { price: string; minimum: string }> = {};
    for (const cost of data.costs) for (const band of cost.bands) next[costKey(cost.propertyType, band.band)] = { price: String(band.price), minimum: String(band.minimum) };
    setPrices(next);
  }, [data, dirty]);

  const change = (key: string, update: Partial<{ price: string; minimum: string }>) => {
    setDirty(true);
    setPrices((prev) => ({ ...prev, [key]: { ...prev[key], ...update } }));
  };

  const save = useMutation({
    mutationFn: () => api.saveRentalCosts({
      gstPercent: Number(gst),
      costs: data.costs.flatMap((cost: any) => cost.bands.map((band: any) => {
        const value = prices[costKey(cost.propertyType, band.band)];
        return { propertyType: cost.propertyType, band: band.band, price: Number(value?.price) || 0, minimum: Number(value?.minimum) || 0 };
      })),
    }),
    onSuccess: () => { setDirty(false); toast.success("Costs saved. New listings pay these from now on."); },
    onError,
    onSettled: () => refreshAll(queryClient),
  });

  if (isLoading || !data) return <TableSkeleton label="Loading costs" />;
  const gstNumber = Number(gst) || 0;
  const k = data.kpis;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Paid per property" value={money(k.listingMoney)} hint={`${k.listingsPaid} listings`} />
        <KpiCard label="Received for plans" value={money(k.planMoney)} />
        <KpiCard label="Plans still to collect" value={money(k.toCollect)} />
        <KpiCard label="Open plan requests" value={`${k.openRequests}`} />
      </div>

      <div className="flex items-end justify-between gap-4">
        <p className="text-sm text-muted-foreground max-w-3xl">
          What an owner pays in the app to list one property, before GST. <b>0 means free</b>, so nothing changes until you set a price. Listings already posted and listings from agents stay free. A listing is only sent for your approval once it is paid; if you reject a paid one, the money goes to Refunds.
        </p>
        <div className="flex items-end gap-2 shrink-0">
          <div className="space-y-1.5">
            <Label>GST (%)</Label>
            <Input type="number" min={0} max={100} className="w-24" value={gst} onChange={(e) => { setDirty(true); setGst(e.target.value); }} />
          </div>
          <Button onClick={() => save.mutate()} disabled={!dirty || save.isPending}>{save.isPending ? "Saving..." : "Save costs"}</Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.costs.map((cost: any) => {
          const isSqft = cost.bands[0]?.band === "sqft";
          return (
            <div key={cost.propertyType} className="rounded-lg border border-border bg-card">
              <div className="border-b border-border px-4 py-3">
                <div className="text-sm font-semibold">{cost.propertyType}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{isSqft ? "A rate per sqft, with a minimum" : "A price for each size"}</div>
              </div>
              <div className="p-4 space-y-2.5">
                {isSqft ? (() => {
                  const key = costKey(cost.propertyType, "sqft");
                  const value = prices[key] || { price: "0", minimum: "0" };
                  const example = Math.max((Number(value.price) || 0) * 2000, Number(value.minimum) || 0);
                  return (
                    <>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label>Rate per sqft (₹)</Label>
                          <Input type="number" min={0} step="0.01" value={value.price} onChange={(e) => change(key, { price: e.target.value })} aria-label={`${cost.propertyType} rate per sqft`} />
                        </div>
                        <div className="space-y-1.5">
                          <Label>Minimum (₹)</Label>
                          <Input type="number" min={0} value={value.minimum} onChange={(e) => change(key, { minimum: e.target.value })} aria-label={`${cost.propertyType} minimum`} />
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground">{example > 0 ? `2,000 sqft pays ${money(withGst(example, gstNumber))} with GST` : "Free"}</div>
                    </>
                  );
                })() : cost.bands.map((band: any) => {
                  const key = costKey(cost.propertyType, band.band);
                  const value = prices[key] || { price: "0", minimum: "0" };
                  const price = Number(value.price) || 0;
                  return (
                    <div key={band.band} className="grid grid-cols-[90px_1fr_auto] items-center gap-3">
                      <Label className="font-normal">{band.label}</Label>
                      <Input type="number" min={0} className="h-8" value={value.price} onChange={(e) => change(key, { price: e.target.value })} aria-label={`${cost.propertyType} ${band.label}`} />
                      <span className="text-xs text-muted-foreground w-20 text-right">{price > 0 ? money(withGst(price, gstNumber)) : "Free"}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Plans
// ---------------------------------------------------------------------------

const BLANK_PLAN = { propertyType: "PG/Hostel", name: "", description: "", price: "", durationDays: "30", maxRooms: "", maxBeds: "", maxFlats: "", color: "#1D4ED8", sortOrder: "0", active: true };

export function RentalPlansTab() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["rental-costs"], queryFn: api.getRentalCosts });
  const [editing, setEditing] = useState<any | null>(null);
  const plans: any[] = data?.plans || [];
  const gst = data?.gstPercent ?? 18;

  const save = useMutation({
    mutationFn: (form: any) => {
      const values = {
        propertyType: form.propertyType, name: form.name, description: form.description, price: Number(form.price), durationDays: Number(form.durationDays),
        maxRooms: form.maxRooms, maxBeds: form.maxBeds, maxFlats: form.maxFlats, color: form.color, sortOrder: Number(form.sortOrder) || 0, active: form.active,
      };
      return form.id ? api.updateRentalPlan(form.id, values) : api.createRentalPlan(values);
    },
    onSuccess: (_r, form) => { setEditing(null); toast.success(form.id ? "Plan saved" : "Plan created"); },
    onError,
    onSettled: () => refreshAll(queryClient),
  });
  const remove = useMutation({
    mutationFn: (id: string) => api.deleteRentalPlan(id),
    onSuccess: (result: any) => toast.success(result?.archived ? "Hidden from the app. Those on it keep it until it ends." : "Plan deleted"),
    onError,
    onSettled: () => refreshAll(queryClient),
  });

  if (isLoading) return <TableSkeleton label="Loading plans" />;
  const isApartment = editing?.propertyType === "Apartment";

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <p className="text-sm text-muted-foreground max-w-3xl">
          <b>PG / Hostel and Coliving</b> plans are paid in the app when the owner posts, and come with vacancy control. <b>Apartment</b> plans are not paid in the app: owners see them with a request form, and you assign them from Plan Requests. With no PG or coliving plan shown in the app, those listings stay free.
        </p>
        <Button size="sm" onClick={() => setEditing({ ...BLANK_PLAN })}><Plus className="h-4 w-4 mr-1.5" />New plan</Button>
      </div>

      {(data?.planTypes || []).map((group: any) => {
        const rows = plans.filter((p) => p.propertyType === group.type);
        return (
          <div key={group.type} className="rounded-lg border border-border bg-card">
            <div className="border-b border-border px-4 py-3 flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">{planTypeLabel[group.type]}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{group.paidInApp ? "Paid in the app" : "Request form, assigned by admin"}</div>
              </div>
              <Button size="sm" variant="outline" onClick={() => setEditing({ ...BLANK_PLAN, propertyType: group.type })}><Plus className="h-4 w-4 mr-1.5" />Add</Button>
            </div>
            {rows.length === 0 ? (
              <div className="p-4 text-sm text-muted-foreground">No plans yet.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-muted-foreground">
                    <th className="text-left font-medium px-4 py-2">Plan</th>
                    <th className="text-left font-medium px-2 py-2">Limits</th>
                    <th className="text-left font-medium px-2 py-2">Length</th>
                    <th className="text-right font-medium px-2 py-2">Price</th>
                    <th className="text-right font-medium px-2 py-2">With GST</th>
                    <th className="text-right font-medium px-2 py-2">Running</th>
                    <th className="text-right font-medium px-2 py-2">Received</th>
                    <th className="w-20" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((p) => (
                    <tr key={p.id} className="border-t border-border">
                      <td className="px-4 py-2">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />{p.name}
                        </span>
                        {!p.active && <span className="ml-1.5 text-xs text-muted-foreground">(not in the app)</span>}
                        {p.description && <div className="text-xs text-muted-foreground">{p.description}</div>}
                      </td>
                      <td className="px-2 py-2">{planLimits(p)}</td>
                      <td className="px-2 py-2">{durationText(p.durationDays)}</td>
                      <td className="px-2 py-2 text-right">{money(p.price)}</td>
                      <td className="px-2 py-2 text-right font-medium">{money(p.charges.total)}</td>
                      <td className="px-2 py-2 text-right">{p.activeSubscribers}</td>
                      <td className="px-2 py-2 text-right">{money(p.received)}</td>
                      <td className="px-2 py-2">
                        <div className="flex items-center gap-1 justify-end">
                          <button onClick={() => setEditing({ ...p, description: p.description || "", price: String(p.price), durationDays: String(p.durationDays), maxRooms: p.maxRooms ?? "", maxBeds: p.maxBeds ?? "", maxFlats: p.maxFlats ?? "", sortOrder: String(p.sortOrder) })} className={iconButton} title="Edit"><Pencil className="h-3.5 w-3.5" /></button>
                          <button onClick={() => { if (confirm(`Delete the ${p.name} plan? If anyone has had it, it is hidden from the app instead, and those on it keep it until it ends.`)) remove.mutate(p.id); }} className={dangerButton} title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        );
      })}

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? `Edit ${editing.name}` : "New plan"}</DialogTitle>
            <DialogDescription>{isApartment ? "Shown in the app with a request form. You assign it, and record the payment." : "Paid in the app. The owner picks one that fits their rooms and beds."}</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="grid gap-3 py-1">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>For</Label>
                  <select className={selectClass} value={editing.propertyType} disabled={!!editing.id} onChange={(e) => setEditing({ ...editing, propertyType: e.target.value })}>
                    {(data?.planTypes || []).map((group: any) => <option key={group.type} value={group.type}>{planTypeLabel[group.type]}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Name</Label>
                  <Input value={editing.name} maxLength={60} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder={isApartment ? "e.g. Society 10" : "e.g. Starter"} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Short description</Label>
                <Input value={editing.description} maxLength={500} onChange={(e) => setEditing({ ...editing, description: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Price before GST (₹)</Label>
                  <Input type="number" min={1} value={editing.price} onChange={(e) => setEditing({ ...editing, price: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Length (days)</Label>
                  <Input type="number" min={1} value={editing.durationDays} onChange={(e) => setEditing({ ...editing, durationDays: e.target.value })} />
                </div>
              </div>
              <div className="text-xs text-muted-foreground -mt-1">The owner pays <b>{money(withGst(Number(editing.price) || 0, gst))}</b> with {gst}% GST.</div>
              {isApartment ? (
                <div className="space-y-1.5">
                  <Label>Flats allowed</Label>
                  <Input type="number" min={1} value={editing.maxFlats} placeholder="Blank for no limit" onChange={(e) => setEditing({ ...editing, maxFlats: e.target.value })} />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Rooms allowed</Label>
                    <Input type="number" min={1} value={editing.maxRooms} placeholder="Blank for no limit" onChange={(e) => setEditing({ ...editing, maxRooms: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Beds allowed</Label>
                    <Input type="number" min={1} value={editing.maxBeds} placeholder="Blank for no limit" onChange={(e) => setEditing({ ...editing, maxBeds: e.target.value })} />
                  </div>
                </div>
              )}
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
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={editing.active} onCheckedChange={(v) => setEditing({ ...editing, active: v })} />
                Shown in the app
              </label>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={() => save.mutate(editing)} disabled={!editing?.name?.trim() || !editing?.price || save.isPending}>{editing?.id ? "Save" : "Create"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Assigning an apartment plan
// ---------------------------------------------------------------------------

const BLANK_ASSIGN = { ownerAccount: "", planId: "", requestId: "", days: "", amountDue: "", amountPaid: "", paymentMethod: "", paymentReference: "", paidDate: "", note: "" };

function AssignPlanDialog({ start, onClose }: { start: any | null; onClose: () => void }) {
  const queryClient = useQueryClient();
  const { data } = useQuery({ queryKey: ["rental-costs"], queryFn: api.getRentalCosts });
  const [form, setForm] = useState<any>(BLANK_ASSIGN);
  useEffect(() => {
    if (start) setForm({ ...BLANK_ASSIGN, paidDate: todayInIndia(), ...start });
  }, [start]);
  const plans: any[] = (data?.plans || []).filter((p: any) => p.propertyType === "Apartment");
  const chosen = plans.find((p) => p.id === form.planId);

  const assign = useMutation({
    mutationFn: () => api.assignRentalPlan({
      planId: form.planId,
      requestId: form.requestId || undefined,
      ownerAccount: form.requestId ? undefined : form.ownerAccount,
      days: Number(form.days) || undefined,
      amountDue: amountFrom(form.amountDue),
      amountPaid: amountFrom(form.amountPaid),
      paymentMethod: form.paymentMethod || undefined,
      paymentReference: form.paymentReference || undefined,
      paidAt: Number(form.amountPaid) > 0 ? paidAtFrom(form.paidDate) : undefined,
      note: form.note || undefined,
    }),
    onSuccess: () => { onClose(); toast.success("Plan assigned. The owner is told in the app."); },
    onError,
    onSettled: () => refreshAll(queryClient),
  });

  return (
    <Dialog open={!!start} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Assign an apartment plan</DialogTitle>
          <DialogDescription>
            It starts now. If the owner is already on this plan, the days are added to it; a different plan runs alongside. Flats whose plan ended go live again on this one. No money moves here: you are recording what was paid outside the app.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-1">
          {form.requestId ? (
            <div className="text-sm"><span className="text-muted-foreground">Owner: </span><b>{form.ownerName}</b></div>
          ) : (
            <div className="space-y-1.5">
              <Label>Owner's account</Label>
              <Input value={form.ownerAccount} onChange={(e) => setForm({ ...form, ownerAccount: e.target.value })} placeholder="Their email or phone number" />
            </div>
          )}
          <div className="grid grid-cols-[1fr_110px] gap-3">
            <div className="space-y-1.5">
              <Label>Plan</Label>
              <select className={selectClass} value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })}>
                <option value="">Choose a plan</option>
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {planLimits(p)}{p.active ? "" : " (not in the app)"}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Days</Label>
              <Input type="number" min={1} value={form.days} placeholder={chosen ? String(chosen.durationDays) : ""} onChange={(e) => setForm({ ...form, days: e.target.value })} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Amount agreed (₹)</Label>
              <Input type="number" min={0} value={form.amountDue} placeholder={chosen ? String(chosen.charges.total) : ""} onChange={(e) => setForm({ ...form, amountDue: e.target.value })} />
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
          <Button onClick={() => assign.mutate()} disabled={!form.planId || (!form.requestId && !form.ownerAccount.trim()) || assign.isPending}>Assign plan</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Requests from owners
// ---------------------------------------------------------------------------

const REQUEST_LABEL: Record<string, string> = { Assigned: "Plan assigned" };

export function RentalPlanRequestsTab() {
  const queryClient = useQueryClient();
  const { data: requests = [], isLoading } = useQuery({ queryKey: ["rental-plan-requests"], queryFn: api.getRentalPlanRequests });
  const [assigning, setAssigning] = useState<any | null>(null);
  const [updating, setUpdating] = useState<any | null>(null);

  const update = useMutation({
    mutationFn: (form: any) => api.updateRentalPlanRequest(form.id, { status: form.status === "Assigned" ? undefined : form.status, adminNote: form.adminNote }),
    onSuccess: (_r, form) => { setUpdating(null); toast.success(form.status === "Declined" ? "Declined. The owner is told in the app." : "Request updated"); },
    onError,
    onSettled: () => refreshAll(queryClient),
  });

  const isOpen = (r: any) => r.status === "New" || r.status === "Contacted";
  const rows = [...(requests as any[])].sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)));

  const cols: Column<any>[] = [
    {
      key: "contactName", label: "Owner",
      render: (r) => (
        <div>
          <div className="font-medium">{r.contactName}</div>
          <div className="text-xs"><a className="hover:underline" href={`tel:${r.contactPhone}`}>{r.contactPhone}</a></div>
          {r.contactEmail && <div className="text-xs text-muted-foreground">{r.contactEmail}</div>}
        </div>
      ),
    },
    {
      key: "planName", label: "Plan",
      render: (r) => (
        <div>
          <div className="font-medium">{r.planName}</div>
          <div className="text-xs text-muted-foreground">{money(r.planTotal)} with GST</div>
        </div>
      ),
    },
    { key: "flats", label: "Flats they have", render: (r) => r.flats ?? "—" },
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
          {isOpen(r) && <Button size="sm" onClick={() => setAssigning({ planId: r.planId || "", requestId: r.id, ownerName: r.user?.name || r.contactName })}>Assign</Button>}
          <button onClick={() => setUpdating({ id: r.id, status: r.status, adminNote: r.adminNote || "", name: r.contactName, planName: r.planName })} className={iconButton} title="Update status or note"><Pencil className="h-3.5 w-3.5" /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground max-w-3xl">
        Owners send these from the customer app. Call them, take the payment outside the app, then assign the plan and record what you received.
      </p>
      {isLoading ? (
        <TableSkeleton label="Loading requests" />
      ) : (
        <DataTable title="Rental Plan Requests" columns={cols} rows={rows} />
      )}

      <AssignPlanDialog start={assigning} onClose={() => setAssigning(null)} />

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

export function RentalSubscriptionsTab() {
  const queryClient = useQueryClient();
  const { data: subs = [], isLoading } = useQuery({ queryKey: ["rental-subscriptions"], queryFn: api.getRentalSubscriptions });
  const [assigning, setAssigning] = useState<any | null>(null);
  const [changing, setChanging] = useState<any | null>(null);
  const [paying, setPaying] = useState<any | null>(null);

  const change = useMutation({
    mutationFn: ({ id, data }: { id: string; data: { endsAt?: string; cancel?: boolean } }) => api.updateRentalSubscription(id, data),
    onSuccess: (_r, v) => { setChanging(null); toast.success(v.data.cancel ? "Plan cancelled" : "End date changed"); },
    onError,
    onSettled: () => refreshAll(queryClient),
  });
  const payment = useMutation({
    mutationFn: (form: any) => api.updateRentalSubscription(form.id, paymentFromForm(form)),
    onSuccess: () => { setPaying(null); toast.success("Payment recorded"); },
    onError,
    onSettled: () => refreshAll(queryClient),
  });

  const cols: Column<any>[] = [
    {
      key: "owner", label: "Owner",
      render: (r) => (
        <div>
          <div className="font-medium">{r.owner?.name || "—"}</div>
          <div className="text-xs text-muted-foreground">{[r.owner?.phone, r.owner?.email].filter(Boolean).join(" · ")}</div>
        </div>
      ),
    },
    {
      key: "plan", label: "Plan",
      render: (r) => (
        <div>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ background: r.plan?.color }} />{r.plan?.name}
          </span>
          <div className="text-xs text-muted-foreground">
            {planTypeLabel[r.plan?.propertyType] || r.plan?.propertyType}
            {r.plan?.propertyType === "Apartment" ? ` · ${r._count?.properties ?? 0}${r.plan?.maxFlats ? ` of ${r.plan.maxFlats}` : ""} flats` : ""}
          </div>
        </div>
      ),
    },
    { key: "status", label: "Status", status: true, render: (r) => <StatusBadge value={r.status} /> },
    { key: "source", label: "Paid", render: (r) => <span className="text-xs">{r.source === "online" ? "In the app" : "Outside the app"}</span> },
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
          {r.source !== "online" && <button onClick={() => setPaying(paymentFormFrom(r, r.owner?.name, r.plan?.name))} className={iconButton} title="Record a payment"><IndianRupee className="h-3.5 w-3.5" /></button>}
          {r.status === "Active" && (
            <>
              <button onClick={() => setChanging({ id: r.id, name: r.owner?.name, endsAt: new Date(r.endsAt).toISOString().slice(0, 10) })} className={iconButton} title="Change end date"><CalendarClock className="h-3.5 w-3.5" /></button>
              <button
                onClick={() => { if (confirm(`Cancel ${r.owner?.name}'s ${r.plan?.name} plan now? Nothing is refunded automatically, and buyers can no longer see the listings on it.`)) change.mutate({ id: r.id, data: { cancel: true } }); }}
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

  const manual = (subs as any[]).filter((s) => s.source !== "online");
  const received = manual.reduce((sum, s) => sum + (s.amountPaid || 0), 0);
  const toCollect = manual.filter((s) => !s.cancelledAt).reduce((sum, s) => sum + Math.max(0, (s.amountDue ?? s.amountPaid ?? 0) - (s.amountPaid || 0)), 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="text-sm text-muted-foreground max-w-2xl">
          <p>Every rental plan running or past. Apartment plans are paid outside the app, so record their payments here. PG and coliving plans are paid in the app.</p>
          <p className="mt-1">Outside the app: received <b className="text-foreground">{money(received)}</b> · still to collect <b className="text-foreground">{money(toCollect)}</b></p>
        </div>
        <Button size="sm" onClick={() => setAssigning({})}><Plus className="h-4 w-4 mr-1.5" />Assign a plan</Button>
      </div>

      {isLoading ? (
        <TableSkeleton label="Loading plans" />
      ) : (
        <DataTable title="Rental Plan Subscriptions" columns={cols} rows={subs} />
      )}

      <AssignPlanDialog start={assigning} onClose={() => setAssigning(null)} />
      <RecordPaymentDialog paying={paying} setPaying={setPaying} onSave={(form) => payment.mutate(form)} saving={payment.isPending} />

      <Dialog open={!!changing} onOpenChange={(open) => !open && setChanging(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Change end date</DialogTitle>
            <DialogDescription>{changing?.name}: the plan runs until the end of this day.</DialogDescription>
          </DialogHeader>
          {changing && <Input type="date" value={changing.endsAt} onChange={(e) => setChanging({ ...changing, endsAt: e.target.value })} />}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setChanging(null)}>Cancel</Button>
            <Button onClick={() => change.mutate({ id: changing.id, data: { endsAt: `${changing.endsAt}T23:59:59+05:30` } })} disabled={!changing?.endsAt || change.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
