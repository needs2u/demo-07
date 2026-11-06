import { useEffect, useState } from "react";
import { FormSkeleton } from "@/components/admin/Loading";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { Plus, Save, Trash2, Crown } from "lucide-react";

// Rewards > Membership Tiers. Customer tiers (Standard, Silver, Gold,
// Platinum…), each a milestone on the customer's number of COMPLETED
// bookings. Stored as one setting (MEMBERSHIP_TIERS) that
// backend/src/lib/membershipTiers.ts reads; the customer app shows the
// customer's tier and progress on Profile and Rewards.

interface Tier {
  id: string;
  name: string;
  minBookings: string;
  color: string;
  benefits: string;
}

// Same as DEFAULT_MEMBERSHIP_TIERS in the backend, used until admin saves.
const DEFAULT_TIERS: Tier[] = [
  { id: "standard", name: "Standard", minBookings: "0", color: "#64748B", benefits: "Welcome to Needs2U" },
  { id: "silver", name: "Silver", minBookings: "10", color: "#94A3B8", benefits: "Bonus reward coins on bookings" },
  { id: "gold", name: "Gold", minBookings: "25", color: "#D97706", benefits: "Exclusive offers & faster support" },
  { id: "platinum", name: "Platinum", minBookings: "50", color: "#7C3AED", benefits: "Top-priority support & best offers" },
];

const newTier = (): Tier => ({
  id: `tier-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name: "",
  minBookings: "",
  color: "#0EA5E9",
  benefits: "",
});

export function MembershipTiersSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [tiers, setTiers] = useState<Tier[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const settings = await api.getSettings();
        if (cancelled) return;
        const raw = (Array.isArray(settings) ? settings : []).find((s: any) => s.key === "MEMBERSHIP_TIERS")?.value;
        let stored: any[] | null = null;
        try { stored = raw ? JSON.parse(raw) : null; } catch { stored = null; }
        setTiers(Array.isArray(stored) && stored.length > 0
          ? stored.map((t: any) => ({
              id: String(t.id || newTier().id),
              name: String(t.name || ""),
              minBookings: t.minBookings !== undefined && t.minBookings !== null ? String(t.minBookings) : "",
              color: /^#[0-9a-fA-F]{6}$/.test(String(t.color)) ? String(t.color) : "#64748B",
              benefits: String(t.benefits || ""),
            }))
          : DEFAULT_TIERS);
      } catch {
        toast.error("Could not load membership tiers");
        setTiers(DEFAULT_TIERS);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const patch = (id: string, change: Partial<Tier>) =>
    setTiers((list) => list.map((t) => (t.id === id ? { ...t, ...change } : t)));

  const save = async () => {
    if (tiers.length === 0) { toast.error("Add at least one tier"); return; }
    const seen = new Set<number>();
    for (const [i, t] of tiers.entries()) {
      const n = i + 1;
      const min = Number(t.minBookings);
      if (!t.name.trim()) { toast.error(`Tier ${n}: enter a name`); return; }
      if (t.minBookings === "" || !Number.isInteger(min) || min < 0) { toast.error(`Tier ${n}: bookings must be a whole number, 0 or more`); return; }
      if (seen.has(min)) { toast.error(`Two tiers need the same number of bookings (${min}). Each tier needs its own milestone.`); return; }
      seen.add(min);
    }
    if (!seen.has(0)) { toast.error("The first tier must start at 0 bookings, so every customer has a tier"); return; }

    const sorted = [...tiers].sort((a, b) => Number(a.minBookings) - Number(b.minBookings));
    setSaving(true);
    try {
      await api.updateSettings([{
        key: "MEMBERSHIP_TIERS",
        description: "Customer membership tiers by completed bookings (JSON)",
        value: JSON.stringify(sorted.map((t) => ({
          id: t.id,
          name: t.name.trim(),
          minBookings: Number(t.minBookings),
          color: t.color,
          benefits: t.benefits.trim(),
        }))),
      }]);
      setTiers(sorted);
      toast.success("Membership tiers saved");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || err?.response?.data?.message || "Could not save membership tiers");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2"><Crown className="h-4 w-4" />Membership Tiers</CardTitle>
          <CardDescription>
            Customers move up a tier when their number of completed bookings reaches the tier's milestone. The first tier
            starts at 0, so every customer has one. Shown on the customer's Profile and Rewards pages.
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={() => setTiers((list) => [...list, newTier()])}>
          <Plus className="h-3.5 w-3.5 mr-1" />Add tier
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <FormSkeleton label="Loading membership tiers" />
        ) : (
          <>
            <div className="space-y-3">
              {tiers.map((t, i) => (
                <div key={t.id} className="rounded-md border border-border p-3">
                  <div className="grid grid-cols-1 md:grid-cols-[1fr_150px_90px_2fr_auto] gap-3 items-end">
                    <div className="space-y-1.5">
                      <Label className="text-xs">Tier name</Label>
                      <Input value={t.name} placeholder="e.g. Gold" onChange={(e) => patch(t.id, { name: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Completed bookings</Label>
                      <Input type="number" min={0} step={1} value={t.minBookings} placeholder="e.g. 10" onChange={(e) => patch(t.id, { minBookings: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Colour</Label>
                      <Input type="color" className="h-9 p-1" value={t.color} onChange={(e) => patch(t.id, { color: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Benefits (shown to customer)</Label>
                      <Input value={t.benefits} maxLength={140} placeholder="e.g. Priority support" onChange={(e) => patch(t.id, { benefits: e.target.value })} />
                    </div>
                    <Button size="icon" variant="ghost" className="h-9 w-9 text-destructive" aria-label={`Remove tier ${i + 1}`} onClick={() => setTiers((list) => list.filter((x) => x.id !== t.id))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="text-[11px] text-muted-foreground mt-3">
              Tiers are sorted by bookings when saved. Only completed bookings count; cancelled ones don't.
            </div>
            <Button className="mt-4" onClick={save} disabled={saving}>
              <Save className="h-3.5 w-3.5 mr-1.5" />{saving ? "Saving…" : "Save membership tiers"}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export default MembershipTiersSettings;
