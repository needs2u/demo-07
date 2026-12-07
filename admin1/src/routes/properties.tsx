import { useState } from "react";
import { createFileRoute, useSearch, useNavigate } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { TableSkeleton } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { timestampColumn, TimestampDetails } from "@/components/admin/Timestamps";
import { KpiCard } from "@/components/admin/KpiCard";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, resolveImageUrl, downloadImage } from "@/lib/api";
import { toast } from "sonner";
import { Eye, CheckCircle, XCircle, MapPin, IndianRupee, User as UserIcon, Phone, Mail, Bed, Bath, Expand, Home, Edit2, Trash2, Plus, Loader2, X, Download } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { StatusBadge as ValueBadge } from "@/components/admin/StatusBadge";
import { RentalListingCostsTab, RentalPlanRequestsTab, RentalPlansTab, RentalSubscriptionsTab } from "@/components/admin/RentalCostsTabs";
import { PgApprovalsTab, PgListingCell } from "@/components/admin/PgApprovalsTab";
import { PgPlansTab, PgPlanSettingsTab, PgSubscriptionsTab } from "@/components/admin/PgPlansTabs";

export const Route = createFileRoute("/properties")({
  head: () => ({ meta: [{ title: "Properties — needs2u Admin" }, { name: "description", content: "Manage and verify rental properties." }] }),
  component: Properties,
});

const DEFAULT_PROPERTY = {
  title: "", type: "Apartment", location: "", price: 0, area: "",
  bedrooms: 1, bathrooms: 1, furnishing: "Unfurnished",
  description: "", amenities: [], verified: true, ownerId: "admin_override" // Using a dummy owner for admin creation
};

// What a listing has paid (backend: lib/rentalCosts.ts).
const planHasEnded = (p: any) => !!p.rentalSubscriptionId && (!p.subscription || !!p.subscription.cancelledAt || new Date(p.subscription.endsAt) <= new Date());
const rupees = (v: unknown) => `₹${(Number(v) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

function ListingPayment({ property }: { property: any }) {
  // Rejecting a paid listing sends its money to Refunds, so nothing is owed.
  if (property.rejected) return <span className="text-xs text-muted-foreground">—</span>;
  if (planHasEnded(property)) return <ValueBadge value="Plan ended" />;
  if (property.listingPayment === "Pending") {
    return <div><ValueBadge value="Payment pending" /><div className="text-xs text-muted-foreground mt-0.5">{rupees(property.listingAmount)}</div></div>;
  }
  if (property.rentalSubscriptionId) {
    return <div><ValueBadge value="On plan" /><div className="text-xs text-muted-foreground mt-0.5">{property.subscription?.plan?.name}</div></div>;
  }
  if (property.listingPayment === "Paid") {
    return <div><ValueBadge value="Paid" /><div className="text-xs text-muted-foreground mt-0.5">{rupees(property.listingAmount)}</div></div>;
  }
  return <span className="text-xs text-muted-foreground">Free</span>;
}

function StatusBadge({ property }: { property: { verified?: boolean, rejected?: boolean } }) {
  if (property.rejected) {
    return <Badge variant="destructive">Rejected</Badge>;
  }
  if (property.verified) {
    return <Badge variant="default" className="bg-green-600">Verified</Badge>;
  }
  return <Badge variant="secondary" className="bg-yellow-500 text-white">Pending</Badge>;
}

function Properties() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  // Loose (untyped) read — this route has no validateSearch, so agentId/
  // agentName just pass through as plain strings when present. Arriving
  // here from the Users page's "Listings Posted" count link.
  const search = useSearch({ strict: false }) as { agentId?: string; agentName?: string; tab?: string };
  const agentFilterId = search?.agentId;
  const agentFilterName = search?.agentName;
  const [selectedProperty, setSelectedProperty] = useState<any | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<any>(null);
  const [newProperty, setNewProperty] = useState(DEFAULT_PROPERTY);
  const [isUploading, setIsUploading] = useState(false);
  const [isEditingInReview, setIsEditingInReview] = useState(false);
  // ?tab=pg-management (from the dashboard) opens that tab.
  const [tab, setTab] = useState(search?.tab || "listings");
  // PGs waiting for PG Management approval, counted on their tab.
  const { data: rentalRequests = [] } = useQuery({ queryKey: ["rental-plan-requests"], queryFn: api.getRentalPlanRequests });
  const openRentalRequests = (rentalRequests as any[]).filter((r) => r.status === "New" || r.status === "Contacted").length;

  const { data: properties = [], isLoading } = useQuery({ 
    queryKey: ["properties"], 
    queryFn: api.getProperties 
  });

  const [confirmAction, setConfirmAction] = useState<'verify' | 'unverify' | 'reject'>('verify');

  const statusMutation = useMutation({
    mutationFn: ({ id, data }: { id: string, data: { verified?: boolean, rejected?: boolean } }) => api.updateProperty(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      const label = variables.data.rejected ? "Property rejected" : variables.data.verified ? "Property verified successfully" : "Property unverified";
      toast.success(label);
      setConfirmOpen(false);
      if (selectedProperty) {
        setSelectedProperty({ ...selectedProperty, ...variables.data });
      }
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || "Could not update this property"),
  });

  // Admin can let a listing through without its payment.
  const waiveMutation = useMutation({
    mutationFn: (id: string) => api.updateProperty(id, { listingPayment: "Free" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      toast.success("Payment waived. This listing can now be approved.");
      if (selectedProperty) setSelectedProperty({ ...selectedProperty, listingPayment: "Free" });
    },
    onError: (e: any) => toast.error(e?.response?.data?.error || "Could not waive the payment"),
  });

  const createMutation = useMutation({
    mutationFn: api.createProperty,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      setCreateOpen(false);
      setNewProperty(DEFAULT_PROPERTY);
      toast.success("Property created");
    }
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string, data: any }) => api.updateProperty(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      setEditOpen(false);
      setEditingProperty(null);
      toast.success("Property updated");
    }
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteProperty,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["properties"] });
      toast.success("Property deleted");
    }
  });

  const handleConfirmAction = () => {
    if (!selectedProperty) return;
    if (confirmAction === 'reject') {
      statusMutation.mutate({ id: selectedProperty.id, data: { rejected: true } });
    } else if (confirmAction === 'unverify') {
      statusMutation.mutate({ id: selectedProperty.id, data: { verified: false } });
    } else {
      statusMutation.mutate({ id: selectedProperty.id, data: { verified: true } });
    }
  };
  
  const openEdit = (prop: any) => {
    setEditingProperty(prop);
    setEditOpen(true);
  };

  const cols: Column<any>[] = [
    { 
      key: "images", 
      label: "Image", 
      render: (r) => (
        r.images?.[0] ? (
          <img
            src={resolveImageUrl(r.images[0])}
            alt={r.title}
            className="w-12 h-12 object-cover rounded border"
          />
        ) : (
          // Was a hardcoded https://via.placeholder.com/150 fallback — that
          // third-party service is unreliable and fails with
          // ERR_CONNECTION_CLOSED, leaving a broken image icon. A local
          // placeholder never depends on network access.
          <div className="w-12 h-12 flex items-center justify-center rounded border bg-muted text-muted-foreground">
            <Home className="w-5 h-5" />
          </div>
        )
      )
    },
    { key: "title", label: "Title", className: "font-medium" },
    { key: "type", label: "Type", render: (r) => <Badge variant="outline">{r.type}</Badge> },
    { key: "location", label: "Location", render: (r) => <div className="max-w-[150px] truncate" title={r.location}>{r.location}</div> },
    { key: "price", label: "Price", render: (r) => <span className="font-semibold">₹{r.price.toLocaleString()}</span> },
    { key: "owner", label: "Owner", render: (r) => r.ownerName || r.owner?.name || "Admin/System" },
    timestampColumn<any>("Posted / Updated"),
    {
      key: "verified",
      label: "Status",
      render: (r) => <StatusBadge property={r} />
    },
    { key: "listingPayment", label: "Listing payment", render: (r) => <ListingPayment property={r} /> },
    // PG/Hostel listings: is PG Management on, and switch it on here.
    { key: "pgManagement", label: "PG Management", render: (r) => <PgListingCell listing={r} /> },
    { 
      key: "actions", 
      label: "Actions", 
      className: "w-[120px]",
      render: (row: any) => (
        <div className="flex items-center gap-1 justify-end">
          <button 
            onClick={() => setSelectedProperty(row)}
            className="h-7 w-7 rounded hover:bg-accent inline-flex items-center justify-center text-muted-foreground hover:text-foreground"
            title="Review"
          >
            <Eye className="h-3.5 w-3.5" />
          </button>
          <button 
            onClick={() => openEdit(row)}
            className="h-7 w-7 rounded hover:bg-accent inline-flex items-center justify-center text-muted-foreground hover:text-foreground"
            title="Edit"
          >
            <Edit2 className="h-3.5 w-3.5" />
          </button>
          <button 
            onClick={() => { if(confirm("Are you sure you want to delete this property?")) deleteMutation.mutate(row.id) }}
            className="h-7 w-7 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive"
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )
    }
  ];

  const renderPropertyForm = (state: any, setState: any) => (
    <div className="grid gap-4 py-2 max-h-[60vh] overflow-y-auto px-2">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5 col-span-2"><Label>Title</Label><Input value={state.title} onChange={e => setState({...state, title: e.target.value})} placeholder="e.g. 2BHK Luxury Apartment" /></div>
        <div className="space-y-1.5">
          <Label>Property Type</Label>
          <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={state.type} onChange={e => setState({...state, type: e.target.value})}>
            <option>House</option>
            <option>Apartment</option>
            <option>PG/Hostel</option>
            <option>Villa</option>
            <option>Commercial Space</option>
            <option>Warehouse</option>
            <option>Coworking</option>
            <option>Office</option>
            <option>Shop</option>
          </select>
        </div>
        <div className="space-y-1.5"><Label>Price (₹)</Label><Input type="number" value={state.price} onChange={e => setState({...state, price: parseFloat(e.target.value) || 0})} /></div>
        <div className="space-y-1.5 col-span-2"><Label>Location/Address</Label><Input value={state.location} onChange={e => setState({...state, location: e.target.value})} placeholder="Full address" /></div>
        <div className="space-y-1.5"><Label>Area (sqft)</Label><Input type="text" value={state.area || ''} onChange={e => setState({...state, area: e.target.value})} /></div>
        <div className="space-y-1.5">
          <Label>Furnishing</Label>
          <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={state.furnishing} onChange={e => setState({...state, furnishing: e.target.value})}>
            <option>Fully Furnished</option>
            <option>Semi Furnished</option>
            <option>Unfurnished</option>
          </select>
        </div>
        <div className="space-y-1.5"><Label>Bedrooms</Label><Input type="number" value={state.bedrooms} onChange={e => setState({...state, bedrooms: parseInt(e.target.value) || 0})} /></div>
        <div className="space-y-1.5"><Label>Bathrooms</Label><Input type="number" value={state.bathrooms} onChange={e => setState({...state, bathrooms: parseInt(e.target.value) || 0})} /></div>
        <div className="space-y-1.5">
          <Label>Owner Name</Label>
          <Input
            value={state.ownerName || ''}
            onChange={e => setState({...state, ownerName: e.target.value})}
            placeholder={state.owner?.name || "Contact name shown to renters"}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Owner Phone</Label>
          <Input
            value={state.ownerPhone || ''}
            onChange={e => setState({...state, ownerPhone: e.target.value})}
            placeholder={state.owner?.phone || "Contact number shown to renters"}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Alternative Phone</Label>
          <Input
            value={state.ownerAltPhone || ''}
            onChange={e => setState({...state, ownerAltPhone: e.target.value})}
            placeholder="Alternative contact number"
          />
        </div>
        <div className="space-y-1.5 col-span-2">
          <Label>Amenities (comma separated)</Label>
          <Input 
            value={(state.amenities || []).join(', ')} 
            onChange={e => setState({...state, amenities: e.target.value.split(',').map((a: string) => a.trim()).filter((a: string) => a)})} 
            placeholder="e.g. WiFi, Parking, AC" 
          />
        </div>
        <div className="space-y-1.5 col-span-2">
          <Label>Description</Label>
          <textarea 
            className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm" 
            value={state.description || ''} 
            onChange={e => setState({...state, description: e.target.value})}
            placeholder="Property description..."
          />
        </div>
        <div className="space-y-1.5 col-span-2">
          <Label>Images</Label>
          <div className="flex flex-col gap-2">
            <Input 
              type="file" 
              multiple 
              accept="image/*" 
              onChange={async (e) => {
                const files = e.target.files;
                if (!files || files.length === 0) return;
                setIsUploading(true);
                try {
                  const uploadPromises = Array.from(files).map(f => api.uploadImage(f));
                  const results = await Promise.all(uploadPromises);
                  const newImages = results.map(r => r.url);
                  setState({...state, images: [...(state.images || []), ...newImages]});
                } catch (error) {
                  toast.error("Failed to upload images");
                } finally {
                  setIsUploading(false);
                  e.target.value = '';
                }
              }}
              disabled={isUploading}
            />
            {isUploading && <span className="text-xs text-muted-foreground flex items-center gap-2"><Loader2 className="h-3 w-3 animate-spin"/> Uploading...</span>}
            {(state.images || []).length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {state.images.map((img: string, idx: number) => (
                  <div key={idx} className="relative group">
                    <img src={resolveImageUrl(img)} alt="preview" className="w-16 h-16 object-cover rounded border" />
                    <button
                      type="button"
                      className="absolute -bottom-2 -left-2 bg-primary text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => downloadImage(resolveImageUrl(img), `property-image-${idx + 1}.jpg`)}
                      title="Download"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      className="absolute -top-2 -right-2 bg-destructive text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => setState({...state, images: state.images.filter((_: any, i: number) => i !== idx)})}
                    >
                      <XCircle className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <AdminShell>
      <PageHeader 
        title="Rental Properties" 
        description="Verify and manage properties uploaded by users." 
        actions={
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1.5" />New Property</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader><DialogTitle>Add New Property</DialogTitle></DialogHeader>
              {renderPropertyForm(newProperty, setNewProperty)}
              <DialogFooter>
                <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
                <Button onClick={() => {
                  const payload = { ...newProperty };
                  if (typeof payload.amenities === 'string') {
                    payload.amenities = (payload.amenities as any).split(',').map((a: string) => a.trim()).filter((a: string) => a);
                  }
                  createMutation.mutate(payload);
                }} disabled={!newProperty.title || !newProperty.location || isUploading}>Create Property</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />
      
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          <KpiCard loading={isLoading} label="Total Properties" value={properties.length.toString()} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Verified" value={properties.filter((c:any) => c.verified).length.toString()} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Pending Review" value={properties.filter((c:any) => !c.verified && !c.rejected).length.toString()} delta="" trend="warn" />
          <KpiCard loading={isLoading} label="Rejected" value={properties.filter((c:any) => c.rejected).length.toString()} delta="" trend="down" />
          <KpiCard loading={isLoading} label="Agent-Posted" value={properties.filter((c:any) => c.postedByAgent).length.toString()} delta="" trend="up" hint="posted on behalf of an owner" />
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="listings">Listings</TabsTrigger>
            <TabsTrigger value="costs">Listing Costs</TabsTrigger>
            <TabsTrigger value="plans">Plans</TabsTrigger>
            <TabsTrigger value="plan-requests">
              Plan Requests
              {openRentalRequests > 0 && <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-[10px] font-semibold text-destructive-foreground">{openRentalRequests}</span>}
            </TabsTrigger>
            <TabsTrigger value="subscriptions">Plan Subscriptions</TabsTrigger>
            <TabsTrigger value="pg-management">
              PG Management
            </TabsTrigger>
          </TabsList>
          <TabsContent value="costs" className="mt-4"><RentalListingCostsTab /></TabsContent>
          <TabsContent value="plans" className="mt-4"><RentalPlansTab /></TabsContent>
          <TabsContent value="plan-requests" className="mt-4"><RentalPlanRequestsTab /></TabsContent>
          <TabsContent value="subscriptions" className="mt-4"><RentalSubscriptionsTab /></TabsContent>
          <TabsContent value="pg-management" className="mt-4">
            <Tabs defaultValue="approvals">
              <TabsList>
                <TabsTrigger value="approvals">PGs</TabsTrigger>
                <TabsTrigger value="pg-plans">PG Plans</TabsTrigger>
                <TabsTrigger value="pg-subscriptions">PG Subscriptions</TabsTrigger>
                <TabsTrigger value="pg-plan-settings">Trial & Settings</TabsTrigger>
              </TabsList>
              <TabsContent value="approvals" className="mt-4"><PgApprovalsTab /></TabsContent>
              <TabsContent value="pg-plans" className="mt-4"><PgPlansTab /></TabsContent>
              <TabsContent value="pg-subscriptions" className="mt-4"><PgSubscriptionsTab /></TabsContent>
              <TabsContent value="pg-plan-settings" className="mt-4"><PgPlanSettingsTab /></TabsContent>
            </Tabs>
          </TabsContent>
          <TabsContent value="listings" className="mt-4 space-y-5">
        {isLoading ? (
          <TableSkeleton label="Loading properties" />
        ) : (
          <>
            {!agentFilterId && (
              <DataTable title="All Properties" columns={cols} rows={properties.filter((p: any) => !p.postedByAgent)} />
            )}

            {/* Agent-posted listings — kept in their own section rather than
                mixed into the regular owner-submitted queue above. These
                never show up in the posting agent's own "My Properties" in
                the app (see getMyProperties in useStore.ts), and chat is
                disabled for them (ownerId is the agent's account, not a
                real point of contact) — this table is their only home.
                Arriving here from the Users page's "Listings Posted" count
                (agentFilterId set) narrows it to just that one agent. */}
            {agentFilterId && (
              <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 text-sm">
                <span>
                  Showing listings posted by <span className="font-semibold">{agentFilterName || "this agent"}</span> only.
                </span>
                <button
                  onClick={() => navigate({ to: "/properties", search: {} as any })}
                  className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                >
                  <X className="h-3.5 w-3.5" /> Clear filter
                </button>
              </div>
            )}
            <DataTable
              title={
                agentFilterId
                  ? `${agentFilterName || "Agent"}'s Posted Properties (${properties.filter((p: any) => p.postedByAgent && p.ownerId === agentFilterId).length})`
                  : `Agent-Posted Properties (${properties.filter((p: any) => p.postedByAgent).length})`
              }
              columns={cols}
              rows={properties.filter((p: any) => p.postedByAgent && (!agentFilterId || p.ownerId === agentFilterId))}
            />
          </>
        )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit Property Modal */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Edit Property</DialogTitle></DialogHeader>
          {editingProperty && renderPropertyForm(editingProperty, setEditingProperty)}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={() => {
              const payload = { ...editingProperty };
              if (typeof payload.amenities === 'string') {
                payload.amenities = (payload.amenities as any).split(',').map((a: string) => a.trim()).filter((a: string) => a);
              }
              updateMutation.mutate({ id: editingProperty.id, data: payload });
            }} disabled={!editingProperty?.title || !editingProperty?.location || isUploading}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Property Details & Review Modal */}
      <Dialog open={!!selectedProperty} onOpenChange={(open) => { if (!open) { setSelectedProperty(null); setIsEditingInReview(false); } }}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          {selectedProperty && (
            <>
              <DialogHeader>
                <div className="flex items-start justify-between pr-4">
                  <div>
                    <DialogTitle className="text-2xl font-bold">{selectedProperty.title}</DialogTitle>
                    <DialogDescription className="flex items-center gap-2 mt-1 text-base">
                      <MapPin className="h-4 w-4" /> {selectedProperty.location}
                    </DialogDescription>
                    <TimestampDetails createdAt={selectedProperty.createdAt} updatedAt={selectedProperty.updatedAt} className="mt-1" />
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusBadge property={selectedProperty} />
                    {!isEditingInReview && (
                      <Button variant="outline" size="sm" onClick={() => setIsEditingInReview(true)}>
                        <Edit2 className="h-3.5 w-3.5 mr-1.5" /> Edit Details
                      </Button>
                    )}
                  </div>
                </div>
              </DialogHeader>

              {isEditingInReview ? (
                <>
                  {renderPropertyForm(selectedProperty, setSelectedProperty)}
                  <DialogFooter className="border-t pt-4 mt-2">
                    <Button variant="ghost" onClick={() => setIsEditingInReview(false)} disabled={updateMutation.isPending}>Cancel</Button>
                    <Button
                      loading={updateMutation.isPending}
                      disabled={!selectedProperty.title || !selectedProperty.location || isUploading}
                      onClick={() => {
                        const payload = { ...selectedProperty };
                        if (typeof payload.amenities === 'string') {
                          payload.amenities = (payload.amenities as any).split(',').map((a: string) => a.trim()).filter((a: string) => a);
                        }
                        updateMutation.mutate({ id: selectedProperty.id, data: payload }, {
                          onSuccess: (updated: any) => {
                            setSelectedProperty(updated);
                            setIsEditingInReview(false);
                          }
                        });
                      }}
                    >
                      Save Changes
                    </Button>
                  </DialogFooter>
                </>
              ) : (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 py-4">
                {/* Left Column: Images */}
                <div className="lg:col-span-2 space-y-4">
                  <h3 className="font-semibold text-lg border-b pb-2">Property Images ({selectedProperty.images?.length || 0})</h3>
                  {selectedProperty.images && selectedProperty.images.length > 0 ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {selectedProperty.images.map((img: string, i: number) => (
                        <div key={i} className="relative group overflow-hidden rounded-md border aspect-video">
                          <button
                            onClick={() => setPreviewImage(resolveImageUrl(img))}
                            className="block w-full h-full cursor-zoom-in focus:outline-none"
                          >
                            <img
                              src={resolveImageUrl(img)}
                              alt="Property"
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Expand className="text-white h-6 w-6" />
                            </div>
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); downloadImage(resolveImageUrl(img), `property-image-${i + 1}.jpg`); }}
                            className="absolute top-1.5 right-1.5 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
                            title="Download"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-8 text-center bg-muted rounded-md text-muted-foreground">No images uploaded</div>
                  )}

                  <div className="mt-6">
                    <h3 className="font-semibold text-lg border-b pb-2 mb-3">Description</h3>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {selectedProperty.description || "No description provided."}
                    </p>
                  </div>
                </div>

                {/* Right Column: Details & Owner */}
                <div className="space-y-6">
                  <Card>
                    <CardContent className="p-5 space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">Rent Price</span>
                        <span className="text-xl font-bold flex items-center"><IndianRupee className="h-5 w-5" /> {selectedProperty.price.toLocaleString()}</span>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4 pt-4 border-t">
                        <div className="flex items-center gap-2">
                          <Home className="h-4 w-4 text-muted-foreground" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Type</span>
                            <span className="text-sm font-medium">{selectedProperty.type}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Expand className="h-4 w-4 text-muted-foreground" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Area</span>
                            <span className="text-sm font-medium">{selectedProperty.area || "N/A"} sqft</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Bed className="h-4 w-4 text-muted-foreground" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Bedrooms</span>
                            <span className="text-sm font-medium">{selectedProperty.bedrooms || "-"}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Bath className="h-4 w-4 text-muted-foreground" />
                          <div className="flex flex-col">
                            <span className="text-xs text-muted-foreground">Bathrooms</span>
                            <span className="text-sm font-medium">{selectedProperty.bathrooms || "-"}</span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="pt-2">
                        <div className="flex flex-col">
                          <span className="text-xs text-muted-foreground mb-1">Furnishing</span>
                          <span className="text-sm font-medium">{selectedProperty.furnishing || "N/A"}</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <div>
                    <h3 className="font-semibold text-sm text-muted-foreground mb-3 uppercase tracking-wider">Amenities</h3>
                    <div className="flex flex-wrap gap-2">
                      {selectedProperty.amenities?.length > 0 ? (
                        selectedProperty.amenities.map((am: string, i: number) => (
                          <Badge key={i} variant="secondary" className="bg-secondary/50">{am}</Badge>
                        ))
                      ) : (
                        <span className="text-sm text-muted-foreground">None specified</span>
                      )}
                    </div>
                  </div>

                  <Card className="bg-muted/30">
                    <CardContent className="p-5 space-y-3">
                      <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-2">Owner Details</h3>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                          <UserIcon className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{selectedProperty.ownerName || selectedProperty.owner?.name || "Unknown Owner"}</p>
                          <p className="text-xs text-muted-foreground">Owner</p>
                        </div>
                      </div>
                      <div className="pt-2 space-y-2 text-sm">
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Phone className="h-4 w-4" /> {selectedProperty.ownerPhone || selectedProperty.owner?.phone || "N/A"}
                          {selectedProperty.ownerAltPhone ? ` (Alt: ${selectedProperty.ownerAltPhone})` : ''}
                        </div>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Mail className="h-4 w-4" /> {selectedProperty.owner?.email || "N/A"}
                        </div>
                      </div>
                      {selectedProperty.owner?.name && selectedProperty.ownerName && selectedProperty.owner.name !== selectedProperty.ownerName && (
                        <p className="text-xs text-muted-foreground pt-1 border-t mt-1">
                          Listed by account: {selectedProperty.owner.name} ({selectedProperty.owner?.phone || "N/A"})
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>
              )}

              {!isEditingInReview && (
              <DialogFooter className="border-t pt-4 sm:justify-between items-center mt-2">
                <Button variant="ghost" onClick={() => setSelectedProperty(null)}>Close Details</Button>

                <div className="flex gap-2">
                  {selectedProperty.verified ? (
                    <Button
                      variant="destructive"
                      onClick={() => { setConfirmAction('unverify'); setConfirmOpen(true); }}
                    >
                      <XCircle className="mr-2 h-4 w-4" /> Revoke Verification
                    </Button>
                  ) : (
                    <>
                      {!selectedProperty.rejected && (
                        <Button
                          variant="destructive"
                          onClick={() => { setConfirmAction('reject'); setConfirmOpen(true); }}
                        >
                          <XCircle className="mr-2 h-4 w-4" /> Reject
                        </Button>
                      )}
                      {selectedProperty.listingPayment === "Pending" && (
                        <Button variant="outline" onClick={() => waiveMutation.mutate(selectedProperty.id)} disabled={waiveMutation.isPending}>
                          <IndianRupee className="mr-2 h-4 w-4" /> Waive payment
                        </Button>
                      )}
                      <Button
                        size="lg"
                        className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
                        disabled={selectedProperty.listingPayment === "Pending"}
                        title={selectedProperty.listingPayment === "Pending" ? `The owner has not paid the ${rupees(selectedProperty.listingAmount)} yet` : undefined}
                        onClick={() => { setConfirmAction('verify'); setConfirmOpen(true); }}
                      >
                        <CheckCircle className="mr-2 h-5 w-5" /> Mark as Verified
                      </Button>
                    </>
                  )}
                </div>
              </DialogFooter>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirmation Dialog */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Confirm Action</DialogTitle>
            <DialogDescription>
              {confirmAction === 'reject'
                ? "Are you sure you want to reject this property? The owner will be notified and the listing will stay hidden from renters."
                : confirmAction === 'unverify'
                ? "Are you sure you want to revoke verification for this property? It will be hidden from users until re-verified."
                : "Are you sure you want to verify this property? Please ensure you have reviewed all images, descriptions, and owner details carefully to prevent spam or fake listings."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button
              variant={confirmAction === 'verify' ? "default" : "destructive"}
              onClick={handleConfirmAction}
              disabled={statusMutation.isPending}
            >
              {statusMutation.isPending ? "Processing..." : "Yes, Confirm"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Image Preview Pop-up */}
      <Dialog open={!!previewImage} onOpenChange={(open) => !open && setPreviewImage(null)}>
        <DialogContent className="max-w-4xl p-1 bg-transparent border-none shadow-none">
          <DialogTitle className="sr-only">Image Preview</DialogTitle>
          <DialogDescription className="sr-only">Full size view of the property image</DialogDescription>
          {previewImage && (
            <div className="relative flex items-center justify-center min-h-[50vh]">
              <img
                src={previewImage}
                alt="Preview"
                className="max-w-full max-h-[85vh] object-contain rounded-md"
              />
              <button
                onClick={() => downloadImage(previewImage, 'property-image.jpg')}
                className="absolute top-3 right-3 bg-black/60 text-white rounded-full p-2 hover:bg-black/80"
                title="Download"
              >
                <Download className="h-4 w-4" />
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}

