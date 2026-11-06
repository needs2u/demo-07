import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { TableSkeleton } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { KpiCard } from "@/components/admin/KpiCard";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toast } from "sonner";
import { CheckCircle, XCircle, User as UserIcon, HardHat, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/account-deletions")({
  head: () => ({ meta: [{ title: "Account Deletions — needs2u Admin" }, { name: "description", content: "Review and approve customer/partner account deletion requests." }] }),
  component: AccountDeletions,
});

function StatusBadge({ status }: { status: string }) {
  if (status === "Approved") return <Badge variant="default" className="bg-green-600">Approved</Badge>;
  if (status === "Rejected") return <Badge variant="destructive">Rejected</Badge>;
  return <Badge variant="secondary" className="bg-yellow-500 text-white">Pending</Badge>;
}

function AccountDeletions() {
  const queryClient = useQueryClient();

  const { data: requests = [], isLoading } = useQuery({
    queryKey: ["accountDeletionRequests"],
    queryFn: () => api.getAccountDeletionRequests(),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => api.approveAccountDeletion(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountDeletionRequests"] });
      toast.success("Account soft-deleted. It will be permanently removed in 30 days.");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to approve request");
    }
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => api.rejectAccountDeletion(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["accountDeletionRequests"] });
      toast.success("Request rejected — account is unaffected.");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to reject request");
    }
  });

  const cols: Column<any>[] = [
    {
      key: "accountType",
      label: "Type",
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {r.accountType === "worker" ? <HardHat className="h-3.5 w-3.5 text-muted-foreground" /> : <UserIcon className="h-3.5 w-3.5 text-muted-foreground" />}
          <span className="capitalize">{r.accountType === "worker" ? "Partner" : "Customer"}</span>
        </div>
      )
    },
    { key: "name", label: "Name", render: (r) => r.account?.name || "(account not found)" },
    { key: "contact", label: "Contact", render: (r) => <div className="text-xs">{r.account?.phone || r.account?.email || "—"}</div> },
    { key: "reason", label: "Reason", render: (r) => <div className="max-w-[220px] truncate text-xs" title={r.reason || ""}>{r.reason || "—"}</div> },
    { key: "requestedAt", label: "Requested", render: (r) => <span className="text-xs">{new Date(r.requestedAt).toLocaleDateString()}</span> },
    { key: "status", label: "Status", render: (r) => <StatusBadge status={r.status} /> },
    {
      key: "actions",
      label: "Actions",
      className: "w-[140px]",
      render: (row: any) => {
        if (row.status !== "Pending") {
          return (
            <div className="text-xs text-muted-foreground text-right">
              {row.status} {row.reviewedAt ? `· ${new Date(row.reviewedAt).toLocaleDateString()}` : ""}
            </div>
          );
        }
        const isApproving = approveMutation.isPending && approveMutation.variables === row.id;
        const isRejecting = rejectMutation.isPending && rejectMutation.variables === row.id;
        const rowBusy = isApproving || isRejecting;
        return (
          <div className="flex items-center gap-1 justify-end">
            <button
              onClick={() => { if (confirm(`Approve deletion for ${row.account?.name || "this account"}? They will lose access immediately, and the account is permanently deleted after 30 days.`)) approveMutation.mutate(row.id); }}
              disabled={rowBusy}
              className="h-7 w-7 rounded hover:bg-green-500/10 inline-flex items-center justify-center text-muted-foreground hover:text-green-600 disabled:opacity-50 disabled:pointer-events-none"
              title="Approve — soft-delete this account"
            >
              {isApproving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />}
            </button>
            <button
              onClick={() => { if (confirm("Reject this deletion request? The account will be unaffected.")) rejectMutation.mutate(row.id); }}
              disabled={rowBusy}
              className="h-7 w-7 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive disabled:opacity-50 disabled:pointer-events-none"
              title="Reject"
            >
              {isRejecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
            </button>
          </div>
        );
      }
    }
  ];

  const pendingCount = requests.filter((r: any) => r.status === "Pending").length;
  const approvedCount = requests.filter((r: any) => r.status === "Approved").length;
  const rejectedCount = requests.filter((r: any) => r.status === "Rejected").length;

  return (
    <AdminShell>
      <PageHeader
        title="Account Deletion Requests"
        description="Customers and partners request account deletion from their Profile page. Approving soft-deletes the account immediately (no login access) and permanently erases it after a 30-day grace period."
      />

      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard loading={isLoading} label="Total Requests" value={requests.length.toString()} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Pending Review" value={pendingCount.toString()} delta="" trend="warn" />
          <KpiCard loading={isLoading} label="Approved" value={approvedCount.toString()} delta="" trend="down" />
          <KpiCard loading={isLoading} label="Rejected" value={rejectedCount.toString()} delta="" trend="up" />
        </div>

        {isLoading ? (
          <TableSkeleton label="Loading requests" />
        ) : (
          <DataTable title="All Requests" columns={cols} rows={requests} />
        )}
      </div>
    </AdminShell>
  );
}
