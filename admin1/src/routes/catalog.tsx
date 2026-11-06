// Categories & Services catalog management route.
import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { TableSkeleton, BrandSquares } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import {
  AlertTriangle, Armchair, ArrowUpDown, BedDouble, Bike, Box, Boxes, Briefcase, Bug, Building2,
  Camera, Car, ChefHat, ChevronDown, ChevronRight, Clock, Code, Cpu, Download, Droplet, Factory, Flame,
  FlaskConical, Gamepad2, Gem, GraduationCap, Grid, Hammer, Headphones, Heart, HeartPulse,
  HelpCircle, Home, IndianRupee, Laptop, LayoutGrid, Leaf, Loader2, Luggage, Package,
  PackageOpen, Paintbrush, PartyPopper, Pencil, Plus, Scale, Shield, Shirt, Smartphone, Sparkles,
  Sprout, Stethoscope, Sun, Trash2, Truck, Tv, Users, Utensils, WashingMachine, Wifi, Wind,
  Wrench, Zap,
} from "lucide-react";

// Explicit map of every category/service `icon` value actually stored in
// the database (see backend/prisma/mockDataCopy.ts's seed data) — this
// replaces `import * as Icons from "lucide-react"`, which pulled the
// entire icon library into this route's bundle just to look up a handful
// of names at runtime. An icon value with no entry here (e.g. the "Tools"
// placeholder used for brand-new, not-yet-configured services) falls back
// to HelpCircle exactly as it already did before this change.
const ICON_MAP: Record<string, any> = {
  AlertTriangle, Armchair, ArrowUpDown, BedDouble, Bike, Box, Boxes, Briefcase, Bug, Building2,
  Camera, Car, ChefHat, Clock, Code, Cpu, Droplet, Factory, Flame, FlaskConical, Gamepad2, Gem,
  GraduationCap, Grid, Hammer, Headphones, Heart, HeartPulse, HelpCircle, Home, Laptop,
  LayoutGrid, Leaf, Luggage, Package, PackageOpen, Paintbrush, PartyPopper, Scale, Shield, Shirt,
  Smartphone, Sparkles, Sprout, Stethoscope, Sun, Trash2, Truck, Tv, Users, Utensils,
  WashingMachine, Wifi, Wind, Wrench, Zap,
};
import { toast } from "sonner";
import { api, downloadImage } from "@/lib/api";
import { SERVICE_IMAGES } from "@/lib/serviceImages";

// A card rating as admin typed it: 0.1 to 5, or nothing.
const ratingOrNull = (v: any): number | null => {
  const n = Number(v);
  return v === "" || v === null || v === undefined || !Number.isFinite(n) || n <= 0 ? null : Math.min(5, Math.round(n * 10) / 10);
};

export const Route = createFileRoute("/catalog")({
  head: () => ({ meta: [{ title: "Catalog — needs2u Admin" }, { name: "description", content: "Categories, services, pricing and availability." }] }),
  component: Catalog,
});

type Category = { 
  id: string; 
  title: string; 
  subtitle: string;
  icon: string;
  image: string;
  active: boolean; 
};

type Service = { 
  id: string; 
  categoryId: string; 
  name: string; 
  description: string;
  icon: string;
  imageKey: string;
  price: number;
  discount?: number;
  discountType?: "percent" | "flat";
  strikeoutPrice?: number | null;
  // Shown on the service's card in the app: e.g. 4.2 and "10k".
  displayRating?: number | null;
  displayReviews?: string | null;
  estimatedTime: string;
  gstRate?: number;
  gstType?: "percent" | "flat";
  convenienceRate?: number;
  convenienceType?: "percent" | "flat";
  insuranceFee?: number;
  insuranceType?: "percent" | "flat";
  platformFee?: number;
  platformFeeType?: "percent" | "flat";
  visitationFee?: number;
  chargesType?: "Inclusive" | "Exclusive";
  // Advance payment: when on, Cash on Delivery bookings pay advanceAmount
  // online while booking and the rest after the service. Off by default.
  advanceRequired?: boolean;
  advanceAmount?: number | string;
  freeVisitsPerUser?: number;
  // Edit-form only: these hold the input's text while it is being typed
  // (so they can be ""), and are converted to numbers on save.
  deliveryBasePrice?: number | string;
  deliveryBaseKm?: number | string;
  deliveryPerKmRate?: number | string;
  serviceRequestType?: "Direct Worker" | "Our Team";
  serviceCode?: string | null;
  active: boolean;
  cities: string[];
  isTrending: boolean;
  isRecommended: boolean;
  whatsIncluded?: string[];
  whatsNotIncluded?: string[];
  whyChooseUs?: string[];
  trustSafety?: string[];
  whatsIncludedStr?: string;
  whatsNotIncludedStr?: string;
  whyChooseUsStr?: string;
  trustSafetyStr?: string;
};

const FOUR_CATEGORIES = [
  'house-workers',
  'skilled-professionals',
  'daily-workers',
  'apartment-community'
];

function Catalog() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);

  const [deliveryDistanceSettings, setDeliveryDistanceSettings] = useState({
    baseKm: 2,
    bikeBase: 40,
    bikePerKm: 12,
    autoBase: 90,
    autoPerKm: 22,
    trolleyBase: 250,
    trolleyPerKm: 40,
    truckBase: 500,
    truckPerKm: 70,
  });

  const getDeliveryPricingForService = (serviceName: string) => {
    const nameLower = (serviceName || '').toLowerCase();
    if (nameLower.includes('bike')) {
      return { basePrice: deliveryDistanceSettings.bikeBase, perKm: deliveryDistanceSettings.bikePerKm, baseKm: deliveryDistanceSettings.baseKm, keyPrefix: 'BIKE' };
    } else if (nameLower.includes('auto')) {
      return { basePrice: deliveryDistanceSettings.autoBase, perKm: deliveryDistanceSettings.autoPerKm, baseKm: deliveryDistanceSettings.baseKm, keyPrefix: 'AUTO' };
    } else if (nameLower.includes('truck') || nameLower.includes('heavy') || nameLower.includes('eicher')) {
      return { basePrice: deliveryDistanceSettings.truckBase, perKm: deliveryDistanceSettings.truckPerKm, baseKm: deliveryDistanceSettings.baseKm, keyPrefix: 'TRUCK' };
    }
    return { basePrice: deliveryDistanceSettings.trolleyBase, perKm: deliveryDistanceSettings.trolleyPerKm, baseKm: deliveryDistanceSettings.baseKm, keyPrefix: 'TROLLEY' };
  };

  const [expandedCat, setExpandedCat] = useState<string | null>(null);

  // Modals state
  const [catDialogOpen, setCatDialogOpen] = useState(false);
  const [srvDialogOpen, setSrvDialogOpen] = useState(false);

  // Sub-services (leaf-level items within a subcategory, e.g. "Gas Refilling" under "AC & Cooling Services")
  const [subServiceCounts, setSubServiceCounts] = useState<Record<string, number>>({});
  const [subServiceDialogOpen, setSubServiceDialogOpen] = useState(false);
  const [activeSubServiceParent, setActiveSubServiceParent] = useState<Service | null>(null);
  const [subServiceList, setSubServiceList] = useState<any[]>([]);
  const [subServiceListLoading, setSubServiceListLoading] = useState(false);
  const [subServiceFormOpen, setSubServiceFormOpen] = useState(false);
  const [editingSubService, setEditingSubService] = useState<any>({});
  const [subServiceUploading, setSubServiceUploading] = useState(false);
  // Service Options: the layer under a sub-service, for Skilled Professionals.
  // They use the sub-service form; this is the sub-service whose options are
  // open, and while it is set that form edits an option.
  const [activeOptionParentId, setActiveOptionParentId] = useState<string | null>(null);

  // Saving states
  const [savingCategory, setSavingCategory] = useState(false);
  const [savingService, setSavingService] = useState(false);
  const [savingSubService, setSavingSubService] = useState(false);

  // Track if any modal is open so background refreshes don't interrupt active editing or cause input focus jumps
  const isModalOpenRef = useRef(false);
  isModalOpenRef.current = catDialogOpen || srvDialogOpen || subServiceDialogOpen || subServiceFormOpen;

  const activeOptionParent = activeOptionParentId ? subServiceList.find((ss) => ss.id === activeOptionParentId) || null : null;
  // What a blank field in the form follows: the service for a sub-service, and
  // for an option its sub-service (or the service, where that is blank too).
  const formParent: any = activeOptionParent
    ? { ...activeSubServiceParent, ...Object.fromEntries(Object.entries(activeOptionParent).filter(([, value]) => value !== null && value !== undefined)) }
    : activeSubServiceParent;
  const formNoun = activeOptionParent ? "Service Option" : "Sub-Service";
  const formNounLower = activeOptionParent ? "option" : "sub-service";

  // `silent` skips the loading-spinner toggle for background refreshes
  // (interval/focus below) — otherwise the whole catalog would flicker to
  // a full loading state every 30s even while an admin is just browsing it.
  const loadData = async (silent = false) => {
    if (silent && isModalOpenRef.current) return;
    try {
      if (!silent) setLoading(true);
      const [cats, subs, settingsData] = await Promise.all([
        api.getCategories(),
        api.getAllSubcategories(),
        api.getSettings().catch(() => [])
      ]);

      if (Array.isArray(settingsData)) {
        const mapped: Record<string, string> = {};
        settingsData.forEach((s: any) => mapped[s.key] = s.value);
        setDeliveryDistanceSettings(prev => ({
          ...prev,
          baseKm: mapped.DELIVERY_BASE_KM ? Number(mapped.DELIVERY_BASE_KM) : prev.baseKm,
          bikeBase: mapped.DELIVERY_BIKE_BASE_PRICE ? Number(mapped.DELIVERY_BIKE_BASE_PRICE) : prev.bikeBase,
          bikePerKm: mapped.DELIVERY_BIKE_PER_KM ? Number(mapped.DELIVERY_BIKE_PER_KM) : prev.bikePerKm,
          autoBase: mapped.DELIVERY_AUTO_BASE_PRICE ? Number(mapped.DELIVERY_AUTO_BASE_PRICE) : prev.autoBase,
          autoPerKm: mapped.DELIVERY_AUTO_PER_KM ? Number(mapped.DELIVERY_AUTO_PER_KM) : prev.autoPerKm,
          trolleyBase: mapped.DELIVERY_TROLLEY_BASE_PRICE ? Number(mapped.DELIVERY_TROLLEY_BASE_PRICE) : prev.trolleyBase,
          trolleyPerKm: mapped.DELIVERY_TROLLEY_PER_KM ? Number(mapped.DELIVERY_TROLLEY_PER_KM) : prev.trolleyPerKm,
          truckBase: mapped.DELIVERY_TRUCK_BASE_PRICE ? Number(mapped.DELIVERY_TRUCK_BASE_PRICE) : prev.truckBase,
          truckPerKm: mapped.DELIVERY_TRUCK_PER_KM ? Number(mapped.DELIVERY_TRUCK_PER_KM) : prev.truckPerKm,
        }));
      }
      
      const MAIN_CATEGORY_IDS = [
        'house-workers',
        'skilled-professionals',
        'daily-workers',
        'apartment-community',
        'rentals',
        'delivery-logistics',
        'b2b'
      ];

      const primaryCats = cats.filter((c: any) => {
        const id = (c._id || c.id || '').toLowerCase();
        return MAIN_CATEGORY_IDS.includes(id) || !id.startsWith('b2b-');
      });

      setCategories(primaryCats.map((c: any) => ({ 
        id: c._id, 
        title: c.title || c.name || "", 
        subtitle: c.subtitle || "",
        icon: c.icon || "Home",
        image: c.image || "",
        active: c.active !== undefined ? c.active : true
      })));
      setServices(subs.map((s: any) => ({
        id: s._id,
        categoryId: s.categoryId,
        name: s.name || "",
        description: s.description || "",
        icon: s.icon || "Tools",
        imageKey: s.imageKey || "",
        price: s.price || 500,
        // These three were missing here, so the edit form opened with them
        // blank and saving any service reset its discount and strikeout price.
        discount: s.discount || 0,
        discountType: s.discountType || "percent",
        strikeoutPrice: s.strikeoutPrice ?? null,
        displayRating: s.displayRating ?? null,
        displayReviews: s.displayReviews ?? "",
        gstRate: s.gstRate !== undefined ? Number(s.gstRate) : 0,
        gstType: s.gstType || "percent",
        convenienceRate: s.convenienceRate !== undefined ? Number(s.convenienceRate) : 0,
        convenienceType: s.convenienceType || "percent",
        insuranceFee: s.insuranceFee || 0,
        insuranceType: s.insuranceType || "flat",
        platformFee: s.platformFee !== undefined ? Number(s.platformFee) : 0,
        platformFeeType: s.platformFeeType || "flat",
        visitationFee: s.visitationFee !== undefined ? Number(s.visitationFee) : 0,
        chargesType: s.chargesType || "Inclusive",
        advanceRequired: !!s.advanceRequired,
        advanceAmount: s.advanceAmount ? Number(s.advanceAmount) : 0,
        freeVisitsPerUser: s.freeVisitsPerUser || 0,
        estimatedTime: s.estimatedTime || "1 hr",
        active: s.active !== undefined ? s.active : true,
        isTrending: s.isTrending || false,
        isRecommended: s.isRecommended || false,
        serviceRequestType: s.serviceRequestType || "Direct Worker",
        serviceCode: s.serviceCode || null,
        cities: [],
        whatsIncluded: s.whatsIncluded || [],
        whatsNotIncluded: s.whatsNotIncluded || [],
        whyChooseUs: s.whyChooseUs || [],
        trustSafety: s.trustSafety || []
      })));
    } catch (error) {
      if (!silent) toast.error("Failed to load catalog from server");
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    // Was a one-shot fetch on mount only — a category/service added or
    // edited elsewhere never appeared here until a manual reload.
    loadData();
    const intervalId = setInterval(() => {
      if (!isModalOpenRef.current) loadData(true);
    }, 30_000);
    const onFocus = () => {
      if (!isModalOpenRef.current) loadData(true);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  useEffect(() => {
    if (!expandedCat) return;
    const catServices = services.filter(s => s.categoryId === expandedCat);
    let cancelled = false;
    Promise.all(catServices.map(s =>
      api.getSubServices(expandedCat, s.id).then((list: any[]) => [s.id, list.length] as const).catch(() => [s.id, 0] as const)
    )).then(entries => {
      if (cancelled) return;
      setSubServiceCounts(prev => ({ ...prev, ...Object.fromEntries(entries) }));
    });
    return () => { cancelled = true; };
  }, [expandedCat, services]);

  const openManageSubServices = async (srv: Service) => {
    setActiveSubServiceParent(srv);
    setSubServiceDialogOpen(true);
    setSubServiceListLoading(true);
    try {
      const list = await api.getSubServices(srv.categoryId, srv.id);
      setSubServiceList(list);
    } catch (e) {
      toast.error("Failed to load sub-services");
    } finally {
      setSubServiceListLoading(false);
    }
  };

  const refreshSubServiceList = async () => {
    if (!activeSubServiceParent) return;
    const list = await api.getSubServices(activeSubServiceParent.categoryId, activeSubServiceParent.id);
    setSubServiceList(list);
    setSubServiceCounts(prev => ({ ...prev, [activeSubServiceParent.id]: list.length }));
  };

  const openNewSubService = () => {
    setEditingSubService({
      name: "", description: "", imageUrl: "",
      price: "", discount: "", discountType: "percent",
      gstRate: "", gstType: "percent", convenienceRate: "", convenienceType: "percent",
      insuranceFee: "", insuranceType: "flat", platformFee: "", platformFeeType: "flat",
      visitationFee: "",
      chargesType: activeOptionParent ? (formParent?.chargesType || "Inclusive") : "Inclusive", estimatedTime: "", serviceCode: "", isTrending: false, isRecommended: false,
      serviceRequestType: "Direct Worker",
      advanceMode: "inherit", advanceAmount: "",
      whatsIncludedStr: "", whatsNotIncludedStr: "", whyChooseUsStr: "", trustSafetyStr: "",
    });
    setSubServiceFormOpen(true);
  };

  const openEditSubService = (ss: any) => {
    setEditingSubService({
      ...ss,
      price: ss.price ?? "", discount: ss.discount ?? "", discountType: ss.discountType || "percent",
      gstRate: ss.gstRate ?? "", gstType: ss.gstType || "percent",
      convenienceRate: ss.convenienceRate ?? "", convenienceType: ss.convenienceType || "percent",
      insuranceFee: ss.insuranceFee ?? "", insuranceType: ss.insuranceType || "flat",
      platformFee: ss.platformFee ?? "", platformFeeType: ss.platformFeeType || "flat",
      visitationFee: ss.visitationFee ?? "",
      chargesType: ss.chargesType || "Inclusive", estimatedTime: ss.estimatedTime || "",
      serviceCode: ss.serviceCode || "", isTrending: !!ss.isTrending, isRecommended: !!ss.isRecommended,
      serviceRequestType: ss.serviceRequestType || "Direct Worker",
      // Blank on the sub-service = do what the parent service does.
      advanceMode: ss.advanceRequired == null ? "inherit" : ss.advanceRequired ? "on" : "off",
      advanceAmount: ss.advanceAmount ?? "",
      whatsIncludedStr: (ss.whatsIncluded || []).join('\n'),
      whatsNotIncludedStr: (ss.whatsNotIncluded || []).join('\n'),
      whyChooseUsStr: (ss.whyChooseUs || []).join('\n'),
      trustSafetyStr: (ss.trustSafety || []).join('\n'),
    });
    setSubServiceFormOpen(true);
  };

  // Blank/empty on any of these means "inherit the parent service's value" —
  // only send a real value when the admin actually set one.
  const numOrNull = (v: any) => {
    if (v === "" || v === undefined || v === null) return null;
    const n = Number(v);
    return Number.isNaN(n) ? null : n;
  };

  // A percent/flat type only means something next to an amount. Saving one
  // beside a blank (inherited) amount made the apps read the parent's rate
  // with this sub-service's type — e.g. the parent's 10% as ₹10 flat.
  const typeOrNull = (amount: any, type: any) => (numOrNull(amount) === null ? null : (type || null));

  const numOrZero = (v: any) => {
    if (v === "" || v === undefined || v === null) return 0;
    const n = Number(v);
    return Number.isNaN(n) ? 0 : n;
  };

  const handleSaveSubService = async () => {
    if (!activeSubServiceParent) return;
    if (!editingSubService.name?.trim()) return toast.error("Name is required");
    // "Required" with a blank amount uses the parent service's amount.
    const advanceMode = editingSubService.advanceMode || "inherit";
    const ownAdvance = numOrNull(editingSubService.advanceAmount);
    if (advanceMode === "on" && (ownAdvance ?? Number(formParent?.advanceAmount || 0)) < 1) {
      return toast.error("Enter the advance amount (at least ₹1)");
    }
    setSavingSubService(true);
    try {
      const payload: any = {
        name: editingSubService.name.trim(),
        description: editingSubService.description || null,
        imageUrl: editingSubService.imageUrl || null,
        price: numOrNull(editingSubService.price),
        discount: numOrNull(editingSubService.discount),
        discountType: typeOrNull(editingSubService.discount, editingSubService.discountType),
        strikeoutPrice: numOrNull(editingSubService.strikeoutPrice),
        displayRating: ratingOrNull(editingSubService.displayRating),
        displayReviews: String(editingSubService.displayReviews || "").trim() || null,
        gstRate: numOrNull(editingSubService.gstRate),
        gstType: typeOrNull(editingSubService.gstRate, editingSubService.gstType),
        convenienceRate: numOrNull(editingSubService.convenienceRate),
        convenienceType: typeOrNull(editingSubService.convenienceRate, editingSubService.convenienceType),
        insuranceFee: numOrNull(editingSubService.insuranceFee),
        insuranceType: typeOrNull(editingSubService.insuranceFee, editingSubService.insuranceType),
        platformFee: numOrNull(editingSubService.platformFee),
        platformFeeType: typeOrNull(editingSubService.platformFee, editingSubService.platformFeeType),
        visitationFee: numOrNull(editingSubService.visitationFee),
        chargesType: editingSubService.chargesType || null,
        estimatedTime: editingSubService.estimatedTime || null,
        serviceCode: (editingSubService.serviceCode || "").trim() || null,
        isTrending: Boolean(editingSubService.isTrending),
        isRecommended: Boolean(editingSubService.isRecommended),
        serviceRequestType: editingSubService.serviceRequestType || "Direct Worker",
        advanceRequired: advanceMode === "inherit" ? null : advanceMode === "on",
        advanceAmount: advanceMode === "on" ? ownAdvance : null,
        whatsIncluded: (editingSubService.whatsIncludedStr || '').split('\n').map((s: string) => s.trim()).filter(Boolean),
        whatsNotIncluded: (editingSubService.whatsNotIncludedStr || '').split('\n').map((s: string) => s.trim()).filter(Boolean),
        whyChooseUs: (editingSubService.whyChooseUsStr || '').split('\n').map((s: string) => s.trim()).filter(Boolean),
        trustSafety: (editingSubService.trustSafetyStr || '').split('\n').map((s: string) => s.trim()).filter(Boolean),
      };
      if (activeOptionParent) {
        const { categoryId, id: serviceId } = activeSubServiceParent;
        // These stay with the sub-service.
        delete payload.isTrending;
        delete payload.isRecommended;
        delete payload.serviceRequestType;
        if (editingSubService.id) {
          await api.updateServiceOption(categoryId, serviceId, activeOptionParent.id, editingSubService.id, payload);
          toast.success("Service option updated");
        } else {
          await api.createServiceOption(categoryId, serviceId, activeOptionParent.id, { ...payload, sortOrder: (activeOptionParent.serviceOptions || []).length });
          toast.success("Service option added");
        }
      } else if (editingSubService.id) {
        await api.updateSubService(activeSubServiceParent.categoryId, activeSubServiceParent.id, editingSubService.id, payload);
        toast.success("Sub-service updated");
      } else {
        await api.createSubService(activeSubServiceParent.categoryId, activeSubServiceParent.id, { ...payload, sortOrder: subServiceList.length });
        toast.success("Sub-service added");
      }
      setSubServiceFormOpen(false);
      await refreshSubServiceList();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || `Error saving ${formNounLower}`);
    } finally {
      setSavingSubService(false);
    }
  };

  // What a sub-service's advance comes to, for its row in the list: its own
  // setting, or the service's when left blank. null = no advance.
  const subServiceAdvanceLabel = (ss: any, parent: any = activeSubServiceParent): string | null => {
    const parentAmount = parent?.advanceRequired ? Number(parent.advanceAmount) || 0 : 0;
    if (ss.advanceRequired == null) return parentAmount > 0 ? `Advance ₹${parentAmount} (from ${parent === activeSubServiceParent ? "service" : "sub-service"})` : null;
    if (!ss.advanceRequired) return parentAmount > 0 ? "No advance" : null;
    const amount = ss.advanceAmount != null ? Number(ss.advanceAmount) : Number(parent?.advanceAmount) || 0;
    return amount > 0 ? `Advance ₹${amount}` : null;
  };

  const handleDeleteServiceOption = async (id: string) => {
    if (!activeSubServiceParent || !activeOptionParent) return;
    if (!confirm("Delete this service option?")) return;
    try {
      await api.deleteServiceOption(activeSubServiceParent.categoryId, activeSubServiceParent.id, activeOptionParent.id, id);
      toast.success("Service option deleted");
      await refreshSubServiceList();
    } catch (e) {
      toast.error("Error deleting service option");
    }
  };

  const handleToggleServiceOption = async (id: string, active: boolean) => {
    if (!activeSubServiceParent || !activeOptionParent) return;
    try {
      await api.updateServiceOption(activeSubServiceParent.categoryId, activeSubServiceParent.id, activeOptionParent.id, id, { active });
      toast.success(active ? "Service option activated" : "Service option deactivated");
      await refreshSubServiceList();
    } catch (e) {
      toast.error("Failed to update service option status");
    }
  };

  const handleDeleteSubService = async (id: string) => {
    if (!activeSubServiceParent) return;
    const optionCount = subServiceList.find((ss) => ss.id === id)?.serviceOptions?.length || 0;
    if (!confirm(optionCount > 0 ? `Delete this sub-service and its ${optionCount} service option${optionCount > 1 ? "s" : ""}?` : "Delete this sub-service?")) return;
    try {
      await api.deleteSubService(activeSubServiceParent.categoryId, activeSubServiceParent.id, id);
      toast.success("Sub-service deleted");
      await refreshSubServiceList();
    } catch (e) {
      toast.error("Error deleting sub-service");
    }
  };

  const handleUploadSubServiceImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubServiceUploading(true);
    try {
      const { url } = await api.uploadImage(file);
      setEditingSubService((s: any) => ({ ...s, imageUrl: url }));
    } catch (err) {
      toast.error("Failed to upload image");
    } finally {
      setSubServiceUploading(false);
      e.target.value = '';
    }
  };

  // Form states
  const [editingCat, setEditingCat] = useState<Partial<Category>>({});
  const [editingSrv, setEditingSrv] = useState<Partial<Service>>({});
  
  // Category Actions
  const handleSaveCategory = async () => {
    if (!editingCat.title?.trim()) return toast.error("Title is required");
    setSavingCategory(true);
    try {
      const payload = {
        title: editingCat.title,
        subtitle: editingCat.subtitle || "",
        icon: editingCat.icon || "Home",
        image: editingCat.image || "",
        // The "Active Status" switch below used to mutate local state only
        // and was never actually included in this save payload.
        active: editingCat.active !== undefined ? editingCat.active : true
      };

      if (editingCat.id) {
        await api.updateCategory(editingCat.id, payload);
        toast.success("Category updated");
      } else {
        await api.createCategory(payload);
        toast.success("Category created");
      }
      setCatDialogOpen(false);
      loadData();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Error saving category");
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Delete category and all its services?")) return;
    try {
      await api.deleteCategory(id);
      toast.success("Category deleted");
      loadData();
    } catch (e) {
      toast.error("Error deleting category");
    }
  };

  // Service Actions
  const handleSaveService = async () => {
    if (!editingSrv.name?.trim()) return toast.error("Name is required");
    if (!editingSrv.categoryId) return toast.error("Category is required");
    if (editingSrv.advanceRequired && numOrZero(editingSrv.advanceAmount) < 1) {
      return toast.error("Enter the advance amount (at least ₹1), or turn the advance off");
    }
    setSavingService(true);
    try {
      const payload: any = {
        name: editingSrv.name, 
        description: editingSrv.description || "",
        icon: editingSrv.icon || "Tools",
        imageKey: editingSrv.imageKey || "",
        price: numOrZero(editingSrv.price),
        discount: numOrZero(editingSrv.discount),
        discountType: editingSrv.discountType || "percent",
        strikeoutPrice: numOrNull(editingSrv.strikeoutPrice),
        displayRating: ratingOrNull(editingSrv.displayRating),
        displayReviews: String(editingSrv.displayReviews || "").trim() || null,
        gstRate: numOrZero(editingSrv.gstRate),
        gstType: editingSrv.gstType || "percent",
        convenienceRate: numOrZero(editingSrv.convenienceRate),
        convenienceType: editingSrv.convenienceType || "percent",
        insuranceFee: numOrZero(editingSrv.insuranceFee),
        insuranceType: editingSrv.insuranceType || "flat",
        platformFee: numOrZero(editingSrv.platformFee),
        platformFeeType: editingSrv.platformFeeType || "flat",
        visitationFee: numOrZero(editingSrv.visitationFee),
        chargesType: editingSrv.chargesType || "Inclusive",
        // The amount is kept when the advance is turned off, so turning it
        // back on brings it back.
        advanceRequired: Boolean(editingSrv.advanceRequired),
        advanceAmount: numOrZero(editingSrv.advanceAmount),
        freeVisitsPerUser: numOrZero(editingSrv.freeVisitsPerUser),
        estimatedTime: editingSrv.estimatedTime || "1 hr",
        isTrending: Boolean(editingSrv.isTrending),
        isRecommended: Boolean(editingSrv.isRecommended),
        serviceRequestType: editingSrv.serviceRequestType || "Direct Worker",
        serviceCode: (editingSrv.serviceCode || "").trim() || null,
        active: editingSrv.active !== undefined ? Boolean(editingSrv.active) : true
      };

      if (isFourCategory(editingSrv.categoryId)) {
        payload.whatsIncluded = (editingSrv.whatsIncludedStr || '').split('\n').map(s => s.trim()).filter(Boolean);
        payload.whatsNotIncluded = (editingSrv.whatsNotIncludedStr || '').split('\n').map(s => s.trim()).filter(Boolean);
        payload.whyChooseUs = (editingSrv.whyChooseUsStr || '').split('\n').map(s => s.trim()).filter(Boolean);
        payload.trustSafety = (editingSrv.trustSafetyStr || '').split('\n').map(s => s.trim()).filter(Boolean);
      }

      const targetCat = categories.find(c => c.id === editingSrv.categoryId);
      const targetCatTitle = (targetCat?.title || '').toLowerCase();
      const targetCatId = (targetCat?.id || '').toLowerCase();
      const isTargetDelivery = targetCatTitle.includes('delivery') || targetCatId.includes('delivery');

      if (isTargetDelivery) {
        // Real vehicle names (customerapp/src/screens/DeliveryFlowScreen.tsx)
        // are "2 Wheeler", "3 Wheeler", "Mini Truck", "Truck",
        // "14ft Truck (Pro)", "20ft Container (Max)" — this substring match
        // never actually matched "2 Wheeler"/"3 Wheeler" (no "bike"/"auto"
        // in the name) and matched "Mini Truck" against the wrong (TRUCK)
        // key via its "truck" substring, so editing one vehicle's price
        // silently changed a different vehicle's real settings. Order
        // matters: "mini truck" must be checked before the generic "truck"
        // check, since it also contains that substring.
        const srvNameLower = (editingSrv.name || '').toLowerCase();
        let baseKey = 'DELIVERY_TROLLEY_BASE_PRICE';
        let perKmKey = 'DELIVERY_TROLLEY_PER_KM';

        if (srvNameLower.includes('2 wheeler') || srvNameLower.includes('bike')) {
          baseKey = 'DELIVERY_BIKE_BASE_PRICE';
          perKmKey = 'DELIVERY_BIKE_PER_KM';
        } else if (srvNameLower.includes('3 wheeler') || srvNameLower.includes('auto')) {
          baseKey = 'DELIVERY_AUTO_BASE_PRICE';
          perKmKey = 'DELIVERY_AUTO_PER_KM';
        } else if (srvNameLower.includes('mini truck')) {
          baseKey = 'DELIVERY_TROLLEY_BASE_PRICE';
          perKmKey = 'DELIVERY_TROLLEY_PER_KM';
        } else if (srvNameLower.includes('truck') || srvNameLower.includes('container') || srvNameLower.includes('heavy') || srvNameLower.includes('eicher')) {
          baseKey = 'DELIVERY_TRUCK_BASE_PRICE';
          perKmKey = 'DELIVERY_TRUCK_PER_KM';
        }

        const baseVal = editingSrv.deliveryBasePrice !== undefined && editingSrv.deliveryBasePrice !== "" 
          ? Number(editingSrv.deliveryBasePrice) 
          : (numOrZero(editingSrv.price) || 40);
        const perKmVal = editingSrv.deliveryPerKmRate !== undefined && editingSrv.deliveryPerKmRate !== "" 
          ? Number(editingSrv.deliveryPerKmRate) 
          : 12;
        const baseKmVal = editingSrv.deliveryBaseKm !== undefined && editingSrv.deliveryBaseKm !== "" 
          ? Number(editingSrv.deliveryBaseKm) 
          : 2;

        payload.price = baseVal;

        await api.updateSettings([
          { key: baseKey, value: baseVal.toString() },
          { key: perKmKey, value: perKmVal.toString() },
          { key: 'DELIVERY_BASE_KM', value: baseKmVal.toString() }
        ]).catch(() => {});
      }

      if (editingSrv.id) {
        await api.updateSubcategory(editingSrv.categoryId, editingSrv.id, payload);
        toast.success("Service updated");
      } else {
        await api.createSubcategory(editingSrv.categoryId, payload);
        toast.success("Service created");
      }
      setSrvDialogOpen(false);
      loadData();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Error saving service");
    } finally {
      setSavingService(false);
    }
  };

  const handleDeleteService = async (id: string, categoryId: string) => {
    if (!confirm("Delete this service?")) return;
    try {
      await api.deleteSubcategory(categoryId, id);
      toast.success("Service deleted");
      loadData();
    } catch (e) {
      toast.error("Error deleting service");
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>, isCategory: boolean) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const toastId = toast.loading("Uploading image...");
      const { url } = await api.uploadImage(file);
      if (isCategory) {
        setEditingCat(c => ({ ...c, image: url }));
      } else {
        setEditingSrv(s => ({ ...s, imageKey: url }));
      }
      toast.success("Image uploaded", { id: toastId });
    } catch (err) {
      toast.error("Failed to upload image");
    } finally {
      e.target.value = '';
    }
  };

  const openNewCategory = () => { setEditingCat({ title: "", subtitle: "", icon: "Home", image: "", active: true }); setCatDialogOpen(true); };
  const openEditCategory = (cat: Category, e: React.MouseEvent) => { e.stopPropagation(); setEditingCat(cat); setCatDialogOpen(true); };
  
  const openNewService = (categoryId?: string) => { 
    const catId = categoryId || categories[0]?.id;
    setEditingSrv({ 
      name: "", description: "", icon: "Tools", imageKey: "", 
      categoryId: catId, price: "" as any, discount: "" as any, discountType: "percent", 
      gstRate: "18" as any, gstType: "percent", convenienceRate: "10" as any, convenienceType: "percent",
      insuranceFee: "" as any, insuranceType: "flat", platformFee: "" as any, platformFeeType: "flat",
      visitationFee: "" as any,
      chargesType: "Inclusive", freeVisitsPerUser: "" as any, estimatedTime: "1 hr",
      advanceRequired: false, advanceAmount: "",
      cities: [], isTrending: false, isRecommended: false, serviceRequestType: "Direct Worker", serviceCode: "",
      whatsIncludedStr: "",
      whatsNotIncludedStr: "",
      whyChooseUsStr: "",
      trustSafetyStr: ""
    });
    setSrvDialogOpen(true);
  };

  const openEditService = (srv: Service) => {
    const pricing = getDeliveryPricingForService(srv.name);
    setEditingSrv({
      ...srv,
      price: srv.price ?? ("" as any),
      discount: srv.discount ?? ("" as any),
      strikeoutPrice: srv.strikeoutPrice ?? ("" as any),
      gstRate: srv.gstRate ?? ("" as any),
      convenienceRate: srv.convenienceRate ?? ("" as any),
      insuranceFee: srv.insuranceFee ?? ("" as any),
      platformFee: srv.platformFee ?? ("" as any),
      visitationFee: srv.visitationFee ?? ("" as any),
      freeVisitsPerUser: srv.freeVisitsPerUser ?? ("" as any),
      advanceAmount: srv.advanceAmount ? srv.advanceAmount : "",
      deliveryBasePrice: (pricing.basePrice ?? "") as any,
      deliveryPerKmRate: (pricing.perKm ?? "") as any,
      deliveryBaseKm: (pricing.baseKm ?? "") as any,
      whatsIncludedStr: (srv.whatsIncluded || []).join('\n'),
      whatsNotIncludedStr: (srv.whatsNotIncluded || []).join('\n'),
      whyChooseUsStr: (srv.whyChooseUs || []).join('\n'),
      trustSafetyStr: (srv.trustSafety || []).join('\n')
    });
    setSrvDialogOpen(true);
  };

  const activeCategory = categories.find(c => c.id === editingSrv.categoryId);
  const activeCategoryTitle = activeCategory?.title?.toLowerCase() || '';
  const activeCategoryId = activeCategory?.id?.toLowerCase() || '';
  const isB2BCategory = activeCategoryTitle.includes('b2b') || activeCategoryId.includes('b2b');
  const isRentalsCategory = activeCategoryTitle.includes('rental') || activeCategoryId.includes('rental');
  const isDeliveryCategory = activeCategoryTitle.includes('delivery') || activeCategoryId.includes('delivery');
  const isStandardService = !isB2BCategory && !isRentalsCategory && !isDeliveryCategory;

  // Whether a service in this category has the four detail sections
  // (What's Included, What's Not Included, Why Choose, Trust & Safety).
  // The customer app shows them on its service detail page, which every
  // category uses except B2B, Rentals and Delivery (those have their own
  // screens). This used to be limited to the four original categories by id
  // or by a word in the title, so a category added later had no boxes to
  // fill in, and renaming one could make its boxes disappear.
  const isFourCategory = (catId?: string) => {
    if (!catId) return false;
    const idLower = catId.toLowerCase();
    if (FOUR_CATEGORIES.includes(idLower)) return true;
    const cat = categories.find(c => c.id === catId);
    const titleLower = (cat?.title || '').toLowerCase();
    const isOtherFlow = ['b2b', 'rental', 'delivery'].some(word => idLower.includes(word) || titleLower.includes(word));
    return !isOtherFlow;
  };

  if (loading) return <AdminShell><div className="p-6"><TableSkeleton label="Loading catalog" /></div></AdminShell>;

  return (
    <AdminShell>
      <PageHeader
        title="Categories & Services"
        description="Manage the exact structure of categories and services including icons, images, and pricing used in the mobile app."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={openNewCategory}><Plus className="h-3.5 w-3.5 mr-1.5" /> New category</Button>
            <Button size="sm" onClick={() => openNewService()}><Plus className="h-3.5 w-3.5 mr-1.5" /> New service</Button>
          </div>
        }
      />
      <div className="p-6 space-y-4">
        {categories.map(cat => {
          const catServices = services.filter(s => s.categoryId === cat.id);
          const isExpanded = expandedCat === cat.id;
          const minPrice = Math.min(...catServices.map(s => s.price), 0);
          const maxPrice = Math.max(...catServices.map(s => s.price), 0);
          const priceBand = catServices.length > 0 ? `₹${minPrice} - ₹${maxPrice}` : "No services";
          const catTitle = cat.title.toLowerCase();
          const catId = (cat.id || '').toLowerCase();
          const isB2B = catTitle.includes('b2b') || catId.includes('b2b');
          const isRentals = catTitle.includes('rental') || catId.includes('rental');
          const isStandard = !isB2B && !isRentals;

          return (
            <div key={cat.id} className="rounded-lg border border-border bg-card overflow-hidden">
              <div 
                className="p-4 cursor-pointer hover:bg-muted/30 transition-colors flex items-center justify-between"
                onClick={() => setExpandedCat(isExpanded ? null : cat.id)}
              >
                <div className="flex items-center gap-3">
                  {isExpanded ? <ChevronDown className="h-5 w-5 text-muted-foreground" /> : <ChevronRight className="h-5 w-5 text-muted-foreground" />}
                  {cat.image ? (
                    <img src={cat.image} alt="" className="w-10 h-10 object-cover rounded-md bg-muted" />
                  ) : (
                    <div className="w-10 h-10 rounded-md bg-muted flex items-center justify-center text-xs text-muted-foreground">
                      {(() => {
                        const Icon = ICON_MAP[cat.icon] || HelpCircle;
                        return <Icon className="w-5 h-5" />;
                      })()}
                    </div>
                  )}
                  <div>
                    <div className="text-sm font-semibold flex items-center gap-2">
                      {cat.title}
                      <StatusBadge value={cat.active ? "Active" : "Inactive"} />
                    </div>
                    <div className="text-xs text-muted-foreground">{cat.subtitle}</div>
                    <div className="mt-1 flex items-center gap-4 text-[11px] text-muted-foreground">
                      <span>{isB2B ? "Subcategories" : isRentals ? "Types" : "Services"}: <span className="font-medium text-foreground num">{catServices.length}</span></span>
                      {isStandard && <span>Price band: <span className="font-medium text-foreground num">{priceBand}</span></span>}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={(e) => openEditCategory(cat, e)}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="sm" onClick={(e) => handleDeleteCategory(cat.id, e)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                </div>
              </div>

              {isExpanded && (
                <div className="border-t border-border bg-muted/10 p-4">
                  <div className="flex justify-between items-center mb-3">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Services</h4>
                    <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => openNewService(cat.id)}>
                      <Plus className="h-3 w-3 mr-1" /> Add
                    </Button>
                  </div>
                  
                  {catServices.length === 0 ? (
                    <div className="text-center py-6 text-sm text-muted-foreground">No services in this category.</div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {catServices.map(srv => (
                        <div key={srv.id} className="rounded-md border border-border bg-background p-3">
                          <div className="flex items-start gap-3">
                            <div className="w-8 h-8 rounded bg-muted/50 flex items-center justify-center text-muted-foreground truncate overflow-hidden" title={srv.imageKey}>
                              {srv.imageKey?.startsWith('http') ? (
                                <img src={srv.imageKey} alt={srv.name} className="w-full h-full object-cover" />
                              ) : SERVICE_IMAGES[srv.imageKey] ? (
                                <img src={SERVICE_IMAGES[srv.imageKey]} alt={srv.name} className="w-full h-full object-cover" />
                              ) : (() => {
                                const Icon = ICON_MAP[srv.icon] || HelpCircle;
                                return <Icon className="w-4 h-4" />;
                              })()}
                            </div>
                            <div className="flex-1">
                              <div className="font-medium text-sm flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                  {srv.name}
                                  {srv.isTrending && (
                                    <span className="inline-flex items-center text-[9px] bg-orange-100 text-orange-700 font-medium px-1.5 py-0.5 rounded-sm">
                                      🔥 Trending
                                    </span>
                                  )}
                                  {srv.isRecommended && (
                                    <span className="inline-flex items-center text-[9px] bg-info/10 text-info font-medium px-1.5 py-0.5 rounded-sm">
                                      ⭐ Recommended
                                    </span>
                                  )}
                                  {srv.advanceRequired && Number(srv.advanceAmount) > 0 && (
                                    <span className="inline-flex items-center text-[9px] bg-emerald-100 text-emerald-700 font-medium px-1.5 py-0.5 rounded-sm">
                                      Advance ₹{srv.advanceAmount}
                                    </span>
                                  )}
                                </div>
                                <Switch checked={srv.active} onCheckedChange={(v) => {
                                  // Was local-state-only — toggling this
                                  // never actually saved anything, so it
                                  // reverted on the next page load.
                                  setServices(s => s.map(x => x.id === srv.id ? { ...x, active: v } : x));
                                  api.updateSubcategory(srv.categoryId, srv.id, { active: v })
                                    .then(() => toast.success(v ? "Service activated" : "Service deactivated"))
                                    .catch(() => {
                                      setServices(s => s.map(x => x.id === srv.id ? { ...x, active: !v } : x));
                                      toast.error("Failed to update service status");
                                    });
                                }} />
                              </div>
                              <div className="text-[11px] text-muted-foreground line-clamp-1 mt-1" title={srv.description}>{srv.description}</div>
                              <div className="text-[10px] font-mono mt-0.5">
                                <span className={srv.serviceCode ? "text-foreground font-semibold" : "text-muted-foreground/70 italic"}>
                                  Code: {srv.serviceCode || "Not set — click Edit to add one"}
                                </span>
                              </div>
                              <div className="text-[10px] text-muted-foreground/70 font-mono mt-0.5" title={srv.id}>Service ID: {srv.id}</div>
                              {cat.title.toLowerCase().includes('delivery') || cat.id.toLowerCase().includes('delivery') ? (
                                (() => {
                                  const dPricing = getDeliveryPricingForService(srv.name);
                                  return (
                                    <div className="mt-2.5 rounded-lg border border-emerald-500/20 bg-emerald-50/60 p-2 space-y-1 text-[11px]">
                                      <div className="flex items-center justify-between">
                                        <span className="font-semibold text-slate-500">Pricing Model:</span>
                                        <span className="font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded text-[9.5px]">
                                          📍 Distance (KM)
                                        </span>
                                      </div>
                                      <div className="flex items-center justify-between text-slate-800 font-bold">
                                        <span>Base Fare:</span>
                                        <span className="text-emerald-700">₹{dPricing.basePrice} <span className="text-[9.5px] text-slate-500 font-normal">(First {dPricing.baseKm} km)</span></span>
                                      </div>
                                      <div className="flex items-center justify-between text-slate-800 font-bold">
                                        <span>Distance Rate:</span>
                                        <span className="text-emerald-700">₹{dPricing.perKm} / km</span>
                                      </div>
                                      <div className="text-[10px] text-slate-500 pt-0.5">
                                        Est. Time: {srv.estimatedTime || '15-20 mins'}
                                      </div>
                                    </div>
                                  );
                                })()
                              ) : isStandard ? (
                                <>
                                  <div className="mt-2 text-[11px] flex items-center gap-1.5 text-muted-foreground">
                                    <IndianRupee className="h-3 w-3" /> Base: ₹{srv.price}
                                    {!!srv.discount && (
                                      <span className="inline-flex items-center gap-1 text-[10px] bg-green-100 text-green-700 font-medium px-1.5 py-0.5 rounded-full">
                                        {srv.discountType === 'flat' ? `₹${srv.discount} OFF` : `${srv.discount}% OFF`}
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-1 text-[11px] flex items-center gap-1.5 text-muted-foreground">
                                    <span>Est. Time: {srv.estimatedTime}</span>
                                  </div>
                                </>
                              ) : null}
                              {isRentals && srv.freeVisitsPerUser !== undefined && srv.freeVisitsPerUser > 0 && (
                                <div className="mt-2 text-[11px] flex items-center gap-1.5 text-muted-foreground">
                                  <span>Free Visits/User: <span className="font-medium text-foreground">{srv.freeVisitsPerUser}</span></span>
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="mt-3 flex gap-2">
                            <button onClick={() => openEditService(srv)} className="rounded border border-input bg-muted/50 px-2 py-1 text-[10px] hover:bg-accent transition-colors flex-1 flex items-center justify-center gap-1"><Pencil className="h-3 w-3" /> Edit</button>
                            <button onClick={() => handleDeleteService(srv.id, srv.categoryId)} className="rounded border border-input bg-red-500/10 text-red-500 px-2 py-1 text-[10px] hover:bg-red-500/20 transition-colors"><Trash2 className="h-3 w-3" /></button>
                          </div>
                          <button
                            onClick={() => openManageSubServices(srv)}
                            className="mt-2 w-full rounded border border-dashed border-input bg-muted/20 px-2 py-1.5 text-[10px] hover:bg-accent transition-colors flex items-center justify-center gap-1 text-muted-foreground"
                          >
                            {subServiceCounts[srv.id] ?? "…"} sub-services · Manage
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Category Modal */}
      <Dialog open={catDialogOpen} onOpenChange={setCatDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCat.id ? "Edit Category" : "New Category"}</DialogTitle>
            <DialogDescription className="sr-only">Make changes to your category here. Click save when you're done.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Category Title</Label>
              <Input value={editingCat.title || ""} onChange={e => setEditingCat(c => ({...c, title: e.target.value}))} placeholder="e.g. Home Cleaning" />
            </div>
            <div className="space-y-1.5">
              <Label>Subtitle</Label>
              <Input value={editingCat.subtitle || ""} onChange={e => setEditingCat(c => ({...c, subtitle: e.target.value}))} placeholder="e.g. Maid, Cook, Babysitter & more" />
            </div>
            
            <div className="space-y-1.5">
              <Label>Category Image</Label>
              <div className="space-y-2">
                <Input type="file" accept="image/*" onChange={e => handleUploadImage(e, true)} />
              </div>
              {editingCat.image && (
                <div className="relative inline-block group mt-2">
                  <img src={editingCat.image} className="h-20 w-32 object-cover rounded-md border" alt="Preview" />
                  <button
                    type="button"
                    onClick={() => downloadImage(editingCat.image!, 'category-image.jpg')}
                    className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
                    title="Download"
                  >
                    <Download className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>            <div className="flex items-center justify-between pt-2">
              <Label>Active Status</Label>
              <Switch checked={editingCat.active} onCheckedChange={v => setEditingCat(c => ({...c, active: v}))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setCatDialogOpen(false)}>Cancel</Button>
            <Button disabled={savingCategory} onClick={handleSaveCategory}>
              {savingCategory ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                editingCat.id ? "Save Changes" : "Create Category"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Service Modal */}
      <Dialog open={srvDialogOpen} onOpenChange={setSrvDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSrv.id ? "Edit Service" : "New Service"}</DialogTitle>
            <DialogDescription className="sr-only">Make changes to your service here. Click save when you're done.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{isB2BCategory ? "B2B Subcategory" : isRentalsCategory ? "Rental Type" : "Service Name"}</Label>
                <Input value={editingSrv.name || ""} onChange={e => setEditingSrv(s => ({...s, name: e.target.value}))} placeholder={isB2BCategory ? "e.g. Pharmaceuticals" : isRentalsCategory ? "e.g. PG / Hostel" : "e.g. AC Repair"} />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <select className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.categoryId || ""} onChange={e => setEditingSrv(s => ({...s, categoryId: e.target.value}))}>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={editingSrv.description || ""} onChange={e => setEditingSrv(s => ({...s, description: e.target.value}))} placeholder="Short description" />
            </div>

            <div className="space-y-1.5">
              <Label>Service Code</Label>
              <Input
                className="font-mono"
                value={editingSrv.serviceCode || ""}
                onChange={e => setEditingSrv(s => ({...s, serviceCode: e.target.value}))}
                placeholder="e.g. electrician-fan-install"
              />
              <p className="text-[11px] text-muted-foreground">
                Your own reference for this service. Must be unique across all services; leave blank if not needed.
              </p>
            </div>

            {!isB2BCategory && !isRentalsCategory && (
              <div className="space-y-1.5">
                <Label>Service Request</Label>
                <select
                  className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                  value={editingSrv.serviceRequestType || "Direct Worker"}
                  onChange={e => setEditingSrv(s => ({...s, serviceRequestType: e.target.value as "Direct Worker" | "Our Team"}))}
                >
                  <option value="Direct Worker">Direct Worker</option>
                  <option value="Our Team">Our Team</option>
                </select>
                <p className="text-[11px] text-muted-foreground">
                  {editingSrv.serviceRequestType === "Our Team"
                    ? "New requests go to admin first (call the customer, then assign a worker)."
                    : "New requests broadcast directly to matching workers, as today."}
                </p>
              </div>
            )}

            {isDeliveryCategory && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-50/60 p-4 space-y-3">
                <div className="text-xs font-bold text-emerald-800 flex items-center justify-between">
                  <span>📍 Distance-Based Delivery Rates (KM Pricing)</span>
                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">Distance Rule</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Base Fare (₹)</Label>
                    <Input
                      type="number"
                      value={editingSrv.deliveryBasePrice ?? editingSrv.price ?? ""}
                      onChange={e => setEditingSrv(s => ({ ...s, deliveryBasePrice: e.target.value as any }))}
                      placeholder="e.g. 40"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Included Base Distance (KM)</Label>
                    <Input
                      type="number"
                      value={editingSrv.deliveryBaseKm ?? ""}
                      onChange={e => setEditingSrv(s => ({ ...s, deliveryBaseKm: e.target.value as any }))}
                      placeholder="e.g. 2"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Rate per KM (₹/km)</Label>
                    <Input
                      type="number"
                      value={editingSrv.deliveryPerKmRate ?? ""}
                      onChange={e => setEditingSrv(s => ({ ...s, deliveryPerKmRate: e.target.value as any }))}
                      placeholder="e.g. 12"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Est. Delivery SLA</Label>
                    <Input
                      value={editingSrv.estimatedTime || "15-20 mins"}
                      onChange={e => setEditingSrv(s => ({ ...s, estimatedTime: e.target.value }))}
                      placeholder="e.g. 15-20 mins"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">GST Tax Rate</Label>
                    <div className="flex gap-2">
                      <Input type="number" className="flex-1" value={editingSrv.gstRate ?? ""} onChange={e => setEditingSrv(s => ({...s, gstRate: e.target.value as any}))} placeholder="e.g. 18" />
                      <select className="w-20 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.gstType || "percent"} onChange={e => setEditingSrv(s => ({...s, gstType: e.target.value as "percent"|"flat"}))}>
                        <option value="percent">%</option>
                        <option value="flat">₹</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Convenience Fee Rate</Label>
                    <div className="flex gap-2">
                      <Input type="number" className="flex-1" value={editingSrv.convenienceRate ?? ""} onChange={e => setEditingSrv(s => ({...s, convenienceRate: e.target.value as any}))} placeholder="e.g. 10" />
                      <select className="w-20 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.convenienceType || "percent"} onChange={e => setEditingSrv(s => ({...s, convenienceType: e.target.value as "percent"|"flat"}))}>
                        <option value="percent">%</option>
                        <option value="flat">₹</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Platform Fee</Label>
                  <div className="flex gap-2">
                    <Input type="number" className="flex-1" value={editingSrv.platformFee ?? ""} onChange={e => setEditingSrv(s => ({...s, platformFee: e.target.value as any}))} placeholder="e.g. 0" />
                    <select className="w-20 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.platformFeeType || "flat"} onChange={e => setEditingSrv(s => ({...s, platformFeeType: e.target.value as "percent"|"flat"}))}>
                      <option value="flat">₹</option>
                      <option value="percent">%</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {isStandardService && (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Price (₹)</Label>
                    <Input type="number" value={editingSrv.price ?? ""} onChange={e => setEditingSrv(s => ({...s, price: e.target.value as any}))} placeholder="e.g. 500" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Estimated Time</Label>
                    <Input value={editingSrv.estimatedTime || ""} onChange={e => setEditingSrv(s => ({...s, estimatedTime: e.target.value}))} placeholder="e.g. 1 hr" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Discount</Label>
                    <Input type="number" value={editingSrv.discount ?? ""} onChange={e => setEditingSrv(s => ({...s, discount: e.target.value as any}))} placeholder="e.g. 10" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Discount Type</Label>
                    <select className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.discountType || "percent"} onChange={e => setEditingSrv(s => ({...s, discountType: e.target.value as "percent"|"flat"}))}>
                      <option value="percent">Percentage (%)</option>
                      <option value="flat">Flat Amount (₹)</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Strikeout Price (₹)</Label>
                  <Input type="number" value={editingSrv.strikeoutPrice ?? ""} onChange={e => setEditingSrv(s => ({...s, strikeoutPrice: e.target.value as any}))} placeholder="e.g. 999 — the crossed-out price shown in the app" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Rating (out of 5)</Label>
                    <Input type="number" min={0} max={5} step={0.1} value={editingSrv.displayRating ?? ""} onChange={e => setEditingSrv(s => ({ ...s, displayRating: e.target.value as any }))} placeholder="e.g. 4.2" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Reviews</Label>
                    <Input value={editingSrv.displayReviews ?? ""} onChange={e => setEditingSrv(s => ({ ...s, displayReviews: e.target.value }))} placeholder="e.g. 10k" />
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground -mt-2">Shown on the card in the app as "4.2 (10k reviews)". Leave Rating empty to show no rating.</p>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>GST Tax Rate</Label>
                    <div className="flex gap-2">
                      <Input type="number" className="flex-1" value={editingSrv.gstRate ?? ""} onChange={e => setEditingSrv(s => ({...s, gstRate: e.target.value as any}))} placeholder="e.g. 0" />
                      <select className="w-20 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.gstType || "percent"} onChange={e => setEditingSrv(s => ({...s, gstType: e.target.value as "percent"|"flat"}))}>
                        <option value="percent">%</option>
                        <option value="flat">₹</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Convenience Fee Rate</Label>
                    <div className="flex gap-2">
                      <Input type="number" className="flex-1" value={editingSrv.convenienceRate ?? ""} onChange={e => setEditingSrv(s => ({...s, convenienceRate: e.target.value as any}))} placeholder="e.g. 0" />
                      <select className="w-20 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.convenienceType || "percent"} onChange={e => setEditingSrv(s => ({...s, convenienceType: e.target.value as "percent"|"flat"}))}>
                        <option value="percent">%</option>
                        <option value="flat">₹</option>
                      </select>
                    </div>
                  </div>
                </div>
              </>
            )}

            {isRentalsCategory && (
              <div className="rounded-lg border border-sky-500/30 bg-sky-50/60 p-4 space-y-3">
                <div className="text-xs font-bold text-sky-800">🏠 Visit Booking Charges</div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>Price per Visit (₹)</Label>
                    <Input type="number" value={editingSrv.price ?? ""} onChange={e => setEditingSrv(s => ({...s, price: e.target.value as any}))} placeholder="e.g. 199" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Free Visits / User</Label>
                    <Input type="number" value={editingSrv.freeVisitsPerUser ?? ""} onChange={e => setEditingSrv(s => ({...s, freeVisitsPerUser: e.target.value as any}))} placeholder="e.g. 2" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label>GST Tax Rate</Label>
                    <div className="flex gap-2">
                      <Input type="number" className="flex-1" value={editingSrv.gstRate ?? ""} onChange={e => setEditingSrv(s => ({...s, gstRate: e.target.value as any}))} placeholder="e.g. 0" />
                      <select className="w-20 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.gstType || "percent"} onChange={e => setEditingSrv(s => ({...s, gstType: e.target.value as "percent"|"flat"}))}>
                        <option value="percent">%</option>
                        <option value="flat">₹</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Convenience Fee Rate</Label>
                    <div className="flex gap-2">
                      <Input type="number" className="flex-1" value={editingSrv.convenienceRate ?? ""} onChange={e => setEditingSrv(s => ({...s, convenienceRate: e.target.value as any}))} placeholder="e.g. 0" />
                      <select className="w-20 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.convenienceType || "percent"} onChange={e => setEditingSrv(s => ({...s, convenienceType: e.target.value as "percent"|"flat"}))}>
                        <option value="percent">%</option>
                        <option value="flat">₹</option>
                      </select>
                    </div>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Platform Fee</Label>
                  <div className="flex gap-2">
                    <Input type="number" className="flex-1" value={editingSrv.platformFee ?? ""} onChange={e => setEditingSrv(s => ({...s, platformFee: e.target.value as any}))} placeholder="e.g. 0" />
                    <select className="w-20 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.platformFeeType || "flat"} onChange={e => setEditingSrv(s => ({...s, platformFeeType: e.target.value as "percent"|"flat"}))}>
                      <option value="flat">₹</option>
                      <option value="percent">%</option>
                    </select>
                  </div>
                </div>
                <p className="text-[11px] text-sky-700/80">
                  Charged once a user has used up their free visits for this rental type. Reflects live in the customer app's Schedule Visit screen.
                </p>
              </div>
            )}

            {isStandardService && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 flex flex-col">
                  <Label>Insurance Fee</Label>
                  <div className="flex gap-2">
                    <Input type="number" className="flex-1" value={editingSrv.insuranceFee ?? ""} onChange={e => setEditingSrv(s => ({...s, insuranceFee: e.target.value as any}))} placeholder="e.g. 50" />
                    <select className="w-24 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.insuranceType || "flat"} onChange={e => setEditingSrv(s => ({...s, insuranceType: e.target.value as "percent"|"flat"}))}>
                      <option value="flat">₹ Flat</option>
                      <option value="percent">% Pcnt</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1.5 flex flex-col">
                  <Label>Platform Fee</Label>
                  <div className="flex gap-2">
                    <Input type="number" className="flex-1" value={editingSrv.platformFee ?? ""} onChange={e => setEditingSrv(s => ({...s, platformFee: e.target.value as any}))} placeholder="e.g. 0" />
                    <select className="w-24 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.platformFeeType || "flat"} onChange={e => setEditingSrv(s => ({...s, platformFeeType: e.target.value as "percent"|"flat"}))}>
                      <option value="flat">₹ Flat</option>
                      <option value="percent">% Pcnt</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {isStandardService && (
              <div className="space-y-1.5 flex flex-col">
                <Label>Visitation Charges (₹)</Label>
                <Input 
                  type="number" 
                  value={editingSrv.visitationFee ?? ""} 
                  onChange={e => setEditingSrv(s => ({...s, visitationFee: e.target.value as any}))} 
                  placeholder="e.g. 100" 
                />
                <p className="text-[11px] text-muted-foreground">
                  Standard visitation fee for this service. Sub-services inherit this unless overridden.
                </p>
              </div>
            )}

            {isStandardService && (
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Charges Type</Label>
                  <select className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSrv.chargesType || "Inclusive"} onChange={e => setEditingSrv(s => ({...s, chargesType: e.target.value as "Inclusive"|"Exclusive"}))}>
                    <option value="Inclusive">Inclusive (GST in price)</option>
                    <option value="Exclusive">Exclusive (GST added on top)</option>
                  </select>
                </div>
                <div className="space-y-1.5 flex flex-col justify-center">
                  <Label>Is Trending?</Label>
                  <div className="flex items-center gap-2 mt-2">
                    <Switch checked={!!editingSrv.isTrending} onCheckedChange={v => setEditingSrv(s => ({...s, isTrending: v}))} />
                    <span className="text-sm text-muted-foreground">Show in Trending section</span>
                  </div>
                </div>
                <div className="space-y-1.5 flex flex-col justify-center">
                  <Label>Is Recommended?</Label>
                  <div className="flex items-center gap-2 mt-2">
                    <Switch checked={!!editingSrv.isRecommended} onCheckedChange={v => setEditingSrv(s => ({...s, isRecommended: v}))} />
                    <span className="text-sm text-muted-foreground">Show in Recommended section</span>
                  </div>
                </div>
              </div>
            )}

            {!isB2BCategory && !isRentalsCategory && (
              <div className="rounded-lg border border-border p-4 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <Label>Advance Payment</Label>
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {editingSrv.advanceRequired
                        ? "Customers who choose Cash on Delivery pay this advance online when booking, and the rest in cash after the service. Paying online or by wallet already covers it."
                        : "Not required. Customers can book with Cash on Delivery and pay everything after the service."}
                    </p>
                  </div>
                  <Switch checked={!!editingSrv.advanceRequired} onCheckedChange={v => setEditingSrv(s => ({ ...s, advanceRequired: v }))} />
                </div>
                {editingSrv.advanceRequired && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Advance Amount (₹)</Label>
                    <Input type="number" min={1} value={editingSrv.advanceAmount ?? ""} onChange={e => setEditingSrv(s => ({ ...s, advanceAmount: e.target.value }))} placeholder="e.g. 200" />
                    <p className="text-[11px] text-muted-foreground">
                      Once per booking of this service, never more than the booking's total. Its sub-services do the same unless set on their own.
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5 mt-2">
              <Label>{isB2BCategory || isRentalsCategory ? "Icon / Image" : "Service Image"}</Label>
              <div className="space-y-2">
                <Input type="file" accept="image/*" onChange={e => handleUploadImage(e, false)} />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="relative group h-20 w-32 rounded-md border bg-muted/50 flex items-center justify-center overflow-hidden shrink-0">
                  {editingSrv.imageKey?.startsWith('http') ? (
                    <>
                      <img src={editingSrv.imageKey} className="h-full w-full object-cover" alt="Preview" />
                      <button
                        type="button"
                        onClick={() => downloadImage(editingSrv.imageKey!, 'service-image.jpg')}
                        className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
                        title="Download"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : editingSrv.imageKey && SERVICE_IMAGES[editingSrv.imageKey] ? (
                    <img src={SERVICE_IMAGES[editingSrv.imageKey]} className="h-full w-full object-cover" alt="Preview" />
                  ) : (() => {
                    const Icon = ICON_MAP[editingSrv.icon || "Tools"] || HelpCircle;
                    return <Icon className="h-6 w-6 text-muted-foreground" />;
                  })()}
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {editingSrv.imageKey?.startsWith('http')
                    ? "Uploaded image"
                    : editingSrv.imageKey && SERVICE_IMAGES[editingSrv.imageKey]
                      ? "Using bundled image — upload a file to replace it"
                      : "No image set — showing icon fallback"}
                </span>
              </div>
            </div>

            {isFourCategory(editingSrv.categoryId) && (
              <div className="space-y-4 border-t border-border pt-4 mt-4">
                <div className="space-y-1">
                  <h4 className="font-semibold text-sm text-foreground">Service Details Sections</h4>
                  <p className="text-xs text-muted-foreground">Shown on this service's detail page in the app, exactly as typed here. A section left blank is not shown. Sub-services use these unless they have their own.</p>
                </div>
                
                <div className="space-y-1.5">
                  <Label>What's Included (1 item per line)</Label>
                  <textarea
                    className="w-full min-h-[90px] p-2.5 rounded-md border border-input bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                    value={editingSrv.whatsIncludedStr || ''}
                    onChange={e => setEditingSrv(s => ({ ...s, whatsIncludedStr: e.target.value }))}
                    placeholder="Enter each included feature on a new line..."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>What's Not Included (1 item per line)</Label>
                  <textarea
                    className="w-full min-h-[90px] p-2.5 rounded-md border border-input bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                    value={editingSrv.whatsNotIncludedStr || ''}
                    onChange={e => setEditingSrv(s => ({ ...s, whatsNotIncludedStr: e.target.value }))}
                    placeholder="Enter each excluded feature on a new line..."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Why Choose Needs2U? (1 item per line)</Label>
                  <textarea
                    className="w-full min-h-[90px] p-2.5 rounded-md border border-input bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                    value={editingSrv.whyChooseUsStr || ''}
                    onChange={e => setEditingSrv(s => ({ ...s, whyChooseUsStr: e.target.value }))}
                    placeholder="Enter each reason on a new line..."
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Trust & Safety (1 item per line)</Label>
                  <textarea
                    className="w-full min-h-[90px] p-2.5 rounded-md border border-input bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                    value={editingSrv.trustSafetyStr || ''}
                    onChange={e => setEditingSrv(s => ({ ...s, trustSafetyStr: e.target.value }))}
                    placeholder="Enter each trust point on a new line..."
                  />
                </div>
              </div>
            )}

          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSrvDialogOpen(false)}>Cancel</Button>
            <Button disabled={savingService} onClick={handleSaveService}>
              {savingService ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Service"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manage Sub-Services Modal — list view */}
      <Dialog open={subServiceDialogOpen} onOpenChange={setSubServiceDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto max-w-xl">
          <DialogHeader>
            <DialogTitle>Sub-Services — {activeSubServiceParent?.name}</DialogTitle>
            <DialogDescription>
              Individual bookable items shown to customers under this service (e.g. "Gas Refilling" under "AC & Cooling Services"). Any field left blank inherits this service's value.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <Button size="sm" onClick={openNewSubService}><Plus className="h-3.5 w-3.5 mr-1.5" /> Add sub-service</Button>

            {subServiceListLoading ? (
              <BrandSquares label="Loading sub-services" className="py-6" />
            ) : subServiceList.length === 0 ? (
              <div className="text-center py-4 text-sm text-muted-foreground">No sub-services yet.</div>
            ) : (
              <div className="space-y-2">
                {subServiceList.map((ss) => (
                  <div key={ss.id} className="flex items-center gap-3 rounded-md border border-border p-2">
                    <div className="w-10 h-10 rounded bg-muted/50 flex items-center justify-center overflow-hidden shrink-0">
                      {ss.imageUrl ? <img src={ss.imageUrl} className="w-full h-full object-cover" alt={ss.name} /> : <Wrench className="w-4 h-4 text-muted-foreground" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{ss.name}</div>
                      <div className="text-[11px] text-muted-foreground">{ss.price != null ? `₹${ss.price}` : `Inherits ₹${activeSubServiceParent?.price}`}</div>
                      {(() => {
                        const label = subServiceAdvanceLabel(ss);
                        return label ? (
                          <span className="inline-flex items-center text-[9px] bg-emerald-100 text-emerald-700 font-medium px-1.5 py-0.5 rounded-sm mt-1">{label}</span>
                        ) : null;
                      })()}
                    </div>
                    {/* The customer app drops any sub-service with active=false, but
                        nothing here showed or could change that flag. */}
                    <Switch checked={ss.active !== false} onCheckedChange={(v) => {
                      if (!activeSubServiceParent) return;
                      setSubServiceList(list => list.map(x => x.id === ss.id ? { ...x, active: v } : x));
                      api.updateSubService(activeSubServiceParent.categoryId, activeSubServiceParent.id, ss.id, { active: v })
                        .then(() => toast.success(v ? "Sub-service activated" : "Sub-service deactivated"))
                        .catch(() => {
                          setSubServiceList(list => list.map(x => x.id === ss.id ? { ...x, active: !v } : x));
                          toast.error("Failed to update sub-service status");
                        });
                    }} />
                    {activeSubServiceParent?.categoryId === "skilled-professionals" && (
                      <button onClick={() => setActiveOptionParentId(ss.id)} className="rounded border border-input bg-muted/50 px-2 py-1 text-[10px] font-medium whitespace-nowrap hover:bg-accent transition-colors">
                        {ss.serviceOptions?.length || 0} {ss.serviceOptions?.length === 1 ? "option" : "options"}
                      </button>
                    )}
                    <button onClick={() => openEditSubService(ss)} aria-label={`Edit ${ss.name}`} className="rounded border border-input bg-muted/50 px-2 py-1 text-[10px] hover:bg-accent transition-colors"><Pencil className="h-3 w-3" /></button>
                    <button onClick={() => handleDeleteSubService(ss.id)} aria-label={`Delete ${ss.name}`} className="rounded border border-input bg-red-500/10 text-red-500 px-2 py-1 text-[10px] hover:bg-red-500/20 transition-colors"><Trash2 className="h-3 w-3" /></button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setSubServiceDialogOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Service Options of one sub-service — list view (the form below adds and edits them) */}
      <Dialog open={!!activeOptionParent} onOpenChange={(open) => { if (!open) setActiveOptionParentId(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto max-w-xl">
          <DialogHeader>
            <DialogTitle>Service Options — {activeOptionParent?.name}</DialogTitle>
            <DialogDescription>
              The choices a customer picks from under this sub-service (e.g. "Split AC" under "AC Installation"). Any field left blank follows this sub-service. With no options, customers book the sub-service itself.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <Button size="sm" onClick={openNewSubService}><Plus className="h-3.5 w-3.5 mr-1.5" /> Add option</Button>

            {(activeOptionParent?.serviceOptions || []).length === 0 ? (
              <div className="text-center py-4 text-sm text-muted-foreground">No options yet.</div>
            ) : (
              <div className="space-y-2">
                {(activeOptionParent?.serviceOptions || []).map((option: any) => (
                  <div key={option.id} className="flex items-center gap-3 rounded-md border border-border p-2">
                    <div className="w-10 h-10 rounded bg-muted/50 flex items-center justify-center overflow-hidden shrink-0">
                      {option.imageUrl ? <img src={option.imageUrl} className="w-full h-full object-cover" alt={option.name} /> : <Wrench className="w-4 h-4 text-muted-foreground" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{option.name}</div>
                      <div className="text-[11px] text-muted-foreground">{option.price != null ? `₹${option.price}` : `Follows ₹${formParent?.price}`}</div>
                      {(() => {
                        const label = subServiceAdvanceLabel(option, formParent);
                        return label ? (
                          <span className="inline-flex items-center text-[9px] bg-emerald-100 text-emerald-700 font-medium px-1.5 py-0.5 rounded-sm mt-1">{label}</span>
                        ) : null;
                      })()}
                    </div>
                    <Switch checked={option.active !== false} onCheckedChange={(v) => handleToggleServiceOption(option.id, v)} aria-label={`${option.name} active`} />
                    <button onClick={() => openEditSubService(option)} aria-label={`Edit ${option.name}`} className="rounded border border-input bg-muted/50 px-2 py-1 text-[10px] hover:bg-accent transition-colors"><Pencil className="h-3 w-3" /></button>
                    <button onClick={() => handleDeleteServiceOption(option.id)} aria-label={`Delete ${option.name}`} className="rounded border border-input bg-red-500/10 text-red-500 px-2 py-1 text-[10px] hover:bg-red-500/20 transition-colors"><Trash2 className="h-3 w-3" /></button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="ghost" onClick={() => setActiveOptionParentId(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add/Edit Sub-Service Modal — mirrors the main "Edit Service" form's fields */}
      <Dialog open={subServiceFormOpen} onOpenChange={setSubServiceFormOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingSubService.id ? `Edit ${formNoun}` : `New ${formNoun}`}</DialogTitle>
            <DialogDescription className="sr-only">Make changes here. Click save when you're done.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>{formNoun} Name</Label>
              <Input value={editingSubService.name || ""} onChange={e => setEditingSubService((s: any) => ({ ...s, name: e.target.value }))} placeholder={activeOptionParent ? "e.g. Split AC" : "e.g. Gas Refilling"} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={editingSubService.description || ""} onChange={e => setEditingSubService((s: any) => ({ ...s, description: e.target.value }))} placeholder="Short description" />
            </div>

            <div className="space-y-1.5">
              <Label>{formNoun} Code</Label>
              <Input className="font-mono" value={editingSubService.serviceCode || ""} onChange={e => setEditingSubService((s: any) => ({ ...s, serviceCode: e.target.value }))} placeholder="Your own reference" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Price (₹)</Label>
                <Input type="number" value={editingSubService.price ?? ""} onChange={e => setEditingSubService((s: any) => ({ ...s, price: e.target.value }))} placeholder={`Blank = inherit ₹${formParent?.price}`} />
              </div>
              <div className="space-y-1.5">
                <Label>Estimated Time</Label>
                <Input value={editingSubService.estimatedTime || ""} onChange={e => setEditingSubService((s: any) => ({ ...s, estimatedTime: e.target.value }))} placeholder={`Blank = inherit "${formParent?.estimatedTime}"`} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Discount</Label>
                <Input type="number" value={editingSubService.discount ?? ""} onChange={e => setEditingSubService((s: any) => ({ ...s, discount: e.target.value }))} placeholder="e.g. 10" />
              </div>
              <div className="space-y-1.5">
                <Label>Discount Type</Label>
                <select className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSubService.discountType || "percent"} onChange={e => setEditingSubService((s: any) => ({ ...s, discountType: e.target.value }))}>
                  <option value="percent">Percentage (%)</option>
                  <option value="flat">Flat Amount (₹)</option>
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Strikeout Price (₹)</Label>
              <Input type="number" value={editingSubService.strikeoutPrice ?? ""} onChange={e => setEditingSubService((s: any) => ({ ...s, strikeoutPrice: e.target.value }))} placeholder="e.g. 999 — the crossed-out price shown in the app; blank = inherit parent" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Rating (out of 5)</Label>
                <Input type="number" min={0} max={5} step={0.1} value={editingSubService.displayRating ?? ""} onChange={e => setEditingSubService((s: any) => ({ ...s, displayRating: e.target.value }))} placeholder="e.g. 4.2" />
              </div>
              <div className="space-y-1.5">
                <Label>Reviews</Label>
                <Input value={editingSubService.displayReviews ?? ""} onChange={e => setEditingSubService((s: any) => ({ ...s, displayReviews: e.target.value }))} placeholder="e.g. 10k" />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground -mt-2">Shown on the card in the app as "4.2 (10k reviews)". Leave Rating empty to show no rating.</p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>GST Tax Rate</Label>
                <div className="flex gap-2">
                  <Input type="number" className="flex-1" value={editingSubService.gstRate ?? ""} onChange={e => setEditingSubService((s: any) => ({ ...s, gstRate: e.target.value }))} placeholder={`Blank = inherit ${formParent?.gstRate ?? 0}`} />
                  <select className="w-20 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSubService.gstType || "percent"} onChange={e => setEditingSubService((s: any) => ({ ...s, gstType: e.target.value }))}>
                    <option value="percent">%</option>
                    <option value="flat">₹</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Convenience Fee Rate</Label>
                <div className="flex gap-2">
                  <Input type="number" className="flex-1" value={editingSubService.convenienceRate ?? ""} onChange={e => setEditingSubService((s: any) => ({ ...s, convenienceRate: e.target.value }))} placeholder={`Blank = inherit ${formParent?.convenienceRate ?? 0}`} />
                  <select className="w-20 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSubService.convenienceType || "percent"} onChange={e => setEditingSubService((s: any) => ({ ...s, convenienceType: e.target.value }))}>
                    <option value="percent">%</option>
                    <option value="flat">₹</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5 flex flex-col">
                <Label>Insurance Fee</Label>
                <div className="flex gap-2">
                  <Input type="number" className="flex-1" value={editingSubService.insuranceFee ?? ""} onChange={e => setEditingSubService((s: any) => ({ ...s, insuranceFee: e.target.value }))} placeholder="e.g. 50" />
                  <select className="w-24 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSubService.insuranceType || "flat"} onChange={e => setEditingSubService((s: any) => ({ ...s, insuranceType: e.target.value }))}>
                    <option value="flat">₹ Flat</option>
                    <option value="percent">% Pcnt</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5 flex flex-col">
                <Label>Platform Fee</Label>
                <div className="flex gap-2">
                  <Input type="number" className="flex-1" value={editingSubService.platformFee ?? ""} onChange={e => setEditingSubService((s: any) => ({ ...s, platformFee: e.target.value }))} placeholder={`Blank = inherit ${formParent?.platformFee ?? 0}`} />
                  <select className="w-24 h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSubService.platformFeeType || "flat"} onChange={e => setEditingSubService((s: any) => ({ ...s, platformFeeType: e.target.value }))}>
                    <option value="flat">₹ Flat</option>
                    <option value="percent">% Pcnt</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 flex flex-col">
              <Label>Visitation Charges (₹)</Label>
              <Input 
                type="number" 
                value={editingSubService.visitationFee ?? ""} 
                onChange={e => setEditingSubService((s: any) => ({ ...s, visitationFee: e.target.value }))} 
                placeholder={`Blank = inherit ₹${formParent?.visitationFee ?? 0}`} 
              />
              <p className="text-[11px] text-muted-foreground">
                Overrides the {activeOptionParent ? "sub-service's" : "parent service"} visitation fee when set. Blank inherits ₹{formParent?.visitationFee ?? 0}.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Charges Type</Label>
                <select className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm" value={editingSubService.chargesType || "Inclusive"} onChange={e => setEditingSubService((s: any) => ({ ...s, chargesType: e.target.value }))}>
                  <option value="Inclusive">Inclusive (GST in price)</option>
                  <option value="Exclusive">Exclusive (GST added on top)</option>
                </select>
              </div>
            </div>

            {!activeOptionParent && (
            <div className="space-y-1.5">
              <Label>Service Request</Label>
              <select
                className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                value={editingSubService.serviceRequestType || "Direct Worker"}
                onChange={e => setEditingSubService((s: any) => ({ ...s, serviceRequestType: e.target.value }))}
              >
                <option value="Direct Worker">Direct Worker</option>
                <option value="Our Team">Our Team</option>
              </select>
              <p className="text-[11px] text-muted-foreground">
                {editingSubService.serviceRequestType === "Our Team"
                  ? "New requests go to admin first (call the customer, then assign a worker)."
                  : "New requests broadcast directly to matching workers, as today."}
              </p>
            </div>
            )}

            <div className="rounded-lg border border-border p-4 space-y-3">
              <div>
                <Label>Advance Payment</Label>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Customers who choose Cash on Delivery for this {formNounLower} pay the advance online when booking, and the rest in cash after the service. Paying online or by wallet already covers it.
                </p>
              </div>
              <select
                className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                value={editingSubService.advanceMode || "inherit"}
                onChange={e => setEditingSubService((s: any) => ({ ...s, advanceMode: e.target.value }))}
              >
                <option value="inherit">
                  Same as {formParent?.name || "the service"} ({formParent?.advanceRequired && Number(formParent?.advanceAmount) > 0 ? `₹${formParent.advanceAmount}` : "not required"})
                </option>
                <option value="off">Not required for this {formNounLower}</option>
                <option value="on">Required for this {formNounLower}</option>
              </select>
              {editingSubService.advanceMode === "on" && (
                <div className="space-y-1.5">
                  <Label className="text-xs">Advance Amount (₹)</Label>
                  <Input
                    type="number"
                    min={1}
                    value={editingSubService.advanceAmount ?? ""}
                    onChange={e => setEditingSubService((s: any) => ({ ...s, advanceAmount: e.target.value }))}
                    placeholder={Number(formParent?.advanceAmount) > 0 ? `Blank = same as ${activeOptionParent ? "the sub-service" : "the service"} (₹${formParent?.advanceAmount})` : "e.g. 200"}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Once per booking of this {formNounLower}, never more than the booking's total. Booked together in the cart, each one's advance is added up.
                  </p>
                </div>
              )}
            </div>

            {!activeOptionParent && (
              <>
            <div className="space-y-1.5 flex flex-col justify-center">
              <Label>Is Trending?</Label>
              <div className="flex items-center gap-2 mt-1">
                <Switch checked={!!editingSubService.isTrending} onCheckedChange={v => setEditingSubService((s: any) => ({ ...s, isTrending: v }))} />
                <span className="text-sm text-muted-foreground">Show in Trending section</span>
              </div>
            </div>

            <div className="space-y-1.5 flex flex-col justify-center">
              <Label>Is Recommended?</Label>
              <div className="flex items-center gap-2 mt-1">
                <Switch checked={!!editingSubService.isRecommended} onCheckedChange={v => setEditingSubService((s: any) => ({ ...s, isRecommended: v }))} />
                <span className="text-sm text-muted-foreground">Show in Recommended section</span>
              </div>
            </div>
              </>
            )}

            <div className="space-y-1.5 mt-2">
              <Label>{formNoun} Image</Label>
              <div className="space-y-2">
                <Input type="file" accept="image/*" onChange={handleUploadSubServiceImage} disabled={subServiceUploading} />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="relative group h-20 w-32 rounded-md border bg-muted/50 flex items-center justify-center overflow-hidden shrink-0">
                  {editingSubService.imageUrl ? (
                    <>
                      <img src={editingSubService.imageUrl} className="h-full w-full object-cover" alt="Preview" />
                      <button
                        type="button"
                        onClick={() => downloadImage(editingSubService.imageUrl!, 'sub-service-image.jpg')}
                        className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80"
                        title="Download"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </>
                  ) : (
                    <Wrench className="h-6 w-6 text-muted-foreground" />
                  )}
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {editingSubService.imageUrl ? "Uploaded image" : `No image set — inherits "${formParent?.name}"'s image`}
                </span>
              </div>
            </div>

            <div className="space-y-4 border-t border-border pt-4 mt-4">
              <div className="space-y-1">
                <h4 className="font-semibold text-sm text-foreground">Service Details Sections</h4>
                <p className="text-xs text-muted-foreground">Shown on this {formNounLower}'s detail page in the app. A section left blank uses the {activeOptionParent ? "sub-service's" : "main service's"} text; if that is blank too, the section is not shown.</p>
              </div>

              <div className="space-y-1.5">
                <Label>What's Included (1 item per line)</Label>
                <textarea
                  className="w-full min-h-[90px] p-2.5 rounded-md border border-input bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                  value={editingSubService.whatsIncludedStr || ''}
                  onChange={e => setEditingSubService((s: any) => ({ ...s, whatsIncludedStr: e.target.value }))}
                  placeholder="Enter each included feature on a new line..."
                />
              </div>
              <div className="space-y-1.5">
                <Label>What's Not Included (1 item per line)</Label>
                <textarea
                  className="w-full min-h-[90px] p-2.5 rounded-md border border-input bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                  value={editingSubService.whatsNotIncludedStr || ''}
                  onChange={e => setEditingSubService((s: any) => ({ ...s, whatsNotIncludedStr: e.target.value }))}
                  placeholder="Enter each excluded feature on a new line..."
                />
              </div>
              <div className="space-y-1.5">
                <Label>Why Choose Needs2U? (1 item per line)</Label>
                <textarea
                  className="w-full min-h-[90px] p-2.5 rounded-md border border-input bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                  value={editingSubService.whyChooseUsStr || ''}
                  onChange={e => setEditingSubService((s: any) => ({ ...s, whyChooseUsStr: e.target.value }))}
                  placeholder="Enter each reason on a new line..."
                />
              </div>
              <div className="space-y-1.5">
                <Label>Trust & Safety (1 item per line)</Label>
                <textarea
                  className="w-full min-h-[90px] p-2.5 rounded-md border border-input bg-background text-sm font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                  value={editingSubService.trustSafetyStr || ''}
                  onChange={e => setEditingSubService((s: any) => ({ ...s, trustSafetyStr: e.target.value }))}
                  placeholder="Enter each trust point on a new line..."
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSubServiceFormOpen(false)}>Cancel</Button>
            <Button disabled={savingSubService} onClick={handleSaveSubService}>
              {savingSubService ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                `${editingSubService.id ? "Update" : "Add"} ${formNoun}`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
