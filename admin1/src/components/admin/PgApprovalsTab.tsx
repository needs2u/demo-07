// Properties → PG Management → PGs: every PG and whether PG Management is on.
// Owners switch it on themselves in the customer app, by starting the free
// trial or paying for a plan. Here admin can switch one on, or off (with a
// reason); the owner is notified each time.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle, Ban, Phone, Mail } from "lucide-react";
import { apiClient } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { TableSkeleton } from "@/components/admin/Loading";
import { AccessBadge } from "@/components/admin/PgPlansTabs";

type PgRow = {
  id: string;
  name: string;
  address: string;
  hostelType: string | null;
  contactName: string | null;
  contactPhone: string | null;
  approvalStatus: "pending" | "approved" | "rejected" | "revoked";
  requestedAt: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  owner: { id: string; name: string; phone: string | null; email: string };
  listing: { id: string; title: string; location: string; type: string; rejected: boolean } | null;
  counts: { rooms: number; beds: number; tenants: number };
  access?: any;
};

const STATUS: Record<PgRow["approvalStatus"], { label: string; className: string }> = {
  pending: { label: "Not started", className: "bg-amber-100 text-amber-800 border-amber-200" },
  approved: { label: "On", className: "bg-green-100 text-green-800 border-green-200" },
  rejected: { label: "Not approved", className: "bg-red-100 text-red-800 border-red-200" },
  revoked: { label: "Switched off", className: "bg-slate-200 text-slate-700 border-slate-300" },
};

const FILTERS = [
  ["", "All"],
  ["approved", "On"],
  ["pending", "Not started"],
  ["revoked", "Switched off"],
] as const;

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");

export function PgApprovalsTab() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<string>("");
  const [asking, setAsking] = useState<{ pg: PgRow; action: "reject" | "revoke" } | null>(null);
  const [note, setNote] = useState("");
  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["pg-approvals", filter],
    queryFn: () => apiClient.get("/pg/admin/all", { params: filter ? { status: filter } : {} }).then((r) => r.data as PgRow[]),
  });
  const review = useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: "approve" | "reject" | "revoke"; note?: string }) =>
      apiClient.post(`/pg/admin/${id}/review`, { action, note }).then((r) => r.data),
    onSuccess: (_data, v) => {
      queryClient.invalidateQueries({ queryKey: ["pg-approvals"] });
      toast.success(v.action === "approve" ? "Switched on. The owner has been notified." : v.action === "revoke" ? "Switched off. The owner has been notified." : "Not approved. The owner has been told why.");
      setAsking(null);
      setNote("");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Could not save"),
  });

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground max-w-3xl">
        Owners switch PG Management on themselves in the app, from My Properties (PG Management button) or Profile → PG Management:
        by starting the free trial or paying for a plan. "Not started" PGs have done neither yet. You can switch a PG on here (its free trial starts),
        or switch one off; nothing recorded in it is deleted.
      </p>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map(([value, label]) => (
          <Button key={value || "all"} size="sm" variant={filter === value ? "default" : "outline"} onClick={() => setFilter(value)}>
            {label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <TableSkeleton label="Loading PGs" />
      ) : rows.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          {"Nothing here."}
        </div>
      ) : (
        <div className="grid gap-3">
          {rows.map((pg) => {
            const s = STATUS[pg.approvalStatus] ?? STATUS.pending;
            return (
              <div key={pg.id} className="rounded-lg border border-border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">{pg.name}</span>
                      <Badge variant="outline" className={s.className}>{s.label}</Badge>
                      {pg.hostelType ? <Badge variant="outline">{pg.hostelType}</Badge> : null}
                      {pg.approvalStatus === "approved" ? <AccessBadge access={pg.access} /> : null}
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">{pg.address}</div>
                    <div className="text-xs mt-1.5">
                      {pg.listing ? <>Listing: <span className="font-medium">{pg.listing.title}</span>{pg.listing.rejected ? " (listing rejected)" : ""}</> : <span className="text-muted-foreground">Added without a listing</span>}
                    </div>
                  </div>
                  <div className="text-xs text-right text-muted-foreground">
                    <div>Added: {when(pg.requestedAt ?? pg.createdAt)}</div>
                    {pg.reviewedAt ? <div>Switched on/off: {when(pg.reviewedAt)}</div> : null}
                    <div className="mt-1">{pg.counts.rooms} rooms · {pg.counts.beds} beds · {pg.counts.tenants} tenants</div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                  <span className="font-medium">Owner: {pg.owner?.name || "—"}</span>
                  {pg.owner?.phone ? <a className="inline-flex items-center gap-1 text-primary" href={`tel:${pg.owner.phone}`}><Phone className="h-3.5 w-3.5" />{pg.owner.phone}</a> : null}
                  {pg.owner?.email ? <a className="inline-flex items-center gap-1 text-primary" href={`mailto:${pg.owner.email}`}><Mail className="h-3.5 w-3.5" />{pg.owner.email}</a> : null}
                  {pg.contactPhone && pg.contactPhone !== pg.owner?.phone ? <span className="text-muted-foreground">PG contact: {pg.contactName || ""} {pg.contactPhone}</span> : null}
                </div>
                {pg.reviewNote ? <div className="mt-2 text-xs text-muted-foreground">Reason given: {pg.reviewNote}</div> : null}

                <div className="mt-3 flex flex-wrap gap-2">
                  {pg.approvalStatus !== "approved" ? (
                    <Button size="sm" disabled={review.isPending} onClick={() => review.mutate({ id: pg.id, action: "approve" })}>
                      <CheckCircle className="h-4 w-4 mr-1.5" /> Switch on
                    </Button>
                  ) : null}
                  {pg.approvalStatus === "approved" ? (
                    <Button size="sm" variant="outline" disabled={review.isPending} onClick={() => setAsking({ pg, action: "revoke" })}>
                      <Ban className="h-4 w-4 mr-1.5" /> Switch off
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={!!asking} onOpenChange={(open) => { if (!open) { setAsking(null); setNote(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{asking?.action === "revoke" ? `Switch off PG Management for ${asking?.pg.name}?` : `Reject PG Management for ${asking?.pg.name}?`}</DialogTitle>
            <DialogDescription>
              {asking?.action === "revoke"
                ? "The owner and the PG's tenants lose access to it until you approve it again. Nothing recorded in it is deleted."
                : "The owner is told the reason and can ask again from their listing."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Reason for the owner</Label>
            <textarea
              className="w-full min-h-[90px] rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Please complete your listing's address and photos first."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAsking(null); setNote(""); }}>Cancel</Button>
            <Button
              variant="destructive"
              disabled={!note.trim() || review.isPending}
              onClick={() => asking && review.mutate({ id: asking.pg.id, action: asking.action, note: note.trim() })}
            >
              {asking?.action === "revoke" ? "Switch off" : "Reject"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Every PG, shared by the listings table's PG Management column.
const useAllPgs = () =>
  useQuery({
    queryKey: ["pg-approvals", ""],
    queryFn: () => apiClient.get("/pg/admin/all").then((r) => r.data as PgRow[]),
    retry: (n, e: any) => e?.response?.status !== 403 && n < 2,
  });

// Properties → Listings, PG Management column: for a PG/Hostel listing, shows
// whether PG Management is on and lets admin switch it on without the owner
// asking. The owner is notified and can use it straight away.
export function PgListingCell({ listing }: { listing: { id: string; type?: string; title?: string; ownerId?: string | null } }) {
  const queryClient = useQueryClient();
  const { data: pgs = [] } = useAllPgs();
  const enable = useMutation({
    mutationFn: () => apiClient.post(`/pg/admin/listing/${listing.id}/enable`).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["pg-approvals"] });
      toast.success("PG Management switched on. The owner has been notified.");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Could not switch it on"),
  });
  if (!/pg|hostel/i.test(listing.type ?? "")) return <span className="text-muted-foreground">—</span>;
  const pg = pgs.find((p) => p.listing?.id === listing.id);
  if (pg?.approvalStatus === "approved") return <Badge variant="outline" className={STATUS.approved.className}>On</Badge>;
  return (
    <div className="flex items-center gap-1.5">
      {pg ? <Badge variant="outline" className={STATUS[pg.approvalStatus]?.className}>{pg.approvalStatus === "pending" ? "Asked" : STATUS[pg.approvalStatus]?.label}</Badge> : null}
      <Button
        size="sm"
        variant="outline"
        className="h-7 px-2 text-xs"
        disabled={enable.isPending}
        onClick={() => {
          if (confirm(`Switch on PG Management for "${listing.title ?? "this listing"}"? The owner can use it straight away.`)) enable.mutate();
        }}
      >
        Switch on
      </Button>
    </div>
  );
}
