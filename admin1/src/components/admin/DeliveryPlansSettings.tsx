import { useEffect, useState } from "react";
import { FormSkeleton } from "@/components/admin/Loading";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Plus, Save, Trash2 } from "lucide-react";

// Settings > Delivery Plans. Recharge plans for Delivery & Logistics
// partners, stored as one setting (DELIVERY_RECHARGE_PLANS) that
// backend/src/lib/deliveryPlans.ts reads. A partner on a plan keeps the
// whole fare of every delivery job completed while it runs.

interface Plan {
  id: string;
  name: string;
  days: string;
  price: string;
  active: boolean;
}

// The usual lengths, one tap each. Any other number of days can be typed.
const PRESETS: { name: string; days: number }[] = [
  { name: "1 Day", days: 1 },
  { name: "3 Days", days: 3 },
  { name: "5 Days", days: 5 },
  { name: "Weekly", days: 7 },
  { name: "Monthly", days: 30 },
];

const newPlan = (name = "", days = ""): Plan => ({
  id: `plan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name,
  days,
  price: "",
  active: true,
});

export function DeliveryPlansSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const settings = await api.getSettings();
        if (cancelled) return;
        const raw = (Array.isArray(settings) ? settings : []).find((s: any) => s.key === "DELIVERY_RECHARGE_PLANS")?.value;
        let stored: any[] = [];
        try { stored = JSON.parse(raw || "[]"); } catch { stored = []; }
        setPlans((Array.isArray(stored) ? stored : []).map((p: any) => ({
          id: String(p.id || newPlan().id),
          name: String(p.name || ""),
          days: p.days ? String(p.days) : "",
          price: p.price !== undefined && p.price !== null ? String(p.price) : "",
          active: p.active !== false,
        })));
      } catch {
        toast.error("Could not load delivery plans");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const patch = (id: string, change: Partial<Plan>) =>
    setPlans((list) => list.map((p) => (p.id === id ? { ...p, ...change } : p)));

  const save = async () => {
    for (const [i, p] of plans.entries()) {
      const n = i + 1;
      const days = Number(p.days);
      const price = Number(p.price);
      if (!p.name.trim()) { toast.error(`Plan ${n}: enter a name`); return; }
      if (!Number.isInteger(days) || days < 1) { toast.error(`Plan ${n}: days must be a whole number, 1 or more`); return; }
      if (p.price === "" || !Number.isFinite(price) || price < 0) { toast.error(`Plan ${n}: enter the price`); return; }
    }
    setSaving(true);
    try {
      await api.updateSettings([{
        key: "DELIVERY_RECHARGE_PLANS",
        description: "Recharge plans for Delivery & Logistics partners (JSON)",
        value: JSON.stringify(plans.map((p) => ({
          id: p.id,
          name: p.name.trim(),
          days: Number(p.days),
          price: Number(p.price),
          active: p.active,
        }))),
      }]);
      toast.success("Delivery plans saved");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || err?.response?.data?.message || "Could not save delivery plans");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <FormSkeleton label="Loading delivery plans" />;

  return (
    <div>
      <div className="rounded-lg border border-border bg-card p-5 mb-4">
        <div className="mb-4">
          <div className="text-sm font-semibold">Recharge plans for Delivery & Logistics partners</div>
          <div className="text-xs text-muted-foreground mt-0.5">
            A partner buys a plan from the wallet in the partner app. While it runs, every delivery job they complete is
            paid out in full, with 0 commission. A plan bought before the current one ends starts when that one ends.
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-4">
          <span className="text-xs text-muted-foreground mr-1">Add:</span>
          {PRESETS.map((preset) => (
            <Button key={preset.name} size="sm" variant="outline" onClick={() => setPlans((list) => [...list, newPlan(preset.name, String(preset.days))])}>
              <Plus className="h-3.5 w-3.5 mr-1" />{preset.name}
            </Button>
          ))}
          <Button size="sm" variant="outline" onClick={() => setPlans((list) => [...list, newPlan()])}>
            <Plus className="h-3.5 w-3.5 mr-1" />Custom
          </Button>
        </div>

        {plans.length === 0 ? (
          <div className="text-sm text-muted-foreground border border-dashed border-border rounded-md p-6 text-center">
            No plans yet. Partners pay the normal commission on every delivery job.
          </div>
        ) : (
          <div className="space-y-3">
            {plans.map((p, i) => (
              <div key={p.id} className="rounded-md border border-border p-3">
                <div className="grid grid-cols-1 md:grid-cols-[1fr_120px_140px_auto] gap-3 items-end">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Plan name</Label>
                    <Input value={p.name} placeholder="e.g. Weekly" onChange={(e) => patch(p.id, { name: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Days</Label>
                    <Input type="number" min={1} step={1} value={p.days} onChange={(e) => patch(p.id, { days: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Price (₹)</Label>
                    <Input type="number" min={0} value={p.price} onChange={(e) => patch(p.id, { price: e.target.value })} />
                  </div>
                  <div className="flex items-center gap-3 h-9">
                    <label className="flex items-center gap-2 text-xs">
                      <Switch checked={p.active} onCheckedChange={(v) => patch(p.id, { active: v })} />
                      {p.active ? "On sale" : "Hidden"}
                    </label>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" aria-label={`Remove plan ${i + 1}`} onClick={() => setPlans((list) => list.filter((x) => x.id !== p.id))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="text-[11px] text-muted-foreground mt-3">
          Hiding or removing a plan stops new purchases. Partners who already bought it keep it until it ends.
        </div>
      </div>

      <Button onClick={save} disabled={saving}>
        <Save className="h-3.5 w-3.5 mr-1.5" />{saving ? "Saving…" : "Save delivery plans"}
      </Button>
    </div>
  );
}

export default DeliveryPlansSettings;
