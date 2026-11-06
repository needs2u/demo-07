import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { AdminShell } from "@/components/admin/AdminShell";
import { TableRowsSkeleton } from "@/components/admin/Loading";
import { RequirePermission } from "@/components/admin/RequirePermission";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";

export const Route = createFileRoute("/withdraw-requests")({
  head: () => ({ meta: [{ title: "Withdraw Requests — needs2u Admin" }, { name: "description", content: "Withdrawal requests raised by partners from the app." }] }),
  component: WithdrawRequests,
});

// Each withdrawal a partner asks for in the app arrives here as a ticket.
// The amount is already set aside from the partner's wallet when it is
// asked for, so a ticket is either paid (transferred at the bank, with the
// bank's reference) or rejected (the amount goes back to the wallet).
//
// These are the same payouts the Payments page tracks; this page shows only
// the ones partners raised themselves, one at a time.

const money = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const ticketNo = (id: string) => `WR-${String(id).slice(0, 8).toUpperCase()}`;

const VIEW: Record<string, { label: string; tone: string }> = {
  Pending: { label: "Open", tone: "bg-amber-100 text-amber-800" },
  Processing: { label: "In progress", tone: "bg-info/10 text-info" },
  Paid: { label: "Paid", tone: "bg-emerald-100 text-emerald-800" },
  Failed: { label: "Rejected", tone: "bg-rose-100 text-rose-800" },
  Legacy: { label: "Old record", tone: "bg-slate-200 text-slate-700" },
};
const TABS = [
  { id: "open", label: "Open", match: (s: string) => s === "Pending" },
  { id: "progress", label: "In progress", match: (s: string) => s === "Processing" },
  { id: "paid", label: "Paid", match: (s: string) => s === "Paid" },
  { id: "rejected", label: "Rejected", match: (s: string) => s === "Failed" },
  { id: "all", label: "All", match: () => true },
] as const;

function WithdrawRequests() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("open");
  const [search, setSearch] = useState("");
  const [ticket, setTicket] = useState<any | null>(null);
  const [mode, setMode] = useState<"view" | "pay" | "reject">("view");
  const [reference, setReference] = useState("");
  const [paidOn, setPaidOn] = useState(format(new Date(), "yyyy-MM-dd"));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const { data: requests = [], isLoading, isError, error } = useQuery({
    queryKey: ["payout", "withdraw-requests"],
    queryFn: () => api.getPayouts({ requestedBy: "partner" }).then((d: any) => d.payouts as any[]),
    // A new request should show up without a reload.
    refetchInterval: 15000,
  });

  const count = (match: (s: string) => boolean) => requests.filter((r) => match(r.status)).length;
  const total = (match: (s: string) => boolean) => requests.filter((r) => match(r.status)).reduce((s, r) => s + Number(r.amount || 0), 0);

  const shown = useMemo(() => {
    const active = TABS.find((t) => t.id === tab)!;
    const q = search.trim().toLowerCase();
    return requests
      .filter((r) => active.match(r.status))
      .filter((r) => !q || [ticketNo(r.id), r.partner, r.phone, r.accountNumber, r.upiId, r.reference].some((v) => String(v || "").toLowerCase().includes(q)));
  }, [requests, tab, search]);

  const openTicket = (row: any) => {
    setTicket(row);
    setMode("view");
    setReference("");
    setNote("");
    setPaidOn(format(new Date(), "yyyy-MM-dd"));
  };

  const act = async (status: "Processing" | "Paid" | "Failed") => {
    if (!ticket) return;
    setSaving(true);
    try {
      const result = await api.markPayouts({
        ids: [ticket.id],
        status,
        reference: status === "Paid" ? reference.trim() : undefined,
        note: note.trim() || undefined,
        // Midday, so the day chosen is the day recorded whatever the time zone.
        settledAt: status === "Paid" ? new Date(`${paidOn}T12:00:00`).toISOString() : undefined,
      });
      if (result.changed === 1) {
        toast.success(status === "Paid" ? "Marked as paid" : status === "Failed" ? "Rejected — the amount is back in the partner's wallet" : "Marked in progress");
        setTicket(null);
      } else {
        toast.error(result.skipped?.[0]?.reason || "This request was already dealt with");
      }
      queryClient.invalidateQueries({ queryKey: ["payout"] });
      queryClient.invalidateQueries({ queryKey: ["payout-summary"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Could not update the request");
    } finally {
      setSaving(false);
    }
  };

  const isOpen = ticket && (ticket.status === "Pending" || ticket.status === "Processing");
  const payTo = (r: any) => r.method === "upi"
    ? `UPI: ${r.upiId || "—"}`
    : `${r.accountNumber || "No account on file"}${r.ifsc ? ` · ${r.ifsc}` : ""}`;

  return (
    <RequirePermission permission="page.withdraw-requests">
      <AdminShell>
        <PageHeader title="Withdraw Requests" description="Withdrawals partners have asked for in the app. Transfer the amount at your bank, then mark the request paid; reject it to return the amount to the partner's wallet." />
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <KpiCard loading={isLoading} label="Open requests" value={String(count((s) => s === "Pending"))} delta="" trend="warn" hint={money(total((s) => s === "Pending"))} />
            <KpiCard loading={isLoading} label="In progress" value={String(count((s) => s === "Processing"))} delta="" trend="up" hint={money(total((s) => s === "Processing"))} />
            <KpiCard loading={isLoading} label="Paid" value={String(count((s) => s === "Paid"))} delta="" trend="up" hint={money(total((s) => s === "Paid"))} />
            <KpiCard loading={isLoading} label="Rejected" value={String(count((s) => s === "Failed"))} delta="" trend="up" hint={money(total((s) => s === "Failed"))} />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium ${tab === t.id ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background hover:bg-accent"}`}
              >
                {t.label} ({count(t.match)})
              </button>
            ))}
            <div className="relative ml-auto">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ticket, partner, phone, account"
                className="w-72 rounded-md border border-input bg-background py-1.5 pl-8 pr-3 text-xs"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-muted/50 text-[10px] uppercase text-muted-foreground">
                <tr>
                  <th className="p-3">Ticket</th>
                  <th className="p-3">Raised</th>
                  <th className="p-3">Partner</th>
                  <th className="p-3">Pay to</th>
                  <th className="p-3 text-right">Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {isLoading ? (
                  <TableRowsSkeleton columns={7} label="Loading withdraw requests" />
                ) : isError ? (
                  <tr><td colSpan={7} className="p-8 text-center text-destructive">Could not load: {(error as any)?.response?.data?.message || (error as any)?.message}</td></tr>
                ) : shown.length === 0 ? (
                  <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">{search ? "No request matches the search." : "No withdraw requests here."}</td></tr>
                ) : shown.map((r) => (
                  <tr key={r.id} className="cursor-pointer hover:bg-muted/30" onClick={() => openTicket(r)}>
                    <td className="p-3 font-mono font-semibold">{ticketNo(r.id)}</td>
                    <td className="p-3 font-mono text-muted-foreground whitespace-nowrap">{format(new Date(r.requestedAt), "dd MMM yyyy, HH:mm")}</td>
                    <td className="p-3">
                      <div className="font-semibold">{r.partner}</div>
                      <div className="text-muted-foreground">{r.phone}</div>
                    </td>
                    <td className="p-3">
                      {r.method !== "upi" && <div>{r.beneficiary}{r.bankName ? ` · ${r.bankName}` : ""}</div>}
                      <div className="font-mono text-muted-foreground">{payTo(r)}</div>
                    </td>
                    <td className="p-3 text-right font-mono font-semibold">{money(r.amount)}</td>
                    <td className="p-3"><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${VIEW[r.status]?.tone || "bg-muted"}`}>{VIEW[r.status]?.label || r.status}</span></td>
                    <td className="p-3 text-right"><span className="rounded-md bg-accent px-2 py-1 text-accent-foreground">View</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Dialog open={!!ticket} onOpenChange={(open) => !open && setTicket(null)}>
          <DialogContent className="sm:max-w-[480px]">
            {ticket && (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    {ticketNo(ticket.id)}
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${VIEW[ticket.status]?.tone || "bg-muted"}`}>{VIEW[ticket.status]?.label || ticket.status}</span>
                  </DialogTitle>
                  <DialogDescription>Raised on {format(new Date(ticket.requestedAt), "dd MMM yyyy, h:mm a")} by {ticket.partner}{ticket.phone ? ` · ${ticket.phone}` : ""}</DialogDescription>
                </DialogHeader>

                <div className="space-y-3 py-2 text-sm">
                  <div className="rounded-lg border bg-muted/40 p-3">
                    <div className="text-[11px] uppercase tracking-wide text-muted-foreground">Amount to transfer</div>
                    <div className="text-2xl font-semibold">{money(ticket.amount)}</div>
                    <div className="text-[11px] text-muted-foreground">Already set aside from the partner's wallet.</div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {ticket.method === "upi" ? (
                      <div className="col-span-2"><div className="text-muted-foreground">UPI ID</div><div className="font-mono">{ticket.upiId || "—"}</div></div>
                    ) : (
                      <>
                        <div><div className="text-muted-foreground">Account holder</div><div>{ticket.beneficiary || "—"}</div></div>
                        <div><div className="text-muted-foreground">Bank</div><div>{ticket.bankName || "—"}</div></div>
                        <div><div className="text-muted-foreground">Account number</div><div className="font-mono">{ticket.accountNumber || "—"}</div></div>
                        <div><div className="text-muted-foreground">IFSC</div><div className="font-mono">{ticket.ifsc || "—"}</div></div>
                      </>
                    )}
                    {ticket.reference ? <div><div className="text-muted-foreground">Bank reference</div><div className="font-mono">{ticket.reference}</div></div> : null}
                    {ticket.settledAt ? <div><div className="text-muted-foreground">{ticket.status === "Failed" ? "Rejected on" : "Paid on"}</div><div>{format(new Date(ticket.settledAt), "dd MMM yyyy")}</div></div> : null}
                    {ticket.note ? <div className="col-span-2"><div className="text-muted-foreground">Note</div><div>{ticket.note}</div></div> : null}
                  </div>

                  {isOpen && mode === "pay" && (
                    <div className="space-y-2 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                      <label className="block text-xs font-medium">
                        Bank reference (UTR)
                        <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" />
                      </label>
                      <label className="block text-xs font-medium">
                        Transferred on
                        <input type="date" value={paidOn} max={format(new Date(), "yyyy-MM-dd")} onChange={(e) => setPaidOn(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" />
                      </label>
                    </div>
                  )}
                  {isOpen && mode === "reject" && (
                    <label className="block rounded-lg border border-rose-200 bg-rose-50/50 p-3 text-xs font-medium">
                      Reason for rejecting (the amount returns to the partner's wallet)
                      <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" />
                    </label>
                  )}
                </div>

                {isOpen && (
                  <div className="flex flex-wrap justify-end gap-2">
                    {mode === "view" ? (
                      <>
                        <button onClick={() => setMode("reject")} className="rounded-md border border-rose-400 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">Reject</button>
                        {ticket.status === "Pending" && (
                          <button onClick={() => act("Processing")} disabled={saving} className="rounded-md border border-input px-3 py-1.5 text-xs font-semibold hover:bg-accent disabled:opacity-50">Mark in progress</button>
                        )}
                        <button onClick={() => setMode("pay")} className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">Mark paid</button>
                      </>
                    ) : (
                      <>
                        <button onClick={() => setMode("view")} className="rounded-md border border-input px-3 py-1.5 text-xs hover:bg-accent">Back</button>
                        {mode === "pay" ? (
                          <button onClick={() => act("Paid")} disabled={saving || !reference.trim()} className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50">{saving ? "Saving..." : "Confirm paid"}</button>
                        ) : (
                          <button onClick={() => act("Failed")} disabled={saving || !note.trim()} className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50">{saving ? "Saving..." : "Confirm reject"}</button>
                        )}
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </DialogContent>
        </Dialog>
      </AdminShell>
    </RequirePermission>
  );
}
