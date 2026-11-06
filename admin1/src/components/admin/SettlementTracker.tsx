import { useMemo, useState } from "react";
import { TableRowsSkeleton } from "@/components/admin/Loading";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addDays, addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameDay, isSameMonth,
  startOfMonth, startOfWeek, subDays,
} from "date-fns";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { downloadXlsx, XlsxCell, XlsxColumn } from "@/lib/xlsx";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// Tracks money that is sent by hand at the bank: payouts to partners, and
// refunds to customers. The same screen serves both.
//
//   1. Pick a period (today, 3 days, this week, this month, or any dates).
//   2. Download the Excel file for it and make the transfers at the bank.
//   3. Mark the rows transferred, with the bank's reference. A transfer that
//      did not go through is marked failed, which returns the money.
//
// The calendar shows, for each day, what was asked for that day and how much
// of it is done.

type Kind = "payout" | "refund";
type Preset = "today" | "3d" | "week" | "month" | "custom" | "day";

const DAY = "yyyy-MM-dd";
const money = (n: number) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const when = (value: any, pattern = "dd MMM yyyy, HH:mm") => (value ? format(new Date(value), pattern) : "");

// The words used for each kind.
const WORDS = {
  payout: {
    open: ["Pending", "Processing", "Legacy"],
    done: "Paid",
    bad: "Failed",
    statuses: ["All", "Pending", "Processing", "Paid", "Failed", "Legacy"],
    doneVerb: "Mark transferred",
    doneTitle: "Mark as transferred",
    badVerb: "Mark failed",
    refLabel: "Bank reference (UTR)",
    dateLabel: "Transferred on",
    file: "payouts",
    sheet: "Payouts",
    empty: "No payouts in this period.",
  },
  refund: {
    open: ["Pending", "Processing"],
    done: "Refunded",
    bad: "Rejected",
    statuses: ["All", "Pending", "Processing", "Refunded", "Rejected"],
    doneVerb: "Mark refunded",
    doneTitle: "Mark as refunded",
    badVerb: "Reject",
    refLabel: "Refund reference",
    dateLabel: "Refunded on",
    file: "refunds",
    sheet: "Refunds",
    empty: "No refunds in this period.",
  },
} as const;

const TONE: Record<string, string> = {
  Pending: "bg-amber-100 text-amber-800",
  Processing: "bg-info/10 text-info",
  Legacy: "bg-slate-200 text-slate-700",
  Paid: "bg-emerald-100 text-emerald-800",
  Refunded: "bg-emerald-100 text-emerald-800",
  Failed: "bg-rose-100 text-rose-800",
  Rejected: "bg-rose-100 text-rose-800",
};
const LABEL: Record<string, string> = { Legacy: "Old record" };

export function SettlementTracker({ kind }: { kind: Kind }) {
  const words = WORDS[kind];
  const queryClient = useQueryClient();
  const today = new Date();

  const [preset, setPreset] = useState<Preset>("week");
  const [from, setFrom] = useState(format(startOfWeek(today, { weekStartsOn: 1 }), DAY));
  const [to, setTo] = useState(format(today, DAY));
  const [status, setStatus] = useState<string>("All");
  const [month, setMonth] = useState(startOfMonth(today));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<null | { mode: "done" | "bad" | "wallet"; ids: string[]; amount: number }>(null);
  const [reference, setReference] = useState("");
  const [doneOn, setDoneOn] = useState(format(today, DAY));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const choose = (next: Preset) => {
    setPreset(next);
    setSelected(new Set());
    if (next === "today") { setFrom(format(today, DAY)); setTo(format(today, DAY)); }
    if (next === "3d") { setFrom(format(subDays(today, 2), DAY)); setTo(format(today, DAY)); }
    if (next === "week") { setFrom(format(startOfWeek(today, { weekStartsOn: 1 }), DAY)); setTo(format(today, DAY)); }
    if (next === "month") { setFrom(format(startOfMonth(today), DAY)); setTo(format(today, DAY)); }
  };

  const load = (range: { from: string; to: string }) =>
    (kind === "payout" ? api.getPayouts(range).then((d: any) => d.payouts) : api.getRefunds(range).then((d: any) => d.refunds)) as Promise<any[]>;

  const { data: periodRows = [], isLoading, isError, error } = useQuery({
    queryKey: [kind, "period", from, to],
    queryFn: () => load({ from, to }),
    refetchInterval: 30000,
  });
  const monthRange = { from: format(startOfMonth(month), DAY), to: format(endOfMonth(month), DAY) };
  const { data: monthRows = [] } = useQuery({
    queryKey: [kind, "month", monthRange.from],
    queryFn: () => load(monthRange),
    refetchInterval: 30000,
  });
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: [kind] });
    // Partner balances and the ledger change with these too.
    queryClient.invalidateQueries({ queryKey: ["payout-summary"] });
    queryClient.invalidateQueries({ queryKey: ["payments"] });
  };

  const rows = useMemo(() => periodRows.filter((r) => status === "All" || r.status === status), [periodRows, status]);
  const isOpen = (r: any) => (words.open as readonly string[]).includes(r.status);
  const sum = (list: any[]) => list.reduce((total, r) => total + Number(r.amount || 0), 0);
  const openRows = rows.filter(isOpen);
  const doneRows = rows.filter((r) => r.status === words.done);
  const badRows = rows.filter((r) => r.status === words.bad);

  // ── Calendar ──
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });
  const byDay = useMemo(() => {
    const map = new Map<string, { open: number; done: number; bad: number; count: number }>();
    monthRows.forEach((r) => {
      const key = format(new Date(r.requestedAt), DAY);
      const entry = map.get(key) || { open: 0, done: 0, bad: 0, count: 0 };
      entry.count += 1;
      if (r.status === words.done) entry.done += Number(r.amount || 0);
      else if (r.status === words.bad) entry.bad += Number(r.amount || 0);
      else entry.open += Number(r.amount || 0);
      map.set(key, entry);
    });
    return map;
  }, [monthRows, words]);

  const pickDay = (day: Date) => {
    setPreset("day");
    setFrom(format(day, DAY));
    setTo(format(day, DAY));
    setSelected(new Set());
  };

  // ── Selection ──
  const toggle = (id: string) => setSelected((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const allOpenSelected = openRows.length > 0 && openRows.every((r) => selected.has(r.id));
  const toggleAll = () => setSelected(allOpenSelected ? new Set() : new Set(openRows.map((r) => r.id)));
  // With nothing ticked, an action applies to every open row on screen.
  const targets = () => {
    const picked = openRows.filter((r) => selected.has(r.id));
    return picked.length > 0 ? picked : openRows;
  };

  const open = (mode: "done" | "bad" | "wallet", list: any[]) => {
    if (list.length === 0) {
      toast.info("Nothing here is waiting.");
      return;
    }
    setReference("");
    setNote("");
    setDoneOn(format(today, DAY));
    setDialog({ mode, ids: list.map((r) => r.id), amount: sum(list) });
  };

  const submit = async () => {
    if (!dialog) return;
    setSaving(true);
    try {
      // Midday, so the day chosen is the day recorded whatever the time zone.
      const settledAt = new Date(`${doneOn}T12:00:00`).toISOString();
      const result = kind === "payout"
        ? await api.markPayouts({ ids: dialog.ids, status: dialog.mode === "done" ? "Paid" : "Failed", reference, note, settledAt })
        : await api.markRefunds({ ids: dialog.ids, action: dialog.mode === "done" ? "refunded" : dialog.mode === "wallet" ? "wallet" : "rejected", reference, note, settledAt });
      const skipped = result.skipped?.length || 0;
      toast.success(`${result.changed} updated${skipped ? `, ${skipped} left as they were` : ""}`);
      setDialog(null);
      setSelected(new Set());
      refresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Could not update");
    } finally {
      setSaving(false);
    }
  };

  // ── Excel ──
  const download = async () => {
    if (rows.length === 0) {
      toast.info("Nothing to download for this period.");
      return;
    }
    let columns: XlsxColumn[];
    let data: XlsxCell[][];
    if (kind === "payout") {
      columns = [
        { header: "Sl No", width: 7 }, { header: "Beneficiary Name", width: 28 }, { header: "Account Number", width: 22 },
        { header: "IFSC", width: 14 }, { header: "Bank", width: 20 }, { header: "UPI ID", width: 24 }, { header: "Amount", width: 12 },
        { header: "Narration", width: 22 }, { header: "Payout ID", width: 38 }, { header: "Partner", width: 24 }, { header: "Phone", width: 14 },
        { header: "Requested On", width: 20 }, { header: "Status", width: 12 }, { header: "Bank Reference", width: 22 },
        { header: "Transferred On", width: 20 }, { header: "Note", width: 30 },
      ];
      data = rows.map((r, i) => [
        i + 1, r.beneficiary, r.accountNumber, r.ifsc, r.bankName, r.upiId, Number(r.amount || 0), "Needs2U Partner Payout", r.id,
        r.partner, r.phone, when(r.requestedAt), LABEL[r.status] || r.status, r.reference, when(r.settledAt), r.note,
      ]);
    } else {
      columns = [
        { header: "Sl No", width: 7 }, { header: "Customer", width: 26 }, { header: "Phone", width: 14 }, { header: "Email", width: 28 },
        { header: "Booking ID", width: 38 }, { header: "Amount", width: 12 }, { header: "Paid With", width: 12 }, { header: "Payment ID", width: 24 },
        { header: "Refund To", width: 18 }, { header: "Requested On", width: 20 }, { header: "Status", width: 12 },
        { header: "Reference", width: 22 }, { header: "Refunded On", width: 20 }, { header: "Note", width: 30 },
      ];
      data = rows.map((r, i) => [
        i + 1, r.customer, r.phone, r.email, r.bookingId, Number(r.amount || 0), r.paidWith, r.paymentId,
        r.method === "wallet" ? "Wallet" : "Original payment", when(r.requestedAt), r.status, r.reference, when(r.settledAt), r.note,
      ]);
    }
    const label = from === to ? from : `${from}_to_${to}`;
    downloadXlsx(`needs2u-${words.file}-${label}${status === "All" ? "" : `-${status.toLowerCase()}`}`, `${words.sheet} ${label}`, columns, data);

    // Rows just sent to the bank can be marked as such, so the next download
    // does not get mistaken for a fresh list.
    const pending = rows.filter((r) => r.status === "Pending");
    if (pending.length > 0 && window.confirm(`Mark the ${pending.length} pending ${words.file} in this file as "Processing" (sent to the bank)?`)) {
      try {
        if (kind === "payout") await api.markPayouts({ ids: pending.map((r) => r.id), status: "Processing" });
        else await api.markRefunds({ ids: pending.map((r) => r.id), action: "processing" });
        refresh();
      } catch (err: any) {
        toast.error(err?.response?.data?.message || "Downloaded, but could not mark them as Processing");
      }
    }
  };

  const presetBtn = (id: Preset, label: string) => (
    <button
      key={id}
      onClick={() => choose(id)}
      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium ${preset === id ? "border-primary bg-primary text-primary-foreground" : "border-input bg-background hover:bg-accent"}`}
    >
      {label}
    </button>
  );

  return (
    <div className="space-y-4">
      {/* Period, status and file */}
      <div className="flex flex-wrap items-center gap-2">
        {presetBtn("today", "Today")}
        {presetBtn("3d", "Last 3 days")}
        {presetBtn("week", "This week")}
        {presetBtn("month", "This month")}
        {presetBtn("custom", "Custom")}
        {(preset === "custom" || preset === "day") && (
          <div className="flex items-center gap-1.5 text-xs">
            <input type="date" value={from} max={to} onChange={(e) => { setPreset("custom"); setFrom(e.target.value); }} className="rounded-md border border-input bg-background px-2 py-1" />
            <span className="text-muted-foreground">to</span>
            <input type="date" value={to} min={from} onChange={(e) => { setPreset("custom"); setTo(e.target.value); }} className="rounded-md border border-input bg-background px-2 py-1" />
          </div>
        )}
        <select value={status} onChange={(e) => { setStatus(e.target.value); setSelected(new Set()); }} className="ml-auto rounded-md border border-input bg-background px-2 py-1.5 text-xs">
          {words.statuses.map((s) => <option key={s} value={s}>{s === "All" ? "All statuses" : LABEL[s] || s}</option>)}
        </select>
        <button onClick={download} className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent">
          <Download className="h-3.5 w-3.5" /> Download Excel
        </button>
      </div>

      {/* Totals for the period */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-amber-800">Waiting</div>
          <div className="text-lg font-semibold text-amber-900">{money(sum(openRows))}</div>
          <div className="text-[11px] text-amber-800">{openRows.length} {words.file}</div>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-emerald-800">{words.done}</div>
          <div className="text-lg font-semibold text-emerald-900">{money(sum(doneRows))}</div>
          <div className="text-[11px] text-emerald-800">{doneRows.length} {words.file}</div>
        </div>
        <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-3">
          <div className="text-[11px] font-medium uppercase tracking-wide text-rose-800">{words.bad}</div>
          <div className="text-lg font-semibold text-rose-900">{money(sum(badRows))}</div>
          <div className="text-[11px] text-rose-800">{badRows.length} {words.file}</div>
        </div>
      </div>

      {/* Calendar */}
      <div className="rounded-lg border border-border p-3">
        <div className="mb-2 flex items-center justify-between">
          <div className="text-sm font-semibold">{format(month, "MMMM yyyy")}</div>
          <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" />{words.done}</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-500" />Waiting</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" />{words.bad}</span>
            <button onClick={() => setMonth(addMonths(month, -1))} className="rounded border border-input p-1 hover:bg-accent" aria-label="Previous month"><ChevronLeft className="h-3.5 w-3.5" /></button>
            <button onClick={() => setMonth(startOfMonth(today))} className="rounded border border-input px-2 py-1 hover:bg-accent">Today</button>
            <button onClick={() => setMonth(addMonths(month, 1))} className="rounded border border-input p-1 hover:bg-accent" aria-label="Next month"><ChevronRight className="h-3.5 w-3.5" /></button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium uppercase text-muted-foreground">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="py-1">{d}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((day) => {
            const key = format(day, DAY);
            const info = byDay.get(key);
            const inMonth = isSameMonth(day, month);
            const picked = key >= from && key <= to;
            const tone = !info ? "" : info.open > 0 ? "border-amber-300 bg-amber-50" : info.bad > 0 && info.done === 0 ? "border-rose-300 bg-rose-50" : "border-emerald-300 bg-emerald-50";
            return (
              <button
                key={key}
                onClick={() => pickDay(day)}
                title={info ? `${info.count} ${words.file}` : undefined}
                className={`min-h-[62px] rounded-md border p-1 text-left align-top transition-colors hover:border-primary ${inMonth ? "" : "opacity-40"} ${tone || "border-border bg-background"} ${picked ? "ring-2 ring-primary/60" : ""}`}
              >
                <div className={`text-[11px] font-semibold ${isSameDay(day, today) ? "text-primary" : "text-foreground"}`}>{format(day, "d")}</div>
                {info && (
                  <div className="mt-0.5 space-y-px text-[10px] leading-tight">
                    {info.done > 0 && <div className="truncate text-emerald-700">{money(info.done)}</div>}
                    {info.open > 0 && <div className="truncate text-amber-700">{money(info.open)}</div>}
                    {info.bad > 0 && <div className="truncate text-rose-700">{money(info.bad)}</div>}
                  </div>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Each day shows what was asked for that day. Green: all done. Amber: something is still waiting. Click a day to list it below.
        </p>
      </div>

      {/* Actions on the list */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="text-xs text-muted-foreground">
          {from === to ? when(`${from}T00:00:00`, "dd MMM yyyy") : `${when(`${from}T00:00:00`, "dd MMM yyyy")} to ${when(`${to}T00:00:00`, "dd MMM yyyy")}`}
          {" · "}{rows.length} shown{selected.size > 0 ? ` · ${selected.size} ticked` : ""}
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button onClick={() => open("done", targets())} className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50" disabled={openRows.length === 0}>
            {words.doneVerb} ({selected.size > 0 ? targets().length : `all ${openRows.length}`})
          </button>
          {kind === "refund" && (
            <button onClick={() => open("wallet", targets())} className="rounded-md border border-primary px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/5 disabled:opacity-50" disabled={openRows.length === 0}>
              Refund to wallet instead
            </button>
          )}
          <button onClick={() => open("bad", targets())} className="rounded-md border border-rose-400 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50" disabled={openRows.length === 0}>
            {words.badVerb}
          </button>
        </div>
      </div>

      {/* The list */}
      <div className="overflow-x-auto rounded-lg border">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-muted/50 text-[10px] uppercase text-muted-foreground">
            <tr>
              <th className="p-2.5"><input type="checkbox" checked={allOpenSelected} onChange={toggleAll} aria-label="Tick every waiting row" /></th>
              <th className="p-2.5">Requested</th>
              <th className="p-2.5">{kind === "payout" ? "Partner" : "Customer"}</th>
              <th className="p-2.5">{kind === "payout" ? "Pay to" : "Booking / paid with"}</th>
              <th className="p-2.5 text-right">Amount</th>
              <th className="p-2.5">Status</th>
              <th className="p-2.5">{kind === "payout" ? "Transferred" : "Refunded"}</th>
              <th className="p-2.5">Reference / note</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading ? (
              <TableRowsSkeleton columns={8} label="Loading settlements" />
            ) : isError ? (
              <tr><td colSpan={8} className="p-6 text-center text-destructive">Could not load: {(error as any)?.response?.data?.message || (error as any)?.message}</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">{words.empty}</td></tr>
            ) : rows.map((r) => (
              <tr key={r.id} className="hover:bg-muted/30">
                <td className="p-2.5">{isOpen(r) ? <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggle(r.id)} aria-label="Tick this row" /> : null}</td>
                <td className="p-2.5 font-mono text-muted-foreground whitespace-nowrap">{when(r.requestedAt, "dd MMM, HH:mm")}</td>
                <td className="p-2.5">
                  <div className="font-semibold">{kind === "payout" ? r.partner : r.customer}</div>
                  <div className="text-muted-foreground">{r.phone}</div>
                </td>
                <td className="p-2.5">
                  {kind === "payout" ? (
                    r.method === "upi" ? (
                      <div className="font-mono">UPI: {r.upiId || "—"}</div>
                    ) : (
                      <>
                        <div>{r.beneficiary}{r.bankName ? ` · ${r.bankName}` : ""}</div>
                        <div className="font-mono text-muted-foreground">{r.accountNumber || "No account on file"}{r.ifsc ? ` · ${r.ifsc}` : ""}</div>
                      </>
                    )
                  ) : (
                    <>
                      <div className="font-mono">#{String(r.bookingId).slice(-6).toUpperCase()}</div>
                      <div className="text-muted-foreground">
                        {r.method === "wallet" ? "To wallet" : `${r.paidWith || "Online"}${r.paymentId ? ` · ${r.paymentId}` : ""}`}
                      </div>
                    </>
                  )}
                </td>
                <td className="p-2.5 text-right font-mono font-semibold">{money(r.amount)}</td>
                <td className="p-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${TONE[r.status] || "bg-muted"}`}>{LABEL[r.status] || r.status}</span></td>
                <td className="p-2.5 font-mono text-muted-foreground whitespace-nowrap">{when(r.settledAt, "dd MMM yyyy")}</td>
                <td className="p-2.5">
                  {r.reference ? <div className="font-mono">{r.reference}</div> : null}
                  {r.note ? <div className="text-muted-foreground">{r.note}</div> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!dialog} onOpenChange={(isOpenNow) => !isOpenNow && setDialog(null)}>
        <DialogContent className="sm:max-w-[440px]">
          {dialog && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {dialog.mode === "done" ? words.doneTitle : dialog.mode === "wallet" ? "Refund to the customer's wallet" : kind === "payout" ? "Mark as failed" : "Reject refund"}
                </DialogTitle>
                <DialogDescription>
                  {dialog.ids.length} {words.file}, {money(dialog.amount)} in total.{" "}
                  {dialog.mode === "bad" && kind === "payout" ? "The money goes back into each partner's wallet." : ""}
                  {dialog.mode === "wallet" ? "Each customer's wallet is credited now. Use this only if the money is not also being sent back to their card or UPI." : ""}
                  {dialog.mode === "bad" && kind === "refund" ? "The customer is not refunded." : ""}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2">
                {dialog.mode === "done" && (
                  <>
                    <label className="block text-xs font-medium">
                      {words.refLabel}
                      <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} placeholder="The same reference is saved on every row chosen" className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" />
                    </label>
                    <label className="block text-xs font-medium">
                      {words.dateLabel}
                      <input type="date" value={doneOn} max={format(addDays(today, 0), DAY)} onChange={(e) => setDoneOn(e.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" />
                    </label>
                  </>
                )}
                <label className="block text-xs font-medium">
                  {dialog.mode === "bad" ? "Reason" : "Note (optional)"}
                  <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm" />
                </label>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => setDialog(null)} className="rounded-md border border-input px-3 py-1.5 text-xs hover:bg-accent">Cancel</button>
                <button
                  onClick={submit}
                  disabled={saving || (dialog.mode === "done" && !reference.trim()) || (dialog.mode === "bad" && kind === "refund" && !note.trim())}
                  className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Confirm"}
                </button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
