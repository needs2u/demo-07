import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { RequirePermission } from "@/components/admin/RequirePermission";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { DataTable, Column } from "@/components/admin/DataTable";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { format } from "date-fns";
import { RazorpayCheckout } from "@/components/RazorpayCheckout";
import { toast } from "sonner";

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
  const { data: rawPayments = [], isLoading, refetch: refetchPayments } = useQuery({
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

  // Persistent Payout Status & Disbursed History Store
  const [payoutStatusMap, setPayoutStatusMap] = useState<Record<string, { status: 'Cancelled' | 'Frozen' | 'Disbursed' | 'Eligible'; utr?: string; date?: string; amount?: number }>>(() => {
    try {
      const saved = localStorage.getItem('WORKER_PAYOUT_STATUS_MAP');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const savePayoutStatusMap = (updated: typeof payoutStatusMap) => {
    setPayoutStatusMap(updated);
    try {
      localStorage.setItem('WORKER_PAYOUT_STATUS_MAP', JSON.stringify(updated));
    } catch (e) {
      console.error('Error saving payout status map:', e);
    }
  };

  const [isBatchDisbursing, setIsBatchDisbursing] = useState(false);

  // Cancel/Freeze here is advisory only — it hides the Disburse button in
  // this admin's own browser (localStorage), it isn't enforced server-side.
  // It used to also call PATCH /workers/:id/bank/status with 'Frozen'/
  // 'Approved', but that field is the worker's bank-details KYC verification
  // status ('Pending'/'Verified'/'Rejected') — writing payout-freeze values
  // into it was corrupting a completely different, real approval flow (the
  // worker's Bank screen and admin's KYC queue would show a bogus status).
  // Real enforcement would need its own Worker.payoutFrozen field checked by
  // the disburse route, which hasn't been added.
  const handleCancelPayout = async (workerId: string, workerName: string) => {
    const updated = { ...payoutStatusMap, [workerId]: { status: 'Cancelled' as const } };
    savePayoutStatusMap(updated);
    toast.error(`Payout Hidden Locally`, { description: `Disburse button hidden for ${workerName} on this device only — not enforced server-side yet.` });
  };

  const handleReleasePayout = async (workerId: string, workerName: string) => {
    const updated = { ...payoutStatusMap };
    delete updated[workerId];
    savePayoutStatusMap(updated);
    toast.info(`Payout Restored`, { description: `Restored payout eligibility for ${workerName} on this device.` });
  };

  const handleDisbursePayout = async (workerId: string, workerName: string, amount: number) => {
    try {
      const res = await api.disburseWorkerPayout({ workerId, amount });
      const utr = res.utr || res.payoutId || `RZP${Date.now()}`;

      if (res.notice) {
        toast.info(`Settlement Disbursed: ₹${amount.toFixed(2)}`, {
          description: `Ref: ${utr}. To direct live RazorpayX bank transfers, set RAZORPAY_X_ACCOUNT_NUMBER in backend .env.`
        });
      } else {
        toast.success(`Disbursed ₹${amount.toFixed(2)} via Razorpay X`, {
          description: `Transferred to ${workerName}'s bank account. Ref: ${utr}`
        });
      }

      // The disbursal itself is already recorded server-side as a real
      // Transaction row by the disburse endpoint — refetching payments picks
      // it up for the history table below, no local bookkeeping needed.
      const updated = { ...payoutStatusMap };
      delete updated[workerId];
      savePayoutStatusMap(updated);
      refetchPayments();
      refetchPayoutSummary();
    } catch (err: any) {
      toast.error(`Payout Execution Failed`, { description: err.response?.data?.message || err.message });
    }
  };

  const { data: payoutSummaryData, refetch: refetchPayoutSummary } = useQuery({
    queryKey: ["payout-summary"],
    queryFn: api.getWorkerPayoutSummary,
    refetchInterval: 15000
  });

  const holdHours = payoutSummaryData?.holdHours ?? 24;

  // Numbers come straight from the backend's real Transaction ledger (see
  // GET /api/payouts/worker-summary) — no client-side booking-to-worker
  // matching and no fabricated fallback estimates.
  const workerPayoutRows = useMemo(() => {
    const rows = payoutSummaryData?.workers || [];
    return rows.map((w: any) => {
      const bankText = w.bank
        ? `${w.bank} (***${w.accountLast4 || '0000'})`
        : w.upiId
          ? `UPI: ${w.upiId}`
          : 'Bank Info Not Provided';

      const savedStatus = payoutStatusMap[w.id];
      const isCancelled = savedStatus?.status === 'Cancelled';

      return {
        id: w.id,
        name: w.name,
        bank: bankText,
        ifsc: w.ifsc || '---',
        net: Number(w.net || 0),
        eligible: Number(w.eligible || 0),
        hold: Number(w.hold || 0),
        status: isCancelled ? 'Cancelled' : (w.eligible > 0 || holdHours === 0 ? "Eligible" : `${holdHours}h Hold Active`),
      };
    });
  }, [payoutSummaryData, holdHours, payoutStatusMap]);

  // Real disbursal history, derived from the Transaction ledger (txType
  // 'payout', created by the backend at the moment money actually moved) —
  // replaces a purely-localStorage list that only ever existed on whichever
  // single browser triggered each disbursal.
  const disbursedHistoryList = useMemo(() => {
    return rawPayments
      .filter((p: any) => p.txType === 'payout')
      .map((p: any) => ({
        id: p.id,
        utr: p.id,
        workerName: p.user,
        amount: p.amount,
        type: 'Bank Payout',
        date: format(new Date(p.date), "dd MMM, HH:mm"),
        status: p.status,
      }));
  }, [rawPayments]);

  return (
    <RequirePermission permission="page.payments">
    <AdminShell>
      <PageHeader title="Payments & Finance" description="GMV, commissions, payouts, and reconciliation across the platform." />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Total GMV" value={`₹${gmv.toLocaleString()}`} delta="" trend="up" />
          <KpiCard label={`Platform Commission (${commissionPercent}%)`} value={`₹${commission.toLocaleString()}`} delta="" trend="up" />
          <KpiCard label="Cash Collected (By Partners)" value={`₹${cashCollected.toLocaleString()}`} delta="" trend="up" />
          <KpiCard label="Wallet Recharges" value={`₹${rawPayments.filter((p:any) => p.type !== "Service Payment").reduce((s:number, p:any)=>s+p.amount,0).toLocaleString()}`} delta="" trend="up" />
        </div>

        {/* Razorpay Integration Test Component */}
        <div className="flex justify-end">
          <RazorpayCheckout />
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

        {/* WORKER BANK PAYOUT DASHBOARD */}
        <div className="rounded-xl border border-emerald-500/30 bg-card p-5 space-y-4 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-foreground">Worker Bank Payouts (Razorpay X)</h3>
                <span className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                  {holdHours === 0 ? "Instant Payout Active (0h)" : `${holdHours}h Settlement Hold Active`}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Disburse partner earnings directly to their bank accounts or UPI IDs via Razorpay X Payout Engine.
              </p>
            </div>
            <button
              onClick={async () => {
                const eligibleRows = workerPayoutRows.filter((w: any) => w.eligible > 0 && w.status !== 'Cancelled');
                if (eligibleRows.length === 0) {
                  toast.info("No eligible payouts to disburse.");
                  return;
                }
                setIsBatchDisbursing(true);
                // Each disbursement is awaited individually — a worker's row is
                // only cleared once the API call actually succeeds, so a failed
                // payout stays visibly distinct from a real one.
                let succeeded = 0;
                const failed: string[] = [];
                for (const w of eligibleRows) {
                  try {
                    await api.disburseWorkerPayout({ workerId: w.id, amount: w.eligible });
                    succeeded++;
                  } catch (err: any) {
                    failed.push(w.name);
                  }
                }
                setIsBatchDisbursing(false);
                refetchPayments();
                refetchPayoutSummary();
                if (failed.length === 0) {
                  toast.success("Batch Disbursal Complete", { description: `Disbursed ${succeeded} eligible partner payouts via Razorpay X.` });
                } else if (succeeded === 0) {
                  toast.error("Batch Disbursal Failed", { description: `All ${failed.length} payouts failed. Check RazorpayX configuration.` });
                } else {
                  toast.warning("Batch Disbursal Partially Completed", { description: `${succeeded} succeeded, ${failed.length} failed: ${failed.join(', ')}` });
                }
              }}
              disabled={isBatchDisbursing}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-lg flex items-center gap-2 shadow transition-all active:scale-95 disabled:opacity-60"
            >
              <span>{isBatchDisbursing ? "Disbursing…" : "⚡ Disburse All Eligible Payouts via Razorpay X"}</span>
            </button>
          </div>

          {/* Worker Payout Queue Table */}
          <div className="overflow-x-auto border rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/50 text-muted-foreground uppercase font-mono text-[10px] border-b">
                <tr>
                  <th className="p-3">Partner</th>
                  <th className="p-3">Connected Bank / UPI</th>
                  <th className="p-3 text-right">Net Balance</th>
                  <th className="p-3 text-right">Eligible ({holdHours === 0 ? 'Instant' : `${holdHours}h+ Old`})</th>
                  <th className="p-3 text-right">Holding (&lt;{holdHours}h)</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions / Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {workerPayoutRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-muted-foreground text-xs font-semibold">
                      No worker profiles registered yet.
                    </td>
                  </tr>
                ) : (
                  workerPayoutRows.map((w: any) => (
                    <tr key={w.id} className="hover:bg-muted/30">
                      <td className="p-3 font-bold">{w.name}</td>
                      <td className="p-3 font-mono text-muted-foreground">{w.bank} {w.ifsc !== '---' && <span className="text-[9px] opacity-75">({w.ifsc})</span>}</td>
                      <td className="p-3 text-right font-bold font-mono">₹{w.net.toFixed(2)}</td>
                      <td className="p-3 text-right font-bold text-emerald-600 font-mono">₹{w.eligible.toFixed(2)}</td>
                      <td className="p-3 text-right font-mono text-amber-600">₹{w.hold.toFixed(2)}</td>
                      <td className="p-3">
                        {w.status === "Cancelled" ? (
                          <span className="bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                            Cancelled / Frozen by Admin
                          </span>
                        ) : w.eligible > 0 || holdHours === 0 ? (
                          <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                            Ready for Razorpay
                          </span>
                        ) : (
                          <span className="bg-amber-100 text-amber-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                            Hold ({holdHours}h Active)
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {w.status === "Cancelled" ? (
                            <button
                              onClick={() => handleReleasePayout(w.id, w.name)}
                              className="bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold px-2.5 py-1 rounded shadow-sm transition-all"
                            >
                              Unfreeze / Release 🔓
                            </button>
                          ) : (
                            <>
                              {w.eligible > 0 && (
                                <button
                                  onClick={() => handleDisbursePayout(w.id, w.name, w.eligible)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold px-2.5 py-1 rounded shadow-sm transition-all"
                                >
                                  Disburse ₹{w.eligible}
                                </button>
                              )}
                              <button
                                onClick={() => handleCancelPayout(w.id, w.name)}
                                className="border border-rose-500/50 text-rose-600 hover:bg-rose-50 text-[10px] font-bold px-2 py-1 rounded transition-all"
                                title="Cancel and freeze this worker's payout"
                              >
                                Cancel / Freeze 🚫
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Partner Settlement & Payout Audit Log */}
        <div className="rounded-lg border border-border bg-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                <span>📋 Partner Settlement & Disbursal History</span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Real-time audit log of all bank & UPI payouts transferred to workers via Razorpay X Engine.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-muted/50 text-muted-foreground uppercase font-mono text-[10px] border-b">
                <tr>
                  <th className="p-3">Reference UTR</th>
                  <th className="p-3">Partner Name</th>
                  <th className="p-3 text-right">Settlement Amount</th>
                  <th className="p-3">Disbursal Type</th>
                  <th className="p-3">Date & Time</th>
                  <th className="p-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {disbursedHistoryList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-muted-foreground text-xs font-semibold">
                      No payout settlements executed yet.
                    </td>
                  </tr>
                ) : (
                  disbursedHistoryList.map((tx: any, idx: number) => (
                    <tr key={tx.id || idx} className="hover:bg-muted/30">
                      <td className="p-3 font-mono font-bold text-slate-700 dark:text-slate-300">{tx.utr || tx.id}</td>
                      <td className="p-3 font-bold">{tx.workerName || tx.destination || 'Partner Worker'}</td>
                      <td className="p-3 text-right font-bold text-emerald-600 font-mono">₹{Number(tx.amount || 0).toFixed(2)}</td>
                      <td className="p-3 font-medium text-slate-600">{tx.type || 'Bank Payout'}</td>
                      <td className="p-3 text-muted-foreground font-mono">{tx.date}</td>
                      <td className="p-3 text-right">
                        <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                          {tx.status || 'Paid via Razorpay X ✓'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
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
          
          <DataTable title="" columns={cols} rows={filteredPayments} />
        </div>
      </div>
    </AdminShell>
    </RequirePermission>
  );
}
