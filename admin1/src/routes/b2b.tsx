import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { KpiCard } from "@/components/admin/KpiCard";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, resolveImageUrl, downloadImage } from "@/lib/api";
import { toast } from "sonner";
import { Eye, CheckCircle, XCircle, MapPin, Mail, Phone, Expand, Briefcase, Edit2, Trash2, Plus, Star, Loader2, Download } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/b2b")({
  head: () => ({ meta: [{ title: "B2B Businesses — needs2u Admin" }, { name: "description", content: "Manage and verify B2B businesses." }] }),
  component: B2BBusinesses,
});

const DEFAULT_BUSINESS = {
  name: "", category: "", location: "", email: "", phone: "", altPhone: "",
  description: "", images: [], brochure: null, isVerified: true,
  rating: 5, reviews: 0, isSponsored: false
};

function B2BBusinesses() {
  const queryClient = useQueryClient();
  const [selectedBusiness, setSelectedBusiness] = useState<any | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingBusiness, setEditingBusiness] = useState<any>(null);
  const [newBusiness, setNewBusiness] = useState(DEFAULT_BUSINESS);
  const [isUploading, setIsUploading] = useState(false);

  const { data: businesses = [], isLoading } = useQuery({
    queryKey: ["b2b"],
    queryFn: api.getB2BBusinesses
  });

  const { data: b2bSubcategories = [] } = useQuery({
    queryKey: ["subcategories", "b2b"],
    queryFn: () => api.getSubcategories("b2b"),
  });

  // Category field was free text with no list at all — an admin creating a
  // business had to guess/retype an exact existing category name to match
  // one, and a category a customer added via the app's "Other" option
  // never showed up here as a reusable option either. Same source the
  // customer app's own dropdown now uses: the admin-managed b2b
  // subcategories plus any custom category already in use on a real
  // business, deduped and alphabetized.
  const categoryOptions = (() => {
    const names = new Set<string>(b2bSubcategories.map((s: any) => s.name));
    businesses.forEach((b: any) => { if (b.category) names.add(b.category); });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  })();

  const verifyMutation = useMutation({
    mutationFn: ({ id, isVerified }: { id: string, isVerified: boolean }) => api.verifyB2BBusiness(id, isVerified),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["b2b"] });
      toast.success(variables.isVerified ? "Business verified successfully" : "Business unverified");
      setConfirmOpen(false);
      if (selectedBusiness) {
        setSelectedBusiness({ ...selectedBusiness, isVerified: variables.isVerified });
      }
    }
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

  const handleConfirmVerification = () => {
    if (!selectedBusiness) return;
    verifyMutation.mutate({ id: selectedBusiness.id, isVerified: !selectedBusiness.isVerified });
  };
  
  const openEdit = (biz: any) => {
    setEditingBusiness(biz);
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
            alt={r.name}
            className="w-12 h-12 object-cover rounded border"
          />
        ) : (
          // Was a hardcoded https://via.placeholder.com/150 fallback — that
          // third-party service is unreliable and fails with
          // ERR_CONNECTION_CLOSED, leaving a broken image icon. A local
          // placeholder never depends on network access.
          <div className="w-12 h-12 flex items-center justify-center rounded border bg-muted text-muted-foreground">
            <Briefcase className="w-5 h-5" />
          </div>
        )
      )
    },
    { key: "name", label: "Business Name", className: "font-medium" },
    { key: "category", label: "Category", render: (r) => <Badge variant="outline">{r.category}</Badge> },
    { key: "location", label: "Location", render: (r) => <div className="max-w-[150px] truncate" title={r.location}>{r.location}</div> },
    { key: "email", label: "Email", render: (r) => <div className="max-w-[150px] truncate text-muted-foreground">{r.email}</div> },
    {
      key: "isVerified",
      label: "Status",
      render: (r) => (
        <Badge variant={r.isVerified ? "default" : "secondary"} className={r.isVerified ? 'bg-green-600' : 'bg-yellow-500 text-white'}>
          {r.isVerified ? 'Verified' : 'Pending'}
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
      key: "actions",
      label: "Actions", 
      className: "w-[120px]",
      render: (row: any) => (
        <div className="flex items-center gap-1 justify-end">
          <button 
            onClick={() => setSelectedBusiness(row)}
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
            onClick={() => { if(confirm("Are you sure you want to delete this business?")) deleteMutation.mutate(row.id) }}
            className="h-7 w-7 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive"
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )
    }
  ];

  const renderBusinessForm = (state: any, setState: any) => (
    <div className="grid gap-4 py-2 max-h-[60vh] overflow-y-auto px-2">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5 col-span-2"><Label>Business Name</Label><Input value={state.name} onChange={e => setState({...state, name: e.target.value})} placeholder="e.g. Acme Corp" /></div>
        <div className="space-y-1.5">
          <Label>Category</Label>
          {(() => {
            // __categoryCustom is a transient UI-only flag carried on the
            // form state so "Other" stays selected (and the text box stays
            // open) while the admin types — deriving this purely from
            // whether state.category is currently empty would make the
            // select snap back to the placeholder the instant "Other" was
            // picked, since picking it clears the text to start fresh.
            // Both create/update only destructure known fields from this
            // object, so this extra flag never reaches the API.
            const isCustom = state.__categoryCustom || (!!state.category && !categoryOptions.includes(state.category));
            return (
              <>
                <select
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  value={isCustom ? "__custom__" : (state.category || "")}
                  onChange={e => {
                    if (e.target.value === "__custom__") {
                      setState({...state, category: '', __categoryCustom: true});
                    } else {
                      setState({...state, category: e.target.value, __categoryCustom: false});
                    }
                  }}
                >
                  <option value="" disabled>Select a category</option>
                  {categoryOptions.map(name => <option key={name} value={name}>{name}</option>)}
                  <option value="__custom__">Other (Custom Category)</option>
                </select>
                {isCustom && (
                  <Input
                    className="mt-1.5"
                    value={state.category}
                    onChange={e => setState({...state, category: e.target.value, __categoryCustom: true})}
                    placeholder="Enter custom category name"
                  />
                )}
              </>
            );
          })()}
        </div>
        <div className="space-y-1.5"><Label>Location</Label><Input value={state.location} onChange={e => setState({...state, location: e.target.value})} placeholder="City, State" /></div>
        <div className="space-y-1.5"><Label>Email</Label><Input type="email" value={state.email} onChange={e => setState({...state, email: e.target.value})} placeholder="contact@company.com" /></div>
        <div className="space-y-1.5"><Label>Phone</Label><Input value={state.phone || ''} onChange={e => setState({...state, phone: e.target.value})} placeholder="+91 9876543210" /></div>
        <div className="space-y-1.5"><Label>Alternative Phone</Label><Input value={state.altPhone || ''} onChange={e => setState({...state, altPhone: e.target.value})} placeholder="Optional alternative phone" /></div>
        <div className="space-y-1.5">
          <Label>Sponsored</Label>
          <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={state.isSponsored ? "true" : "false"} onChange={e => setState({...state, isSponsored: e.target.value === "true"})}>
            <option value="false">Standard</option>
            <option value="true">Sponsored</option>
          </select>
        </div>

        <div className="space-y-1.5 col-span-2">
          <Label>Description</Label>
          <textarea 
            className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm" 
            value={state.description || ''} 
            onChange={e => setState({...state, description: e.target.value})}
            placeholder="Business description..."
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
                      onClick={() => downloadImage(resolveImageUrl(img), `business-image-${idx + 1}.jpg`)}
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

        <div className="space-y-1.5 col-span-2">
          <Label>Brochure (PDF/Image)</Label>
          <div className="flex flex-col gap-2">
            <Input 
              type="file" 
              accept="application/pdf,image/*" 
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setIsUploading(true);
                try {
                  const res = await api.uploadImage(file);
                  setState({...state, brochure: res.url});
                } catch (error) {
                  toast.error("Failed to upload brochure");
                } finally {
                  setIsUploading(false);
                }
              }} 
              disabled={isUploading}
            />
            {state.brochure && (
              <div className="flex items-center gap-2 mt-2">
                <Badge variant="secondary" className="px-3 py-1">
                  <Briefcase className="h-4 w-4 mr-2" /> Brochure Uploaded
                </Badge>
                <button 
                  type="button" 
                  className="text-destructive text-sm" 
                  onClick={() => setState({...state, brochure: null})}
                >
                  Remove
                </button>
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
        title="B2B Businesses" 
        description="Verify and manage B2B businesses listed on the platform." 
        actions={
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1.5" />New Business</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader><DialogTitle>Add New Business</DialogTitle></DialogHeader>
              {renderBusinessForm(newBusiness, setNewBusiness)}
              <DialogFooter>
                <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
                <Button onClick={() => createMutation.mutate(newBusiness)} disabled={!newBusiness.name || !newBusiness.email || isUploading}>Create Business</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />
      
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Total Businesses" value={businesses.length.toString()} delta="" trend="up" />
          <KpiCard label="Verified" value={businesses.filter((c:any) => c.isVerified).length.toString()} delta="" trend="up" />
          <KpiCard label="Pending Verification" value={businesses.filter((c:any) => !c.isVerified).length.toString()} delta="" trend="warn" />
          <KpiCard label="Sponsored" value={businesses.filter((c:any) => c.isSponsored).length.toString()} delta="" trend="up" />
        </div>
        
        {isLoading ? (
          <div className="flex justify-center p-12 text-sm text-muted-foreground">Loading businesses...</div>
        ) : (
          <DataTable title="All Businesses" columns={cols} rows={businesses} />
        )}
      </div>

      {/* Edit Business Modal */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Edit Business</DialogTitle></DialogHeader>
          {editingBusiness && renderBusinessForm(editingBusiness, setEditingBusiness)}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={() => updateMutation.mutate({ id: editingBusiness.id, data: editingBusiness })} disabled={!editingBusiness?.name || isUploading}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Business Details & Review Modal */}
      <Dialog open={!!selectedBusiness} onOpenChange={(open) => !open && setSelectedBusiness(null)}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
          {selectedBusiness && (
            <>
              <DialogHeader>
                <div className="flex items-start justify-between pr-4">
                  <div>
                    <DialogTitle className="text-2xl font-bold">{selectedBusiness.name}</DialogTitle>
                    <DialogDescription className="flex items-center gap-2 mt-1 text-base">
                      <MapPin className="h-4 w-4" /> {selectedBusiness.location}
                    </DialogDescription>
                  </div>
                  <Badge variant={selectedBusiness.isVerified ? "default" : "secondary"} className={`text-sm px-3 py-1 ${selectedBusiness.isVerified ? 'bg-green-600' : 'bg-yellow-500 text-white'}`}>
                    {selectedBusiness.isVerified ? 'VERIFIED' : 'PENDING REVIEW'}
                  </Badge>
                </div>
              </DialogHeader>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 py-4">
                {/* Left Column: Images */}
                <div className="lg:col-span-2 space-y-4">
                  <h3 className="font-semibold text-lg border-b pb-2">Business Images ({selectedBusiness.images?.length || 0})</h3>
                  {selectedBusiness.images && selectedBusiness.images.length > 0 ? (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                      {selectedBusiness.images.map((img: string, i: number) => (
                        <div key={i} className="relative group overflow-hidden rounded-md border aspect-video">
                          <button
                            onClick={() => setPreviewImage(resolveImageUrl(img))}
                            className="block w-full h-full cursor-zoom-in focus:outline-none"
                          >
                            <img
                              src={resolveImageUrl(img)}
                              alt="Business"
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-110"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                              <Expand className="text-white h-6 w-6" />
                            </div>
                          </button>
                          <button
                            onClick={(e) => { e.stopPropagation(); downloadImage(resolveImageUrl(img), `business-image-${i + 1}.jpg`); }}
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
                      {selectedBusiness.description || "No description provided."}
                    </p>
                  </div>
                </div>

                {/* Right Column: Details & Owner */}
                <div className="space-y-6">
                  <Card>
                    <CardContent className="p-5 space-y-4">
                      <div className="flex items-center justify-between border-b pb-3">
                        <span className="text-muted-foreground">Category</span>
                        <Badge>{selectedBusiness.category}</Badge>
                      </div>
                      
                      <div className="pt-2 space-y-3">
                        <div className="flex items-center gap-3 text-sm">
                          <Mail className="h-4 w-4 text-muted-foreground" />
                          <span>{selectedBusiness.email}</span>
                        </div>
                        {selectedBusiness.phone && (
                          <div className="flex items-center gap-3 text-sm">
                            <Phone className="h-4 w-4 text-muted-foreground" />
                            <span>{selectedBusiness.phone}{selectedBusiness.altPhone ? ` (Alt: ${selectedBusiness.altPhone})` : ''}</span>
                          </div>
                        )}
                        {!selectedBusiness.phone && selectedBusiness.altPhone && (
                          <div className="flex items-center gap-3 text-sm">
                            <Phone className="h-4 w-4 text-muted-foreground" />
                            <span>Alt: {selectedBusiness.altPhone}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-3 text-sm">
                          <Star className="h-4 w-4 text-yellow-500" />
                          <span>{selectedBusiness.rating?.toFixed(1) || "5.0"} ({selectedBusiness.reviews || 0} reviews)</span>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  {selectedBusiness.brochure && (
                    <Card className="bg-muted/30">
                      <CardContent className="p-5">
                        <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider mb-2">Brochure</h3>
                        <a 
                          href={resolveImageUrl(selectedBusiness.brochure)} 
                          target="_blank" 
                          rel="noreferrer"
                          className="text-primary text-sm hover:underline flex items-center gap-2"
                        >
                          <Briefcase className="h-4 w-4" /> View / Download Brochure
                        </a>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>

              <DialogFooter className="border-t pt-4 sm:justify-between items-center mt-2">
                <Button variant="ghost" onClick={() => setSelectedBusiness(null)}>Close Details</Button>
                
                {!selectedBusiness.isVerified ? (
                  <Button 
                    size="lg"
                    className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold"
                    onClick={() => setConfirmOpen(true)}
                  >
                    <CheckCircle className="mr-2 h-5 w-5" /> Mark as Verified
                  </Button>
                ) : (
                  <Button 
                    variant="destructive"
                    onClick={() => setConfirmOpen(true)}
                  >
                    <XCircle className="mr-2 h-4 w-4" /> Revoke Verification
                  </Button>
                )}
              </DialogFooter>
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
              {!selectedBusiness?.isVerified 
                ? "Are you sure you want to verify this business? Please ensure you have reviewed all images and descriptions."
                : "Are you sure you want to revoke verification for this business? It will be hidden from users until re-verified."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>Cancel</Button>
            <Button 
              variant={!selectedBusiness?.isVerified ? "default" : "destructive"} 
              onClick={handleConfirmVerification}
              disabled={verifyMutation.isPending}
            >
              {verifyMutation.isPending ? "Processing..." : "Yes, Confirm"}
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
                onClick={() => downloadImage(previewImage, 'business-image.jpg')}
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
