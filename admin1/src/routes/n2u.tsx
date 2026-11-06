import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { Input } from "@/components/ui/input";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, resolveImageUrl, downloadImage } from "@/lib/api";
import { Plus, Edit, Trash2, FolderOpen, Package, Save, X, Image as ImageIcon, Download } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/n2u")({
  head: () => ({ meta: [{ title: "N2U Catalog — needs2u Admin" }] }),
  component: N2UPage,
});

function Modal({ isOpen, onClose, title, children }: any) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-card w-full max-w-md rounded-xl shadow-xl overflow-hidden flex flex-col border border-border">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <h3 className="font-semibold">{title}</h3>
          <button onClick={onClose} className="p-1 rounded-md hover:bg-muted"><X size={18} /></button>
        </div>
        <div className="p-4 overflow-y-auto max-h-[80vh] space-y-4">
          {children}
        </div>
      </div>
    </div>
  );
}

function N2UPage() {
  const queryClient = useQueryClient();
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);

  // Modals state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editCat, setEditCat] = useState<any>(null);
  
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editProd, setEditProd] = useState<any>(null);

  // Form states
  const [catForm, setCatForm] = useState({ title: '', subtitle: '', icon: '', image: '' });
  const [prodForm, setProdForm] = useState({ name: '', description: '', price: 500, icon: '', imageKey: '', images: [] as string[], featuresStr: '', estimatedTime: '1 hr' });

  const { data: allCategories = [], isLoading: loadingCats } = useQuery({
    queryKey: ["categories"],
    queryFn: api.getCategories,
  });
  
  // Filter only N2U (B2B) categories
  const categories = allCategories.filter((c: any) => (c._id || '').startsWith('b2b-'));

  const { data: products = [], isLoading: productsLoading } = useQuery({
    queryKey: ["subcategories", selectedCatId],
    queryFn: () => selectedCatId ? api.getSubcategories(selectedCatId) : Promise.resolve([]),
    enabled: !!selectedCatId,
  });

  const saveCatMutation = useMutation({
    mutationFn: (data: any) => {
      if (editCat) return api.updateCategory(editCat._id, data);
      const slug = data.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      return api.createCategory({ ...data, id: `b2b-${slug}` });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      setCatModalOpen(false);
    }
  });

  const deleteCatMutation = useMutation({
    mutationFn: (id: string) => api.deleteCategory(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["categories"] })
  });

  const saveProdMutation = useMutation({
    mutationFn: (data: any) => {
      const payload = {
        ...data,
        features: data.featuresStr ? data.featuresStr.split('\n').map((s: string) => s.trim()).filter(Boolean) : []
      };
      return editProd ? api.updateSubcategory(selectedCatId!, editProd._id, payload) : api.createSubcategory(selectedCatId!, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["subcategories", selectedCatId] });
      setProdModalOpen(false);
    }
  });

  const deleteProdMutation = useMutation({
    mutationFn: (id: string) => api.deleteSubcategory(selectedCatId!, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["subcategories", selectedCatId] })
  });

  const openCatModal = (cat?: any) => {
    if (cat) {
      setEditCat(cat);
      setCatForm({ title: cat.title, subtitle: cat.subtitle || '', icon: cat.icon || '', image: cat.image || '' });
    } else {
      setEditCat(null);
      setCatForm({ title: '', subtitle: '', icon: 'Grid', image: '' });
    }
    setCatModalOpen(true);
  };

  const openProdModal = (prod?: any) => {
    if (prod) {
      setEditProd(prod);
      setProdForm({ 
        name: prod.name, 
        description: prod.description || '', 
        price: prod.price || 0, 
        icon: prod.icon || '', 
        imageKey: prod.imageKey || '', 
        images: prod.images || (prod.imageKey ? [prod.imageKey] : []),
        featuresStr: (prod.features || []).join('\n'),
        estimatedTime: prod.estimatedTime || '1 hr' 
      });
    } else {
      setEditProd(null);
      setProdForm({ name: '', description: '', price: 500, icon: 'Star', imageKey: '', images: [], featuresStr: '', estimatedTime: '1 hr' });
    }
    setProdModalOpen(true);
  };

  const uploadMutation = useMutation({
    mutationFn: (file: File) => api.uploadImage(file),
    onSuccess: (data: any) => {
      const newImages = [...prodForm.images, data.url];
      setProdForm({ ...prodForm, images: newImages, imageKey: newImages[0] });
    },
    // uploadImage now throws on failure instead of silently falling back
    // to a doomed disk-storage URL — this mutation had no onError at all,
    // so a failure would previously just leave "Uploading..." stuck with
    // no explanation.
    onError: () => {
      toast.error("Failed to upload image. Please try again.");
    }
  });

  const productCols: Column<any>[] = [
    { 
      key: "icon", 
      label: "Icon", 
      render: (r) => (
        <div className="w-10 h-10 rounded bg-muted flex items-center justify-center overflow-hidden">
          {r.imageKey ? (
            <img src={resolveImageUrl(r.imageKey)} alt={r.name} className="w-full h-full object-cover" />
          ) : (
            <ImageIcon size={18} className="text-muted-foreground" />
          )}
        </div>
      )
    },
    { key: "name", label: "Product Name" },
    { key: "description", label: "Description", className: "max-w-[200px] truncate" },
    { key: "price", label: "Price", render: (r) => `₹${r.price || 0}` },
    { key: "estimatedTime", label: "Est. Time" },
    { 
      key: "actions", 
      label: "", 
      className: "text-right",
      render: (r) => (
        <div className="flex justify-end gap-2">
          <button onClick={() => openProdModal(r)} className="p-1.5 text-primary hover:bg-accent rounded"><Edit size={16}/></button>
          <button onClick={() => { if(window.confirm('Delete product?')) deleteProdMutation.mutate(r._id); }} className="p-1.5 text-red-500 hover:bg-red-50 rounded"><Trash2 size={16}/></button>
        </div>
      )
    }
  ];

  const selectedCat = categories.find((c: any) => c._id === selectedCatId);

  return (
    <AdminShell>
      <PageHeader 
        title="N2U Catalog" 
        description="Manage categories and products for the Needs2u platform." 
      />
      
      <div className="flex h-[calc(100vh-140px)] p-6 gap-6">
        
        {/* Categories Sidebar */}
        <div className="w-80 flex flex-col bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          <div className="p-4 border-b border-border flex items-center justify-between bg-muted/30">
            <h2 className="font-semibold flex items-center gap-2"><FolderOpen size={18}/> Categories</h2>
            <button onClick={() => openCatModal()} className="p-1.5 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground rounded transition-colors">
              <Plus size={16} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {categories.map((c: any) => (
              <div 
                key={c._id} 
                className={`p-3 rounded-lg border cursor-pointer group flex items-center justify-between transition-colors ${selectedCatId === c._id ? 'border-primary bg-primary/5' : 'border-transparent hover:bg-muted'}`}
                onClick={() => setSelectedCatId(c._id)}
              >
                <div>
                  <div className="font-medium text-sm text-foreground">{c.title}</div>
                  {c.subtitle && <div className="text-xs text-muted-foreground">{c.subtitle}</div>}
                </div>
                <div className="flex opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={(e) => { e.stopPropagation(); openCatModal(c); }} className="p-1.5 text-muted-foreground hover:text-primary"><Edit size={14}/></button>
                  <button onClick={(e) => { e.stopPropagation(); if(window.confirm('Delete category?')) deleteCatMutation.mutate(c._id); }} className="p-1.5 text-muted-foreground hover:text-red-500"><Trash2 size={14}/></button>
                </div>
              </div>
            ))}
            {categories.length === 0 && !loadingCats && (
              <div className="text-center p-6 text-sm text-muted-foreground">No categories found. Create one!</div>
            )}
          </div>
        </div>

        {/* Products Main Area */}
        <div className="flex-1 flex flex-col bg-card rounded-xl border border-border shadow-sm overflow-hidden">
          {selectedCatId ? (
            <>
              <div className="p-4 border-b border-border flex items-center justify-between bg-muted/30">
                <div>
                  <h2 className="font-semibold flex items-center gap-2"><Package size={18}/> Products in {selectedCat?.title}</h2>
                  <p className="text-xs text-muted-foreground mt-0.5">Manage services offered under this category.</p>
                </div>
                <button onClick={() => openProdModal()} className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-primary-foreground text-sm font-medium rounded-md hover:opacity-90 transition-opacity">
                  <Plus size={16} /> Add Product
                </button>
              </div>
              <div className="flex-1 p-4 overflow-y-auto">
                <DataTable title="" columns={productCols} rows={products} loading={productsLoading} />
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground">
              <FolderOpen size={48} className="mb-4 opacity-20" />
              <p>Select a category from the left to view and manage its products.</p>
            </div>
          )}
        </div>

      </div>

      {/* Category Modal */}
      <Modal isOpen={catModalOpen} onClose={() => setCatModalOpen(false)} title={editCat ? "Edit Category" : "New Category"}>
        <div className="space-y-3">
          <div><label className="text-xs font-semibold">Title</label><input value={catForm.title} onChange={e=>setCatForm({...catForm, title: e.target.value})} className="w-full mt-1 p-2 border rounded-md text-sm bg-transparent" placeholder="e.g. Cleaning" /></div>
          <div><label className="text-xs font-semibold">Subtitle</label><input value={catForm.subtitle} onChange={e=>setCatForm({...catForm, subtitle: e.target.value})} className="w-full mt-1 p-2 border rounded-md text-sm bg-transparent" placeholder="e.g. Deep home cleaning" /></div>
          <div><label className="text-xs font-semibold">Icon Name (Lucide)</label><input value={catForm.icon} onChange={e=>setCatForm({...catForm, icon: e.target.value})} className="w-full mt-1 p-2 border rounded-md text-sm bg-transparent" placeholder="e.g. Sparkles" /></div>
          <button disabled={saveCatMutation.isPending || !catForm.title} onClick={() => saveCatMutation.mutate(catForm)} className="w-full mt-4 flex items-center justify-center gap-2 p-2 bg-primary text-primary-foreground rounded-md font-medium disabled:opacity-50">
            {saveCatMutation.isPending ? 'Saving...' : <><Save size={16}/> Save Category</>}
          </button>
        </div>
      </Modal>

      {/* Product Modal */}
      <Modal isOpen={prodModalOpen} onClose={() => setProdModalOpen(false)} title={editProd ? "Edit Product" : "New Product"}>
        <div className="space-y-3">
          <div><label className="text-xs font-semibold">Product Name</label><input value={prodForm.name} onChange={e=>setProdForm({...prodForm, name: e.target.value})} className="w-full mt-1 p-2 border rounded-md text-sm bg-transparent" /></div>
          <div><label className="text-xs font-semibold">Description</label><textarea value={prodForm.description} onChange={e=>setProdForm({...prodForm, description: e.target.value})} className="w-full mt-1 p-2 border rounded-md text-sm bg-transparent h-20 resize-none" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="text-xs font-semibold">Price (₹)</label><Input type="number" value={prodForm.price} onChange={e=>setProdForm({...prodForm, price: parseFloat(e.target.value) || 0})} className="w-full mt-1 p-2 border rounded-md text-sm bg-transparent" /></div>
            <div><label className="text-xs font-semibold">Estimated Time</label><input value={prodForm.estimatedTime} onChange={e=>setProdForm({...prodForm, estimatedTime: e.target.value})} className="w-full mt-1 p-2 border rounded-md text-sm bg-transparent" placeholder="e.g. 1 hr" /></div>
          </div>
          <div><label className="text-xs font-semibold">Icon Name (Lucide)</label><input value={prodForm.icon} onChange={e=>setProdForm({...prodForm, icon: e.target.value})} className="w-full mt-1 p-2 border rounded-md text-sm bg-transparent" /></div>
          
          <div><label className="text-xs font-semibold">Features (One per line)</label><textarea value={prodForm.featuresStr} onChange={e=>setProdForm({...prodForm, featuresStr: e.target.value})} className="w-full mt-1 p-2 border rounded-md text-sm bg-transparent h-24 resize-none" placeholder="e.g. Feature 1&#10;Feature 2" /></div>
          
          <div>
            <label className="text-xs font-semibold">Product Images</label>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              {prodForm.images.map((img, idx) => (
                <div key={idx} className="relative w-14 h-14 rounded-md border border-border overflow-hidden group">
                  <img src={resolveImageUrl(img)} alt="Preview" className="w-full h-full object-cover" />
                  <button
                    onClick={() => downloadImage(resolveImageUrl(img), `product-image-${idx + 1}.jpg`)}
                    className="absolute bottom-1 left-1 bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Download"
                  >
                    <Download size={12} />
                  </button>
                  <button
                    onClick={() => {
                      const newImgs = prodForm.images.filter((_, i) => i !== idx);
                      setProdForm({ ...prodForm, images: newImgs, imageKey: newImgs[0] || '' });
                    }}
                    className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
              
              <label className="flex flex-col items-center justify-center w-14 h-14 bg-muted hover:bg-muted/80 rounded-md cursor-pointer border border-dashed border-border transition-colors">
                <ImageIcon size={16} className="text-muted-foreground mb-1" />
                <input type="file" className="hidden" accept="image/*" onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  e.target.value = '';
                  uploadMutation.mutate(file);
                }} />
              </label>
              
              {uploadMutation.isPending && <span className="text-xs text-muted-foreground animate-pulse ml-2">Uploading...</span>}
            </div>
          </div>

          <button disabled={saveProdMutation.isPending || !prodForm.name} onClick={() => saveProdMutation.mutate(prodForm)} className="w-full mt-4 flex items-center justify-center gap-2 p-2 bg-primary text-primary-foreground rounded-md font-medium disabled:opacity-50">
            {saveProdMutation.isPending ? 'Saving...' : <><Save size={16}/> Save Product</>}
          </button>
        </div>
      </Modal>
    </AdminShell>
  );
}
