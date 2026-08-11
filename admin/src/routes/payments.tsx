import { useState, useMemo } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { DataTable, Column } from "@/components/admin/DataTable";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { format } from "date-fns";
import { RazorpayCheckout } from "@/components/RazorpayCheckout";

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
  const { data: rawPayments = [], isLoading } = useQuery({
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

  // Compute KPIs
  const servicePayments = rawPayments.filter((p: any) => p.type === "Service Payment");
  const gmv = servicePayments.reduce((sum: number, p: any) => sum + p.amount, 0);
  const commission = gmv * 0.1; // Assuming 10%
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

  return (
    <AdminShell>
      <PageHeader title="Payments & Finance" description="GMV, commissions, payouts, and reconciliation across the platform." />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Total GMV" value={`₹${gmv.toLocaleString()}`} delta="" trend="up" />
          <KpiCard label="Platform Commission (10%)" value={`₹${commission.toLocaleString()}`} delta="" trend="up" />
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
                <CartesianGrid stroke="var(--color-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="d" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "var(--color-popover)", border: "1px solid var(--color-border)", borderRadius: 6, fontSize: 12 }} />
                <Area type="monotone" dataKey="rev" stroke="var(--color-chart-2)" fill="url(#gP)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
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
  );
}
