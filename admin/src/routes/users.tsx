import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { KpiCard } from "@/components/admin/KpiCard";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export const Route = createFileRoute("/users")({
  head: () => ({ meta: [{ title: "Users — needs2u Admin" }, { name: "description", content: "Manage needs2u users, KYC, and risk." }] }),
  component: UsersPage,
});

const cols: Column<any>[] = [
  { key: "_id", label: "User ID", mono: true },
  { key: "name", label: "Name" },
  { key: "phone", label: "Phone", mono: true },
  { key: "city", label: "City" },
  { key: "bookings", label: "Bookings", mono: true, className: "text-right" },
  { key: "wallet", label: "Wallet", mono: true, className: "text-right" },
  { key: "risk", label: "Risk", status: true },
  { key: "status", label: "Status", status: true },
  { key: "createdAt", label: "Joined", mono: true, render: (r) => new Date(r.createdAt || Date.now()).toLocaleDateString() },
];

function UsersPage() {
  const { data: users = [], isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: api.getUsers,
  });

  const onExport = () => {
    const csvContent = [
      ["User ID", "Name", "Phone", "Email", "City", "Wallet", "Bookings", "Joined"],
      ...users.map((u: any) => [
        u._id, u.name, u.phone, u.email || "", u.city, u.wallet, u.bookings, new Date(u.createdAt || Date.now()).toLocaleDateString()
      ])
    ].map(e => e.join(",")).join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users_export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Users exported successfully");
  };
  return (
    <AdminShell>
      <PageHeader
        title="User Management"
        description={`Search, verify, and manage ${users.length} customer accounts across the platform.`}
        actions={
          <>
            <button onClick={onExport} className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs hover:bg-accent"><Download className="h-3.5 w-3.5" /> Export (Excel)</button>
          </>
        }
      />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <KpiCard label="Total Users" value={users.length.toString()} delta="" trend="up" />
          <KpiCard label="High Risk" value="0" delta="" trend="warn" hint="flagged accounts" />
          <KpiCard label="New (7d)" value="0" delta="" trend="up" />
        </div>
        <DataTable title="All Users" columns={cols} rows={users} />
      </div>
    </AdminShell>
  );
}
