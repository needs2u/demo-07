import { createFileRoute } from "@tanstack/react-router";
import { useState, Fragment } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Plus, Shield, UserPlus, Check, X } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export const Route = createFileRoute("/roles")({
  head: () => ({ meta: [{ title: "Roles & Access — needs2u Admin" }] }),
  component: Roles,
});

const PERMISSION_GROUPS = [
  {
    name: "BOOKINGS",
    perms: [
      { id: "bookings.read", title: "View bookings", level: "low" },
      { id: "bookings.write", title: "Create / edit bookings", level: "medium" },
      { id: "bookings.delete", title: "Delete booking", level: "critical" },
      { id: "bookings.assign", title: "Assign workers manually", level: "high" },
    ]
  },
  {
    name: "USERS & WORKERS",
    perms: [
      { id: "users.read", title: "View users", level: "low" },
      { id: "users.write", title: "Create / edit users", level: "medium" },
      { id: "workers.read", title: "View team / workers", level: "low" },
      { id: "workers.write", title: "Manage team", level: "high" },
      { id: "workers.kyc", title: "Approve KYC docs", level: "critical" },
    ]
  },
  {
    name: "FINANCE",
    perms: [
      { id: "finance.read", title: "View payroll & rates", level: "critical" },
      { id: "finance.refunds", title: "Process refunds", level: "high" },
    ]
  },
  {
    name: "SYSTEM",
    perms: [
      { id: "settings.read", title: "Read compliance calendar", level: "low" },
      { id: "settings.write", title: "Edit calendar", level: "high" },
      { id: "roles.manage", title: "Invite member / Manage roles", level: "medium" },
    ]
  }
];

function getShorthand(name: string) {
  return name.split(" ").map(w => w[0]).join("").toUpperCase().substring(0, 3);
}

function Roles() {
  const queryClient = useQueryClient();
  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [createAdminOpen, setCreateAdminOpen] = useState(false);
  
  const [newRole, setNewRole] = useState({ name: "", description: "" });
  const [newAdmin, setNewAdmin] = useState({ username: "", password: "", roleId: "", categoryId: "" });

  const { data: roles = [] } = useQuery({ queryKey: ["roles"], queryFn: api.getRoles });
  const { data: admins = [] } = useQuery({ queryKey: ["admins"], queryFn: api.getAdmins });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: api.getCategories });

  const createRoleMutation = useMutation({
    mutationFn: api.createRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      setCreateRoleOpen(false);
      setNewRole({ name: "", description: "" });
      toast.success("Role created successfully");
    }
  });

  const createAdminMutation = useMutation({
    mutationFn: api.createAdmin,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admins"] });
      setCreateAdminOpen(false);
      setNewAdmin({ username: "", password: "", roleId: "", categoryId: "" });
      toast.success("Admin user created successfully");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to create admin")
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ id, data }: { id: string, data: any }) => api.updateRole(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      toast.success("Permissions updated");
    }
  });

  const togglePermission = (role: any, permId: string) => {
    const hasPerm = role.permissions.includes(permId);
    const newPerms = hasPerm 
      ? role.permissions.filter((p: string) => p !== permId)
      : [...role.permissions, permId];
    updateRoleMutation.mutate({ id: role.id, data: { ...role, permissions: newPerms } });
  };

  return (
    <AdminShell>
      <PageHeader
        title="Roles & Access"
        description="Manage admin users and their page access."
        actions={
          <>
            <Dialog open={createAdminOpen} onOpenChange={setCreateAdminOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" size="sm"><UserPlus className="h-4 w-4 mr-1.5" />New Admin User</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Admin User</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Username</Label>
                    <Input value={newAdmin.username} onChange={e => setNewAdmin({...newAdmin, username: e.target.value})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Password</Label>
                    <Input type="password" value={newAdmin.password} onChange={e => setNewAdmin({...newAdmin, password: e.target.value})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Role</Label>
                    <select className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm" value={newAdmin.roleId} onChange={e => setNewAdmin({...newAdmin, roleId: e.target.value})}>
                      <option value="">Select a role...</option>
                      {roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Category Assignment (Optional)</Label>
                    <select className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm" value={newAdmin.categoryId} onChange={e => setNewAdmin({...newAdmin, categoryId: e.target.value})}>
                      <option value="">All Categories (Super Admin)</option>
                      {categories.map((c: any) => <option key={c.id || c._id} value={c.id || c._id}>{c.title || c.name}</option>)}
                    </select>
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setCreateAdminOpen(false)}>Cancel</Button>
                  <Button onClick={() => createAdminMutation.mutate(newAdmin)} loading={createAdminMutation.isPending} disabled={!newAdmin.username || !newAdmin.password || !newAdmin.roleId}>Create</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Dialog open={createRoleOpen} onOpenChange={setCreateRoleOpen}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="h-4 w-4 mr-1.5" />New Role</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create new role</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label>Role Name</Label>
                    <Input value={newRole.name} onChange={e => setNewRole({...newRole, name: e.target.value})} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Description</Label>
                    <Textarea value={newRole.description} onChange={e => setNewRole({...newRole, description: e.target.value})} />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setCreateRoleOpen(false)}>Cancel</Button>
                  <Button onClick={() => createRoleMutation.mutate(newRole)} loading={createRoleMutation.isPending} disabled={!newRole.name}>Create Role</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        }
      />

      <div className="p-6 space-y-5 max-w-7xl mx-auto">
        <Tabs defaultValue="matrix">
          <TabsList>
            <TabsTrigger value="matrix">Access Matrix</TabsTrigger>
            <TabsTrigger value="admins">Admin Users</TabsTrigger>
          </TabsList>

          <TabsContent value="matrix" className="mt-6">
            <div className="mb-4">
              <h2 className="text-xl font-bold font-serif mb-1">Permission matrix</h2>
              <p className="text-sm text-muted-foreground">Click a cell to toggle. Hover a column header to see the role's persona shorthand.</p>
            </div>

            <div className="rounded-xl border border-[#e5e1d8] bg-white overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#fbf9f4] border-b border-[#e5e1d8]">
                  <tr>
                    <th className="px-5 py-4 text-left font-bold text-[#444] text-[11px] uppercase tracking-wider w-[220px] md:w-[350px]">
                      Permission
                    </th>
                    {roles.map((r: any) => (
                      <th 
                        key={r.id} 
                        className="px-3 py-4 text-center font-bold text-[#444] text-[11px] uppercase tracking-wider"
                        title={r.name}
                      >
                        {getShorthand(r.name)}
                      </th>
                    ))}
                    {roles.length === 0 && <th className="px-5 py-4 text-left text-muted-foreground font-normal">Create a role to configure permissions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e1d8]">
                  {PERMISSION_GROUPS.map((group) => (
                    <Fragment key={group.name}>
                      <tr className="bg-[#fbf9f4]">
                        <td 
                          colSpan={roles.length + 1} 
                          className="px-5 py-2.5 text-[10px] font-bold text-[#444] uppercase tracking-widest"
                        >
                          {group.name}
                        </td>
                      </tr>
                      {group.perms.map(perm => (
                        <tr key={perm.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-[#222] text-[13px]">{perm.title}</div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] font-mono text-[#666]">
                              {perm.id}
                              <span className="text-[#ccc]">•</span>
                              <span className={`${perm.level === 'critical' ? 'text-red-500' : ''}`}>
                                {perm.level}
                              </span>
                            </div>
                          </td>
                          {roles.map((r: any) => {
                            const hasAccess = r.permissions.includes(perm.id);
                            return (
                              <td key={r.id} className="px-3 py-3.5 text-center">
                                <button
                                  onClick={() => togglePermission(r, perm.id)}
                                  className={`inline-flex items-center justify-center h-6 w-6 rounded transition-colors ${
                                    hasAccess 
                                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-600 hover:bg-emerald-100' 
                                      : 'bg-slate-50 border border-slate-200 text-slate-400 hover:bg-slate-100'
                                  }`}
                                >
                                  {hasAccess ? <Check strokeWidth={3} className="h-3.5 w-3.5" /> : <X strokeWidth={3} className="h-3.5 w-3.5" />}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="admins" className="mt-6">
            <div className="rounded-lg border border-border bg-card">
              <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40">
                  <tr className="text-left text-muted-foreground">
                    <th className="px-4 py-3 font-medium text-xs uppercase tracking-wider">Username</th>
                    <th className="px-4 py-3 font-medium text-xs uppercase tracking-wider">Role</th>
                    <th className="px-4 py-3 font-medium text-xs uppercase tracking-wider">Assigned Category</th>
                    <th className="px-4 py-3 font-medium text-xs uppercase tracking-wider">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {admins.map((a: any) => (
                    <tr key={a.id} className="hover:bg-accent/30">
                      <td className="px-4 py-3 font-medium">{a.username}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-primary/10 text-primary text-xs font-medium">
                          <Shield className="h-3 w-3" />
                          {a.role?.name}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-xs text-muted-foreground">
                        {a.category ? (a.category.title || a.category.name) : "All Categories"}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">
                        {new Date(a.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                  {admins.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">No admin users found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </AdminShell>
  );
}
