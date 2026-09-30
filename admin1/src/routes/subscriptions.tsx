import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, MoreVertical, Edit2, Trash2, Loader2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/subscriptions")({
  head: () => ({ meta: [{ title: "Subscriptions — needs2u Admin" }] }),
  component: Subscriptions,
});

function Subscriptions() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<any>(null);

  const [newPlan, setNewPlan] = useState({ name: "", price: "", status: "Active" });

  const { data: plans = [], isLoading } = useQuery({ queryKey: ["subscriptions"], queryFn: api.getSubscriptions });

  const createMutation = useMutation({
    mutationFn: api.createSubscription,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      setCreateOpen(false);
      setNewPlan({ name: "", price: "", status: "Active" });
      toast.success("Plan created");
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string, data: any }) => api.updateSubscription(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      setEditOpen(false);
      setEditingPlan(null);
      toast.success("Plan updated");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteSubscription,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subscriptions"] });
      toast.success("Plan deleted");
    }
  });

  const openEdit = (plan: any) => {
    setEditingPlan(plan);
    setEditOpen(true);
  };

  return (
    <AdminShell>
      <PageHeader 
        title="Subscriptions & Memberships" 
        description="Recurring revenue, plan performance, and renewal pipelines."
        actions={
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1.5" />New Plan</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create Subscription Plan</DialogTitle></DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1.5"><Label>Plan Name</Label><Input value={newPlan.name} onChange={e => setNewPlan({...newPlan, name: e.target.value})} placeholder="e.g. Apartment · Standard" /></div>
                <div className="space-y-1.5"><Label>Price</Label><Input value={newPlan.price} onChange={e => setNewPlan({...newPlan, price: e.target.value})} placeholder="e.g. ₹2,499/mo" /></div>
                <div className="space-y-1.5"><Label>Status</Label>
                  <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={newPlan.status} onChange={e => setNewPlan({...newPlan, status: e.target.value})}>
                    <option>Active</option>
                    <option>Draft</option>
                    <option>Archived</option>
                  </select>
                </div>
              </div>
              <DialogFooter>
                <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
                <Button onClick={() => createMutation.mutate(newPlan)} loading={createMutation.isPending} disabled={!newPlan.name || !newPlan.price}>Create</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="p-6 space-y-5">
        {/* Was fixed literals ("12,874" active subs, "₹5.51 Cr" MRR, "1.7%"
            churn, "892" renewals) that never moved regardless of real data.
            MRR/churn/renewals have no backing data at all — nothing in this
            app ever sets SubscriptionPlan.mrr/churn (the create/edit form
            above only collects name/price/status), so there's no real
            number to show for those yet. These four are genuinely computed
            from the loaded `plans` instead. */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Active Subs" value={plans.reduce((sum: number, p: any) => sum + (p.subs || 0), 0).toLocaleString()} delta="" trend="up" />
          <KpiCard label="Active Plans" value={plans.filter((p: any) => p.status === 'Active').length.toString()} delta="" trend="up" />
          <KpiCard label="Draft Plans" value={plans.filter((p: any) => p.status === 'Draft').length.toString()} delta="" trend="" />
          <KpiCard label="Total Plans" value={plans.length.toString()} delta="" trend="" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {isLoading && <div className="text-sm text-muted-foreground p-4 col-span-full">Loading plans...</div>}
          {!isLoading && plans.length === 0 && <div className="text-sm text-muted-foreground p-4 col-span-full">No subscription plans found.</div>}
          
          {plans.map((p: any) => (
            <div key={p.id} className="rounded-lg border border-border bg-card p-4 relative group hover:border-border/80 transition-colors">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground pr-8 truncate">{p.name}</div>
                
                <div className="absolute top-3 right-3 flex items-center gap-1.5 bg-card">
                  <StatusBadge value={p.status} />
                  
                  {/* Direct action buttons instead of dropdown */}
                  <div className="flex items-center gap-0.5 ml-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      onClick={(e) => { e.stopPropagation(); openEdit(p); }}
                      className="h-6 w-6 rounded hover:bg-accent inline-flex items-center justify-center text-muted-foreground hover:text-foreground"
                      title="Edit Plan"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); if(confirm("Are you sure you want to delete this plan?")) deleteMutation.mutate(p.id) }}
                      disabled={deleteMutation.isPending && deleteMutation.variables === p.id}
                      className="h-6 w-6 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive disabled:opacity-50 disabled:pointer-events-none"
                      title="Delete Plan"
                    >
                      {deleteMutation.isPending && deleteMutation.variables === p.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="mt-3 text-[24px] font-bold tracking-tight text-foreground">
                {/* Prefix with Rupee symbol if it doesn't already have one */}
                {p.price.includes('₹') ? p.price : `₹${p.price}`}
              </div>
              
              <div className="mt-4 border-t border-border pt-3 flex items-center text-xs text-muted-foreground">
                <span className="font-medium text-foreground mr-1">{(p.subs || 0).toLocaleString()}</span> active subscribers
              </div>
            </div>
          ))}
        </div>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Subscription Plan</DialogTitle></DialogHeader>
          {editingPlan && (
            <div className="space-y-3">
              <div className="space-y-1.5"><Label>Plan Name</Label><Input value={editingPlan.name} onChange={e => setEditingPlan({...editingPlan, name: e.target.value})} /></div>
              <div className="space-y-1.5"><Label>Price</Label><Input value={editingPlan.price} onChange={e => setEditingPlan({...editingPlan, price: e.target.value})} /></div>
              <div className="space-y-1.5"><Label>Status</Label>
                <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={editingPlan.status} onChange={e => setEditingPlan({...editingPlan, status: e.target.value})}>
                  <option>Active</option>
                  <option>Draft</option>
                  <option>Archived</option>
                </select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={() => updateMutation.mutate({ id: editingPlan.id, data: editingPlan })} loading={updateMutation.isPending} disabled={!editingPlan?.name || !editingPlan?.price}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </AdminShell>
  );
}
