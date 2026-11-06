import { createFileRoute } from "@tanstack/react-router";
import { useState, Fragment } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { TableRowsSkeleton } from "@/components/admin/Loading";
import { RequirePermission } from "@/components/admin/RequirePermission";
import { PageHeader } from "@/components/admin/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Plus, Shield, UserPlus, Check, X, Trash2 } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ADMIN_PAGES, PAGE_GROUPS, ALL_PAGE_KEYS, toPagePermissions } from "@/lib/adminPages";

export const Route = createFileRoute("/roles")({
  head: () => ({ meta: [{ title: "Roles & Access — needs2u Admin" }] }),
  component: Roles,
});

// One row per admin page, grouped like the sidebar. Ticking a page gives the
// role full access to it (view, create, edit, delete); unticked pages are
// locked for that role.
const PERMISSION_GROUPS = PAGE_GROUPS.map((group) => ({
  name: group,
  perms: ADMIN_PAGES.filter((pg) => pg.group === group).map((pg) => ({ id: pg.key, title: pg.title, url: pg.url })),
}));

function getShorthand(name: string) {
  return name.split(" ").map(w => w[0]).join("").toUpperCase().substring(0, 3);
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  "role.created": "Role created",
  "role.updated": "Permissions changed",
  "role.deleted": "Role deleted",
  "admin.created": "Admin created",
  "admin.deleted": "Admin deleted",
};

function formatAuditAction(action: string) {
  return AUDIT_ACTION_LABELS[action] || action;
}

function formatAuditDetails(action: string, details: any) {
  if (!details) return "—";
  if (action === "role.updated") {
    const parts: string[] = [];
    if (details.added?.length) parts.push(`+${details.added.join(", ")}`);
    if (details.removed?.length) parts.push(`-${details.removed.join(", ")}`);
    return parts.length > 0 ? parts.join("  ") : "No permission change";
  }
  if (action === "role.created") {
    return details.permissions?.length ? `Permissions: ${details.permissions.join(", ")}` : "No permissions granted";
  }
  if (action === "admin.created") {
    return `Role: ${details.role || "—"}${details.category ? `, Category: ${details.category}` : ""}`;
  }
  return "—";
}

function Roles() {
  const queryClient = useQueryClient();
  const { admin, refreshAdmin } = useAuth();
  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [createAdminOpen, setCreateAdminOpen] = useState(false);
  
  const [newRole, setNewRole] = useState({ name: "", description: "" });
  const [newAdmin, setNewAdmin] = useState({ username: "", password: "", roleId: "", categoryId: "" });

  const { data: roles = [] } = useQuery({ queryKey: ["roles"], queryFn: api.getRoles });
  const { data: admins = [], isLoading: adminsLoading } = useQuery({ queryKey: ["admins"], queryFn: api.getAdmins });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: api.getCategories });
  const { data: auditLog = [], isLoading: auditLoading } = useQuery({ queryKey: ["auditLog"], queryFn: api.getAuditLog });

  const createRoleMutation = useMutation({
    mutationFn: api.createRole,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      queryClient.invalidateQueries({ queryKey: ["auditLog"] });
      setCreateRoleOpen(false);
      setNewRole({ name: "", description: "" });
      toast.success("Role created successfully");
    }
  });

  const createAdminMutation = useMutation({
    mutationFn: api.createAdmin,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admins"] });
      queryClient.invalidateQueries({ queryKey: ["auditLog"] });
      setCreateAdminOpen(false);
      setNewAdmin({ username: "", password: "", roleId: "", categoryId: "" });
      toast.success("Admin user created successfully");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to create admin")
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ id, data }: { id: string, data: any }) => api.updateRole(id, data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      queryClient.invalidateQueries({ queryKey: ["auditLog"] });
      // Editing your OWN currently-active role otherwise wouldn't show up
      // for you until the interval/focus refresh in auth.tsx eventually
      // caught it (up to 60s, or whenever you next tabbed back in) — an
      // admin granting themselves a permission and immediately checking
      // Users/Workers for the new button would see nothing there yet.
      if (variables.id === admin?.roleId) {
        refreshAdmin();
      }
      toast.success("Page access updated");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to update page access")
  });

  const deleteRoleMutation = useMutation({
    mutationFn: (id: string) => api.deleteRole(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["roles"] });
      queryClient.invalidateQueries({ queryKey: ["auditLog"] });
      toast.success("Role deleted");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to delete role")
  });

  const deleteAdminMutation = useMutation({
    mutationFn: (id: string) => api.deleteAdmin(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admins"] });
      queryClient.invalidateQueries({ queryKey: ["auditLog"] });
      toast.success("Admin user deleted");
    },
    onError: (err: any) => toast.error(err.response?.data?.message || "Failed to delete admin")
  });

  const handleDeleteRole = (role: any) => {
    if (role._count?.adminUsers > 0) return;
    if (!confirm(`Delete role "${role.name}"? This cannot be undone.`)) return;
    deleteRoleMutation.mutate(role.id);
  };

  const handleDeleteAdmin = (a: any) => {
    if (a.id === admin?.id) return;
    if (!confirm(`Delete admin user "${a.username}"? This cannot be undone.`)) return;
    deleteAdminMutation.mutate(a.id);
  };

  const saveRolePages = (role: any, pages: string[]) => {
    // Don't let an admin lock themselves out of this page.
    if (role.id === admin?.roleId && !pages.includes("page.roles")) {
      toast.error("You can't remove Roles & Access from your own role.");
      return;
    }
    updateRoleMutation.mutate({ id: role.id, data: { name: role.name, description: role.description, permissions: pages } });
  };

  const togglePermission = (role: any, permId: string) => {
    const current = toPagePermissions(role.permissions);
    const next = current.includes(permId) ? current.filter((p) => p !== permId) : [...current, permId];
    saveRolePages(role, next);
  };

  const selectAllPages = (role: any) => saveRolePages(role, [...ALL_PAGE_KEYS]);
  const clearAllPages = (role: any) => saveRolePages(role, role.id === admin?.roleId ? ["page.roles"] : []);

  return (
    <RequirePermission permission="page.roles">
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
                    <Label>Category Assignment</Label>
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
            <TabsTrigger value="audit">Audit Log</TabsTrigger>
          </TabsList>

          <TabsContent value="matrix" className="mt-6">
            <div className="mb-4">
              <h2 className="text-xl font-bold mb-1">Permission matrix</h2>
              <p className="text-sm text-muted-foreground">Tick the pages each role can open. A role only sees and uses its ticked pages — every other page is locked. Hover a column header to see the role's name.</p>
            </div>

            <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/60 border-b border-border">
                  <tr>
                    <th className="px-5 py-4 text-left font-bold text-muted-foreground text-[11px] uppercase tracking-wider w-[220px] md:w-[350px]">
                      Page access
                    </th>
                    {roles.map((r: any) => (
                      <th
                        key={r.id}
                        className="px-3 py-4 text-center font-bold text-muted-foreground text-[11px] uppercase tracking-wider"
                      >
                        <div className="flex flex-col items-center gap-1">
                          <span title={r.name}>{getShorthand(r.name)}</span>
                          <span className="normal-case font-medium text-[10px] text-muted-foreground tracking-normal">
                            {toPagePermissions(r.permissions).length}/{ALL_PAGE_KEYS.length} pages
                          </span>
                          <div className="flex items-center gap-1 normal-case tracking-normal font-semibold">
                            <button onClick={() => selectAllPages(r)} className="text-[10px] text-emerald-700 hover:underline" title={"Give " + r.name + " access to every page"}>All</button>
                            <span className="text-border">·</span>
                            <button onClick={() => clearAllPages(r)} className="text-[10px] text-slate-500 hover:underline" title={"Remove all page access from " + r.name}>None</button>
                          </div>
                          <button
                            onClick={() => handleDeleteRole(r)}
                            disabled={r._count?.adminUsers > 0}
                            title={r._count?.adminUsers > 0 ? `Reassign or remove ${r._count.adminUsers} admin(s) using this role first` : `Delete ${r.name}`}
                            className="text-slate-300 hover:text-red-500 disabled:hover:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors normal-case font-normal"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </th>
                    ))}
                    {roles.length === 0 && <th className="px-5 py-4 text-left text-muted-foreground font-normal">Create a role to configure permissions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {PERMISSION_GROUPS.map((group) => (
                    <Fragment key={group.name}>
                      <tr className="bg-muted/60">
                        <td 
                          colSpan={roles.length + 1} 
                          className="px-5 py-2.5 text-[10px] font-bold text-muted-foreground uppercase tracking-widest"
                        >
                          {group.name}
                        </td>
                      </tr>
                      {group.perms.map(perm => (
                        <tr key={perm.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-5 py-3.5">
                            <div className="font-semibold text-foreground text-[13px]">{perm.title}</div>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] font-mono text-muted-foreground">
                              {perm.url}
                              <span className="text-border">•</span>
                              <span>view, edit &amp; manage</span>
                            </div>
                          </td>
                          {roles.map((r: any) => {
                            const hasAccess = toPagePermissions(r.permissions).includes(perm.id);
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
                    <th className="px-4 py-3 font-medium text-xs uppercase tracking-wider text-right">Actions</th>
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
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleDeleteAdmin(a)}
                          disabled={a.id === admin?.id}
                          title={a.id === admin?.id ? "You can't delete your own currently logged-in account" : `Delete ${a.username}`}
                          className="inline-flex items-center gap-1 text-xs text-red-500 hover:bg-red-50 disabled:opacity-40 disabled:hover:bg-transparent disabled:cursor-not-allowed px-2 py-1 rounded-md transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {adminsLoading && <TableRowsSkeleton columns={5} rows={4} label="Loading admins" />}
                  {!adminsLoading && admins.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No admin users found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="audit" className="mt-6">
            <div className="mb-4">
              <h2 className="text-xl font-bold mb-1">Audit log</h2>
              <p className="text-sm text-muted-foreground">Who changed roles, permissions, and admin accounts, and when. Most recent first.</p>
            </div>
            <div className="rounded-lg border border-border bg-card">
              <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/40">
                  <tr className="text-left text-muted-foreground">
                    <th className="px-4 py-3 font-medium text-xs uppercase tracking-wider">When</th>
                    <th className="px-4 py-3 font-medium text-xs uppercase tracking-wider">Actor</th>
                    <th className="px-4 py-3 font-medium text-xs uppercase tracking-wider">Action</th>
                    <th className="px-4 py-3 font-medium text-xs uppercase tracking-wider">Target</th>
                    <th className="px-4 py-3 font-medium text-xs uppercase tracking-wider">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {auditLog.map((entry: any) => (
                    <tr key={entry.id} className="hover:bg-accent/30 align-top">
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(entry.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-medium">{entry.actorName}</td>
                      <td className="px-4 py-3 text-xs">
                        <span className="inline-flex items-center px-2 py-1 rounded-md bg-primary/10 text-primary font-medium">
                          {formatAuditAction(entry.action)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span className="font-medium">{entry.targetLabel || entry.targetId || "—"}</span>
                        <span className="text-muted-foreground"> ({entry.targetType})</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {formatAuditDetails(entry.action, entry.details)}
                      </td>
                    </tr>
                  ))}
                  {auditLoading && <TableRowsSkeleton columns={5} rows={4} label="Loading audit history" />}
                  {!auditLoading && auditLog.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No audit history yet.</td>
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
    </RequirePermission>
  );
}
