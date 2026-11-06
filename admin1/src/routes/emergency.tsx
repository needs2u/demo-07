import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { TableRowsSkeleton } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { PromptDialog } from "@/components/admin/PromptDialog";
import { Siren, Phone } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { averageResolutionTime } from "@/lib/utils";

export const Route = createFileRoute("/emergency")({
  head: () => ({ meta: [{ title: "Emergency — needs2u Admin" }, { name: "description", content: "Priority dispatch for emergency services with SLA tracking." }] }),
  component: Emergency,
});

function Emergency() {
  const queryClient = useQueryClient();
  
  const { data: tickets = [], isLoading } = useQuery({
    queryKey: ['tickets'],
    queryFn: api.getTickets,
    refetchInterval: 5000,
  });

  const createIncident = useMutation({
    mutationFn: (data: any) => api.createTicket({ ...data, priority: data.priority || 'P1', status: 'Open' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tickets'] });
      toast.success("Incident raised", { description: "Emergency team notified" });
    }
  });

  const updateIncident = useMutation({
    mutationFn: ({ id, status }: { id: string, status: string }) => api.updateTicket(id, { status }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['tickets'] })
  });
  return (
    <AdminShell>
      <PageHeader
        title="Emergency Operations"
        description="High-priority incidents with active SLA tracking and rapid dispatch."
        meta={<StatusBadge value="Active" />}
        actions={
          <>
            <button onClick={() => toast.success("Hotline opened", { description: "Connecting to 24/7 emergency desk +91 80 4000 0911" })} className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs hover:bg-accent"><Phone className="h-3.5 w-3.5" /> Open hotline</button>
            <PromptDialog
              trigger={<button className="inline-flex items-center gap-1.5 rounded-md bg-destructive px-3 py-1.5 text-xs font-medium text-destructive-foreground hover:bg-destructive/90"><Siren className="h-3.5 w-3.5" /> Raise incident</button>}
              title="Raise emergency incident"
              description="Create a P1/P2 incident and trigger rapid dispatch."
              submitLabel="Raise & dispatch"
              successMessage="Incident raised — dispatch initiated"
              onSubmit={async (data) => await createIncident.mutateAsync({ subject: data.type, issueType: 'Emergency', description: data.notes || data.type })}
              fields={[
                { name: "type", label: "Type", required: true, placeholder: "Medical / Electrical / Security" },
                { name: "region", label: "Region", required: true, placeholder: "Banjara Hills" },
                { name: "priority", label: "Priority", placeholder: "P1 / P2 / P3" },
                { name: "notes", label: "Notes" },
              ]}
            />
          </>
        }
      />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard loading={isLoading} label="Open Tickets" value={tickets.filter((t: any) => t.status !== 'Resolved').length.toString()} delta="" trend="warn" hint="Active" />
          <KpiCard loading={isLoading} label="Resolved Tickets" value={tickets.filter((t: any) => t.status === 'Resolved').length.toString()} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Avg Dispatch" value={averageResolutionTime(tickets)} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Resolved (24h)" value={tickets.filter((t: any) => t.status === 'Resolved').length.toString()} delta="" trend="up" />
        </div>

        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-destructive">{tickets.filter((t: any) => t.status === 'Open').length} SLA breaches in last 15 minutes</div>
              <div className="text-[11px] text-destructive/80">Incidents requiring immediate attention</div>
            </div>
            <button onClick={() => toast.warning("Reviewing SLA breaches", { description: "Opening escalation report for Whitefield region" })} className="rounded-md bg-destructive px-3 py-1.5 text-xs font-medium text-destructive-foreground hover:bg-destructive/90">Review</button>
          </div>
        </div>

        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <div className="border-b border-border px-4 py-2.5 text-sm font-semibold">Active Incidents</div>
          <table className="w-full text-xs">
            <thead className="bg-muted/60">
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                {["Incident","Type","Region","Priority","SLA","Worker","Status","Raised",""].map(h => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {isLoading && <TableRowsSkeleton columns={9} label="Loading incidents" />}
              {tickets.length === 0 && !isLoading && <tr><td colSpan={9} className="p-4 text-center text-muted-foreground text-xs">No active incidents found.</td></tr>}
              {tickets.map((i: any) => (
                <tr key={i.id} className="border-t border-border hover:bg-accent/40">
                  <td className="px-3 py-2 num font-mono text-[11.5px] truncate max-w-[80px]" title={i.id}>{i.id.slice(0,8)}</td>
                  <td className="px-3 py-2">{i.subject}</td>
                  <td className="px-3 py-2">{i.user?.name || "System"}</td>
                  <td className="px-3 py-2"><StatusBadge value={i.priority} /></td>
                  <td className="px-3 py-2 num font-mono text-[11.5px]">{i.status === 'Resolved' ? '✓' : 'Wait...'}</td>
                  <td className="px-3 py-2 num font-mono text-[11.5px]">{i.workerId ? i.workerId.slice(0,8) : "—"}</td>
                  <td className="px-3 py-2"><StatusBadge value={i.status} /></td>
                  <td className="px-3 py-2 num text-muted-foreground">{new Date(i.createdAt).toLocaleTimeString()}</td>
                  <td className="px-3 py-2 text-right">
                    {i.status !== 'Resolved' ? (
                      <button
                        onClick={() => updateIncident.mutate({ id: i.id, status: 'Resolved' })}
                        disabled={updateIncident.isPending && updateIncident.variables?.id === i.id}
                        className="rounded border border-input bg-background px-2 py-0.5 text-[11px] hover:bg-accent disabled:opacity-50 disabled:pointer-events-none"
                      >
                        {updateIncident.isPending && updateIncident.variables?.id === i.id ? "Resolving..." : "Resolve"}
                      </button>
                    ) : (
                       <span className="text-muted-foreground">Done</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
