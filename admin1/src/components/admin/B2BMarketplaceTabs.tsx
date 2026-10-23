import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Star, Paperclip } from "lucide-react";
import { api, resolveImageUrl } from "@/lib/api";
import { DataTable, Column } from "@/components/admin/DataTable";
import { timestampColumn, formatDateTime } from "@/components/admin/Timestamps";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

// The marketplace side of the B2B page: sub-categories, the products and
// services businesses list, quote requests and reviews. Businesses
// themselves stay in routes/b2b.tsx.

const money = (v: any) => (v == null ? "—" : `₹${Number(v).toLocaleString("en-IN")}`);

const QUOTE_STATUS_CLASS: Record<string, string> = {
  Pending: "bg-yellow-500 text-white",
  "Quote Received": "bg-blue-600 text-white",
  Replied: "bg-blue-600 text-white",
  Confirmed: "bg-green-600 text-white",
  Rejected: "bg-red-600 text-white",
};

// ---------------------------------------------------------------------------
// Sub-categories
// ---------------------------------------------------------------------------

// Categories that exist only because an owner typed them while listing a
// business ("Other"). Each can be folded into one of your own categories or
// sub-categories, which moves every listing and item filed under it.
function OwnerTypedCategories({ categories, subCategories }: { categories: any[]; subCategories: any[] }) {
  const queryClient = useQueryClient();
  const [target, setTarget] = useState<Record<string, string>>({});
  const { data: all = [] } = useQuery({ queryKey: ["b2b-all-categories"], queryFn: api.getB2BCategories, staleTime: 0 });
  const typed = (all as any[]).filter((c) => c.custom);
  const managed = [
    ...categories.map((c: any) => c.name),
    ...subCategories.filter((s: any) => s.active !== false).map((s: any) => s.name),
  ].sort((a, b) => a.localeCompare(b));

  const mergeMutation = useMutation({
    mutationFn: ({ from, to }: { from: string; to: string }) => api.mergeB2BCategory(from, to),
    onSuccess: (result: any, variables) => {
      queryClient.invalidateQueries({ queryKey: ["b2b-all-categories"] });
      queryClient.invalidateQueries({ queryKey: ["b2b"] });
      toast.success(`Moved ${result?.moved ?? 0} listing(s) from "${variables.from}" into "${result?.into || variables.to}"`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Could not move the category"),
  });

  if (typed.length === 0) return null;
  return (
    <div className="rounded-lg border border-border bg-card p-4 mt-4">
      <div className="text-sm font-semibold">Categories typed by owners ({typed.length})</div>
      <p className="text-xs text-muted-foreground mt-0.5 mb-3">
        These are shown to buyers as categories of their own. Move one into a category or sub-category you manage to tidy up the list.
      </p>
      <div className="space-y-2">
        {typed.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium min-w-[160px]">{c.name}</span>
            <span className="text-xs text-muted-foreground w-24">{c.businessCount} listing{c.businessCount === 1 ? "" : "s"}</span>
            <select
              className="h-8 rounded-md border border-input bg-background px-2 text-sm min-w-[200px]"
              value={target[c.name] || ""}
              onChange={(e) => setTarget({ ...target, [c.name]: e.target.value })}
              aria-label={`Move ${c.name} into`}
            >
              <option value="">Move into…</option>
              {managed.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <Button
              size="sm"
              variant="outline"
              disabled={!target[c.name] || mergeMutation.isPending}
              onClick={() => { if (confirm(`Move every listing under "${c.name}" into "${target[c.name]}"? This cannot be undone.`)) mergeMutation.mutate({ from: c.name, to: target[c.name] }); }}
            >
              Move
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function B2BSubCategoriesTab() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<any | null>(null);

  // B2B categories are the services under the "B2B" category in Catalog.
  const { data: categories = [] } = useQuery({ queryKey: ["subcategories", "b2b"], queryFn: () => api.getSubcategories("b2b"), staleTime: 0 });
  const { data: subCategories = [], isLoading } = useQuery({ queryKey: ["b2b-subcategories"], queryFn: api.getB2BSubCategories });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["b2b-subcategories"] });
  const onError = (e: any) => toast.error(e?.response?.data?.message || "Something went wrong");

  const saveMutation = useMutation({
    mutationFn: (row: any) => (row.id ? api.updateB2BSubCategory(row.id, row) : api.createB2BSubCategory(row)),
    onSuccess: () => { refresh(); setEditing(null); toast.success("Sub-category saved"); },
    onError,
  });
  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => api.updateB2BSubCategory(id, { active }),
    onSuccess: refresh,
    onError,
  });
  const deleteMutation = useMutation({
    mutationFn: api.deleteB2BSubCategory,
    onSuccess: () => { refresh(); toast.success("Sub-category deleted"); },
    onError,
  });

  const categoryName = (id: string) => categories.find((c: any) => (c.id || c._id) === id)?.name || id;

  const cols: Column<any>[] = [
    { key: "name", label: "Sub-category", className: "font-medium" },
    { key: "categoryId", label: "Category", render: (r) => <Badge variant="outline">{categoryName(r.categoryId)}</Badge> },
    { key: "icon", label: "Icon", render: (r) => <span className="text-muted-foreground">{r.icon || "—"}</span> },
    { key: "sortOrder", label: "Order" },
    timestampColumn<any>(),
    {
      key: "active", label: "Active",
      render: (r) => <Switch checked={r.active !== false} onCheckedChange={(v) => toggleMutation.mutate({ id: r.id, active: v })} />,
    },
    {
      key: "actions", label: "Actions", className: "w-[90px]",
      render: (r) => (
        <div className="flex items-center gap-1 justify-end">
          <button onClick={() => setEditing(r)} className="h-7 w-7 rounded hover:bg-accent inline-flex items-center justify-center text-muted-foreground hover:text-foreground" title="Edit"><Pencil className="h-3.5 w-3.5" /></button>
          <button onClick={() => { if (confirm(`Delete "${r.name}"?`)) deleteMutation.mutate(r.id); }} className="h-7 w-7 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground max-w-2xl">
          The second level under each B2B category, e.g. "Hospitals" and "Clinics" under "Healthcare". A business whose category or sub-category matches one of these names appears under that category in the app.
        </p>
        <Button size="sm" onClick={() => setEditing({ categoryId: "", name: "", icon: "", sortOrder: 0, active: true })} disabled={categories.length === 0}>
          <Plus className="h-4 w-4 mr-1.5" />New sub-category
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-12 text-sm text-muted-foreground">Loading sub-categories...</div>
      ) : (
        <DataTable title="Sub-categories" columns={cols} rows={subCategories} />
      )}

      <OwnerTypedCategories categories={categories} subCategories={subCategories} />

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit sub-category" : "New sub-category"}</DialogTitle>
            <DialogDescription className="sr-only">Sub-category details</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="grid gap-4 py-2">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <select
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60"
                  value={editing.categoryId}
                  disabled={!!editing.id}
                  onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })}
                >
                  <option value="" disabled>Select a category</option>
                  {categories.map((c: any) => <option key={c.id || c._id} value={c.id || c._id}>{c.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5"><Label>Name</Label><Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="e.g. Clinics" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5"><Label>Icon name</Label><Input value={editing.icon || ""} onChange={(e) => setEditing({ ...editing, icon: e.target.value })} placeholder="e.g. Stethoscope" /></div>
                <div className="space-y-1.5"><Label>Order</Label><Input type="number" value={editing.sortOrder ?? 0} onChange={(e) => setEditing({ ...editing, sortOrder: e.target.value })} /></div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate(editing)} disabled={!editing?.name?.trim() || !editing?.categoryId || saveMutation.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Products & services
// ---------------------------------------------------------------------------

const ITEM_UNITS = ["piece", "box", "kg", "meter", "litre", "unit", "set", "service", "package", "hour", "day", "month", "course", "consultation"];

export function B2BItemsTab() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<any | null>(null);
  const [uploading, setUploading] = useState(false);
  const { data: items = [], isLoading, isError, error } = useQuery({ queryKey: ["b2b-items"], queryFn: api.getB2BItems });
  // Same cache as the Businesses tab, for the "which business" picker.
  const { data: businesses = [] } = useQuery({ queryKey: ["b2b"], queryFn: api.getB2BBusinesses });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["b2b-items"] });
  // Owners add their own items in the app; this lets admin do it for
  // listings that have no owner account (created here on a business's behalf).
  const saveMutation = useMutation({
    mutationFn: (row: any) => (row.id ? api.updateB2BItem(row.id, row) : api.createB2BItem(row.b2bBusinessId, row)),
    onSuccess: () => { refresh(); setEditing(null); toast.success("Item saved"); },
    onError: (e: any) => toast.error(e?.response?.data?.message || "Failed to save item"),
  });
  const set = (patch: any) => setEditing((e: any) => ({ ...e, ...patch }));
  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => api.updateB2BItem(id, { active }),
    onSuccess: refresh,
    onError: () => toast.error("Failed to update item"),
  });
  const deleteMutation = useMutation({
    mutationFn: api.deleteB2BItem,
    onSuccess: () => { refresh(); toast.success("Item deleted"); },
    onError: () => toast.error("Failed to delete item"),
  });

  const cols: Column<any>[] = [
    {
      key: "images", label: "Image",
      render: (r) => r.images?.[0]
        ? <img src={resolveImageUrl(r.images[0])} alt={r.name} className="w-12 h-12 object-cover rounded border" />
        : <div className="w-12 h-12 rounded border bg-muted" />,
    },
    { key: "name", label: "Item", className: "font-medium", render: (r) => <div><div>{r.name}</div>{r.tag && <div className="text-[11px] text-muted-foreground">{r.tag}</div>}</div> },
    { key: "type", label: "Type", render: (r) => <Badge variant="outline" className="capitalize">{r.type}</Badge> },
    { key: "business", label: "Business", render: (r) => <div className="max-w-[180px] truncate" title={r.business?.name}>{r.business?.name}{!r.business?.isVerified && <span className="text-[11px] text-yellow-600"> (unverified)</span>}</div> },
    { key: "category", label: "Category", render: (r) => r.category || "—" },
    { key: "price", label: "Price", render: (r) => r.price != null ? `${money(r.price)}${r.unit ? ` / ${r.unit}` : ""}` : "On request" },
    { key: "moq", label: "MOQ", render: (r) => r.moq != null ? `${r.moq}${r.moqUnit ? ` ${r.moqUnit}` : ""}` : "—" },
    // Switching an item off hides it from buyers without deleting it.
    timestampColumn<any>(),
    { key: "active", label: "Visible", render: (r) => <Switch checked={r.active !== false} onCheckedChange={(v) => toggleMutation.mutate({ id: r.id, active: v })} /> },
    {
      key: "actions", label: "", className: "w-[90px]",
      render: (r) => (
        <div className="flex items-center gap-1 justify-end">
          <button onClick={() => setEditing({ ...r })} className="h-7 w-7 rounded hover:bg-accent inline-flex items-center justify-center text-muted-foreground hover:text-foreground" title="Edit"><Pencil className="h-3.5 w-3.5" /></button>
          <button onClick={() => { if (confirm(`Delete "${r.name}"?`)) deleteMutation.mutate(r.id); }} className="h-7 w-7 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button
          size="sm"
          disabled={businesses.length === 0}
          onClick={() => setEditing({ b2bBusinessId: "", type: "product", name: "", description: "", price: "", unit: "", moq: "", moqUnit: "", tag: "", images: [], active: true })}
        >
          <Plus className="h-4 w-4 mr-1.5" />New item
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-12 text-sm text-muted-foreground">Loading products and services...</div>
      ) : isError ? (
        // An empty table here used to mean either "none listed" or "the list
        // could not be loaded"; the second now says so, with the reason.
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          Could not load products and services: {(error as any)?.response?.data?.message || (error as any)?.message || "unknown error"}
          {(error as any)?.response?.status ? ` (code ${(error as any).response.status})` : ""}
        </div>
      ) : (
        <DataTable title="Products & Services" columns={cols} rows={items} />
      )}

      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit item" : "New item"}</DialogTitle>
            <DialogDescription className="sr-only">Product or service details</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="grid grid-cols-2 gap-4 py-2">
              <div className="space-y-1.5 col-span-2">
                <Label>Business</Label>
                <select
                  className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60"
                  value={editing.b2bBusinessId || ""}
                  disabled={!!editing.id}
                  onChange={(e) => set({ b2bBusinessId: e.target.value })}
                >
                  <option value="" disabled>Select a business</option>
                  {[...businesses].sort((a: any, b: any) => a.name.localeCompare(b.name)).map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <select className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm" value={editing.type} onChange={(e) => set({ type: e.target.value })}>
                  <option value="product">Product</option>
                  <option value="service">Service</option>
                </select>
              </div>
              <div className="space-y-1.5"><Label>Name</Label><Input value={editing.name || ""} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Industrial Valves" /></div>
              <div className="space-y-1.5 col-span-2"><Label>Short description</Label><Input value={editing.description || ""} onChange={(e) => set({ description: e.target.value })} placeholder="e.g. High quality steel valves" /></div>
              <div className="space-y-1.5"><Label>Price (₹)</Label><Input type="number" value={editing.price ?? ""} onChange={(e) => set({ price: e.target.value })} placeholder="Blank = on request" /></div>
              <div className="space-y-1.5">
                <Label>Per</Label>
                <Input list="b2b-item-units" value={editing.unit || ""} onChange={(e) => set({ unit: e.target.value })} placeholder="piece, meter, service…" />
                <datalist id="b2b-item-units">{ITEM_UNITS.map((u) => <option key={u} value={u} />)}</datalist>
              </div>
              {editing.type === "product" && (
                <>
                  <div className="space-y-1.5"><Label>Minimum order quantity</Label><Input type="number" value={editing.moq ?? ""} onChange={(e) => set({ moq: e.target.value })} placeholder="e.g. 10" /></div>
                  <div className="space-y-1.5"><Label>MOQ unit</Label><Input value={editing.moqUnit || ""} onChange={(e) => set({ moqUnit: e.target.value })} placeholder="e.g. pieces" /></div>
                </>
              )}
              <div className="space-y-1.5 col-span-2"><Label>Tag</Label><Input value={editing.tag || ""} onChange={(e) => set({ tag: e.target.value })} placeholder="e.g. Available Today, Flexible Scheduling" /></div>
              <div className="space-y-1.5 col-span-2">
                <Label>Photo</Label>
                <Input
                  type="file"
                  accept="image/*"
                  disabled={uploading}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setUploading(true);
                    try {
                      const res = await api.uploadImage(file);
                      set({ images: [res.url] });
                    } catch {
                      toast.error("Failed to upload photo");
                    } finally {
                      setUploading(false);
                      e.target.value = "";
                    }
                  }}
                />
                {editing.images?.[0] && (
                  <div className="flex items-center gap-2 mt-1">
                    <img src={resolveImageUrl(editing.images[0])} alt="" className="w-14 h-14 object-cover rounded border" />
                    <button type="button" className="text-destructive text-sm" onClick={() => set({ images: [] })}>Remove</button>
                  </div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={() => saveMutation.mutate(editing)} disabled={!editing?.name?.trim() || !editing?.b2bBusinessId || uploading || saveMutation.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Quote requests
// ---------------------------------------------------------------------------

export function B2BQuotesTab() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<any | null>(null);
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const { data: quotes = [], isLoading } = useQuery({ queryKey: ["b2b-quotes"], queryFn: api.getB2BQuotes });

  // An admin can answer for a business (for example one with no owner
  // account, whose requests would otherwise reach nobody) or close a request.
  const open = (row: any) => {
    setSelected(row);
    setPrice(row?.quotedPrice != null ? String(row.quotedPrice) : "");
    setNote(row?.ownerReply || "");
  };
  const done = (updated: any, message: string) => {
    queryClient.invalidateQueries({ queryKey: ["b2b-quotes"] });
    setSelected((current: any) => (current ? { ...current, ...updated } : current));
    toast.success(message);
  };
  const onError = (e: any) => toast.error(e?.response?.data?.message || "Something went wrong");
  const replyMutation = useMutation({
    mutationFn: () => api.replyToB2BQuote(selected.id, { quotedPrice: price, ownerReply: note }),
    onSuccess: (updated) => done(updated, "Quote sent to the buyer"),
    onError,
  });
  const declineMutation = useMutation({
    mutationFn: () => api.setB2BQuoteStatus(selected.id, "Rejected"),
    onSuccess: (updated) => done(updated, "Request declined"),
    onError,
  });
  const isOpen = selected && (selected.status === "Pending" || selected.status === "Quote Received" || selected.status === "Replied");

  const cols: Column<any>[] = [
    timestampColumn<any>("Requested / Updated"),
    { key: "customer", label: "Buyer", render: (r) => <div><div className="font-medium">{r.customer?.name}</div><div className="text-[11px] text-muted-foreground">{r.customer?.phone || r.customer?.email}</div></div> },
    { key: "business", label: "Business", render: (r) => <div className="max-w-[160px] truncate" title={r.business?.name}>{r.business?.name}</div> },
    { key: "itemName", label: "Request", render: (r) => <div className="max-w-[220px] truncate" title={r.itemName || r.message}>{r.itemName || r.message}</div> },
    { key: "quantity", label: "Quantity", render: (r) => r.quantity != null ? `${r.quantity}${r.unit ? ` ${r.unit}` : ""}` : "—" },
    { key: "quotedPrice", label: "Quoted", render: (r) => money(r.quotedPrice) },
    { key: "status", label: "Status", render: (r) => <Badge className={QUOTE_STATUS_CLASS[r.status] || ""}>{r.status}</Badge> },
  ];

  if (isLoading) return <div className="flex justify-center p-12 text-sm text-muted-foreground">Loading quote requests...</div>;

  const row = (label: string, value: any) => (
    <div className="flex justify-between gap-4 text-sm py-1.5 border-b last:border-b-0">
      <span className="text-muted-foreground shrink-0">{label}</span>
      <span className="text-right">{value ?? "—"}</span>
    </div>
  );

  return (
    <>
      <DataTable title="Quote Requests" columns={cols} rows={quotes} onRowClick={open} />
      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Quote request</DialogTitle>
            <DialogDescription>{selected?.business?.name}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="py-1">
              {row("Status", <Badge className={QUOTE_STATUS_CLASS[selected.status] || ""}>{selected.status}</Badge>)}
              {row("Buyer", `${selected.customer?.name || ""}${selected.customer?.phone ? ` · ${selected.customer.phone}` : ""}`)}
              {row("Type", selected.requestType)}
              {row("Item", selected.itemName)}
              {row("Quantity", selected.quantity != null ? `${selected.quantity}${selected.unit ? ` ${selected.unit}` : ""}` : null)}
              {row("Expected delivery", selected.deliveryDate)}
              {row("Budget", selected.budgetRange)}
              {row("Requirements", <span className="whitespace-pre-wrap">{selected.message}</span>)}
              {row("Attachment", selected.attachment
                ? <a href={resolveImageUrl(selected.attachment)} target="_blank" rel="noreferrer" className="text-primary hover:underline inline-flex items-center gap-1"><Paperclip className="h-3.5 w-3.5" />Open file</a>
                : null)}
              {row("Requested on", formatDateTime(selected.createdAt))}
              {row("Last updated", formatDateTime(selected.updatedAt))}
              {row("Quoted price", selected.quotedPrice != null ? money(selected.quotedPrice) : null)}
              {row("Business reply", selected.ownerReply ? <span className="whitespace-pre-wrap">{selected.ownerReply}</span> : null)}
              {row("Replied on", selected.repliedAt ? formatDateTime(selected.repliedAt) : null)}
              {selected.status === "Confirmed" ? row("Order", selected.orderStatus || "Processing") : null}
            </div>
          )}
          {isOpen && (
            <div className="border-t pt-3 space-y-3">
              <div className="text-sm font-semibold">Answer for the business</div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5"><Label>Price (₹)</Label><Input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 7500" /></div>
                <div className="space-y-1.5 col-span-2"><Label>Note to the buyer</Label><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Delivery time, terms, what is included…" /></div>
              </div>
              <p className="text-[11px] text-muted-foreground">The buyer is notified. A declined request is closed for good.</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSelected(null)}>Close</Button>
            {isOpen && (
              <>
                <Button variant="outline" className="text-destructive" disabled={declineMutation.isPending || replyMutation.isPending} onClick={() => { if (confirm("Decline this request? The buyer will be told, and it cannot be reopened.")) declineMutation.mutate(); }}>Decline request</Button>
                <Button disabled={(!price.trim() && !note.trim()) || replyMutation.isPending || declineMutation.isPending} onClick={() => replyMutation.mutate()}>{selected?.quotedPrice != null || selected?.ownerReply ? "Update quote" : "Send quote"}</Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ---------------------------------------------------------------------------
// Reviews
// ---------------------------------------------------------------------------

export function B2BReviewsTab() {
  const queryClient = useQueryClient();
  const { data: reviews = [], isLoading } = useQuery({ queryKey: ["b2b-reviews"], queryFn: api.getB2BReviews });

  const deleteMutation = useMutation({
    mutationFn: api.deleteB2BReview,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["b2b-reviews"] });
      // The business's rating is recalculated when a review is removed.
      queryClient.invalidateQueries({ queryKey: ["b2b"] });
      toast.success("Review deleted");
    },
    onError: () => toast.error("Failed to delete review"),
  });

  const cols: Column<any>[] = [
    timestampColumn<any>("Posted / Edited"),
    { key: "business", label: "Business", render: (r) => <div className="max-w-[180px] truncate font-medium" title={r.business?.name}>{r.business?.name}</div> },
    { key: "user", label: "Reviewer", render: (r) => <div><div>{r.user?.name}</div><div className="text-[11px] text-muted-foreground">{r.user?.phone}</div></div> },
    { key: "rating", label: "Rating", render: (r) => <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 text-yellow-500 fill-yellow-500" />{r.rating}</span> },
    { key: "comment", label: "Comment", render: (r) => <div className="max-w-[320px] whitespace-pre-wrap text-sm">{r.comment || <span className="text-muted-foreground">No comment</span>}</div> },
    {
      key: "actions", label: "", className: "w-[50px]",
      render: (r) => (
        <button onClick={() => { if (confirm("Delete this review?")) deleteMutation.mutate(r.id); }} className="h-7 w-7 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive" title="Delete"><Trash2 className="h-3.5 w-3.5" /></button>
      ),
    },
  ];

  if (isLoading) return <div className="flex justify-center p-12 text-sm text-muted-foreground">Loading reviews...</div>;
  return <DataTable title="Reviews" columns={cols} rows={reviews} />;
}
