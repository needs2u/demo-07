import { useEffect, useState } from "react";
import { FormSkeleton } from "@/components/admin/Loading";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Save, Trash2 } from "lucide-react";

// Settings > Time-Based Pricing. Named periods of the day (Peak Hours,
// Business Hours…) that raise or lower service prices for bookings whose
// start time falls inside them. Stored as one setting (TIME_BASED_PRICING)
// that backend/src/lib/timePricing.ts and the customer app's
// src/lib/timePricing.ts both read. Any time no period covers — or no
// periods at all — is charged the normal price.

interface Rule {
  id: string;
  name: string;
  start: string;
  end: string;
  adjustType: "percent" | "flat";
  // Kept as text while editing; direction picks + or -
  amount: string;
  direction: "increase" | "decrease";
  categoryIds: string[];
  active: boolean;
}

// Back to back, so all of them can be on together. Times before 10:00 stay
// at the normal price.
const PRESETS: { name: string; start: string; end: string; amount: string; direction: Rule["direction"] }[] = [
  { name: "Peak Hours", start: "10:00", end: "14:00", amount: "20", direction: "increase" },
  { name: "Business Hours", start: "14:00", end: "18:00", amount: "10", direction: "increase" },
  { name: "Evening Rush", start: "18:00", end: "21:00", amount: "15", direction: "increase" },
  { name: "Night (Off-Peak)", start: "21:00", end: "07:00", amount: "10", direction: "decrease" },
];

const newRule = (preset?: (typeof PRESETS)[number]): Rule => ({
  id: `period-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name: preset?.name || "",
  start: preset?.start || "",
  end: preset?.end || "",
  adjustType: "percent",
  amount: preset?.amount || "",
  direction: preset?.direction || "increase",
  categoryIds: [],
  active: true,
});

const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

// Minute ranges a period covers within one day (an overnight period is two)
const ranges = (r: Rule): [number, number][] => {
  const s = toMinutes(r.start);
  const e = toMinutes(r.end);
  if (s === e) return [[0, 1440]];
  return s < e ? [[s, e]] : [[s, 1440], [0, e]];
};

const overlaps = (a: Rule, b: Rule) =>
  ranges(a).some(([s1, e1]) => ranges(b).some(([s2, e2]) => s1 < e2 && s2 < e1));

const shareCategory = (a: Rule, b: Rule) =>
  a.categoryIds.length === 0 || b.categoryIds.length === 0 || a.categoryIds.some((c) => b.categoryIds.includes(c));

const fmt12 = (hhmm: string) => {
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return hhmm;
  const h = Number(hhmm.slice(0, 2));
  return `${h % 12 || 12}:${hhmm.slice(3)} ${h >= 12 ? "PM" : "AM"}`;
};

export function TimePricingSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rules, setRules] = useState<Rule[]>([]);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [settings, cats] = await Promise.all([api.getSettings(), api.getCategories().catch(() => [])]);
        if (cancelled) return;
        setCategories((Array.isArray(cats) ? cats : []).map((c: any) => ({ id: String(c.id || c._id), name: String(c.name || c.id) })));
        const raw = (Array.isArray(settings) ? settings : []).find((s: any) => s.key === "TIME_BASED_PRICING")?.value;
        let stored: any[] = [];
        try { stored = JSON.parse(raw || "[]"); } catch { stored = []; }
        setRules((Array.isArray(stored) ? stored : []).map((r: any) => {
          const value = Number(r.adjustValue) || 0;
          return {
            id: String(r.id || newRule().id),
            name: String(r.name || ""),
            start: String(r.start || ""),
            end: String(r.end || ""),
            adjustType: r.adjustType === "flat" ? "flat" : "percent",
            amount: String(Math.abs(value)),
            direction: value < 0 ? "decrease" : "increase",
            categoryIds: Array.isArray(r.categoryIds) ? r.categoryIds.map(String) : [],
            active: r.active !== false,
          } as Rule;
        }));
      } catch {
        toast.error("Could not load time-based pricing");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const patch = (id: string, change: Partial<Rule>) =>
    setRules((list) => list.map((r) => (r.id === id ? { ...r, ...change } : r)));

  const save = async () => {
    const hhmm = /^([01]\d|2[0-3]):([0-5]\d)$/;
    for (const [i, r] of rules.entries()) {
      const n = `Period ${i + 1}${r.name ? ` (${r.name})` : ""}`;
      const amount = Number(r.amount);
      if (!r.name.trim()) { toast.error(`Period ${i + 1}: enter a name`); return; }
      if (!hhmm.test(r.start) || !hhmm.test(r.end)) { toast.error(`${n}: set both a start and an end time`); return; }
      if (r.amount === "" || !Number.isFinite(amount) || amount < 0) { toast.error(`${n}: enter the amount`); return; }
      if (r.adjustType === "percent" && r.direction === "decrease" && amount > 100) { toast.error(`${n}: a discount can't be more than 100%`); return; }
      if (r.adjustType === "percent" && amount > 1000) { toast.error(`${n}: increase is too large`); return; }
    }
    // Overlapping active periods for the same services would make the price
    // depend on list order; ask admin to resolve it instead.
    const active = rules.filter((r) => r.active);
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        if (overlaps(active[i], active[j]) && shareCategory(active[i], active[j])) {
          toast.error(`"${active[i].name}" and "${active[j].name}" overlap for the same services. Change their times or categories, or switch one off.`);
          return;
        }
      }
    }
    setSaving(true);
    try {
      await api.updateSettings([{
        key: "TIME_BASED_PRICING",
        description: "Time-of-day service pricing periods (JSON)",
        value: JSON.stringify(rules.map((r) => ({
          id: r.id,
          name: r.name.trim(),
          start: r.start,
          end: r.end,
          adjustType: r.adjustType,
          adjustValue: (r.direction === "decrease" ? -1 : 1) * Number(r.amount),
          categoryIds: r.categoryIds,
          active: r.active,
        }))),
      }]);
      toast.success("Time-based pricing saved");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || err?.response?.data?.message || "Could not save time-based pricing");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <FormSkeleton label="Loading time-based pricing" />;

  return (
    <div>
      <div className="rounded-lg border border-border bg-card p-5 mb-4">
        <div className="mb-4">
          <div className="text-sm font-semibold">Time-based service pricing</div>
          <div className="text-xs text-muted-foreground mt-0.5">
            Raise or lower service prices for bookings that start inside a period of the day. The change applies to the
            service price before GST and fees. <strong>Any time not covered by a period is charged the normal price</strong>,
            so leave a time uncovered (or add no periods) to keep normal pricing. Delivery fares use per-km rates and are not affected.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-xs text-muted-foreground mr-1">Add:</span>
          {PRESETS.map((preset) => (
            <Button key={preset.name} size="sm" variant="outline" onClick={() => setRules((list) => [...list, newRule(preset)])}>
              <Plus className="h-3.5 w-3.5 mr-1" />{preset.name}
            </Button>
          ))}
          <Button size="sm" variant="outline" onClick={() => setRules((list) => [...list, newRule()])}>
            <Plus className="h-3.5 w-3.5 mr-1" />Custom
          </Button>
        </div>

        {rules.length === 0 ? (
          <div className="text-sm text-muted-foreground border border-dashed border-border rounded-md p-6 text-center">
            No periods yet. Every booking is charged the normal price.
          </div>
        ) : (
          <div className="space-y-3">
            {rules.map((r, i) => (
              <div key={r.id} className="rounded-md border border-border p-3 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-[1fr_120px_120px_150px_110px_100px_auto] gap-3 items-end">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Period name</Label>
                    <Input value={r.name} placeholder="e.g. Peak Hours" onChange={(e) => patch(r.id, { name: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">From</Label>
                    <Input type="time" value={r.start} onChange={(e) => patch(r.id, { start: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">To</Label>
                    <Input type="time" value={r.end} onChange={(e) => patch(r.id, { end: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Price change</Label>
                    <Select value={r.direction} onValueChange={(v) => patch(r.id, { direction: v as Rule["direction"] })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="increase">Increase (+)</SelectItem>
                        <SelectItem value="decrease">Decrease (−)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Amount</Label>
                    <Input type="number" min={0} value={r.amount} onChange={(e) => patch(r.id, { amount: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Type</Label>
                    <Select value={r.adjustType} onValueChange={(v) => patch(r.id, { adjustType: v as Rule["adjustType"] })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percent">%</SelectItem>
                        <SelectItem value="flat">₹ flat</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-center gap-3 h-9">
                    <label className="flex items-center gap-2 text-xs">
                      <Switch checked={r.active} onCheckedChange={(v) => patch(r.id, { active: v })} />
                      {r.active ? "On" : "Off"}
                    </label>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" aria-label={`Remove period ${i + 1}`} onClick={() => setRules((list) => list.filter((x) => x.id !== r.id))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div>
                  <Label className="text-xs">Applies to</Label>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    <button
                      type="button"
                      onClick={() => patch(r.id, { categoryIds: [] })}
                      className={`text-xs px-2.5 py-1 rounded-full border ${r.categoryIds.length === 0 ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground"}`}
                    >
                      All services
                    </button>
                    {categories.map((c) => {
                      const on = r.categoryIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => patch(r.id, { categoryIds: on ? r.categoryIds.filter((x) => x !== c.id) : [...r.categoryIds, c.id] })}
                          className={`text-xs px-2.5 py-1 rounded-full border ${on ? "bg-primary text-primary-foreground border-primary" : "border-border text-muted-foreground"}`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {r.start && r.end && r.amount !== "" ? (
                  <div className="text-[11px] text-muted-foreground">
                    Bookings starting {fmt12(r.start)} – {fmt12(r.end)}
                    {toMinutes(r.end) < toMinutes(r.start) ? " (runs past midnight)" : ""}: price{" "}
                    {r.direction === "increase" ? "+" : "−"}{r.adjustType === "flat" ? `₹${r.amount}` : `${r.amount}%`}
                    {" "}— e.g. a ₹500 service costs ₹
                    {Math.max(0, r.adjustType === "flat"
                      ? 500 + (r.direction === "increase" ? 1 : -1) * Number(r.amount || 0)
                      : 500 * (1 + (r.direction === "increase" ? 1 : -1) * Number(r.amount || 0) / 100)).toFixed(0)}
                    {" "}before fees.
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        )}
        <div className="text-[11px] text-muted-foreground mt-3">
          The end time is not included: a 10:00–14:00 period covers bookings from 10:00 up to 13:59. Active periods can't overlap
          for the same services.
        </div>
      </div>

      <Button onClick={save} disabled={saving}>
        <Save className="h-3.5 w-3.5 mr-1.5" />{saving ? "Saving…" : "Save time-based pricing"}
      </Button>
    </div>
  );
}

export default TimePricingSettings;
