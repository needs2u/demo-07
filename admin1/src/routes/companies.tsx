import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { TableSkeleton } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { KpiCard } from "@/components/admin/KpiCard";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Plus, Edit2, Trash2, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/companies")({
  head: () => ({ meta: [{ title: "Companies — needs2u Admin" }, { name: "description", content: "Manage companies." }] }),
  component: Companies,
});

const DEFAULT_BUSINESS = {
  name: "", category: "Pharmaceuticals", location: "", email: "", phone: "", description: "",
  rating: 4.5, reviews: 0, isSponsored: false, isVerified: false
};

const PRESET_CATEGORIES = [
  "Pharmaceuticals", "Electronics", "Textiles", "Agriculture", "Machinery",
  "Furniture", "Healthcare", "Logistics & Freight",
];

function Companies() {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingBusiness, setEditingBusiness] = useState<any>(null);
  const [newBusiness, setNewBusiness] = useState(DEFAULT_BUSINESS);

  const { data: businesses = [], isLoading } = useQuery({ 
    queryKey: ["b2b"], 
    queryFn: api.getB2BBusinesses 
  });

  const createMutation = useMutation({
    mutationFn: api.createB2BBusiness,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b"] });
      setCreateOpen(false);
      setNewBusiness(DEFAULT_BUSINESS);
      toast.success("Business created");
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string, data: any }) => api.updateB2BBusiness(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b"] });
      setEditOpen(false);
      setEditingBusiness(null);
      toast.success("Business updated");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteB2BBusiness,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b"] });
      toast.success("Business deleted");
    }
  });

  const openEdit = (business: any) => {
    setEditingBusiness(business);
    setEditOpen(true);
  };

  const cols: Column<any>[] = [
    { key: "name", label: "Business Name", className: "font-semibold" },
    { key: "category", label: "Category" },
    { key: "location", label: "Location" },
    { key: "email", label: "Email" },
    { 
      key: "isVerified", 
      label: "Verified", 
      render: (r) => (
        <Badge variant={r.isVerified ? "default" : "secondary"} className={r.isVerified ? 'bg-green-600' : 'bg-slate-400'}>
          {r.isVerified ? 'Yes' : 'No'}
        </Badge>
      ) 
    },
    { 
      key: "isSponsored", 
      label: "Sponsored", 
      render: (r) => (
        <Badge variant={r.isSponsored ? "default" : "outline"} className={r.isSponsored ? 'bg-amber-500' : ''}>
          {r.isSponsored ? 'Sponsored' : 'Standard'}
        </Badge>
      ) 
    },
    { 
      key: "id", 
      label: "Actions", 
      className: "w-[100px]",
      render: (row: any) => (
        <div className="flex items-center gap-1 justify-end">
          <button 
            onClick={() => openEdit(row)}
            className="h-7 w-7 rounded hover:bg-accent inline-flex items-center justify-center text-muted-foreground hover:text-foreground"
            title="Edit"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => { if(confirm("Are you sure you want to delete this business?")) deleteMutation.mutate(row.id) }}
            disabled={deleteMutation.isPending && deleteMutation.variables === row.id}
            className="h-7 w-7 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive disabled:opacity-50 disabled:pointer-events-none"
            title="Delete"
          >
            {deleteMutation.isPending && deleteMutation.variables === row.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          </button>
        </div>
      )
    }
  ];

  const renderForm = (state: any, setState: any) => {
    const isPresetCategory = PRESET_CATEGORIES.includes(state.category);
    return (
    <div className="grid gap-3 py-2 max-h-[60vh] overflow-y-auto px-2">
      <div className="space-y-1.5"><Label>Business Name</Label><Input value={state.name} onChange={e => setState({...state, name: e.target.value})} placeholder="e.g. Acme Corp" /></div>
      <div className="space-y-1.5"><Label>Category</Label>
        <select
          className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={isPresetCategory ? state.category : "Other"}
          onChange={e => {
            // Picking "Other" previously saved the literal string "Other"
            // as the category (no free-text fallback, unlike the customer
            // app's identical dropdown) — clearing it here instead reveals
            // the text input below for the real value.
            if (e.target.value === "Other") {
              setState({ ...state, category: isPresetCategory ? "" : state.category });
            } else {
              setState({ ...state, category: e.target.value });
            }
          }}
        >
          {PRESET_CATEGORIES.map(c => <option key={c}>{c}</option>)}
          <option value="Other">Other</option>
        </select>
        {!isPresetCategory && (
          <Input
            className="mt-2"
            value={state.category}
            onChange={e => setState({ ...state, category: e.target.value })}
            placeholder="Enter custom category"
          />
        )}
      </div>
      <div className="space-y-1.5"><Label>Location</Label><Input value={state.location} onChange={e => setState({...state, location: e.target.value})} placeholder="e.g. Mumbai, India" /></div>
      <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={state.email} onChange={e => setState({...state, email: e.target.value})} placeholder="e.g. info@acme.com" /></div>
      <div className="space-y-1.5"><Label>Phone</Label><Input value={state.phone || ''} onChange={e => setState({...state, phone: e.target.value})} placeholder="e.g. +91 9876543210" /></div>

      <div className="space-y-1.5">
        <Label>Description</Label>
        <textarea 
          className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm" 
          value={state.description || ''} 
          onChange={e => setState({...state, description: e.target.value})}
          placeholder="Business description..."
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1.5">
          <Label>Verified</Label>
          <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={state.isVerified ? "true" : "false"} onChange={e => setState({...state, isVerified: e.target.value === "true"})}>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Sponsored</Label>
          <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={state.isSponsored ? "true" : "false"} onChange={e => setState({...state, isSponsored: e.target.value === "true"})}>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        </div>
      </div>
    </div>
    );
  };

  return (
    <AdminShell>
      <PageHeader
        title="Companies"
        description="Manage company accounts, categories, and verifications."
        actions={
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1.5" />New Business</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add B2B Business</DialogTitle></DialogHeader>
              {renderForm(newBusiness, setNewBusiness)}
              <DialogFooter>
                <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
                <Button onClick={() => createMutation.mutate(newBusiness)} loading={createMutation.isPending} disabled={!newBusiness.name || !newBusiness.category}>Create Business</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />
      
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard loading={isLoading} label="Total B2B" value={businesses.length.toString()} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Verified" value={businesses.filter((c:any) => c.isVerified).length.toString()} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Sponsored" value={businesses.filter((c:any) => c.isSponsored).length.toString()} delta="" trend="up" />
        </div>
        
        {isLoading ? (
          <TableSkeleton label="Loading businesses" />
        ) : (
          <DataTable title="Businesses" columns={cols} rows={businesses} />
        )}
      </div>

      {/* Edit Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit B2B Business</DialogTitle></DialogHeader>
          {editingBusiness && renderForm(editingBusiness, setEditingBusiness)}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={() => updateMutation.mutate({ id: editingBusiness.id, data: editingBusiness })} loading={updateMutation.isPending} disabled={!editingBusiness?.name}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
