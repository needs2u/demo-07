import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { AdminShell } from "@/components/admin/AdminShell";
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
  Copy, Plus, Trash2, KeyRound, Coins,
} from "lucide-react";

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
  const [payments, setPayments] = useState({
    razorpay: true, stripe: false, commission: 18, payoutCycle: "weekly", minPayout: 500, autoRefund: true,
  });

  // Rewards
  const [rewards, setRewards] = useState({
    earnPercent: 5,
    coinsValue: 1,
    maxBurn: 100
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
      
      if (mapped.REWARD_EARN_PERCENTAGE) {
        setRewards(prev => ({ ...prev, earnPercent: Number(mapped.REWARD_EARN_PERCENTAGE) }));
      }
      if (mapped.REWARD_COIN_VALUE_INR) {
        setRewards(prev => ({ ...prev, coinsValue: Number(mapped.REWARD_COIN_VALUE_INR) }));
      }
      if (mapped.REWARD_MAX_BURN_LIMIT) {
        setRewards(prev => ({ ...prev, maxBurn: Number(mapped.REWARD_MAX_BURN_LIMIT) }));
      }
    } catch (e) {
      toast.error("Failed to load settings");
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const rotateKey = () => toast.success("API key rotated", { description: "hk_live_" + Math.random().toString(36).slice(2, 14) });
  const copyKey = () => { navigator.clipboard.writeText("hk_live_••••••••••••3a9f"); toast.success("API key copied"); };

  const save = async (section: string) => {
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
    if (section !== "Rewards") {
      toast.success(`${section} settings saved`);
    }
  };

  return (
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
            <TabsTrigger value="payments"><CreditCard className="h-3.5 w-3.5 mr-1.5" />Payments</TabsTrigger>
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
                <Switch checked={platform.maintenance} onCheckedChange={(v) => { setPlatform({ ...platform, maintenance: v }); toast[v ? "warning" : "success"](v ? "Maintenance ON" : "Maintenance OFF"); }} />
              </div>
              <div className="mt-4 flex justify-end"><Button size="sm" onClick={() => save("Platform")}><Save className="h-4 w-4 mr-1.5" />Save</Button></div>
            </SectionCard>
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

            <SectionCard title="Commission & Payouts" desc="Partner payout rules and platform commission.">
              <div className="space-y-5">
                <div>
                  <div className="flex items-center justify-between text-sm">
                    <Label>Platform commission</Label>
                    <span className="font-mono text-xs">{payments.commission}%</span>
                  </div>
                  <Slider value={[payments.commission]} min={0} max={40} step={1} onValueChange={([v]) => setPayments({ ...payments, commission: v })} className="mt-2" />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field label="Payout cycle">
                    <select className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm" value={payments.payoutCycle} onChange={(e) => setPayments({ ...payments, payoutCycle: e.target.value })}>
                      {["daily","weekly","biweekly","monthly"].map(c => <option key={c}>{c}</option>)}
                    </select>
                  </Field>
                  <Field label="Min payout (₹)"><Input type="number" value={payments.minPayout} onChange={(e) => setPayments({ ...payments, minPayout: +e.target.value })} /></Field>
                </div>
                <Row label="Auto refund failed bookings" desc="Refund within 24h if SLA missed.">
                  <Switch checked={payments.autoRefund} onCheckedChange={(v) => setPayments({ ...payments, autoRefund: v })} />
                </Row>
              </div>
              <div className="mt-4 flex justify-end"><Button size="sm" onClick={() => save("Payments")}><Save className="h-4 w-4 mr-1.5" />Save</Button></div>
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
  );
}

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
