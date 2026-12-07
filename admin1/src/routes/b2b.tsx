import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { TableSkeleton } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { timestampColumn, TimestampDetails } from "@/components/admin/Timestamps";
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
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { B2BCategoriesTab, B2BSubCategoriesTab, B2BItemsTab, B2BQuotesTab, B2BReviewsTab } from "@/components/admin/B2BMarketplaceTabs";
import { B2BPlanRequestsTab, B2BPlansTab, B2BSubscriptionsTab, B2BPlanAnalyticsTab } from "@/components/admin/B2BPlansTabs";

export const Route = createFileRoute("/b2b")({
  head: () => ({ meta: [{ title: "B2B Businesses — needs2u Admin" }, { name: "description", content: "Manage and verify B2B businesses." }] }),
  component: B2BBusinesses,
});

const DEFAULT_BUSINESS = {
  name: "", category: "", location: "", email: "", phone: "", altPhone: "",
  description: "", images: [], brochure: null, isVerified: true,
  rating: 0, reviews: 0, isSponsored: false,
  // Visible to buyers without a package: nobody can buy one for a listing
  // posted for the platform. Untick for a listing an owner will pay for.
  freeListing: true,
  // The customer account (email or phone) the listing belongs to. That
  // account receives its quote requests. Blank = nobody.
  ownerAccount: "",
  businessType: "", subCategory: "", whatsapp: "", openingTime: "", closingTime: "",
  tags: [] as string[], highlights: [] as string[], logo: null as string | null, coverImage: null as string | null,
  // What it offers and the details for each (asked first in the app).
  offers: "", brands: [] as string[], supplyRange: "", serviceModes: [] as string[], serviceAreas: "", experienceYears: "" as string | number,
};

const OFFERS = [["products", "Products"], ["services", "Services"], ["both", "Products & Services"]];
const SUPPLY_RANGES = ["Local city", "Across the state", "Across India", "India & abroad"];
const SERVICE_MODES = ["At customer's place", "At our office", "Online"];

const BUSINESS_TYPES = ["Manufacturer", "Supplier", "Wholesaler", "Retailer", "Service Provider"];

// "a, b, c" <-> ["a", "b", "c"] for the tags / highlights inputs.
const toList = (text: string) => text.split(",").map((t) => t.trim()).filter(Boolean);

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

  // Setting B2B_REAPPROVE_ON_EDIT: should an owner's change to the name or
  // category of an approved business need approval again?
  const [tab, setTab] = useState("businesses");
  const { data: planRequests = [] } = useQuery({ queryKey: ["b2b-plan-requests"], queryFn: api.getB2BPlanRequests });
  const openPlanRequests = (planRequests as any[]).filter((r) => r.status === "New" || r.status === "Contacted").length;
  const { data: settings = [] } = useQuery({ queryKey: ["settings"], queryFn: api.getSettings });
  const reapprove = (Array.isArray(settings) ? settings : []).find((s: any) => s.key === "B2B_REAPPROVE_ON_EDIT")?.value === "true";
  const reapproveMutation = useMutation({
    mutationFn: (on: boolean) => api.updateSettings([{ key: "B2B_REAPPROVE_ON_EDIT", value: on ? "true" : "false", description: "Owner edits to an approved B2B listing's name or category need approval again" }]),
    onSuccess: (_, on) => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success(on ? "Renamed businesses will wait for approval" : "Renames no longer need approval");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.response?.data?.error || "Could not change the setting"),
  });

  const { data: businesses = [], isLoading } = useQuery({
    queryKey: ["b2b"],
    queryFn: api.getB2BBusinesses
  });

  const { data: b2bSubcategories = [] } = useQuery({
    queryKey: ["subcategories", "b2b"],
    queryFn: () => api.getSubcategories("b2b"),
    // Categories are added and renamed on the Catalog page, which does not
    // share this cache; without this a new one could be missing here for
    // up to 30 seconds.
    staleTime: 0,
  });

  // Category field was free text with no list at all — an admin creating a
  // business had to guess/retype an exact existing category name to match
  // one, and a category a customer added via the app's "Other" option
  // never showed up here as a reusable option either. Same source the
  // customer app's own dropdown now uses: the admin-managed b2b
  // subcategories plus any custom category already in use on a real
  // business, deduped and alphabetized.
  const { data: b2bSubCategoryRows = [] } = useQuery({
    queryKey: ["b2b-subcategories"],
    queryFn: api.getB2BSubCategories,
  });

  // Sub-categories offered for whichever category the form currently has.
  const subCategoryOptions = (categoryName: string): string[] => {
    const parent = b2bSubcategories.find((s: any) => s.name === categoryName);
    if (!parent) return [];
    return b2bSubCategoryRows
      .filter((s: any) => s.categoryId === (parent.id || parent._id) && s.active !== false)
      .map((s: any) => s.name);
  };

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
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.response?.data?.error || "Could not change the approval"),
  });

  const createMutation = useMutation({
    mutationFn: api.createB2BBusiness,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b"] });
      setCreateOpen(false);
      setNewBusiness(DEFAULT_BUSINESS);
      toast.success("Business created");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.response?.data?.error || "Could not create the business"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string, data: any }) => api.updateB2BBusiness(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b"] });
      setEditOpen(false);
      setEditingBusiness(null);
      toast.success("Business updated");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.response?.data?.error || "Could not save the business"),
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteB2BBusiness,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b"] });
      toast.success("Business removed");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.response?.data?.error || "Could not remove the business"),
  });

  const handleConfirmVerification = () => {
    if (!selectedBusiness) return;
    verifyMutation.mutate({ id: selectedBusiness.id, isVerified: !selectedBusiness.isVerified });
  };
  
  const openEdit = (biz: any) => {
    setEditingBusiness(biz);
    setEditOpen(true);
  };

  // How many products and services each business has listed. Same data as
  // the Products & Services tab, so the two always agree.
  const { data: b2bItems = [] } = useQuery({ queryKey: ["b2b-items"], queryFn: api.getB2BItems });
  const itemCounts = (b2bItems as any[]).reduce((counts: Record<string, { product: number; service: number }>, item: any) => {
    const entry = counts[item.b2bBusinessId] || (counts[item.b2bBusinessId] = { product: 0, service: 0 });
    if (item.type === "service") entry.service += 1; else entry.product += 1;
    return counts;
  }, {});

  // Kept to columns that fit the page without scrolling sideways: location
  // sits under the name, email under the phone, and Sponsored with Listing.
  const cols: Column<any>[] = [
    {
      key: "images",
      label: "Image",
      className: "w-[56px]",
      render: (r) => (
        r.images?.[0] ? (
          <img
            src={resolveImageUrl(r.images[0])}
            alt={r.name}
            className="w-10 h-10 object-cover rounded border"
          />
        ) : (
          // A local placeholder: no network needed.
          <div className="w-10 h-10 flex items-center justify-center rounded border bg-muted text-muted-foreground">
            <Briefcase className="w-4 h-4" />
          </div>
        )
      )
    },
    {
      key: "name",
      label: "Business",
      sortValue: (r) => (r.name || "").toLowerCase(),
      render: (r) => (
        <div className="min-w-[160px] max-w-[210px]">
          <button type="button" onClick={() => setSelectedBusiness(r)} className="font-medium text-foreground text-left hover:text-primary hover:underline">
            {r.name}
          </button>
          <div className="text-[11px] text-muted-foreground truncate" title={r.location}>{r.location || "No location"}</div>
        </div>
      ),
    },
    {
      key: "category",
      label: "Category",
      status: true,
      sortValue: (r) => (r.category || "").toLowerCase(),
      render: (r) => <span className="inline-block max-w-[130px] truncate rounded-md border px-1.5 py-0.5 text-[11px] font-medium" title={r.category}>{r.category || "None"}</span>,
    },
    {
      key: "phone",
      label: "Contact",
      sortValue: (r) => r.phone || r.email || "",
      render: (r) => (
        <div className="max-w-[150px] leading-tight">
          <div className="whitespace-nowrap">{r.phone || r.whatsapp || <span className="text-muted-foreground">No phone</span>}</div>
          {r.email ? <div className="text-[11px] text-muted-foreground truncate" title={r.email}>{r.email}</div> : null}
        </div>
      ),
    },
    timestampColumn<any>(),
    {
      key: "isVerified",
      label: "Status",
      status: true,
      render: (r) => (r.isVerified ? "Verified" : "Pending"),
    },
    {
      key: "items",
      label: "Products & Services",
      sortValue: (r) => (itemCounts[r.id] ? itemCounts[r.id].product + itemCounts[r.id].service : 0),
      render: (r) => {
        const count = itemCounts[r.id];
        if (!count) return <span className="text-muted-foreground">None</span>;
        return (
          <button
            type="button"
            onClick={() => setTab("items")}
            title="Open Products & Services"
            className="text-primary hover:underline whitespace-nowrap"
          >
            {count.product} / {count.service}
          </button>
        );
      },
    },
    {
      key: "freeListing",
      label: "Listing",
      status: true,
      render: (r) => (
        <div className="flex flex-col items-start gap-1">
          <Badge variant="outline" className={`whitespace-nowrap ${r.freeListing ? 'border-green-600 text-green-700' : ''}`}>
            {r.freeListing ? 'Free listing' : 'Package needed'}
          </Badge>
          {r.isSponsored && <Badge className="bg-amber-500 whitespace-nowrap">Sponsored</Badge>}
        </div>
      )
    },
    {
      key: "actions",
      label: "Actions",
      className: "w-[100px]",
      render: (row: any) => (
        <div className="flex items-center gap-1">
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
            onClick={() => { if(confirm("Remove this business? Buyers will no longer see it and requests still waiting will be closed. Requests, chats and reviews already made are kept.")) deleteMutation.mutate(row.id) }}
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
        <div className="space-y-1.5 col-span-2">
          <Label>Owner account (email or phone)</Label>
          <Input value={state.ownerAccount ?? ''} onChange={e => setState({...state, ownerAccount: e.target.value})} placeholder={state.userId ? 'Leave blank to keep the current owner' : 'The customer account that should receive this listing\'s requests'} />
          <p className="text-[11px] text-muted-foreground">
            {state.userId ? 'This listing has an owner. Enter another account to hand it over.' : 'This listing has no owner yet, so its quote requests reach nobody.'} Must be the email or phone of an existing customer account.
          </p>
        </div>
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
        <div className="space-y-1.5"><Label>Alternative Phone</Label><Input value={state.altPhone || ''} onChange={e => setState({...state, altPhone: e.target.value})} placeholder="alternative phone" /></div>
        <div className="space-y-1.5"><Label>WhatsApp Number</Label><Input value={state.whatsapp || ''} onChange={e => setState({...state, whatsapp: e.target.value})} placeholder="919876543210" /></div>
        <div className="space-y-1.5">
          <Label>Sub-category</Label>
          <select
            className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={state.subCategory || ""}
            onChange={e => setState({...state, subCategory: e.target.value})}
          >
            <option value="">None</option>
            {subCategoryOptions(state.category).map(name => <option key={name} value={name}>{name}</option>)}
            {/* Keep a value that is no longer in the list visible instead of silently dropping it. */}
            {state.subCategory && !subCategoryOptions(state.category).includes(state.subCategory) && (
              <option value={state.subCategory}>{state.subCategory}</option>
            )}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Business Type</Label>
          <select
            className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={state.businessType || ""}
            onChange={e => setState({...state, businessType: e.target.value})}
          >
            <option value="">Not set</option>
            {BUSINESS_TYPES.map(type => <option key={type} value={type}>{type}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Offers</Label>
          <select
            className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={state.offers || ""}
            onChange={e => setState({...state, offers: e.target.value})}
          >
            <option value="">Not set (worked out from type)</option>
            {OFFERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {(state.offers === "products" || state.offers === "both") && (
          <>
            <div className="space-y-1.5">
              <Label>Brands (comma separated)</Label>
              <Input
                value={state.__brandsText ?? (state.brands || []).join(", ")}
                onChange={e => setState({...state, __brandsText: e.target.value, brands: toList(e.target.value)})}
                placeholder="Tata, Havells, own brand"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Supplies to</Label>
              <select
                className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={state.supplyRange || ""}
                onChange={e => setState({...state, supplyRange: e.target.value})}
              >
                <option value="">Not set</option>
                {SUPPLY_RANGES.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </>
        )}
        {(state.offers === "services" || state.offers === "both") && (
          <>
            <div className="space-y-1.5 col-span-2">
              <Label>Service at</Label>
              <div className="flex flex-wrap gap-3 text-sm">
                {SERVICE_MODES.map(mode => (
                  <label key={mode} className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={(state.serviceModes || []).includes(mode)}
                      onChange={e => setState({...state, serviceModes: e.target.checked ? [...(state.serviceModes || []), mode] : (state.serviceModes || []).filter((m: string) => m !== mode)})}
                    />
                    {mode}
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-1.5"><Label>Areas served</Label><Input value={state.serviceAreas || ""} onChange={e => setState({...state, serviceAreas: e.target.value})} placeholder="Hyderabad, Secunderabad" /></div>
            <div className="space-y-1.5"><Label>Years of experience</Label><Input type="number" min={0} max={100} value={state.experienceYears ?? ""} onChange={e => setState({...state, experienceYears: e.target.value})} /></div>
          </>
        )}
        <div className="space-y-1.5"><Label>Opens At</Label><Input type="time" value={state.openingTime || ''} onChange={e => setState({...state, openingTime: e.target.value})} /></div>
        <div className="space-y-1.5"><Label>Closes At</Label><Input type="time" value={state.closingTime || ''} onChange={e => setState({...state, closingTime: e.target.value})} /></div>
        <div className="space-y-1.5 col-span-2">
          <Label>Tags (comma separated)</Label>
          <Input
            value={state.__tagsText ?? (state.tags || []).join(", ")}
            onChange={e => setState({...state, __tagsText: e.target.value, tags: toList(e.target.value)})}
            placeholder="Wholesale, Bulk Orders, Custom Solutions"
          />
        </div>
        <div className="space-y-1.5 col-span-2">
          <Label>Key Highlights (comma separated)</Label>
          <Input
            value={state.__highlightsText ?? (state.highlights || []).join(", ")}
            onChange={e => setState({...state, __highlightsText: e.target.value, highlights: toList(e.target.value)})}
            placeholder="Verified Business, On-Time Delivery, 24/7 Support"
          />
        </div>
        {([["logo", "Logo"], ["coverImage", "Cover Photo"]] as const).map(([field, label]) => (
          <div key={field} className="space-y-1.5">
            <Label>{label}</Label>
            <Input
              type="file"
              accept="image/*"
              disabled={isUploading}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setIsUploading(true);
                try {
                  const res = await api.uploadImage(file);
                  setState({...state, [field]: res.url});
                } catch (error) {
                  toast.error(`Failed to upload ${label.toLowerCase()}`);
                } finally {
                  setIsUploading(false);
                  e.target.value = '';
                }
              }}
            />
            {state[field] && (
              <div className="flex items-center gap-2 mt-1">
                <img src={resolveImageUrl(state[field])} alt={label} className="w-12 h-12 object-cover rounded border" />
                <button type="button" className="text-destructive text-sm" onClick={() => setState({...state, [field]: null})}>Remove</button>
              </div>
            )}
          </div>
        ))}
        <div className="space-y-1.5">
          <Label>Sponsored</Label>
          <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={state.isSponsored ? "true" : "false"} onChange={e => setState({...state, isSponsored: e.target.value === "true"})}>
            <option value="false">Standard</option>
            <option value="true">Sponsored</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Without a package</Label>
          <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={state.freeListing ? "true" : "false"} onChange={e => setState({...state, freeListing: e.target.value === "true"})}>
            <option value="true">Free listing: buyers can see it</option>
            <option value="false">Hidden until it has a package</option>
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
          <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-xs text-muted-foreground" title="When on, an owner who changes the name or category of an approved business sends it back for your approval. When off, the change is only recorded in the audit log.">
            <Switch checked={reapprove} onCheckedChange={(v) => reapproveMutation.mutate(v)} disabled={reapproveMutation.isPending} />
            Re-approve after owner renames
          </label>
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1.5" />New Business</Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader><DialogTitle>Add New Business</DialogTitle></DialogHeader>
              {renderBusinessForm(newBusiness, setNewBusiness)}
              <DialogFooter>
                <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
                <Button onClick={() => { const { ownerAccount, ...rest } = newBusiness; createMutation.mutate(ownerAccount?.trim() ? { ...rest, ownerAccount: ownerAccount.trim() } : rest); }} disabled={!newBusiness.name?.trim() || !newBusiness.category?.trim() || !newBusiness.location?.trim() || isUploading || createMutation.isPending}>Create Business</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          </div>
        }
      />
      
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard loading={isLoading} label="Total Businesses" value={businesses.length.toString()} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Verified" value={businesses.filter((c:any) => c.isVerified).length.toString()} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Pending Verification" value={businesses.filter((c:any) => !c.isVerified).length.toString()} delta="" trend="warn" />
          <KpiCard loading={isLoading} label="Sponsored" value={businesses.filter((c:any) => c.isSponsored).length.toString()} delta="" trend="up" />
        </div>
        
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="flex-wrap h-auto justify-start">
            <TabsTrigger value="businesses">Businesses</TabsTrigger>
            <TabsTrigger value="categories">Categories</TabsTrigger>
            <TabsTrigger value="subcategories">Sub-categories</TabsTrigger>
            <TabsTrigger value="items">Products & Services</TabsTrigger>
            <TabsTrigger value="quotes">Quote Requests</TabsTrigger>
            <TabsTrigger value="reviews">Reviews</TabsTrigger>
            <TabsTrigger value="plan-requests">
              Plan Requests
              {openPlanRequests > 0 && <span className="ml-1.5 rounded-full bg-destructive px-1.5 text-[10px] font-semibold text-destructive-foreground">{openPlanRequests}</span>}
            </TabsTrigger>
            <TabsTrigger value="plans">Premium Plans</TabsTrigger>
            <TabsTrigger value="subscriptions">Subscriptions</TabsTrigger>
            <TabsTrigger value="plan-analytics">Plan Analytics</TabsTrigger>
          </TabsList>
          <TabsContent value="businesses" className="mt-4">
            {isLoading ? (
              <TableSkeleton label="Loading businesses" />
            ) : (
              <DataTable title="All Businesses" columns={cols} rows={businesses} />
            )}
          </TabsContent>
          <TabsContent value="categories" className="mt-4"><B2BCategoriesTab /></TabsContent>
          <TabsContent value="subcategories" className="mt-4"><B2BSubCategoriesTab /></TabsContent>
          <TabsContent value="items" className="mt-4"><B2BItemsTab /></TabsContent>
          <TabsContent value="quotes" className="mt-4"><B2BQuotesTab /></TabsContent>
          <TabsContent value="reviews" className="mt-4"><B2BReviewsTab /></TabsContent>
          <TabsContent value="plan-requests" className="mt-4"><B2BPlanRequestsTab /></TabsContent>
          <TabsContent value="plans" className="mt-4"><B2BPlansTab /></TabsContent>
          <TabsContent value="subscriptions" className="mt-4"><B2BSubscriptionsTab /></TabsContent>
          <TabsContent value="plan-analytics" className="mt-4"><B2BPlanAnalyticsTab /></TabsContent>
        </Tabs>
      </div>

      {/* Edit Business Modal */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader><DialogTitle>Edit Business</DialogTitle></DialogHeader>
          {editingBusiness && renderBusinessForm(editingBusiness, setEditingBusiness)}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button onClick={() => { const { ownerAccount, ...rest } = editingBusiness; updateMutation.mutate({ id: editingBusiness.id, data: ownerAccount?.trim() ? { ...rest, ownerAccount: ownerAccount.trim() } : rest }); }} disabled={!editingBusiness?.name?.trim() || !editingBusiness?.category?.trim() || !editingBusiness?.location?.trim() || isUploading || updateMutation.isPending}>Save Changes</Button>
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
                    <TimestampDetails createdAt={selectedBusiness.createdAt} updatedAt={selectedBusiness.updatedAt} className="mt-1" />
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
