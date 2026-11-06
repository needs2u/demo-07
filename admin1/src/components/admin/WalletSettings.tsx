import { useEffect, useMemo, useState } from "react";
import { FormSkeleton } from "@/components/admin/Loading";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { Plus, Save, Trash2 } from "lucide-react";

// Settings > Wallet. Two things are set here, both stored as ordinary
// settings (see backend/src/lib/walletSettings.ts, which reads them):
//   PARTNER_MIN_WALLET_BALANCE  what a partner must keep in the wallet
//   WALLET_OFFERS               discounts for customers who pay by wallet

type Scope = "all" | "category" | "service";

interface Offer {
  id: string;
  scope: Scope;
  targetId: string;
  targetName: string;
  type: "percent" | "flat";
  value: string;
  maxDiscount: string;
  minOrder: string;
  active: boolean;
}

const selectClass =
  "h-9 w-full rounded-md border border-input bg-background px-2 text-sm focus:outline-none focus:ring-1 focus:ring-ring";

const newOffer = (): Offer => ({
  id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  scope: "all",
  targetId: "",
  targetName: "",
  type: "percent",
  value: "",
  maxDiscount: "",
  minOrder: "",
  active: true,
});

const idOf = (row: any): string => String(row?.id || row?._id || "");

export function WalletSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [minBalance, setMinBalance] = useState("0");
  const [offers, setOffers] = useState<Offer[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [settings, cats, subs] = await Promise.all([
          api.getSettings(),
          api.getCategories().catch(() => []),
          api.getAllSubcategories().catch(() => []),
        ]);
        if (cancelled) return;
        const byKey: Record<string, string> = {};
        (Array.isArray(settings) ? settings : []).forEach((s: any) => { byKey[s.key] = s.value; });
        setMinBalance(String(Number(byKey.PARTNER_MIN_WALLET_BALANCE) || 0));
        let stored: any[] = [];
        try { stored = JSON.parse(byKey.WALLET_OFFERS || "[]"); } catch { stored = []; }
        setOffers((Array.isArray(stored) ? stored : []).map((o: any) => ({
          id: String(o.id || newOffer().id),
          scope: o.scope === "category" || o.scope === "service" ? o.scope : "all",
          targetId: o.targetId ? String(o.targetId) : "",
          targetName: o.targetName ? String(o.targetName) : "",
          type: o.type === "flat" ? "flat" : "percent",
          value: o.value ? String(o.value) : "",
          maxDiscount: o.maxDiscount ? String(o.maxDiscount) : "",
          minOrder: o.minOrder ? String(o.minOrder) : "",
          active: o.active !== false,
        })));
        setCategories(Array.isArray(cats) ? cats : []);
        setServices(Array.isArray(subs) ? subs : []);
      } catch {
        toast.error("Could not load wallet settings");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => String(a.name).localeCompare(String(b.name))),
    [categories],
  );
  const categoryName = useMemo(() => {
    const map: Record<string, string> = {};
    categories.forEach((c) => { map[idOf(c)] = c.name; });
    return map;
  }, [categories]);
  const sortedServices = useMemo(
    () => [...services].sort((a, b) => String(a.name).localeCompare(String(b.name))),
    [services],
  );

  const patch = (id: string, change: Partial<Offer>) =>
    setOffers((list) => list.map((o) => (o.id === id ? { ...o, ...change } : o)));

  const save = async () => {
    const min = Number(minBalance);
    if (!Number.isFinite(min) || min < 0) {
      toast.error("Minimum balance must be 0 or more");
      return;
    }
    for (const [i, o] of offers.entries()) {
      const n = i + 1;
      const value = Number(o.value);
      if (!Number.isFinite(value) || value <= 0) { toast.error(`Offer ${n}: enter a discount greater than 0`); return; }
      if (o.type === "percent" && value > 100) { toast.error(`Offer ${n}: a percentage cannot be more than 100`); return; }
      if (o.scope !== "all" && !o.targetId) { toast.error(`Offer ${n}: choose the ${o.scope === "category" ? "category" : "service"}`); return; }
    }
    setSaving(true);
    try {
      await api.updateSettings([
        { key: "PARTNER_MIN_WALLET_BALANCE", value: String(min), description: "Balance a partner must keep in the wallet (INR)" },
        {
          key: "WALLET_OFFERS",
          description: "Discounts for customers who pay by wallet (JSON)",
          value: JSON.stringify(offers.map((o) => ({
            id: o.id,
            scope: o.scope,
            targetId: o.scope === "all" ? null : o.targetId,
            targetName: o.scope === "all" ? null : o.targetName,
            type: o.type,
            value: Number(o.value),
            maxDiscount: o.type === "percent" ? Math.max(0, Number(o.maxDiscount) || 0) : 0,
            minOrder: Math.max(0, Number(o.minOrder) || 0),
            active: o.active,
          }))),
        },
      ]);
      toast.success("Wallet settings saved");
    } catch (err: any) {
      toast.error(err?.response?.data?.error || err?.response?.data?.message || "Could not save wallet settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <FormSkeleton label="Loading wallet settings" />;

  return (
    <div>
      <div className="rounded-lg border border-border bg-card p-5 mb-4">
        <div className="mb-4">
          <div className="text-sm font-semibold">Partner wallet</div>
          <div className="text-xs text-muted-foreground mt-0.5">
            The balance every partner must keep in the wallet. A withdrawal cannot take the wallet below it. 0 = no minimum.
          </div>
        </div>
        <div className="max-w-xs space-y-1.5">
          <Label className="text-xs">Minimum balance (₹)</Label>
          <Input type="number" min={0} className="font-bold text-base" value={minBalance} onChange={(e) => setMinBalance(e.target.value)} />
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-5 mb-4">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <div className="text-sm font-semibold">Wallet payment offers</div>
            <div className="text-xs text-muted-foreground mt-0.5">
              Discounts a customer gets for paying by wallet, shown next to Wallet on the payment page. An offer on a
              service is used before one on its category, and that before the offer for all bookings.
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={() => setOffers((list) => [...list, newOffer()])}>
            <Plus className="h-3.5 w-3.5 mr-1.5" />Add offer
          </Button>
        </div>

        {offers.length === 0 ? (
          <div className="text-sm text-muted-foreground border border-dashed border-border rounded-md p-6 text-center">
            No wallet offers yet. Customers pay the normal price when they use the wallet.
          </div>
        ) : (
          <div className="space-y-3">
            {offers.map((o, i) => (
              <div key={o.id} className="rounded-md border border-border p-3">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs font-semibold text-muted-foreground">Offer {i + 1}</div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 text-xs">
                      <Switch checked={o.active} onCheckedChange={(v) => patch(o.id, { active: v })} />
                      {o.active ? "On" : "Off"}
                    </label>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" aria-label={`Remove offer ${i + 1}`} onClick={() => setOffers((list) => list.filter((x) => x.id !== o.id))}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Applies to</Label>
                    <select className={selectClass} value={o.scope} onChange={(e) => patch(o.id, { scope: e.target.value as Scope, targetId: "", targetName: "" })}>
                      <option value="all">All bookings</option>
                      <option value="category">One category</option>
                      <option value="service">One service</option>
                    </select>
                  </div>
                  {o.scope === "category" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Category</Label>
                      <select className={selectClass} value={o.targetId} onChange={(e) => patch(o.id, { targetId: e.target.value, targetName: categoryName[e.target.value] || "" })}>
                        <option value="">Choose a category</option>
                        {sortedCategories.map((c) => <option key={idOf(c)} value={idOf(c)}>{c.name}</option>)}
                      </select>
                    </div>
                  )}
                  {o.scope === "service" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Service</Label>
                      <select
                        className={selectClass}
                        value={o.targetId}
                        onChange={(e) => patch(o.id, { targetId: e.target.value, targetName: services.find((s) => idOf(s) === e.target.value)?.name || "" })}
                      >
                        <option value="">Choose a service</option>
                        {sortedServices.map((s) => (
                          <option key={idOf(s)} value={idOf(s)}>
                            {s.name}{categoryName[s.categoryId] ? ` (${categoryName[s.categoryId]})` : ""}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label className="text-xs">Discount type</Label>
                    <select className={selectClass} value={o.type} onChange={(e) => patch(o.id, { type: e.target.value as Offer["type"] })}>
                      <option value="percent">Percentage (%)</option>
                      <option value="flat">Flat amount (₹)</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">{o.type === "percent" ? "Discount (%)" : "Discount (₹)"}</Label>
                    <Input type="number" min={0} max={o.type === "percent" ? 100 : undefined} value={o.value} onChange={(e) => patch(o.id, { value: e.target.value })} />
                  </div>
                  {o.type === "percent" && (
                    <div className="space-y-1.5">
                      <Label className="text-xs">Maximum discount (₹)</Label>
                      <Input type="number" min={0} placeholder="No limit" value={o.maxDiscount} onChange={(e) => patch(o.id, { maxDiscount: e.target.value })} />
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label className="text-xs">Minimum bill (₹)</Label>
                    <Input type="number" min={0} placeholder="Any amount" value={o.minOrder} onChange={(e) => patch(o.id, { minOrder: e.target.value })} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Button onClick={save} disabled={saving}>
        <Save className="h-3.5 w-3.5 mr-1.5" />{saving ? "Saving…" : "Save wallet settings"}
      </Button>
    </div>
  );
}

export default WalletSettings;
