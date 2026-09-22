import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { PromptDialog } from "@/components/admin/PromptDialog";
import { Send } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toast } from "sonner";

export const Route = createFileRoute("/notifications")({
  head: () => ({ meta: [{ title: "Notifications — needs2u Admin" }, { name: "description", content: "Push, SMS, email campaigns and templates." }] }),
  component: Notifications,
});

function Notifications() {
  const queryClient = useQueryClient();
  const { data: campaigns = [], isLoading } = useQuery({
    queryKey: ['campaigns'],
    queryFn: api.getCampaigns,
    refetchInterval: 5000,
  });

  const createCampaign = useMutation({
    mutationFn: (data: any) => api.createCampaign({ title: data.name, message: data.message || `Promo message for ${data.name}`, channel: data.channel, audience: data.audience }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      toast.success("Campaign dispatched", { description: `Sent to ${data.audience} users` });
    }
  });
  const totalSent = campaigns.reduce((sum: number, c: any) => sum + parseInt(c.sent || "0", 10), 0);
  const totalRead = campaigns.reduce((sum: number, c: any) => sum + (c.readCount || 0), 0);
  const avgReadRate = totalSent > 0 ? ((totalRead / totalSent) * 100).toFixed(2) : "0.00";

  return (
    <AdminShell>
      <PageHeader
        title="Notifications Center"
        description="Multi-channel campaigns, transactional alerts, and template management."
        actions={
          <PromptDialog
            trigger={<button className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"><Send className="h-3.5 w-3.5" /> New campaign</button>}
            title="New campaign"
            description="Compose and schedule a multi-channel push."
            submitLabel="Dispatch"
            successMessage="Dispatching..."
            onSubmit={async (data) => await createCampaign.mutateAsync(data)}
            fields={[
              { name: "name", label: "Campaign Name / Title", required: true },
              { name: "message", label: "Message Body", required: true },
              { name: "channel", label: "Channel", placeholder: "Push / SMS / Email" },
              { name: "audience", label: "Audience segment", placeholder: "All active users" },
            ]}
          />
        }
      />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Total Sent" value={totalSent.toLocaleString()} delta="" trend="up" />
          <KpiCard label="Avg Read Rate" value={`${avgReadRate}%`} delta="" trend="up" hint="Opened / total sent" />
          <KpiCard label="Unread" value={(totalSent - totalRead).toLocaleString()} delta="" trend="" />
          <KpiCard label="Campaigns" value={campaigns.length.toString()} delta="" trend="" />
        </div>

        <div className="rounded-lg border border-border bg-card overflow-hidden">
          <div className="border-b border-border px-4 py-2.5 text-sm font-semibold">Campaigns</div>
          <table className="w-full text-xs">
            <thead className="bg-muted/60">
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                {["ID","Campaign","Channel","Audience","Sent","Read Rate","Status"].map(h => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {isLoading && <tr><td colSpan={7} className="p-4 text-center text-muted-foreground text-xs">Loading campaigns...</td></tr>}
              {campaigns.length === 0 && !isLoading && <tr><td colSpan={7} className="p-4 text-center text-muted-foreground text-xs">No campaigns found.</td></tr>}
              {campaigns.map((c: any) => (
                <tr key={c.id} className="border-t border-border hover:bg-accent/40">
                  <td className="px-3 py-2 num font-mono text-[11.5px]">{c.id}</td>
                  <td className="px-3 py-2">{c.name}</td>
                  <td className="px-3 py-2">{c.channel}</td>
                  <td className="px-3 py-2 num">{c.audience}</td>
                  <td className="px-3 py-2 num">{c.sent}</td>
                  <td className="px-3 py-2 num">{c.readRate}</td>
                  <td className="px-3 py-2"><StatusBadge value={c.status === "Live" ? "Active" : c.status === "Completed" ? "Completed" : c.status === "Scheduled" ? "Pending" : "Low"} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </AdminShell>
  );
}
