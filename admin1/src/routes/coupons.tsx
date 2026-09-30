import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import * as Icons from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";

const { Plus, Pencil, Trash2, Ticket } = Icons;

export const Route = createFileRoute("/coupons")({
  head: () => ({ meta: [{ title: "Coupons — needs2u Admin" }] }),
  component: Coupons,
});

type Coupon = {
  id: string;
  code: string;
  discountType: "percentage" | "flat";
  discountValue: number;
  maxDiscount?: number;
  minOrderValue?: number;
  isActive: boolean;
  expiryDate?: string;
  usageLimitPerUser: number;
  applicableCategories: string[];
  applicableSubcategories: string[];
};

function Coupons() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [categories, setCategories] = useState<{ id: string, title: string }[]>([]);
  const [services, setServices] = useState<{ id: string, categoryId: string, name: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState<Partial<Coupon>>({});

  // `silent` skips the loading-spinner toggle for background refreshes
  // (interval/focus below) — otherwise the whole list would flicker to a
  // full loading state every 30s even while an admin is just browsing it.
  const loadData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const [c, cats, subs] = await Promise.all([
        api.getCoupons(),
        api.getCategories(),
        api.getAllSubcategories()
      ]);
      setCoupons(c);
      setCategories(cats.map((cat: any) => ({ id: cat._id || cat.id, title: cat.title || cat.name || "Unnamed" })));
      setServices(subs.map((s: any) => ({ id: s._id || s.id, categoryId: s.categoryId, name: s.name || s.title || "Unnamed" })));
    } catch (error) {
      if (!silent) toast.error("Failed to load coupons");
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    // Was a one-shot fetch on mount only — a coupon created/edited
    // elsewhere never appeared here until a manual reload.
    loadData();
    const intervalId = setInterval(() => loadData(true), 30_000);
    const onFocus = () => loadData(true);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const handleSave = async () => {
    if (!editingCoupon.code) return toast.error("Coupon code is required");
    if (!editingCoupon.discountValue) return toast.error("Discount value is required");

    try {
      const payload = {
        ...editingCoupon,
        maxDiscount: editingCoupon.maxDiscount || null,
        minOrderValue: editingCoupon.minOrderValue || 0,
        usageLimitPerUser: editingCoupon.usageLimitPerUser || 1,
      };

      if (editingCoupon.id) {
        await api.updateCoupon(editingCoupon.id, payload);
        toast.success("Coupon updated");
      } else {
        await api.createCoupon(payload);
        toast.success("Coupon created");
      }
      setDialogOpen(false);
      loadData();
    } catch (e: any) {
      toast.error(e.response?.data?.error || "Error saving coupon");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this coupon?")) return;
    try {
      await api.deleteCoupon(id);
      toast.success("Coupon deleted");
      loadData();
    } catch (e) {
      toast.error("Error deleting coupon");
    }
  };

  return (
    <AdminShell>
      <PageHeader 
        title="Coupons" 
        description="Manage discount codes and promotional offers"
        actions={
          <Button onClick={() => { 
            setEditingCoupon({ discountType: 'percentage', isActive: true, usageLimitPerUser: 1, applicableCategories: [], applicableSubcategories: [] }); 
            setDialogOpen(true); 
          }}>
            <Plus className="mr-2 h-4 w-4" /> Add Coupon
          </Button>
        }
      />
      <div className="p-6">
        {loading ? (
          <div className="flex justify-center p-8"><Icons.Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {coupons.map((coupon) => (
              <div key={coupon.id} className="rounded-xl border bg-card text-card-foreground shadow-sm">
                <div className="p-6 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-primary/10 rounded-lg text-primary">
                        <Ticket className="h-5 w-5" />
                      </div>
                      <h3 className="font-bold text-lg">{coupon.code}</h3>
                    </div>
                    <StatusBadge value={coupon.isActive ? "Active" : "Inactive"} />
                  </div>
                  
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p><strong>Discount:</strong> {coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : `₹${coupon.discountValue}`}</p>
                    {coupon.maxDiscount && <p><strong>Max Discount:</strong> ₹{coupon.maxDiscount}</p>}
                    <p><strong>Min Order:</strong> ₹{coupon.minOrderValue}</p>
                    <p><strong>Limit:</strong> {coupon.usageLimitPerUser} per user</p>
                    {coupon.expiryDate && <p><strong>Expires:</strong> {new Date(coupon.expiryDate).toLocaleDateString()}</p>}
                  </div>

                  <div className="flex gap-2 mt-2 pt-4 border-t">
                    <Button variant="outline" size="sm" className="flex-1" onClick={() => { setEditingCoupon(coupon); setDialogOpen(true); }}>
                      <Pencil className="h-4 w-4 mr-2" /> Edit
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => handleDelete(coupon.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            ))}
            {coupons.length === 0 && (
              <div className="col-span-full text-center p-12 text-muted-foreground bg-slate-50 rounded-xl border border-dashed">
                No coupons found. Create one to get started.
              </div>
            )}
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingCoupon.id ? 'Edit Coupon' : 'Create Coupon'}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Coupon Code</Label>
              <Input 
                value={editingCoupon.code || ''} 
                onChange={e => setEditingCoupon({...editingCoupon, code: e.target.value.toUpperCase()})}
                placeholder="e.g. WELCOME50"
                className="uppercase"
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Discount Type</Label>
                <select 
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                  value={editingCoupon.discountType}
                  onChange={e => setEditingCoupon({...editingCoupon, discountType: e.target.value as any})}
                >
                  <option value="percentage">Percentage</option>
                  <option value="flat">Flat Amount</option>
                </select>
              </div>
              <div className="grid gap-2">
                <Label>Discount Value</Label>
                <Input 
                  type="number"
                  value={editingCoupon.discountValue || ''} 
                  onChange={e => setEditingCoupon({...editingCoupon, discountValue: Number(e.target.value)})}
                  placeholder={editingCoupon.discountType === 'percentage' ? "e.g. 20" : "e.g. 100"}
                />
              </div>
            </div>

            {editingCoupon.discountType === 'percentage' && (
              <div className="grid gap-2">
                <Label>Max Discount Amount (₹)</Label>
                <Input 
                  type="number"
                  value={editingCoupon.maxDiscount || ''} 
                  onChange={e => setEditingCoupon({...editingCoupon, maxDiscount: Number(e.target.value)})}
                  placeholder="Leave empty for no limit"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label>Min Order Value (₹)</Label>
                <Input 
                  type="number"
                  value={editingCoupon.minOrderValue || ''} 
                  onChange={e => setEditingCoupon({...editingCoupon, minOrderValue: Number(e.target.value)})}
                />
              </div>
              <div className="grid gap-2">
                <Label>Usage Limit Per User</Label>
                <Input 
                  type="number"
                  value={editingCoupon.usageLimitPerUser || ''} 
                  onChange={e => setEditingCoupon({...editingCoupon, usageLimitPerUser: Number(e.target.value)})}
                />
              </div>
            </div>

            <div className="grid gap-2">
              <Label>Expiry Date (Optional)</Label>
              <Input 
                type="date"
                value={editingCoupon.expiryDate ? editingCoupon.expiryDate.split('T')[0] : ''} 
                onChange={e => setEditingCoupon({...editingCoupon, expiryDate: e.target.value})}
              />
            </div>

            <div className="grid gap-2">
              <Label>Applicable Category (Optional)</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                value={editingCoupon.applicableCategories?.[0] || ""}
                onChange={e => {
                  const val = e.target.value;
                  setEditingCoupon({...editingCoupon, applicableCategories: val ? [val] : []});
                }}
              >
                <option value="">All Categories</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">Select a category to restrict this coupon's usage.</p>
            </div>

            <div className="grid gap-2">
              <Label>Applicable Service (Optional)</Label>
              <select 
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background"
                value={editingCoupon.applicableSubcategories?.[0] || ""}
                onChange={e => {
                  const val = e.target.value;
                  setEditingCoupon({...editingCoupon, applicableSubcategories: val ? [val] : []});
                }}
              >
                <option value="">All Services</option>
                {services
                  .filter(s => !editingCoupon.applicableCategories?.[0] || s.categoryId === editingCoupon.applicableCategories[0])
                  .map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">Select a specific service to restrict this coupon's usage.</p>
            </div>

            <div className="flex items-center justify-between pt-2">
              <Label>Active Status</Label>
              <Switch 
                checked={editingCoupon.isActive} 
                onCheckedChange={c => setEditingCoupon({...editingCoupon, isActive: c})}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save Coupon</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
