import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { TableRowsSkeleton } from "@/components/admin/Loading";
import { RequirePermission } from "@/components/admin/RequirePermission";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { DataTable, Column } from "@/components/admin/DataTable";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { format } from "date-fns";
import { toast } from "sonner";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { SettlementTracker } from "@/components/admin/SettlementTracker";

export const Route = createFileRoute("/payments")({
  head: () => ({ meta: [{ title: "Payments & Finance — needs2u Admin" }, { name: "description", content: "Revenue, payouts, refunds, and transaction ledger." }] }),
  component: Payments,
});

const cols: Column<any>[] = [
  { key: "id", label: "Transaction", mono: true },
  { key: "type", label: "Type", status: true },
  { key: "user", label: "Party" },
  { key: "method", label: "Method" },
  { key: "amount", label: "Amount", mono: true, className: "text-right" },
  { key: "status", label: "Status", status: true },
  { key: "date", label: "Date", mono: true },
];

function Payments() {
  const { data: rawPayments = [], isLoading: paymentsLoading, refetch: refetchPayments } = useQuery({
    queryKey: ["payments"],
    queryFn: api.getPayments,
    refetchInterval: 10000
  });

  const [methodFilter, setMethodFilter] = useState("All");
  const [typeFilter, setTypeFilter] = useState("All");

  const payments = useMemo(() => {
    return rawPayments.map((p: any) => ({
      ...p,
      amount: `₹${p.amount.toFixed(2)}`,
      date: format(new Date(p.date), "dd MMM, HH:mm")
    }));
  }, [rawPayments]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p: any) => {
      const matchMethod = methodFilter === "All" || p.method === methodFilter;
      const matchType = typeFilter === "All" || p.type === typeFilter;
      return matchMethod && matchType;
    });
  }, [payments, methodFilter, typeFilter]);

  // Platform Commission Rate on Settings > Payments was saved but never read
  // back anywhere — this KPI used a hardcoded 10% regardless of what was
  // configured there.
  const { data: settingsData } = useQuery({ queryKey: ["settings"], queryFn: api.getSettings });
  const commissionPercent = useMemo(() => {
    const s = (settingsData || []).find((s: any) => s.key === 'PLATFORM_COMMISSION_PERCENT');
    return s ? Number(s.value) : 10;
  }, [settingsData]);

  // Compute KPIs
  const servicePayments = rawPayments.filter((p: any) => p.type === "Service Payment");
  const gmv = servicePayments.reduce((sum: number, p: any) => sum + p.amount, 0);
  const commission = gmv * (commissionPercent / 100);
  const cashCollected = servicePayments.filter((p: any) => p.method === "Cash").reduce((sum: number, p: any) => sum + p.amount, 0);

  // Revenue Series (Aggregate GMV by day)
  const revenueSeries = useMemo(() => {
    const dailyMap = new Map<string, number>();
    servicePayments.forEach((p: any) => {
      const day = format(new Date(p.date), "MMM dd");
      dailyMap.set(day, (dailyMap.get(day) || 0) + p.amount);
    });
    return Array.from(dailyMap.entries())
      .map(([d, rev]) => ({ d, rev }))
      .reverse(); // Assume data comes descending, so reverse to ascending
  }, [servicePayments]);

  const queryClient = useQueryClient();
  const [creating, setCreating] = useState<string | null>(null);

  const { data: payoutSummaryData, isLoading: payoutsLoading, refetch: refetchPayoutSummary } = useQuery({
    queryKey: ["payout-summary"],
    queryFn: api.getWorkerPayoutSummary,
    refetchInterval: 15000
  });

  const holdHours = payoutSummaryData?.holdHours ?? 24;

  // Numbers come straight from the backend's real Transaction ledger (see
  // GET /api/payouts/worker-summary). Only partners with money in the wallet
  // or a payout waiting are listed.
  const workerPayoutRows = useMemo(() => {
    const rows = payoutSummaryData?.workers || [];
    return rows
      .map((w: any) => ({
        id: w.id,
        name: w.name,
        bank: w.bank ? `${w.bank} (***${w.accountLast4 || '0000'})` : w.upiId ? `UPI: ${w.upiId}` : 'No bank details',
        ifsc: w.ifsc || '',
        bankVerified: !!w.bankVerified,
        net: Number(w.net || 0),
        eligible: Number(w.eligible || 0),
        hold: Number(w.hold || 0),
        awaitingTransfer: Number(w.awaitingTransfer || 0),
      }))
      .filter((w: any) => w.net > 0 || w.awaitingTransfer > 0)
      .sort((x: any, y: any) => y.eligible - x.eligible);
  }, [payoutSummaryData]);
  const readyTotal = workerPayoutRows.reduce((s: number, w: any) => s + w.eligible, 0);

  const afterPayoutChange = () => {
    refetchPayments();
    refetchPayoutSummary();
    queryClient.invalidateQueries({ queryKey: ["payout"] });
  };

  // Creating a payout sets the money aside as "Pending". Nothing is sent to
  // a bank from here: it is transferred from the downloaded file and then
  // marked in the tracker below.
  const handleCreatePayout = async (workerId: string, workerName: string, amount: number) => {
    setCreating(workerId);
    try {
      await api.disburseWorkerPayout({ workerId, amount });
      toast.success(`Payout of ₹${amount.toFixed(2)} created for ${workerName}`, { description: "It is now waiting in the tracker below." });
      afterPayoutChange();
    } catch (err: any) {
      toast.error("Could not create the payout", { description: err.response?.data?.message || err.message });
    } finally {
      setCreating(null);
    }
  };

  const handleCreateAll = async () => {
    setCreating("all");
    try {
      const res = await api.batchDisbursePayouts();
      const failed = res.failed || [];
      if (res.processedCount > 0) toast.success(`Created ${res.processedCount} payouts`, { description: failed.length ? `${failed.length} skipped: ${failed.slice(0, 3).map((f: any) => f.name).join(", ")}${failed.length > 3 ? "..." : ""}` : undefined });
      else toast.info("No payouts created", { description: failed[0]?.message || "No partner has money ready to pay." });
      afterPayoutChange();
    } catch (err: any) {
      toast.error("Could not create payouts", { description: err.response?.data?.message || err.message });
    } finally {
      setCreating(null);
    }
  };

  return (
    <RequirePermission permission="page.payments">
    <AdminShell>
      <PageHeader title="Payments & Finance" description="GMV, commissions, payouts, and reconciliation across the platform." />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard loading={paymentsLoading} label="Total GMV" value={`₹${gmv.toLocaleString()}`} delta="" trend="up" />
          <KpiCard loading={paymentsLoading} label={`Platform Commission (${commissionPercent}%)`} value={`₹${commission.toLocaleString()}`} delta="" trend="up" />
          <KpiCard loading={paymentsLoading} label="Cash Collected (By Partners)" value={`₹${cashCollected.toLocaleString()}`} delta="" trend="up" />
          <KpiCard loading={paymentsLoading} label="Wallet Recharges" value={`₹${rawPayments.filter((p:any) => p.txType === "recharge" || p.txType === "credit" && !/refund/i.test(p.type || "")).reduce((s:number, p:any)=>s+p.amount,0).toLocaleString()}`} delta="" trend="up" />
        </div>

        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <div className="text-sm font-semibold">Revenue Trend</div>
              <div className="text-[11px] text-muted-foreground">Daily GMV</div>
            </div>
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer>
              <AreaChart data={revenueSeries} margin={{ top: 4, right: 8, bottom: 0, left: 10 }}>
                <defs>
                  <linearGradient id="gP" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--color-chart-2)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--color-chart-2)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="d" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "var(--color-popover)", border: "1px solid var(--color-border)", borderRadius: 6, fontSize: 12 }} />
                <Area type="monotone" dataKey="rev" stroke="var(--color-chart-2)" fill="url(#gP)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Payouts to partners and refunds to customers */}
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <Tabs defaultValue="payouts">
            <TabsList>
              <TabsTrigger value="payouts">Partner Payouts</TabsTrigger>
              <TabsTrigger value="refunds">Customer Refunds</TabsTrigger>
            </TabsList>

            <TabsContent value="payouts" className="mt-4 space-y-5">
              {/* Step 1: money partners have earned that is ready to be paid */}
              <div className="space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">1. Partner balances</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Earnings are ready to pay {holdHours === 0 ? "as soon as a job is completed" : `${holdHours} hours after a job is completed`}. Creating a payout sets the money aside; a partner asking for a withdrawal in the app does the same.
                    </p>
                  </div>
                  <button
                    onClick={handleCreateAll}
                    disabled={creating !== null || readyTotal <= 0}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-lg shadow disabled:opacity-50 whitespace-nowrap"
                  >
                    {creating === "all" ? "Creating..." : `Create payouts for all ready (₹${readyTotal.toFixed(2)})`}
                  </button>
                </div>

                <div className="overflow-x-auto border rounded-lg">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-muted/50 text-muted-foreground uppercase text-[10px] border-b">
                      <tr>
                        <th className="p-3">Partner</th>
                        <th className="p-3">Bank / UPI</th>
                        <th className="p-3 text-right">In wallet</th>
                        <th className="p-3 text-right">Ready to pay</th>
                        <th className="p-3 text-right">On hold</th>
                        <th className="p-3 text-right">Waiting for transfer</th>
                        <th className="p-3 text-right"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {payoutsLoading ? (
                        <TableRowsSkeleton columns={7} rows={3} label="Loading partner payouts" />
                      ) : workerPayoutRows.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="p-6 text-center text-muted-foreground text-xs">
                            No partner has money in their wallet or a payout waiting.
                          </td>
                        </tr>
                      ) : (
                        workerPayoutRows.map((w: any) => (
                          <tr key={w.id} className="hover:bg-muted/30">
                            <td className="p-3 font-semibold">{w.name}</td>
                            <td className="p-3 font-mono text-muted-foreground">
                              {w.bank}{w.ifsc ? ` (${w.ifsc})` : ""}
                              {!w.bankVerified && <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-sans font-semibold text-amber-800">Not verified</span>}
                            </td>
                            <td className="p-3 text-right font-mono">₹{w.net.toFixed(2)}</td>
                            <td className="p-3 text-right font-mono font-semibold text-emerald-600">₹{w.eligible.toFixed(2)}</td>
                            <td className="p-3 text-right font-mono text-amber-600">₹{w.hold.toFixed(2)}</td>
                            <td className="p-3 text-right font-mono text-info">₹{w.awaitingTransfer.toFixed(2)}</td>
                            <td className="p-3 text-right">
                              {w.eligible > 0 && (
                                <button
                                  onClick={() => handleCreatePayout(w.id, w.name, w.eligible)}
                                  disabled={creating !== null}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-semibold px-2.5 py-1 rounded shadow-sm disabled:opacity-50 whitespace-nowrap"
                                >
                                  {creating === w.id ? "Creating..." : `Create payout ₹${w.eligible.toFixed(2)}`}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Steps 2 and 3: the bank file, and marking what was transferred */}
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold">2. Transfer and track</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Choose the period, download the Excel file and make the transfers at your bank. Then mark them transferred with the bank reference. A transfer that did not go through is marked failed, which puts the money back in the partner's wallet.
                  </p>
                </div>
                <SettlementTracker kind="payout" />
              </div>
            </TabsContent>

            <TabsContent value="refunds" className="mt-4 space-y-3">
              <div>
                <h3 className="text-sm font-semibold">Refunds for cancelled bookings</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  A booking paid from the wallet is refunded to the wallet the moment it is cancelled, and appears here already refunded. A booking paid online waits here: send the money back to the original payment, then mark it refunded with the reference, or put it in the customer's wallet instead.
                </p>
              </div>
              <SettlementTracker kind="refund" />
            </TabsContent>
          </Tabs>
        </div>

        <div className="rounded-lg border border-border bg-card p-4 space-y-4">
          <div className="flex gap-4 items-center">
            <h3 className="font-semibold flex-1">Transaction Ledger</h3>
            <select 
              value={typeFilter} 
              onChange={(e) => setTypeFilter(e.target.value)}
              className="text-sm border rounded p-1.5"
            >
              <option value="All">All Types</option>
              <option value="Service Payment">Service Payment</option>
              <option value="Wallet Recharge">Wallet Recharge</option>
            </select>
            <select 
              value={methodFilter} 
              onChange={(e) => setMethodFilter(e.target.value)}
              className="text-sm border rounded p-1.5"
            >
              <option value="All">All Methods</option>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Wallet">Wallet</option>
              <option value="Online">Online</option>
            </select>
          </div>
          
          <DataTable title="" columns={cols} rows={filteredPayments} loading={paymentsLoading} />
        </div>
      </div>
    </AdminShell>
    </RequirePermission>
  );
}
