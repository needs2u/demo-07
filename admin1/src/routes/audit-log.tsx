import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, Fragment } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { AdminShell } from "@/components/admin/AdminShell";
import { TableRowsSkeleton } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { RequirePermission } from "@/components/admin/RequirePermission";
import { formatDateTime } from "@/components/admin/Timestamps";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChevronDown, ChevronRight, Download, RefreshCw } from "lucide-react";

// Every change an admin made — who, when, what, from where, and whether it
// worked. Written by the backend for each admin create/update/delete and
// sign-in (backend/src/utils/adminAuditMiddleware.ts).

export const Route = createFileRoute("/audit-log")({
  head: () => ({ meta: [{ title: "Audit Log — needs2u Admin" }, { name: "description", content: "Which admin changed what, and when." }] }),
  component: AuditLogPage,
});

const ALL = "__all__";
const PAGE_SIZE = 50;

interface AuditEntry {
  id: string;
  actorId: string | null;
  actorName: string;
  action: string;
  targetType: string;
  targetId: string | null;
  targetLabel: string | null;
  details: any;
  createdAt: string;
}

const csvCell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

function AuditLogPage() {
  const [actorId, setActorId] = useState(ALL);
  const [section, setSection] = useState(ALL);
  const [status, setStatus] = useState(ALL);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);

  const params = useMemo(() => ({
    actorId: actorId === ALL ? undefined : actorId,
    section: section === ALL ? undefined : section,
    status: status === ALL ? undefined : status,
    from: from || undefined,
    to: to || undefined,
    q: search || undefined,
  }), [actorId, section, status, from, to, search]);

  const { data: filters } = useQuery({ queryKey: ["auditFilters"], queryFn: api.getAuditFilters });
  const { data, isFetching, refetch } = useQuery({
    queryKey: ["auditLogPage", params, page],
    queryFn: () => api.getAuditLogPage({ ...params, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  const entries: AuditEntry[] = data?.entries || [];
  const total: number = data?.total || 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const resetPage = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  const exportCsv = async () => {
    const all = await api.getAuditLogPage({ ...params, page: 1, limit: 200 });
    const rows: AuditEntry[] = all?.entries || [];
    const header = ["Time", "Admin", "Action", "Section", "Item", "Item ID", "Result", "Status", "IP", "Path"];
    const lines = rows.map((e) => [
      formatDateTime(e.createdAt), e.actorName, e.action, e.targetType, e.targetLabel, e.targetId,
      e.details?.ok === false ? "Failed" : "OK", e.details?.status, e.details?.ip, e.details?.path,
    ].map(csvCell).join(","));
    const blob = new Blob([[header.map(csvCell).join(","), ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <RequirePermission permission="page.roles">
      <AdminShell>
        <PageHeader
          title="Audit Log"
          description="Every change made by an admin: who, when, what, and from where. Sign-ins and failed sign-ins are included."
          actions={
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
                <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isFetching ? "animate-spin" : ""}`} />Refresh
              </Button>
              <Button variant="outline" size="sm" onClick={exportCsv}><Download className="h-3.5 w-3.5 mr-1.5" />Export CSV</Button>
            </div>
          }
        />
        <div className="p-6 space-y-4">
          {/* Filters */}
          <div className="rounded-lg border border-border bg-card p-4 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
            <Select value={actorId} onValueChange={resetPage(setActorId)}>
              <SelectTrigger><SelectValue placeholder="Admin" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All admins</SelectItem>
                {(filters?.actors || []).map((a: any) => (
                  <SelectItem key={a.id} value={a.id}>{a.name} ({a.count})</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={section} onValueChange={resetPage(setSection)}>
              <SelectTrigger><SelectValue placeholder="Section" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All sections</SelectItem>
                {(filters?.sections || []).map((s: any) => (
                  <SelectItem key={s.name} value={s.name}>{s.name} ({s.count})</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={resetPage(setStatus)}>
              <SelectTrigger><SelectValue placeholder="Result" /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Any result</SelectItem>
                <SelectItem value="ok">Succeeded</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
              </SelectContent>
            </Select>
            <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} aria-label="From date" />
            <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} aria-label="To date" />
            <form onSubmit={(e) => { e.preventDefault(); setSearch(q.trim()); setPage(1); }}>
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search action, admin, item… ↵" />
            </form>
          </div>

          {/* Entries */}
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="w-8"></th>
                  <th className="text-left font-medium px-3 py-2.5">Time</th>
                  <th className="text-left font-medium px-3 py-2.5">Admin</th>
                  <th className="text-left font-medium px-3 py-2.5">Action</th>
                  <th className="text-left font-medium px-3 py-2.5">Item</th>
                  <th className="text-left font-medium px-3 py-2.5">Result</th>
                  <th className="text-left font-medium px-3 py-2.5">IP</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => {
                  const failed = e.details?.ok === false;
                  const isOpen = open === e.id;
                  return (
                    <Fragment key={e.id}>
                      <tr className="border-t border-border hover:bg-muted/30 cursor-pointer" onClick={() => setOpen(isOpen ? null : e.id)}>
                        <td className="pl-3 text-muted-foreground">{isOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-xs">{formatDateTime(e.createdAt)}</td>
                        <td className="px-3 py-2.5 font-medium">{e.actorName}</td>
                        <td className="px-3 py-2.5">
                          <div>{e.action}</div>
                          <div className="text-[11px] text-muted-foreground">{e.targetType}</div>
                        </td>
                        <td className="px-3 py-2.5 max-w-[260px]">
                          <div className="truncate" title={e.targetLabel || ""}>{e.targetLabel || "—"}</div>
                          {e.targetId && <div className="text-[11px] text-muted-foreground font-mono truncate">{e.targetId}</div>}
                        </td>
                        <td className="px-3 py-2.5">
                          {e.details?.status
                            ? <Badge variant={failed ? "destructive" : "outline"}>{failed ? "Failed" : "OK"} · {e.details.status}</Badge>
                            : <Badge variant="outline">Logged</Badge>}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-muted-foreground font-mono">{e.details?.ip || "—"}</td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-muted/20">
                          <td></td>
                          <td colSpan={6} className="px-3 py-3">
                            <div className="text-xs text-muted-foreground mb-2">
                              {e.details?.method} {e.details?.path}
                              {e.details?.durationMs != null ? ` · ${e.details.durationMs} ms` : ""}
                              {e.details?.userAgent ? ` · ${e.details.userAgent}` : ""}
                            </div>
                            <pre className="text-[11px] bg-background border border-border rounded p-3 overflow-auto max-h-80 whitespace-pre-wrap">
                              {JSON.stringify(e.details?.body ?? e.details ?? {}, null, 2)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
                {entries.length === 0 && (isFetching
                  ? <TableRowsSkeleton columns={7} label="Loading audit log" />
                  : <tr><td colSpan={7} className="px-3 py-10 text-center text-muted-foreground">No entries match these filters.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{total.toLocaleString("en-IN")} entries · page {page} of {pages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Passwords, OTPs, tokens and keys are never recorded; uploaded files are noted by size only. Export downloads up to the 200 newest matching entries.
          </p>
        </div>
      </AdminShell>
    </RequirePermission>
  );
}
