import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { RequirePermission } from "@/components/admin/RequirePermission";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { KpiCard } from "@/components/admin/KpiCard";
import { Badge } from "@/components/ui/badge";
import { Download, Briefcase, UserMinus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { exportAllDetails, exportFileName } from "@/lib/exportRows";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/users")({
  head: () => ({ meta: [{ title: "Users — needs2u Admin" }, { name: "description", content: "Manage needs2u users, KYC, and risk." }] }),
  component: UsersPage,
});

function UsersPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: api.getUsers,
  });

  // Only fetched to compute a per-agent listing count below — the
  // Properties page's "Agent-Posted" KPI is the aggregate total, this is
  // the breakdown of who's actually posting them.
  const { data: properties = [] } = useQuery({
    queryKey: ['properties'],
    queryFn: api.getProperties,
  });
  const agentPropertyCounts = properties.reduce((acc: Record<string, number>, p: any) => {
    if (p.postedByAgent && p.ownerId) acc[p.ownerId] = (acc[p.ownerId] || 0) + 1;
    return acc;
  }, {});

  // Only way to actually make 'agent' role assignable anywhere — until
  // this, a user's role could only ever be 'customer' or 'admin', so
  // postedByAgent on properties (see properties.ts) had no real accounts
  // that could ever trigger it.
  const roleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: string }) => api.updateUserRole(id, role),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success(variables.role === 'agent' ? "User promoted to Agent" : "Agent status removed");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to update role");
    }
  });

  // Immediate, permanent deletion — separate from the customer's own
  // 30-day soft-delete request flow (Account Deletions page). The backend
  // refuses (409, with a specific reason) rather than force-deleting when
  // the account still has bookings/properties/B2B businesses attached.
  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.deleteUserPermanently(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      toast.success("User account permanently deleted");
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || "Failed to delete account");
    }
  });

  const cols: Column<any>[] = [
    { key: "_id", label: "User ID", mono: true },
    { key: "name", label: "Name" },
    { key: "phone", label: "Phone", mono: true },
    {
      key: "role",
      label: "Role",
      render: (r) => r.role === 'agent'
        ? <Badge className="bg-info text-info-foreground">Agent</Badge>
        : r.role === 'admin'
          ? <Badge variant="secondary">Admin</Badge>
          : <span className="text-muted-foreground text-xs">Customer</span>
    },
    {
      key: "agentListings",
      label: "Listings Posted",
      className: "text-right",
      render: (r) => {
        if (r.role !== 'agent') return <span className="text-muted-foreground text-xs">—</span>;
        const count = agentPropertyCounts[r._id] || 0;
        // Only clickable when there's actually something to jump to — an
        // agent with zero listings has nowhere useful to send you.
        if (count === 0) return <span className="font-semibold text-muted-foreground">0</span>;
        return (
          <button
            onClick={() => navigate({ to: "/properties", search: { agentId: r._id, agentName: r.name } as any })}
            className="font-semibold text-primary hover:underline"
            title={`View ${r.name}'s posted listings on the Properties page`}
          >
            {count}
          </button>
        );
      }
    },
    { key: "bookings", label: "Bookings", mono: true, className: "text-right" },
    { key: "wallet", label: "Wallet", mono: true, className: "text-right" },
    { key: "status", label: "Status", status: true },
    { key: "createdAt", label: "Joined", mono: true, render: (r) => new Date(r.createdAt || Date.now()).toLocaleDateString() },
    {
      key: "actions",
      label: "Actions",
      className: "w-[180px]",
      render: (r) => (
        <div className="flex items-center gap-1.5 justify-end">
          {r.role === 'agent' ? (
            <button
              onClick={() => roleMutation.mutate({ id: r._id, role: 'customer' })}
              disabled={roleMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1 text-xs hover:bg-accent"
            >
              <UserMinus className="h-3.5 w-3.5" /> Remove Agent
            </button>
          ) : r.role === 'admin' ? null : (
            <button
              onClick={() => roleMutation.mutate({ id: r._id, role: 'agent' })}
              disabled={roleMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-2.5 py-1 text-xs hover:bg-accent"
            >
              <Briefcase className="h-3.5 w-3.5" /> Make Agent
            </button>
          )}
          {hasPermission('page.users') && r.role !== 'admin' && (
            <button
              onClick={() => {
                if (confirm(`Permanently delete ${r.name}'s account? This immediately erases their profile and cannot be undone. (Their data stays on file for 30 days only if they request deletion themselves and you use the Account Deletions page instead — this button skips straight to permanent deletion.)`)) {
                  deleteMutation.mutate(r._id);
                }
              }}
              disabled={deleteMutation.isPending}
              className="h-7 w-7 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive disabled:opacity-50"
              title="Delete permanently"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )
    },
  ];

  // Every detail of every customer account (not only the table's columns),
  // as a real Excel file. Was a CSV of 8 fields that broke on a comma.
  const onExport = () => {
    const count = exportAllDetails(exportFileName("users"), "Users", users as any[], {
      first: [
        { key: "_id", label: "User ID" },
        { key: "name", label: "Name" },
        { key: "phone", label: "Phone" },
        { key: "email", label: "Email" },
        { key: "role", label: "Role" },
        { key: "status", label: "Status" },
        { key: "walletBalance", label: "Wallet (₹)" },
        { key: "rewardCoins", label: "Reward coins" },
        { key: "bookings", label: "Bookings" },
        { key: "createdAt", label: "Joined" },
      ],
      // A formatted copy of walletBalance.
      skip: ["wallet"],
    });
    toast.success(`Exported ${count} users with all their details`);
  };
  return (
    <RequirePermission permission="page.users">
    <AdminShell>
      <PageHeader
        title="User Management"
        description={`Search, verify, and manage ${isLoading ? "" : `${users.length} `}customer accounts across the platform.`}
        actions={
          <>
            <button onClick={onExport} className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs hover:bg-accent"><Download className="h-3.5 w-3.5" /> Export (Excel)</button>
          </>
        }
      />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <KpiCard loading={isLoading} label="Total Users" value={users.length.toString()} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Deleted" value={users.filter((u: any) => u.status === 'Deleted').length.toString()} delta="" trend="" hint="soft-deleted accounts" />
          <KpiCard loading={isLoading}
            label="New (7d)"
            value={users.filter((u: any) => u.createdAt && (Date.now() - new Date(u.createdAt).getTime()) < 7 * 24 * 60 * 60 * 1000).length.toString()}
            delta=""
            trend="up"
          />
        </div>
        <DataTable title="All Users" columns={cols} rows={users} loading={isLoading} />
      </div>
    </AdminShell>
    </RequirePermission>
  );
}
