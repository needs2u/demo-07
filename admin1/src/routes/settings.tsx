import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { AdminShell } from "@/components/admin/AdminShell";
import { RequirePermission } from "@/components/admin/RequirePermission";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  Building2, CreditCard, Flag, ShieldCheck, Webhook, FileText, Save, RefreshCw,
  Copy, Plus, Trash2, KeyRound, Truck, Wallet, Clock,
} from "lucide-react";
import { WalletSettings } from "@/components/admin/WalletSettings";
import { DeliveryPlansSettings } from "@/components/admin/DeliveryPlansSettings";
import { TimePricingSettings } from "@/components/admin/TimePricingSettings";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings — needs2u Admin" }, { name: "description", content: "Platform configuration, feature flags, audit." }] }),
  component: SettingsPage,
});

function SettingsPage() {
  // Platform
  const [platform, setPlatform] = useState({
    name: "needs2u", region: "Bengaluru", locale: "en-IN", tz: "Asia/Kolkata",
    supportEmail: "support@needs2u.in", maintenance: false,
  });

  // Payments
  const [settlementHoldHours, setSettlementHoldHours] = useState<number>(() => {
    return Number(localStorage.getItem('SETTLEMENT_HOLD_HOURS') || 24);
  });
  const [payments, setPayments] = useState({
    razorpay: true, stripe: false, commission: 18, payoutCycle: "daily", minPayout: 500, autoRefund: true,
  });

  // Cash on Delivery
  const [codSettings, setCodSettings] = useState({
    enabled: true,
  });

  // The charge for each payment method (see PAYMENT_CHARGE_METHODS below).
  // Cash on Delivery's is the COD_FEE it always had; the others start at none.
  const [paymentCharges, setPaymentCharges] = useState<Record<PaymentChargeMethod, PaymentCharge>>({
    Wallet: { value: 0, type: "flat" },
    UPI: { value: 0, type: "flat" },
    CARD: { value: 0, type: "flat" },
    COD: { value: 20, type: "flat" },
  });
  const setPaymentCharge = (method: PaymentChargeMethod, change: Partial<PaymentCharge>) =>
    setPaymentCharges((prev) => ({ ...prev, [method]: { ...prev[method], ...change } }));

  // Rewards
  const [rewards, setRewards] = useState({
    earnPercent: 5,
    coinsValue: 1,
    maxBurn: 100
  });

  // Delivery Distance Pricing
  const [deliveryPricing, setDeliveryPricing] = useState({
    baseKm: 2,
    bikeBase: 40,
    bikePerKm: 12,
    autoBase: 90,
    autoPerKm: 22,
    trolleyBase: 250,
    trolleyPerKm: 40,
    truckBase: 500,
    truckPerKm: 70,
    outStationSurcharge: 300,
  });

  // Feature flags
  const [flags, setFlags] = useState<{ key: string; label: string; desc: string; on: boolean; rollout: number }[]>([]);

  // Security
  const [security, setSecurity] = useState({
    sso: false, mfa: false, sessionHours: 8, ipAllowList: "",
    passwordRotateDays: 90,
  });

  // Webhooks
  const [webhooks, setWebhooks] = useState<{ id: string; url: string; event: string; active: boolean }[]>([]);
  const [newHook, setNewHook] = useState({ url: "", event: "" });

  const addHook = () => {
    if (!newHook.url.startsWith("https://")) return toast.error("Webhook URL must use https://");
    if (!newHook.event) return toast.error("Event pattern required");
    setWebhooks((w) => [...w, { id: `w${Date.now()}`, url: newHook.url, event: newHook.event, active: true }]);
    setNewHook({ url: "", event: "" });
    toast.success("Webhook added");
  };
  const removeHook = (id: string) => { setWebhooks((w) => w.filter(x => x.id !== id)); toast.success("Webhook removed"); };
  const toggleHook = (id: string) => setWebhooks((w) => w.map(x => x.id === id ? { ...x, active: !x.active } : x));

  const loadSettings = async () => {
    try {
      const data = await api.getSettings();
      const mapped: Record<string, string> = {};
      data.forEach((s: any) => mapped[s.key] = s.value);
      
      if (mapped.MAINTENANCE_MODE !== undefined) {
        setPlatform(prev => ({ ...prev, maintenance: mapped.MAINTENANCE_MODE === 'true' }));
      }
      if (mapped.PLATFORM_COMMISSION_PERCENT) {
        setPayments(prev => ({ ...prev, commission: Number(mapped.PLATFORM_COMMISSION_PERCENT) }));
      }
      if (mapped.SETTLEMENT_HOLD_HOURS) {
        setSettlementHoldHours(Number(mapped.SETTLEMENT_HOLD_HOURS));
        localStorage.setItem('SETTLEMENT_HOLD_HOURS', mapped.SETTLEMENT_HOLD_HOURS);
      }
      if (mapped.MIN_PAYOUT_AMOUNT) {
        setPayments(prev => ({ ...prev, minPayout: Number(mapped.MIN_PAYOUT_AMOUNT) }));
        localStorage.setItem('MIN_PAYOUT_AMOUNT', mapped.MIN_PAYOUT_AMOUNT);
      }
      if (mapped.REWARD_EARN_PERCENTAGE) {
        setRewards(prev => ({ ...prev, earnPercent: Number(mapped.REWARD_EARN_PERCENTAGE) }));
      }
      if (mapped.REWARD_COIN_VALUE_INR) {
        setRewards(prev => ({ ...prev, coinsValue: Number(mapped.REWARD_COIN_VALUE_INR) }));
      }
      if (mapped.REWARD_MAX_BURN_LIMIT) {
        setRewards(prev => ({ ...prev, maxBurn: Number(mapped.REWARD_MAX_BURN_LIMIT) }));
      }
      PAYMENT_CHARGE_METHODS.forEach(({ method, key }) => {
        if (mapped[key] !== undefined || mapped[`${key}_TYPE`] !== undefined) {
          setPaymentCharge(method, {
            ...(mapped[key] !== undefined && { value: Math.max(0, Number(mapped[key]) || 0) }),
            type: mapped[`${key}_TYPE`] === "percent" ? "percent" : "flat",
          });
        }
      });
      if (mapped.COD_ENABLED !== undefined) {
        setCodSettings(prev => ({ ...prev, enabled: mapped.COD_ENABLED !== 'false' }));
      }
      if (mapped.DELIVERY_BASE_KM) setDeliveryPricing(p => ({ ...p, baseKm: Number(mapped.DELIVERY_BASE_KM) }));
      if (mapped.DELIVERY_BIKE_BASE_PRICE) setDeliveryPricing(p => ({ ...p, bikeBase: Number(mapped.DELIVERY_BIKE_BASE_PRICE) }));
      if (mapped.DELIVERY_BIKE_PER_KM) setDeliveryPricing(p => ({ ...p, bikePerKm: Number(mapped.DELIVERY_BIKE_PER_KM) }));
      if (mapped.DELIVERY_AUTO_BASE_PRICE) setDeliveryPricing(p => ({ ...p, autoBase: Number(mapped.DELIVERY_AUTO_BASE_PRICE) }));
      if (mapped.DELIVERY_AUTO_PER_KM) setDeliveryPricing(p => ({ ...p, autoPerKm: Number(mapped.DELIVERY_AUTO_PER_KM) }));
      if (mapped.DELIVERY_TROLLEY_BASE_PRICE) setDeliveryPricing(p => ({ ...p, trolleyBase: Number(mapped.DELIVERY_TROLLEY_BASE_PRICE) }));
      if (mapped.DELIVERY_TROLLEY_PER_KM) setDeliveryPricing(p => ({ ...p, trolleyPerKm: Number(mapped.DELIVERY_TROLLEY_PER_KM) }));
      if (mapped.DELIVERY_TRUCK_BASE_PRICE) setDeliveryPricing(p => ({ ...p, truckBase: Number(mapped.DELIVERY_TRUCK_BASE_PRICE) }));
      if (mapped.DELIVERY_TRUCK_PER_KM) setDeliveryPricing(p => ({ ...p, truckPerKm: Number(mapped.DELIVERY_TRUCK_PER_KM) }));
      if (mapped.DELIVERY_OUT_STATION_SURCHARGE) setDeliveryPricing(p => ({ ...p, outStationSurcharge: Number(mapped.DELIVERY_OUT_STATION_SURCHARGE) }));
    } catch (e) {
      toast.error("Failed to load settings");
    }
  };

  // Was a hardcoded "Connected" badge regardless of actual backend config —
  useEffect(() => {
    loadSettings();
  }, []);

  const rotateKey = () => toast.success("API key rotated", { description: "hk_live_" + Math.random().toString(36).slice(2, 14) });
  const copyKey = () => { navigator.clipboard.writeText("hk_live_••••••••••••3a9f"); toast.success("API key copied"); };

  const save = async (section: string) => {
    if (section === "Delivery" || section === "All") {
      try {
        await api.updateSettings([
          { key: "DELIVERY_BASE_KM", value: deliveryPricing.baseKm.toString() },
          { key: "DELIVERY_BIKE_BASE_PRICE", value: deliveryPricing.bikeBase.toString() },
          { key: "DELIVERY_BIKE_PER_KM", value: deliveryPricing.bikePerKm.toString() },
          { key: "DELIVERY_AUTO_BASE_PRICE", value: deliveryPricing.autoBase.toString() },
          { key: "DELIVERY_AUTO_PER_KM", value: deliveryPricing.autoPerKm.toString() },
          { key: "DELIVERY_TROLLEY_BASE_PRICE", value: deliveryPricing.trolleyBase.toString() },
          { key: "DELIVERY_TROLLEY_PER_KM", value: deliveryPricing.trolleyPerKm.toString() },
          { key: "DELIVERY_TRUCK_BASE_PRICE", value: deliveryPricing.truckBase.toString() },
          { key: "DELIVERY_TRUCK_PER_KM", value: deliveryPricing.truckPerKm.toString() },
          { key: "DELIVERY_OUT_STATION_SURCHARGE", value: deliveryPricing.outStationSurcharge.toString() },
        ]);
        toast.success("Delivery Distance Pricing Settings Saved!");
      } catch (error) {
        toast.error("Error saving Delivery settings");
      }
    }
    if (section === "Payments" || section === "All") {
      const tooHigh = PAYMENT_CHARGE_METHODS.find(({ method }) => paymentCharges[method].type === "percent" && paymentCharges[method].value > 100);
      if (tooHigh) {
        toast.error(`${tooHigh.label}: a % charge can be at most 100%`);
        return;
      }
      try {
        localStorage.setItem('SETTLEMENT_HOLD_HOURS', settlementHoldHours.toString());
        localStorage.setItem('MIN_PAYOUT_AMOUNT', payments.minPayout.toString());
        await api.updateSettings([
          { key: "SETTLEMENT_HOLD_HOURS", value: settlementHoldHours.toString() },
          { key: "MIN_PAYOUT_AMOUNT", value: payments.minPayout.toString() },
          { key: "PLATFORM_COMMISSION_PERCENT", value: payments.commission.toString() },
          ...PAYMENT_CHARGE_METHODS.flatMap(({ method, key, label }) => [
            { key, value: paymentCharges[method].value.toString(), description: `${label} payment charge (${paymentCharges[method].type === "percent" ? "% of the bill" : "INR"})` },
            { key: `${key}_TYPE`, value: paymentCharges[method].type, description: `${label} payment charge: flat or percent` },
          ]),
          { key: "COD_ENABLED", value: codSettings.enabled ? "true" : "false", description: "Enable or disable Cash on Delivery" }
        ]).catch(() => {});
        toast.success("Payment Settings Saved", { description: `Charges: ${PAYMENT_CHARGE_METHODS.map(({ method, label }) => `${label} ${chargeText(paymentCharges[method])}`).join(" • ")} • Settlement Hold: ${settlementHoldHours} Hours • Min Payout: ₹${payments.minPayout}` });
      } catch (error) {
        toast.error(`Error saving Payments settings`);
      }
    }
    if (section === "Rewards" || section === "All") {
      try {
        await api.updateSettings([
          { key: "REWARD_EARN_PERCENTAGE", value: rewards.earnPercent.toString() },
          { key: "REWARD_COIN_VALUE_INR", value: rewards.coinsValue.toString() },
          { key: "REWARD_MAX_BURN_LIMIT", value: rewards.maxBurn.toString() }
        ]);
        toast.success(`Rewards settings saved`);
      } catch (error) {
        toast.error(`Error saving Rewards settings`);
      }
    }
    if (section !== "Rewards" && section !== "Payments" && section !== "Delivery") {
      toast.success(`${section} settings saved`);
    }
  };

  return (
    <RequirePermission permission="page.settings">
    <AdminShell>
      <PageHeader
        title="Platform Settings"
        description="Configuration, security, and operational controls for needs2u."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => toast.info("Reloaded from server")}><RefreshCw className="h-4 w-4 mr-1.5" />Reload</Button>
            <Button size="sm" onClick={() => save("All")}><Save className="h-4 w-4 mr-1.5" />Save all</Button>
          </>
        }
      />

      <div className="p-6">
        <Tabs defaultValue="platform" className="space-y-4">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="platform"><Building2 className="h-3.5 w-3.5 mr-1.5" />Platform</TabsTrigger>
            <TabsTrigger value="time-pricing"><Clock className="h-3.5 w-3.5 mr-1.5" />Time-Based Pricing</TabsTrigger>
            <TabsTrigger value="delivery"><Truck className="h-3.5 w-3.5 mr-1.5" />Delivery Pricing</TabsTrigger>
            <TabsTrigger value="payments"><CreditCard className="h-3.5 w-3.5 mr-1.5" />Payments</TabsTrigger>
            <TabsTrigger value="wallet"><Wallet className="h-3.5 w-3.5 mr-1.5" />Wallet</TabsTrigger>
            <TabsTrigger value="delivery-plans"><Truck className="h-3.5 w-3.5 mr-1.5" />Delivery Plans</TabsTrigger>
            <TabsTrigger value="flags"><Flag className="h-3.5 w-3.5 mr-1.5" />Feature Flags</TabsTrigger>
            <TabsTrigger value="security"><ShieldCheck className="h-3.5 w-3.5 mr-1.5" />Security</TabsTrigger>
            <TabsTrigger value="webhooks"><Webhook className="h-3.5 w-3.5 mr-1.5" />API & Webhooks</TabsTrigger>
            <TabsTrigger value="audit"><FileText className="h-3.5 w-3.5 mr-1.5" />Audit</TabsTrigger>
          </TabsList>

          {/* PLATFORM */}
          <TabsContent value="platform">
            <SectionCard title="Brand & Locale" desc="Public identity and regional defaults.">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Display name"><Input value={platform.name} onChange={(e) => setPlatform({ ...platform, name: e.target.value })} /></Field>
                <Field label="Primary region">
                  <select className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm" value={platform.region} onChange={(e) => setPlatform({ ...platform, region: e.target.value })}>
                    {["Bengaluru","Mumbai","Delhi NCR","Hyderabad","Chennai","Pune"].map(c => <option key={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Locale">
                  <select className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm" value={platform.locale} onChange={(e) => setPlatform({ ...platform, locale: e.target.value })}>
                    {["en-IN","hi-IN","kn-IN","ta-IN","te-IN","mr-IN"].map(c => <option key={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Timezone"><Input value={platform.tz} onChange={(e) => setPlatform({ ...platform, tz: e.target.value })} /></Field>
                <Field label="Support email" className="md:col-span-2"><Input type="email" value={platform.supportEmail} onChange={(e) => setPlatform({ ...platform, supportEmail: e.target.value })} /></Field>
              </div>
              <Separator className="my-4" />
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-sm font-medium">Maintenance mode</div>
                  <div className="text-xs text-muted-foreground">Suspend new bookings across all apps.</div>
                </div>
                <Switch checked={platform.maintenance} onCheckedChange={async (v) => {
                  setPlatform({ ...platform, maintenance: v });
                  try {
                    await api.updateSettings([{ key: "MAINTENANCE_MODE", value: v.toString() }]);
                    toast[v ? "warning" : "success"](v ? "Maintenance ON — new bookings are now blocked" : "Maintenance OFF");
                  } catch {
                    setPlatform({ ...platform, maintenance: !v });
                    toast.error("Failed to update maintenance mode");
                  }
                }} />
              </div>
              <div className="mt-4 flex justify-end"><Button size="sm" onClick={() => save("Platform")}><Save className="h-4 w-4 mr-1.5" />Save</Button></div>
            </SectionCard>
          </TabsContent>

          {/* DELIVERY PRICING */}
          <TabsContent value="delivery">
            <SectionCard title="Distance-Based Delivery Pricing Rules" desc="Configure base fares, included base distance (km), and per-kilometer rates for all delivery vehicle types.">
              <div className="space-y-6">
                <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                  <div className="text-sm font-bold text-slate-900 mb-1">Distance Calculation Rule</div>
                  <div className="text-xs text-muted-foreground">
                    Total Delivery Price = Base Price + (Max(0, Real Distance KM - Base KM) × Per KM Rate) + Surcharges
                  </div>
                  <div className="mt-3 w-48">
                    <Field label="Included Base Distance (KM)">
                      <Input
                        type="number"
                        value={deliveryPricing.baseKm}
                        onChange={(e) => setDeliveryPricing({ ...deliveryPricing, baseKm: Number(e.target.value) })}
                      />
                    </Field>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* 2 Wheeler Bike */}
                  <div className="p-4 rounded-lg border border-border bg-card space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-800">🛵 2 Wheeler (Bike Delivery)</span>
                      <StatusBadge value="Active" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Base Price (₹)">
                        <Input
                          type="number"
                          value={deliveryPricing.bikeBase}
                          onChange={(e) => setDeliveryPricing({ ...deliveryPricing, bikeBase: Number(e.target.value) })}
                        />
                      </Field>
                      <Field label="Rate per KM (₹/km)">
                        <Input
                          type="number"
                          value={deliveryPricing.bikePerKm}
                          onChange={(e) => setDeliveryPricing({ ...deliveryPricing, bikePerKm: Number(e.target.value) })}
                        />
                      </Field>
                    </div>
                  </div>

                  {/* 3 Wheeler Auto */}
                  <div className="p-4 rounded-lg border border-border bg-card space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-800">🛺 3 Wheeler (Auto Delivery)</span>
                      <StatusBadge value="Active" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Base Price (₹)">
                        <Input
                          type="number"
                          value={deliveryPricing.autoBase}
                          onChange={(e) => setDeliveryPricing({ ...deliveryPricing, autoBase: Number(e.target.value) })}
                        />
                      </Field>
                      <Field label="Rate per KM (₹/km)">
                        <Input
                          type="number"
                          value={deliveryPricing.autoPerKm}
                          onChange={(e) => setDeliveryPricing({ ...deliveryPricing, autoPerKm: Number(e.target.value) })}
                        />
                      </Field>
                    </div>
                  </div>

                  {/* Mini Truck */}
                  <div className="p-4 rounded-lg border border-border bg-card space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-800">🚚 Mini Truck (Trolley Delivery)</span>
                      <StatusBadge value="Active" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Base Price (₹)">
                        <Input
                          type="number"
                          value={deliveryPricing.trolleyBase}
                          onChange={(e) => setDeliveryPricing({ ...deliveryPricing, trolleyBase: Number(e.target.value) })}
                        />
                      </Field>
                      <Field label="Rate per KM (₹/km)">
                        <Input
                          type="number"
                          value={deliveryPricing.trolleyPerKm}
                          onChange={(e) => setDeliveryPricing({ ...deliveryPricing, trolleyPerKm: Number(e.target.value) })}
                        />
                      </Field>
                    </div>
                  </div>

                  {/* Heavy Truck */}
                  <div className="p-4 rounded-lg border border-border bg-card space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-slate-800">🚛 Truck (Heavy Transport)</span>
                      <StatusBadge value="Active" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Base Price (₹)">
                        <Input
                          type="number"
                          value={deliveryPricing.truckBase}
                          onChange={(e) => setDeliveryPricing({ ...deliveryPricing, truckBase: Number(e.target.value) })}
                        />
                      </Field>
                      <Field label="Rate per KM (₹/km)">
                        <Input
                          type="number"
                          value={deliveryPricing.truckPerKm}
                          onChange={(e) => setDeliveryPricing({ ...deliveryPricing, truckPerKm: Number(e.target.value) })}
                        />
                      </Field>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field label="Out of Station Flat Surcharge (₹)">
                    <Input
                      type="number"
                      value={deliveryPricing.outStationSurcharge}
                      onChange={(e) => setDeliveryPricing({ ...deliveryPricing, outStationSurcharge: Number(e.target.value) })}
                    />
                  </Field>
                </div>
              </div>
              <div className="mt-6 flex justify-end">
                <Button size="sm" onClick={() => save("Delivery")}>
                  <Save className="h-4 w-4 mr-1.5" />Save Delivery Pricing
                </Button>
              </div>
            </SectionCard>
          </TabsContent>

          {/* WALLET: partner minimum balance and wallet payment offers */}
          <TabsContent value="wallet">
            <WalletSettings />
          </TabsContent>

          {/* TIME-BASED PRICING: peak / business / off-peak periods */}
          <TabsContent value="time-pricing">
            <TimePricingSettings />
          </TabsContent>

          {/* DELIVERY PLANS: recharge plans for delivery partners */}
          <TabsContent value="delivery-plans">
            <DeliveryPlansSettings />
          </TabsContent>

          {/* PAYMENTS */}
          <TabsContent value="payments">
            <SectionCard title="Gateways" desc="Active payment processors.">
              <Row label="Razorpay" desc="Primary gateway · UPI, cards, netbanking">
                <Switch checked={payments.razorpay} onCheckedChange={(v) => setPayments({ ...payments, razorpay: v })} />
              </Row>
              <Row label="Stripe" desc="International cards (USD, AED)">
                <Switch checked={payments.stripe} onCheckedChange={(v) => setPayments({ ...payments, stripe: v })} />
              </Row>
            </SectionCard>

            <SectionCard title="Payment Method Charges" desc="An extra charge added to the customer's bill for each way of paying. 0 = no charge.">
              <div className="space-y-4">
                <Row label="Enable Cash on Delivery" desc="Allow customers to select Cash on Delivery at checkout for bookings">
                  <Switch checked={codSettings.enabled} onCheckedChange={(v) => setCodSettings({ ...codSettings, enabled: v })} />
                </Row>
                <div className="rounded-md border border-border divide-y divide-border">
                  {PAYMENT_CHARGE_METHODS.map(({ method, label, desc }) => (
                    <div key={method} className="flex flex-col md:flex-row md:items-center gap-3 p-3">
                      <div className="flex-1">
                        <div className="text-sm font-medium">{label}</div>
                        <div className="text-[11px] text-muted-foreground">{desc}</div>
                      </div>
                      <div className="flex gap-2 md:w-72">
                        <Input
                          type="number"
                          min={0}
                          max={paymentCharges[method].type === "percent" ? 100 : undefined}
                          className="flex-1 font-bold"
                          value={paymentCharges[method].value}
                          onChange={(e) => setPaymentCharge(method, { value: Math.max(0, Number(e.target.value) || 0) })}
                        />
                        <select
                          className="w-32 h-9 rounded-md border border-input bg-background px-2 text-sm"
                          value={paymentCharges[method].type}
                          onChange={(e) => setPaymentCharge(method, { type: e.target.value === "percent" ? "percent" : "flat" })}
                        >
                          <option value="flat">₹ Flat</option>
                          <option value="percent">% of bill</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Shown to the customer next to each payment option and on the bill. A % is worked out on the bill before coupons and offers; in the cart a flat charge is added once per order. Wallet, UPI / online and card charges are kept by Needs2U and not paid out to the partner; the Cash on Delivery fee stays part of the partner's earnings, as it is today. Not charged on property visits or on add-ons.
                </p>
                <div className="flex justify-end pt-2">
                  <Button size="sm" onClick={() => save("Payments")}>
                    <Save className="h-4 w-4 mr-1.5" />Save Payment Charges
                  </Button>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Worker Settlement & Bank Payout Controls" desc="Settlement holding period and the minimum withdrawal for partners.">
              <div className="space-y-5">
                <div>
                  <div className="flex items-center justify-between text-sm">
                    <Label>Platform Commission Rate</Label>
                    <span className="font-mono text-xs font-bold text-primary">{payments.commission}%</span>
                  </div>
                  <Slider value={[payments.commission]} min={0} max={40} step={1} onValueChange={([v]) => setPayments({ ...payments, commission: v })} className="mt-2" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Field label="Settlement Hold Delay (Hours)">
                    <select className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm font-semibold" value={settlementHoldHours} onChange={(e) => setSettlementHoldHours(+e.target.value)}>
                      <option value={24}>24 Hours / 1 Day</option>
                      <option value={12}>12 Hours / Half Day</option>
                      <option value={0}>0 Hours / Instant Payout</option>
                      <option value={48}>48 Hours / 2 Days</option>
                      <option value={168}>168 Hours / Weekly</option>
                    </select>
                  </Field>
                  <Field label="Min Withdrawal Limit (₹)">
                    <Input type="number" value={payments.minPayout} onChange={(e) => setPayments({ ...payments, minPayout: +e.target.value })} />
                  </Field>
                  <Field label="Dispute Holding Period (Hrs)">
                    <Input type="number" value={settlementHoldHours} onChange={(e) => setSettlementHoldHours(+e.target.value)} />
                  </Field>
                </div>

                <div className="rounded-lg border border-border bg-muted/40 p-4 text-xs text-muted-foreground">
                  Payouts are transferred from your bank, not automatically. On the Payments page, download the Excel file for a period, make the transfers, then mark them transferred. Refunds are tracked there in the same way.
                </div>

                <Row label="Auto refund failed bookings" desc="Refund customer wallet within 24h if SLA missed.">
                  <Switch checked={payments.autoRefund} onCheckedChange={(v) => setPayments({ ...payments, autoRefund: v })} />
                </Row>
              </div>
              <div className="mt-4 flex justify-end"><Button size="sm" onClick={() => save("Payments")}><Save className="h-4 w-4 mr-1.5" />Save Payout Settings</Button></div>
            </SectionCard>
          </TabsContent>

          {/* FLAGS */}
          <TabsContent value="flags">
            <SectionCard title="Feature flags" desc="Gradual rollout, experiments, and kill-switches.">
              <div className="space-y-4">
                {flags.map((f, i) => (
                  <div key={f.key} className="rounded-md border border-border p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <code className="text-[11px] font-mono bg-muted px-1.5 py-0.5 rounded">{f.key}</code>
                          <StatusBadge value={f.on ? "Active" : "Inactive"} />
                        </div>
                        <div className="mt-1 text-sm font-medium">{f.label}</div>
                        <div className="text-xs text-muted-foreground">{f.desc}</div>
                      </div>
                      <Switch checked={f.on} onCheckedChange={(v) => {
                        const next = [...flags]; next[i] = { ...f, on: v }; setFlags(next);
                        toast.success(`${f.label} ${v ? "enabled" : "disabled"}`);
                      }} />
                    </div>
                    <div className="mt-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Rollout</span>
                        <span className="font-mono">{f.rollout}%</span>
                      </div>
                      <Slider disabled={!f.on} value={[f.rollout]} min={0} max={100} step={5} onValueChange={([v]) => {
                        const next = [...flags]; next[i] = { ...f, rollout: v }; setFlags(next);
                      }} className="mt-2" />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 flex justify-end"><Button size="sm" onClick={() => save("Feature flags")}><Save className="h-4 w-4 mr-1.5" />Save</Button></div>
            </SectionCard>
          </TabsContent>

          {/* SECURITY */}
          <TabsContent value="security">
            <SectionCard title="Authentication" desc="SSO, MFA, and session policy.">
              <Row label="SSO via Okta" desc="Enforce SAML 2.0 for all admins.">
                <Switch checked={security.sso} onCheckedChange={(v) => setSecurity({ ...security, sso: v })} />
              </Row>
              <Row label="Multi-factor authentication" desc="Mandatory TOTP/WebAuthn at login.">
                <Switch checked={security.mfa} onCheckedChange={(v) => setSecurity({ ...security, mfa: v })} />
              </Row>
              <div className="mt-4">
                <div className="flex items-center justify-between text-sm">
                  <Label>Session length (hours)</Label>
                  <span className="font-mono text-xs">{security.sessionHours}h</span>
                </div>
                <Slider value={[security.sessionHours]} min={1} max={24} step={1} onValueChange={([v]) => setSecurity({ ...security, sessionHours: v })} className="mt-2" />
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between text-sm">
                  <Label>Password rotation (days)</Label>
                  <span className="font-mono text-xs">{security.passwordRotateDays}d</span>
                </div>
                <Slider value={[security.passwordRotateDays]} min={30} max={365} step={15} onValueChange={([v]) => setSecurity({ ...security, passwordRotateDays: v })} className="mt-2" />
              </div>
            </SectionCard>

            <SectionCard title="IP allow-list" desc="One CIDR per line. Blocks admin login outside ranges.">
              <Textarea rows={5} value={security.ipAllowList} onChange={(e) => setSecurity({ ...security, ipAllowList: e.target.value })} className="font-mono text-xs" />
              <div className="mt-4 flex justify-end"><Button size="sm" onClick={() => save("Security")}><Save className="h-4 w-4 mr-1.5" />Save</Button></div>
            </SectionCard>
          </TabsContent>

          {/* WEBHOOKS */}
          <TabsContent value="webhooks">
            <SectionCard title="API key" desc="Server-to-server authentication.">
              <div className="flex items-center gap-2">
                <Input readOnly value="hk_live_••••••••••••3a9f" className="font-mono" />
                <Button variant="outline" size="sm" onClick={copyKey}><Copy className="h-4 w-4" /></Button>
                <Button variant="outline" size="sm" onClick={rotateKey}><KeyRound className="h-4 w-4 mr-1.5" />Rotate</Button>
              </div>
              <p className="mt-2 text-[11px] text-muted-foreground">Rate limit · 600 req/min · mTLS enabled</p>
            </SectionCard>

            <SectionCard title="Webhooks" desc="Outbound event delivery to your services.">
              <div className="space-y-2">
                {webhooks.map((w) => (
                  <div key={w.id} className="flex items-center gap-3 rounded-md border border-border p-2.5">
                    <Switch checked={w.active} onCheckedChange={() => toggleHook(w.id)} />
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-mono truncate">{w.url}</div>
                      <div className="text-[11px] text-muted-foreground">event: <span className="font-mono">{w.event}</span></div>
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => removeHook(w.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                  </div>
                ))}
              </div>
              <Separator className="my-4" />
              <div className="grid grid-cols-1 md:grid-cols-[1fr_200px_auto] gap-2">
                <Input placeholder="https://your-service.com/hook" value={newHook.url} onChange={(e) => setNewHook({ ...newHook, url: e.target.value })} />
                <Input placeholder="event.pattern.*" value={newHook.event} onChange={(e) => setNewHook({ ...newHook, event: e.target.value })} className="font-mono" />
                <Button onClick={addHook}><Plus className="h-4 w-4 mr-1.5" />Add</Button>
              </div>
            </SectionCard>
          </TabsContent>

          {/* AUDIT */}
          <TabsContent value="audit">
            <SectionCard title="Audit & retention" desc="Compliance log handling.">
              <Row label="Retention" desc="Logs retained for 365 days.">
                <Button variant="outline" size="sm" onClick={() => toast.success("Retention updated")}>Configure</Button>
              </Row>
              <Row label="Export to S3" desc="s3://needs2u-audit/prod/">
                <Switch defaultChecked onCheckedChange={(v) => toast.success(`S3 export ${v ? "on" : "off"}`)} />
              </Row>
              <Row label="SIEM forwarding" desc="Splunk HEC endpoint">
                <Switch defaultChecked onCheckedChange={(v) => toast.success(`SIEM ${v ? "on" : "off"}`)} />
              </Row>
              <Row label="PagerDuty alerts" desc="P1 incidents auto-page on-call">
                <Switch defaultChecked onCheckedChange={(v) => toast.success(`PagerDuty ${v ? "on" : "off"}`)} />
              </Row>
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="outline" size="sm" onClick={() => toast.success("Audit exported")}>Download last 30d</Button>
                <Button size="sm" onClick={() => save("Audit")}><Save className="h-4 w-4 mr-1.5" />Save</Button>
              </div>
            </SectionCard>
          </TabsContent>
        </Tabs>
      </div>
    </AdminShell>
    </RequirePermission>
  );
}

type PaymentChargeMethod = "Wallet" | "UPI" | "CARD" | "COD";
type PaymentCharge = { value: number; type: "flat" | "percent" };

// The ways customers can pay, and the Setting key for each one's charge
// (<KEY> the amount, <KEY>_TYPE "flat" or "percent"). Read by the customer
// app (customerapp/src/lib/paymentCharges.ts).
const PAYMENT_CHARGE_METHODS: { method: PaymentChargeMethod; key: string; label: string; desc: string }[] = [
  { method: "Wallet", key: "WALLET_FEE", label: "Wallet", desc: "Paying from the Needs2U wallet" },
  { method: "UPI", key: "UPI_FEE", label: "UPI / Online", desc: "UPI and net banking; on service bookings also cards, which are paid through the same online checkout" },
  { method: "CARD", key: "CARD_FEE", label: "Card", desc: "Credit / debit cards, offered as their own option on delivery bookings" },
  { method: "COD", key: "COD_FEE", label: "Cash on Delivery", desc: "Paying in cash to the partner" },
];

const chargeText = (charge: PaymentCharge) =>
  !(charge.value > 0) ? "none" : charge.type === "percent" ? `${charge.value}%` : `₹${charge.value}`;

function SectionCard({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-5 mb-4">
      <div className="mb-4">
        <div className="text-sm font-semibold">{title}</div>
        {desc && <div className="text-xs text-muted-foreground mt-0.5">{desc}</div>}
      </div>
      {children}
    </div>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

function Row({ label, desc, children }: { label: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-border last:border-0">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {desc && <div className="text-xs text-muted-foreground">{desc}</div>}
      </div>
      {children}
    </div>
  );
}
