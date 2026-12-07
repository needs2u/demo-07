import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { BrandSquares } from "@/components/admin/Loading";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { KpiCard } from "@/components/admin/KpiCard";
import { formatDateTime, timeValue } from "@/components/admin/Timestamps";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ShieldCheck, Download, Check, X, FileText, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, resolveImageUrl, downloadImage } from "@/lib/api";
import { exportAllDetails, exportFileName } from "@/lib/exportRows";
import { useAuth } from "@/lib/auth";
import { RequirePermission } from "@/components/admin/RequirePermission";
import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export const Route = createFileRoute("/workers")({
  head: () => ({ meta: [{ title: "Partners — needs2u Admin" }, { name: "description", content: "Onboarding, verification, performance and payouts for partners." }] }),
  component: WorkersPage,
});

// Worker document uploads can now be PDFs (see OnboardingScreen.tsx's
// "Attach PDF" option), not just photos — a PDF url rendered through an
// <img> tag fires onError (it's not a decodable image), which used to show
// a misleading "Missing File / (Re-upload)" placeholder for a document that
// actually uploaded fine, so PDFs get their own icon instead of going
// through ImageWithFallback at all.
const isPdfUrl = (url?: string) => !!url && /\.pdf(\?|$)/i.test(url);

const PdfDocBadge = ({ className }: { className: string }) => (
  <div className={`${className} flex flex-col items-center justify-center bg-rose-50 text-rose-500 gap-0.5`}>
    <FileText className="h-5 w-5" />
    <span className="text-[8px] font-semibold">PDF</span>
  </div>
);

const ImageWithFallback = ({ src, alt, className }: { src: string; alt: string; className: string }) => {
  const [error, setError] = React.useState(false);

  if (isPdfUrl(src)) {
    return <PdfDocBadge className={className} />;
  }

  if (error || !src) {
    return (
      <div className={`${className} flex flex-col items-center justify-center bg-slate-100 text-slate-400 text-[10px] text-center p-1 font-medium`}>
        <span>Missing File</span>
        <span className="text-[8px] text-slate-400 font-normal mt-0.5">(Re-upload)</span>
      </div>
    );
  }
  
  return (
    <img
      src={src}
      alt={alt}
      className={className}
      onError={() => setError(true)}
    />
  );
};

// One document slot in edit mode — current image (or a placeholder) plus a
// "Replace" file input that uploads immediately and fills the form field
// with the new URL. No crop step here (unlike catalog/property photos) —
// ID documents need to stay exactly as scanned, not square-cropped.
const DocumentEditField = ({ label, url, uploading, onUpload }: { label: string; url: string; uploading: boolean; onUpload: (file: File) => void }) => (
  <div className="flex flex-col items-center p-1 border rounded bg-white">
    <span className="text-[10px] text-slate-400 font-medium mb-1">{label}</span>
    {url ? (
      <div className="relative group">
        <ImageWithFallback src={resolveImageUrl(url)} alt={label} className="w-20 h-20 object-cover rounded border" />
        <button
          type="button"
          onClick={() => downloadImage(resolveImageUrl(url), `${label.toLowerCase().replace(/\s+/g, '-')}.${isPdfUrl(url) ? 'pdf' : 'jpg'}`)}
          className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
          title="Download"
        >
          <Download className="h-3 w-3" />
        </button>
      </div>
    ) : (
      <div className="w-20 h-20 flex items-center justify-center text-[9px] text-slate-400 bg-slate-100 rounded border">No image</div>
    )}
    <label className="mt-1 text-[10px] text-primary cursor-pointer hover:underline">
      {uploading ? 'Uploading...' : 'Replace'}
      <input
        type="file"
        accept="image/*,.pdf,application/pdf"
        className="hidden"
        disabled={uploading}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload(f); e.target.value = ''; }}
      />
    </label>
  </div>
);

// A read-only document thumbnail: click to view full-size in a new tab,
// hover to reveal a download button (fetches as a blob so it actually
// downloads instead of navigating, which cross-origin `<a download>` can't do).
const DocThumb = ({ label, alt, url, sizeClass = "w-20 h-20", bg = "bg-white" }: { label: string; alt: string; url: string; sizeClass?: string; bg?: string }) => (
  <div className={`flex flex-col items-center p-1 border rounded ${bg}`}>
    <span className="text-[10px] text-slate-400 font-medium mb-1">{label}</span>
    <div className="relative group">
      <a href={resolveImageUrl(url)} target="_blank" rel="noopener noreferrer">
        <ImageWithFallback src={resolveImageUrl(url)} alt={alt} className={`${sizeClass} object-cover rounded border hover:opacity-85`} />
      </a>
      <button
        onClick={(e) => { e.preventDefault(); downloadImage(resolveImageUrl(url), `${label.toLowerCase().replace(/\s+/g, '-')}.${isPdfUrl(url) ? 'pdf' : 'jpg'}`); }}
        className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
        title="Download"
      >
        <Download className="h-3 w-3" />
      </button>
    </div>
  </div>
);

// A date on one line and its time (plus an optional note) under it.
const DateTimeCell = ({ value, note }: { value: unknown; note?: string }) => {
  const text = formatDateTime(value);
  const cut = text.lastIndexOf(', ');
  if (cut < 0) return <span className="text-muted-foreground">{text}</span>;
  return (
    <div className="leading-tight whitespace-nowrap">
      <div>{text.slice(0, cut)}</div>
      <div className="text-[11px] text-muted-foreground">{text.slice(cut + 2)}{note ? ` (${note})` : ''}</div>
    </div>
  );
};

// When a partner's KYC was approved, to sort by (null when not verified).
const verifiedTime = (r: any) => (r.kyc?.status === 'Verified' ? timeValue(r.kyc.verifiedAt || r.kyc.updatedAt) : null);

function WorkersPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const { data: workers = [], isLoading } = useQuery({
    queryKey: ['workers'],
    queryFn: api.getWorkers,
    // New sign-ups and approvals show up without reloading the page.
    refetchInterval: 30_000,
  });

  const [queueOpen, setQueueOpen] = React.useState(false);
  const [selectedWorker, setSelectedWorker] = React.useState<any>(null);
  
  const pendingWorkers = workers.filter((w: any) => 
    (w.kyc && w.kyc.status === 'Pending') || 
    (w.bankInfo && w.bankInfo.status === 'Pending') ||
    (w.vehicles && w.vehicles.some((v: any) => v.status === 'Pending'))
  );

  const handleVehicleStatus = (id: string, vehicleId: string, status: string) => {
    let reason: string | undefined;
    if (status === 'Rejected') {
      const entered = window.prompt('Reason for rejecting vehicle documents (shown to the worker):');
      if (entered === null) return; // cancelled
      reason = entered.trim() || undefined;
    }
    toast.promise(
      api.updateWorkerVehicleStatus(id, vehicleId, status, reason).then(() => {
        queryClient.invalidateQueries({ queryKey: ['workers'] });
      }),
      {
        loading: `Marking vehicle as ${status}...`,
        success: `Vehicle marked as ${status}`,
        error: 'Failed to update vehicle status'
      }
    );
  };

  const handleKycStatus = (id: string, status: string) => {
    // The backend emails this reason to the worker on rejection (see
    // workers.ts's /kyc/status route) — nothing here ever collected one,
    // so that part of the rejection email was always empty.
    let reason: string | undefined;
    if (status === 'Rejected') {
      const entered = window.prompt('Reason for rejecting KYC (shown to the worker):');
      if (entered === null) return; // cancelled
      reason = entered.trim() || undefined;
    }
    toast.promise(
      api.updateWorkerKycStatus(id, status, reason).then(() => {
        queryClient.invalidateQueries({ queryKey: ['workers'] });
      }),
      {
        loading: `Marking KYC as ${status}...`,
        success: `KYC marked as ${status}`,
        error: 'Failed to update KYC status'
      }
    );
  };

  const handleBankStatus = (id: string, status: string) => {
    let reason: string | undefined;
    if (status === 'Rejected') {
      const entered = window.prompt('Reason for rejecting bank details (shown to the worker):');
      if (entered === null) return; // cancelled
      reason = entered.trim() || undefined;
    }
    toast.promise(
      api.updateWorkerBankStatus(id, status, reason).then(() => {
        queryClient.invalidateQueries({ queryKey: ['workers'] });
      }),
      {
        loading: `Marking Bank Info as ${status}...`,
        success: `Bank Info marked as ${status}`,
        error: 'Failed to update Bank status'
      }
    );
  };

  // Worker applications used to need 3 separate Approve clicks (KYC, Bank,
  // Vehicle) even though approving is a single reviewer decision on the
  // whole application — one combined button approves every section that's
  // currently Pending in one call. Rejecting stays per-section since it
  // needs a reason tied to the specific document that's wrong.
  const getPendingVehicle = (w: any) => w.vehicles?.find((v: any) => v.status === 'Pending');
  const hasPendingSections = (w: any) =>
    w.kyc?.status === 'Pending' || w.bankInfo?.status === 'Pending' || !!getPendingVehicle(w);

  const handleApproveApplication = (w: any) => {
    const tasks: Promise<any>[] = [];
    if (w.kyc?.status === 'Pending') tasks.push(api.updateWorkerKycStatus(w._id, 'Verified'));
    if (w.bankInfo?.status === 'Pending') tasks.push(api.updateWorkerBankStatus(w._id, 'Verified'));
    const pendingVehicle = getPendingVehicle(w);
    if (pendingVehicle) tasks.push(api.updateWorkerVehicleStatus(w._id, pendingVehicle.id, 'Approved'));
    if (tasks.length === 0) return;

    toast.promise(
      Promise.all(tasks).then(() => {
        queryClient.invalidateQueries({ queryKey: ['workers'] });
      }),
      {
        loading: 'Approving application...',
        success: 'Application approved',
        error: 'Failed to approve one or more sections'
      }
    );
  };

  // There was an "Approve Application" bulk action but no reject
  // counterpart at all — an admin who wanted to deny a whole application
  // outright had no single action for it, only the per-section Reject
  // buttons one at a time. Worker itself has no overall status field to
  // set (only isVerified plus each section's own status), so this mirrors
  // Approve Application's structure: one shared reason, applied to every
  // section that's currently Pending, using the same per-section reject
  // endpoints the individual Reject KYC/Bank/Vehicle buttons already call.
  const handleRejectApplication = (w: any) => {
    if (!hasPendingSections(w)) return;
    const reason = window.prompt('Reason for rejecting this application (shown to the worker for every rejected section):');
    if (reason === null) return; // cancelled
    if (!reason.trim()) {
      toast.error('A rejection reason is required.');
      return;
    }

    const tasks: Promise<any>[] = [];
    if (w.kyc?.status === 'Pending') tasks.push(api.updateWorkerKycStatus(w._id, 'Rejected', reason));
    if (w.bankInfo?.status === 'Pending') tasks.push(api.updateWorkerBankStatus(w._id, 'Rejected', reason));
    const pendingVehicle = getPendingVehicle(w);
    if (pendingVehicle) tasks.push(api.updateWorkerVehicleStatus(w._id, pendingVehicle.id, 'Rejected', reason));
    if (tasks.length === 0) return;

    toast.promise(
      Promise.all(tasks).then(() => {
        queryClient.invalidateQueries({ queryKey: ['workers'] });
      }),
      {
        loading: 'Rejecting application...',
        success: 'Application rejected',
        error: 'Failed to reject one or more sections'
      }
    );
  };

  // Immediate, permanent deletion — separate from the worker's own 30-day
  // soft-delete request flow (Account Deletions page). The backend refuses
  // (409, with a specific reason) rather than force-deleting when the
  // account still has bookings/transactions attached.
  const handleDeletePermanently = (w: any) => {
    if (!confirm(`Permanently delete ${w.name}'s partner account? This immediately erases their profile and cannot be undone. (Their data stays on file for 30 days only if they request deletion themselves and you use the Account Deletions page instead — this button skips straight to permanent deletion.)`)) return;
    api.deleteWorkerPermanently(w._id)
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ['workers'] });
        setSelectedWorker(null);
        toast.success('Partner account permanently deleted');
      })
      .catch((err: any) => {
        toast.error(err?.response?.data?.message || 'Failed to delete account');
      });
  };

  // Moved inside the component (was a module-level constant) so its
  // Actions column can close over hasPermission/handleDeletePermanently —
  // the Worker Directory list previously had no delete action at all, only
  // the detail dialog opened by clicking a row did.
  const cols: Column<any>[] = [
    // The first 8 characters are enough to tell partners apart; the full ID
    // shows on hover and goes into the export.
    { key: "partnerId", label: "Partner ID", mono: true,
      render: (r) => <span title={r._id}>{String(r._id || '').slice(0, 8)}</span> },
    { key: "name", label: "Name", sortValue: (r) => (r.name || '').toLowerCase(),
      render: (r) => (
        <div className="min-w-[120px]">
          <div className="font-medium">{r.name}</div>
          <div className="text-[11px] text-muted-foreground">{r.subcategories?.[0]?.name || 'No service yet'}</div>
        </div>
      ) },
    { key: "address", label: "Location", render: (r) => <span className="truncate block max-w-[140px]" title={r.address || ''}>{r.address || 'N/A'}</span> },
    { key: "rating", label: "Rating", mono: true, className: "text-right",
      render: (r) => <span className="num">★ {r.rating || 0}</span> },
    { key: "jobs", label: "Jobs", mono: true, className: "text-right", render: (r) => r.completedJobs || 0 },
    { key: "walletBalance", label: "Wallet", mono: true, className: "text-right",
      render: (r) => <span className="num">₹{Number(r.walletBalance || 0).toFixed(2)}</span> },
    { key: "onlineStatus", label: "Status",
      render: (r) => <StatusBadge value={r.onlineStatus ? "Online" : "Offline"} /> },
    // When the partner signed up, from their account record.
    { key: "createdAt", label: "Account created", sortValue: (r) => timeValue(r.createdAt),
      render: (r) => <DateTimeCell value={r.createdAt} /> },
    // When KYC was approved (first time). KYC approved before that time was
    // saved shows when the KYC was last changed, marked approx.
    { key: "verifiedAt", label: "Verified", sortValue: verifiedTime,
      render: (r) => {
        if (r.kyc?.status !== 'Verified') return <span className="text-muted-foreground whitespace-nowrap">Not verified</span>;
        if (r.kyc?.verifiedAt) return <DateTimeCell value={r.kyc.verifiedAt} />;
        return (
          <span title="Approved before the approval time was saved. This is when the KYC was last changed.">
            <DateTimeCell value={r.kyc?.updatedAt} note="approx." />
          </span>
        );
      } },
    { key: "verification", label: "KYC", status: true, render: (r) => r.kyc?.status || "Not Submitted" },
    { key: "bank", label: "Bank", status: true, render: (r) => r.bankInfo?.status || "Not Submitted" },
    ...(hasPermission('page.partners') ? [{
      key: "actions",
      label: "",
      className: "w-[48px]",
      render: (r: any) => (
        <button
          onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleDeletePermanently(r); }}
          className="h-7 w-7 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive"
          title="Delete permanently"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )
    }] : []),
  ];

  // Worker detail dialog was view + approve/reject only — admin had no way
  // to correct a typo or replace a bad document scan without the worker
  // redoing it themselves. These reuse the exact same POST /kyc, /bank,
  // /vehicles routes the worker's own app calls (requireSelfOrAdmin already
  // lets an admin token through), so a saved edit resets that section back
  // to Pending the same way a worker's own edit would — the new "Approve
  // Application" button immediately re-approves it if the admin is done.
  const [editingSection, setEditingSection] = React.useState<'kyc' | 'bank' | 'vehicle' | 'profile' | null>(null);
  const [kycForm, setKycForm] = React.useState<any>({});
  const [bankForm, setBankForm] = React.useState<any>({});
  const [vehicleForm, setVehicleForm] = React.useState<any>({});
  // Application details (name/email/phone/address/about/experience/dob/
  // gender/prefArea/languages) and registered services had no admin edit
  // path at all — view-only. languages/subcategoryIds are stored here as
  // arrays; the text inputs below join/split them as comma-separated text.
  const [profileForm, setProfileForm] = React.useState<any>({});
  const [availableSubcategories, setAvailableSubcategories] = React.useState<{ id: string; name: string; categoryId: string; categoryTitle: string }[]>([]);
  const [loadingSubcategories, setLoadingSubcategories] = React.useState(false);
  const [savingSection, setSavingSection] = React.useState(false);
  const [uploadingField, setUploadingField] = React.useState<string | null>(null);

  const startEditKyc = (w: any) => {
    setKycForm({
      aadhaarNumber: w.kyc?.aadhaarNumber || '', panNumber: w.kyc?.panNumber || '',
      aadhaarImage: w.kyc?.aadhaarImage || '', aadhaarBackImage: w.kyc?.aadhaarBackImage || '',
      panImage: w.kyc?.panImage || '',
      drivingLicense: w.kyc?.drivingLicense || '', drivingLicenseBackImage: w.kyc?.drivingLicenseBackImage || '',
    });
    setEditingSection('kyc');
  };
  const startEditBank = (w: any) => {
    setBankForm({
      accountHolderName: w.bankInfo?.accountHolderName || '', bankName: w.bankInfo?.bankName || '',
      accountNumber: w.bankInfo?.accountNumber || '', ifscCode: w.bankInfo?.ifscCode || '', upiId: w.bankInfo?.upiId || '',
    });
    setEditingSection('bank');
  };
  const startEditVehicle = (w: any) => {
    const v = w.vehicles?.[0] || {};
    setVehicleForm({
      type: v.type || '', model: v.model || '', plate: v.plate || '', capacity: v.capacity || '',
      rcImage: v.rcImage || '', rcBackImage: v.rcBackImage || '', vehicleImage: v.vehicleImage || '',
    });
    setEditingSection('vehicle');
  };
  const startEditProfile = async (w: any) => {
    setProfileForm({
      name: w.name || '', email: w.email || '', phone: w.phone || '',
      address: w.address || '', about: w.about || '',
      experienceYears: w.experienceYears ?? '', dob: w.dob || '', gender: w.gender || '',
      prefArea: w.prefArea || '',
      languages: Array.isArray(w.languages) ? w.languages.join(', ') : (w.languages || ''),
      subcategoryIds: (w.subcategories || []).map((s: any) => s.id || s._id),
    });
    setEditingSection('profile');
    if (availableSubcategories.length === 0) {
      setLoadingSubcategories(true);
      try {
        const [cats, subs] = await Promise.all([api.getCategories(), api.getAllSubcategories()]);
        // Same category exclusion the worker app's own onboarding uses for
        // Step 2 (OnboardingScreen.tsx) — b2b/rentals/apartment-community
        // aren't services a worker registers for, so they shouldn't be
        // offered here either.
        const catTitleById: Record<string, string> = {};
        (cats || []).forEach((c: any) => { catTitleById[c.id] = c.title || c.name; });
        const excluded = (id: string) => id === 'b2b' || id.startsWith('b2b-') || id === 'rentals' || id === 'apartment-community';
        const list = (subs || [])
          .filter((s: any) => !excluded(s.categoryId))
          .map((s: any) => ({ id: s.id || s._id, name: s.name, categoryId: s.categoryId, categoryTitle: catTitleById[s.categoryId] || s.categoryId }));
        setAvailableSubcategories(list);
      } catch (err) {
        toast.error('Failed to load services list');
      } finally {
        setLoadingSubcategories(false);
      }
    }
  };
  const cancelEdit = () => setEditingSection(null);

  const handleReplaceDocument = async (field: string, file: File, setForm: (fn: (prev: any) => any) => void) => {
    setUploadingField(field);
    try {
      const { url } = await api.uploadImage(file);
      setForm((prev: any) => ({ ...prev, [field]: url }));
    } catch (err) {
      toast.error('Failed to upload image');
    } finally {
      setUploadingField(null);
    }
  };

  const saveKyc = async (workerId: string) => {
    setSavingSection(true);
    try {
      await api.updateWorkerKyc(workerId, kycForm);
      await queryClient.invalidateQueries({ queryKey: ['workers'] });
      const fresh = (queryClient.getQueryData(['workers']) as any[] | undefined)?.find(w => w._id === workerId);
      if (fresh) setSelectedWorker(fresh);
      setEditingSection(null);
      toast.success('KYC details updated');
    } catch (err) {
      toast.error('Failed to save KYC details');
    } finally {
      setSavingSection(false);
    }
  };
  const saveBank = async (workerId: string) => {
    setSavingSection(true);
    try {
      await api.updateWorkerBank(workerId, bankForm);
      await queryClient.invalidateQueries({ queryKey: ['workers'] });
      const fresh = (queryClient.getQueryData(['workers']) as any[] | undefined)?.find(w => w._id === workerId);
      if (fresh) setSelectedWorker(fresh);
      setEditingSection(null);
      toast.success('Bank details updated');
    } catch (err) {
      toast.error('Failed to save bank details');
    } finally {
      setSavingSection(false);
    }
  };
  const saveVehicle = async (workerId: string) => {
    setSavingSection(true);
    try {
      await api.updateWorkerVehicle(workerId, vehicleForm);
      await queryClient.invalidateQueries({ queryKey: ['workers'] });
      const fresh = (queryClient.getQueryData(['workers']) as any[] | undefined)?.find(w => w._id === workerId);
      if (fresh) setSelectedWorker(fresh);
      setEditingSection(null);
      toast.success('Vehicle details updated');
    } catch (err) {
      toast.error('Failed to save vehicle details');
    } finally {
      setSavingSection(false);
    }
  };
  const saveProfile = async (workerId: string) => {
    setSavingSection(true);
    try {
      await api.updateWorker(workerId, {
        name: profileForm.name,
        email: profileForm.email,
        phone: profileForm.phone,
        address: profileForm.address,
        about: profileForm.about,
        experienceYears: profileForm.experienceYears === '' ? undefined : Number(profileForm.experienceYears),
        dob: profileForm.dob,
        gender: profileForm.gender,
        prefArea: profileForm.prefArea,
        languages: profileForm.languages.split(',').map((l: string) => l.trim()).filter(Boolean),
        subcategories: profileForm.subcategoryIds,
      });
      await queryClient.invalidateQueries({ queryKey: ['workers'] });
      const fresh = (queryClient.getQueryData(['workers']) as any[] | undefined)?.find(w => w._id === workerId);
      if (fresh) setSelectedWorker(fresh);
      setEditingSection(null);
      toast.success('Application details updated');
    } catch (err) {
      toast.error('Failed to save application details');
    } finally {
      setSavingSection(false);
    }
  };

  // Every detail of every partner loaded here: profile, services, KYC,
  // bank and vehicle details, ratings, as a real Excel file. Was a CSV of 6
  // fields.
  const onExport = () => {
    const count = exportAllDetails(exportFileName("partners"), "Partners", workers as any[], {
      first: [
        { key: "_id", label: "Partner ID" },
        { key: "name", label: "Name" },
        { key: "phone", label: "Phone" },
        { key: "email", label: "Email" },
        { key: "address", label: "Address" },
        { key: "kycStatus", label: "KYC status" },
        { key: "rating", label: "Rating" },
        { key: "completedJobs", label: "Jobs completed" },
        { key: "createdAt", label: "Joined" },
      ],
      // Internal duplicate of _id.
      skip: ["id"],
    });
    toast.success(`Exported ${count} partners with all their details`);
  };

  // Grouped category-wise (category → its subcategories), same structure
  // the worker app's own onboarding Step 2 uses, instead of one flat list —
  // makes it obvious which services belong to which category and lets an
  // admin select/deselect a whole category's services at once.
  const subcategoriesByCategory = React.useMemo(() => {
    const groups: { categoryId: string; categoryTitle: string; subs: typeof availableSubcategories }[] = [];
    const indexByCategory: Record<string, number> = {};
    availableSubcategories.forEach((s) => {
      if (!(s.categoryId in indexByCategory)) {
        indexByCategory[s.categoryId] = groups.length;
        groups.push({ categoryId: s.categoryId, categoryTitle: s.categoryTitle, subs: [] });
      }
      groups[indexByCategory[s.categoryId]].subs.push(s);
    });
    return groups;
  }, [availableSubcategories]);

  return (
    <RequirePermission permission="page.partners">
    <AdminShell>
      <Dialog open={!!selectedWorker} onOpenChange={(open) => !open && (setSelectedWorker(null), setEditingSection(null))}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          {selectedWorker && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  {selectedWorker.avatar && selectedWorker.avatar.length > 5 ? (
                    <ImageWithFallback src={resolveImageUrl(selectedWorker.avatar)} alt="Selfie" className="w-12 h-12 rounded-full object-cover border-2 border-primary" />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-slate-200 flex items-center justify-center font-bold text-slate-700">
                      {selectedWorker.name.charAt(0)}
                    </div>
                  )}
                  <div className="flex-1">
                    <DialogTitle className="text-lg">{selectedWorker.name}</DialogTitle>
                    <DialogDescription className="font-mono text-xs">{selectedWorker.phone}</DialogDescription>
                  </div>
                  {hasPermission('page.partners') && (
                    <button
                      onClick={() => handleDeletePermanently(selectedWorker)}
                      className="h-8 w-8 rounded hover:bg-destructive/10 inline-flex items-center justify-center text-muted-foreground hover:text-destructive mr-4"
                      title="Delete permanently"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </DialogHeader>

              {hasPendingSections(selectedWorker) && hasPermission('page.partners') && (
                <div className="flex justify-end gap-2 mt-2">
                  <button
                    onClick={() => handleRejectApplication(selectedWorker)}
                    className="bg-rose-100 hover:bg-rose-200 text-rose-700 px-4 py-2 rounded text-sm font-medium flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" /> Reject Application
                  </button>
                  <button
                    onClick={() => { handleApproveApplication(selectedWorker); setSelectedWorker(null); }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded text-sm font-medium flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4" /> Approve Application
                  </button>
                </div>
              )}

              <div className="space-y-6 mt-4">
                {/* 1. General Profile Info */}
                <div className="border rounded-lg p-4 bg-slate-50 space-y-3">
                  <div className="flex justify-between items-center border-b pb-1">
                    <h4 className="font-semibold text-slate-900 text-sm">Personal & Profile Details</h4>
                    {editingSection !== 'profile' && hasPermission('page.partners') && (
                      <button onClick={() => startEditProfile(selectedWorker)} className="text-[11px] text-primary hover:underline font-medium">
                        Edit
                      </button>
                    )}
                  </div>

                  {editingSection === 'profile' ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Name</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={profileForm.name} onChange={e => setProfileForm((p: any) => ({...p, name: e.target.value}))} /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Email</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={profileForm.email} onChange={e => setProfileForm((p: any) => ({...p, email: e.target.value}))} /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Phone</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={profileForm.phone} onChange={e => setProfileForm((p: any) => ({...p, phone: e.target.value}))} /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">DOB</label><input type="date" className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={profileForm.dob} onChange={e => setProfileForm((p: any) => ({...p, dob: e.target.value}))} /></div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-slate-600">Gender</label>
                          <select className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={profileForm.gender} onChange={e => setProfileForm((p: any) => ({...p, gender: e.target.value}))}>
                            <option value="">N/A</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Experience (Years)</label><input type="number" min="0" className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={profileForm.experienceYears} onChange={e => setProfileForm((p: any) => ({...p, experienceYears: e.target.value}))} /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Preferred Area</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={profileForm.prefArea} onChange={e => setProfileForm((p: any) => ({...p, prefArea: e.target.value}))} /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Languages (comma separated)</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={profileForm.languages} onChange={e => setProfileForm((p: any) => ({...p, languages: e.target.value}))} /></div>
                      </div>
                      <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Address</label><textarea className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" rows={2} value={profileForm.address} onChange={e => setProfileForm((p: any) => ({...p, address: e.target.value}))} /></div>
                      <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">About</label><textarea className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" rows={2} value={profileForm.about} onChange={e => setProfileForm((p: any) => ({...p, about: e.target.value}))} /></div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-medium text-slate-600">Registered Services</label>
                        {loadingSubcategories ? (
                          <BrandSquares label="Loading services" className="justify-start py-2" />
                        ) : (
                          <div className="max-h-64 overflow-y-auto border rounded bg-white p-2 space-y-3">
                            {subcategoriesByCategory.map((group) => {
                              const allSelected = group.subs.length > 0 && group.subs.every(s => profileForm.subcategoryIds?.includes(s.id));
                              return (
                                <div key={group.categoryId}>
                                  <div className="flex items-center justify-between border-b pb-1 mb-1.5">
                                    <span className="text-[11px] font-semibold text-slate-800">{group.categoryTitle}</span>
                                    <button
                                      type="button"
                                      onClick={() => setProfileForm((p: any) => {
                                        const otherIds = (p.subcategoryIds || []).filter((id: string) => !group.subs.some(s => s.id === id));
                                        return { ...p, subcategoryIds: allSelected ? otherIds : [...otherIds, ...group.subs.map(s => s.id)] };
                                      })}
                                      className="text-[10px] text-primary hover:underline font-medium"
                                    >
                                      {allSelected ? 'Deselect All' : 'Select All'}
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                                    {group.subs.map((s) => (
                                      <label key={s.id} className="flex items-start gap-1.5 text-[11px] text-slate-700">
                                        <input
                                          type="checkbox"
                                          className="mt-0.5"
                                          checked={profileForm.subcategoryIds?.includes(s.id)}
                                          onChange={(e) => setProfileForm((p: any) => ({
                                            ...p,
                                            subcategoryIds: e.target.checked
                                              ? [...(p.subcategoryIds || []), s.id]
                                              : (p.subcategoryIds || []).filter((id: string) => id !== s.id),
                                          }))}
                                        />
                                        <span>{s.name}</span>
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="flex gap-2 pt-2">
                        <button onClick={cancelEdit} disabled={savingSection} className="flex-1 border border-slate-300 py-1.5 rounded text-xs font-medium hover:bg-slate-100 disabled:opacity-50">Cancel</button>
                        <button onClick={() => saveProfile(selectedWorker._id)} disabled={savingSection} className="flex-1 bg-primary text-white py-1.5 rounded text-xs font-medium hover:bg-primary/90 disabled:opacity-50">{savingSection ? 'Saving...' : 'Save Details'}</button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-slate-600">
                      <div><span className="font-medium text-slate-900">Partner ID:</span> <span className="font-mono">{selectedWorker._id}</span></div>
                      <div><span className="font-medium text-slate-900">Email:</span> {selectedWorker.email || 'N/A'}</div>
                      <div><span className="font-medium text-slate-900">Phone:</span> {selectedWorker.phone || 'N/A'}</div>
                      <div><span className="font-medium text-slate-900">DOB:</span> {selectedWorker.dob || 'N/A'}</div>
                      <div><span className="font-medium text-slate-900">Gender:</span> {selectedWorker.gender || 'N/A'}</div>
                      <div><span className="font-medium text-slate-900">Experience:</span> {selectedWorker.experienceYears} Years</div>
                      <div><span className="font-medium text-slate-900">Preferred Area:</span> {selectedWorker.prefArea || 'N/A'}</div>
                      <div><span className="font-medium text-slate-900">Languages:</span> {Array.isArray(selectedWorker.languages) ? selectedWorker.languages.join(', ') : (selectedWorker.languages || 'N/A')}</div>
                      <div><span className="font-medium text-slate-900">Rating:</span> ★ {selectedWorker.rating || 0}</div>
                      <div><span className="font-medium text-slate-900">Completed Jobs:</span> {selectedWorker.completedJobs || 0}</div>
                      <div className="col-span-2 sm:col-span-3"><span className="font-medium text-slate-900">Address:</span> {selectedWorker.address || 'N/A'}</div>
                      <div className="col-span-2 sm:col-span-3"><span className="font-medium text-slate-900">About:</span> {selectedWorker.about || 'N/A'}</div>
                      <div className="col-span-2 sm:col-span-3">
                        <span className="font-medium text-slate-900">Services Active:</span>{' '}
                        <span className="text-primary font-medium">
                          {selectedWorker.subcategories && selectedWorker.subcategories.length > 0
                            ? selectedWorker.subcategories.map((s: any) => s.name).join(', ')
                            : 'No active services'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Wallet & Earnings */}
                <div className="border rounded-lg p-4 bg-slate-50 space-y-3">
                  <h4 className="font-semibold text-slate-900 border-b pb-1 text-sm">Wallet & Earnings</h4>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-900">Current Wallet Balance</span>
                    <span className="text-lg font-bold text-emerald-700">₹{Number(selectedWorker.walletBalance || 0).toFixed(2)}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-500 mt-2">Recent Transactions:</div>
                  {selectedWorker.transactions && selectedWorker.transactions.length > 0 ? (
                    <div className="divide-y divide-slate-200 bg-white rounded border">
                      {selectedWorker.transactions.map((txn: any) => (
                        <div key={txn.id} className="flex items-center justify-between px-3 py-2 text-xs">
                          <div>
                            <div className="font-medium text-slate-900">{txn.title || txn.type}</div>
                            <div className="text-slate-400">{new Date(txn.createdAt).toLocaleString()} · {txn.status}</div>
                          </div>
                          <span className={`font-mono font-semibold ${Number(txn.amount) < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                            {Number(txn.amount) < 0 ? '-' : '+'}₹{Math.abs(Number(txn.amount)).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 italic">No transactions yet.</div>
                  )}
                </div>

                {/* 3. KYC Details & Images */}
                <div className="border rounded-lg p-4 bg-slate-50 space-y-3">
                  <div className="flex justify-between items-center border-b pb-1">
                    <h4 className="font-semibold text-slate-900 text-sm">KYC Documents</h4>
                    <div className="flex items-center gap-2">
                      <StatusBadge value={selectedWorker.kyc?.status || 'Not Submitted'} />
                      {editingSection !== 'kyc' && hasPermission('page.partners') && (
                        <button onClick={() => startEditKyc(selectedWorker)} className="text-[11px] text-primary hover:underline font-medium">
                          {selectedWorker.kyc ? 'Edit' : 'Add KYC'}
                        </button>
                      )}
                    </div>
                  </div>

                  {editingSection === 'kyc' ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Aadhaar Number</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={kycForm.aadhaarNumber} onChange={e => setKycForm((p: any) => ({...p, aadhaarNumber: e.target.value.replace(/\D/g, '').slice(0, 12)}))} placeholder="12 digits" /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">PAN Number</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs uppercase" value={kycForm.panNumber} onChange={e => setKycForm((p: any) => ({...p, panNumber: e.target.value.toUpperCase().slice(0, 10)}))} placeholder="ABCDE1234F" /></div>
                      </div>
                      <div className="text-xs font-semibold text-slate-500 mt-2">Document Images:</div>
                      <div className="flex flex-wrap gap-3">
                        <DocumentEditField label="Aadhaar Front" url={kycForm.aadhaarImage} uploading={uploadingField === 'aadhaarImage'} onUpload={f => handleReplaceDocument('aadhaarImage', f, setKycForm)} />
                        <DocumentEditField label="Aadhaar Back" url={kycForm.aadhaarBackImage} uploading={uploadingField === 'aadhaarBackImage'} onUpload={f => handleReplaceDocument('aadhaarBackImage', f, setKycForm)} />
                        <DocumentEditField label="PAN Card" url={kycForm.panImage} uploading={uploadingField === 'panImage'} onUpload={f => handleReplaceDocument('panImage', f, setKycForm)} />
                        <DocumentEditField label="License Front" url={kycForm.drivingLicense} uploading={uploadingField === 'drivingLicense'} onUpload={f => handleReplaceDocument('drivingLicense', f, setKycForm)} />
                        <DocumentEditField label="License Back" url={kycForm.drivingLicenseBackImage} uploading={uploadingField === 'drivingLicenseBackImage'} onUpload={f => handleReplaceDocument('drivingLicenseBackImage', f, setKycForm)} />
                      </div>
                      <div className="flex gap-2 pt-2">
                        <button onClick={cancelEdit} disabled={savingSection} className="flex-1 border border-slate-300 py-1.5 rounded text-xs font-medium hover:bg-slate-100 disabled:opacity-50">Cancel</button>
                        <button onClick={() => saveKyc(selectedWorker._id)} disabled={savingSection || !!uploadingField} className="flex-1 bg-primary text-white py-1.5 rounded text-xs font-medium hover:bg-primary/90 disabled:opacity-50">{savingSection ? 'Saving...' : 'Save KYC'}</button>
                      </div>
                    </div>
                  ) : selectedWorker.kyc ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3 text-xs text-slate-600">
                        <div><span className="font-medium text-slate-900">Aadhaar Number:</span> {selectedWorker.kyc.aadhaarNumber || 'N/A'}</div>
                        <div><span className="font-medium text-slate-900">PAN Number:</span> {selectedWorker.kyc.panNumber || 'N/A'}</div>
                      </div>

                      <div className="text-xs font-semibold text-slate-500 mt-2">Document Images (Click to View):</div>
                      <div className="flex flex-wrap gap-3">
                        {selectedWorker.kyc.aadhaarImage && (
                          <DocThumb label="Aadhaar Front" alt="Aadhaar Front" url={selectedWorker.kyc.aadhaarImage} sizeClass="w-20 h-20" bg="bg-white" />
                        )}
                        {selectedWorker.kyc.aadhaarBackImage && (
                          <DocThumb label="Aadhaar Back" alt="Aadhaar Back" url={selectedWorker.kyc.aadhaarBackImage} sizeClass="w-20 h-20" bg="bg-white" />
                        )}
                        {selectedWorker.kyc.panImage && (
                          <DocThumb label="PAN Card" alt="PAN Card" url={selectedWorker.kyc.panImage} sizeClass="w-20 h-20" bg="bg-white" />
                        )}
                        {selectedWorker.kyc.drivingLicense && (
                          <DocThumb label="License Front" alt="License Front" url={selectedWorker.kyc.drivingLicense} sizeClass="w-20 h-20" bg="bg-white" />
                        )}
                        {selectedWorker.kyc.drivingLicenseBackImage && (
                          <DocThumb label="License Back" alt="License Back" url={selectedWorker.kyc.drivingLicenseBackImage} sizeClass="w-20 h-20" bg="bg-white" />
                        )}
                      </div>

                      {selectedWorker.kyc.status === 'Pending' && hasPermission('page.partners') && (
                        <div className="flex gap-2 mt-3 pt-2">
                          <button onClick={() => { handleKycStatus(selectedWorker._id, 'Rejected'); setSelectedWorker(null); }} className="flex-1 bg-rose-100 hover:bg-rose-200 text-rose-700 py-1.5 rounded text-xs font-medium flex justify-center items-center gap-1"><X className="w-3.5 h-3.5" /> Reject KYC</button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 italic">No KYC data submitted yet.</div>
                  )}
                </div>

                {/* 4. Bank Payout Info */}
                <div className="border rounded-lg p-4 bg-slate-50 space-y-3">
                  <div className="flex justify-between items-center border-b pb-1">
                    <h4 className="font-semibold text-slate-900 text-sm">Bank Payout details</h4>
                    <div className="flex items-center gap-2">
                      <StatusBadge value={selectedWorker.bankInfo?.status || 'Not Submitted'} />
                      {editingSection !== 'bank' && hasPermission('page.partners') && (
                        <button onClick={() => startEditBank(selectedWorker)} className="text-[11px] text-primary hover:underline font-medium">
                          {selectedWorker.bankInfo ? 'Edit' : 'Add Bank'}
                        </button>
                      )}
                    </div>
                  </div>
                  {editingSection === 'bank' ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Account Holder Name</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={bankForm.accountHolderName} onChange={e => setBankForm((p: any) => ({...p, accountHolderName: e.target.value}))} /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Bank Name</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={bankForm.bankName} onChange={e => setBankForm((p: any) => ({...p, bankName: e.target.value}))} /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Account Number</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={bankForm.accountNumber} onChange={e => setBankForm((p: any) => ({...p, accountNumber: e.target.value.replace(/\D/g, '')}))} /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">IFSC Code</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs uppercase" value={bankForm.ifscCode} onChange={e => setBankForm((p: any) => ({...p, ifscCode: e.target.value.toUpperCase().slice(0, 11)}))} /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">UPI ID</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={bankForm.upiId} onChange={e => setBankForm((p: any) => ({...p, upiId: e.target.value}))} /></div>
                      </div>
                      <div className="flex gap-2 pt-2">
                        <button onClick={cancelEdit} disabled={savingSection} className="flex-1 border border-slate-300 py-1.5 rounded text-xs font-medium hover:bg-slate-100 disabled:opacity-50">Cancel</button>
                        <button onClick={() => saveBank(selectedWorker._id)} disabled={savingSection} className="flex-1 bg-primary text-white py-1.5 rounded text-xs font-medium hover:bg-primary/90 disabled:opacity-50">{savingSection ? 'Saving...' : 'Save Bank'}</button>
                      </div>
                    </div>
                  ) : selectedWorker.bankInfo ? (
                    <div>
                      <div className="grid grid-cols-2 gap-3 text-xs text-slate-600">
                        <div><span className="font-medium text-slate-900">Account Holder Name:</span> {selectedWorker.bankInfo.accountHolderName || 'N/A'}</div>
                        <div><span className="font-medium text-slate-900">Bank Name:</span> {selectedWorker.bankInfo.bankName || 'N/A'}</div>
                        <div><span className="font-medium text-slate-900">Account Number:</span> {selectedWorker.bankInfo.accountNumber || 'N/A'}</div>
                        <div><span className="font-medium text-slate-900">IFSC Code:</span> {selectedWorker.bankInfo.ifscCode || 'N/A'}</div>
                        <div><span className="font-medium text-slate-900">UPI ID:</span> {selectedWorker.bankInfo.upiId || 'N/A'}</div>
                      </div>

                      {selectedWorker.bankInfo.status === 'Pending' && hasPermission('page.partners') && (
                        <div className="flex gap-2 mt-3 pt-2">
                          <button onClick={() => { handleBankStatus(selectedWorker._id, 'Rejected'); setSelectedWorker(null); }} className="flex-1 bg-rose-100 hover:bg-rose-200 text-rose-700 py-1.5 rounded text-xs font-medium flex justify-center items-center gap-1"><X className="w-3.5 h-3.5" /> Reject Bank</button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 italic">No bank info submitted yet.</div>
                  )}
                </div>

                {/* 5. Vehicle Details */}
                <div className="border rounded-lg p-4 bg-slate-50 space-y-3">
                  <div className="flex justify-between items-center border-b pb-1">
                    <h4 className="font-semibold text-slate-900 text-sm">Vehicle Details</h4>
                    <div className="flex items-center gap-2">
                      <StatusBadge value={selectedWorker.vehicles?.[0]?.status || 'Not Registered'} />
                      {editingSection !== 'vehicle' && hasPermission('page.partners') && (
                        <button onClick={() => startEditVehicle(selectedWorker)} className="text-[11px] text-primary hover:underline font-medium">
                          {selectedWorker.vehicles?.length > 0 ? 'Edit' : 'Add Vehicle'}
                        </button>
                      )}
                    </div>
                  </div>
                  {editingSection === 'vehicle' ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Vehicle Type</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={vehicleForm.type} onChange={e => setVehicleForm((p: any) => ({...p, type: e.target.value}))} placeholder="e.g. Motorcycle" /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Plate Number</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs uppercase" value={vehicleForm.plate} onChange={e => setVehicleForm((p: any) => ({...p, plate: e.target.value.toUpperCase()}))} /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Model</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={vehicleForm.model} onChange={e => setVehicleForm((p: any) => ({...p, model: e.target.value}))} /></div>
                        <div className="space-y-1"><label className="text-[11px] font-medium text-slate-600">Capacity</label><input className="w-full h-8 rounded border border-slate-300 px-2 text-xs" value={vehicleForm.capacity} onChange={e => setVehicleForm((p: any) => ({...p, capacity: e.target.value}))} placeholder="e.g. Up to 20 kg" /></div>
                      </div>
                      <div className="text-xs font-semibold text-slate-500 mt-2">Vehicle Images:</div>
                      <div className="flex flex-wrap gap-3">
                        <DocumentEditField label="RC Front" url={vehicleForm.rcImage} uploading={uploadingField === 'rcImage'} onUpload={f => handleReplaceDocument('rcImage', f, setVehicleForm)} />
                        <DocumentEditField label="RC Back" url={vehicleForm.rcBackImage} uploading={uploadingField === 'rcBackImage'} onUpload={f => handleReplaceDocument('rcBackImage', f, setVehicleForm)} />
                        <DocumentEditField label="Vehicle Photo" url={vehicleForm.vehicleImage} uploading={uploadingField === 'vehicleImage'} onUpload={f => handleReplaceDocument('vehicleImage', f, setVehicleForm)} />
                      </div>
                      <div className="flex gap-2 pt-2">
                        <button onClick={cancelEdit} disabled={savingSection} className="flex-1 border border-slate-300 py-1.5 rounded text-xs font-medium hover:bg-slate-100 disabled:opacity-50">Cancel</button>
                        <button onClick={() => saveVehicle(selectedWorker._id)} disabled={savingSection || !!uploadingField} className="flex-1 bg-primary text-white py-1.5 rounded text-xs font-medium hover:bg-primary/90 disabled:opacity-50">{savingSection ? 'Saving...' : 'Save Vehicle'}</button>
                      </div>
                    </div>
                  ) : selectedWorker.vehicles && selectedWorker.vehicles.length > 0 ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3 text-xs text-slate-600">
                        <div><span className="font-medium text-slate-900">Vehicle Type:</span> {selectedWorker.vehicles[0].type}</div>
                        <div><span className="font-medium text-slate-900">Plate Number:</span> {selectedWorker.vehicles[0].plate}</div>
                        <div><span className="font-medium text-slate-900">Model:</span> {selectedWorker.vehicles[0].model || 'N/A'}</div>
                        <div><span className="font-medium text-slate-900">Capacity:</span> {selectedWorker.vehicles[0].capacity || 'N/A'}</div>
                      </div>

                      <div className="text-xs font-semibold text-slate-500 mt-2">Vehicle Images:</div>
                      <div className="flex flex-wrap gap-3">
                        {selectedWorker.vehicles[0].rcImage && (
                          <DocThumb label="RC Front" alt="RC Front" url={selectedWorker.vehicles[0].rcImage} sizeClass="w-20 h-20" bg="bg-white" />
                        )}
                        {selectedWorker.vehicles[0].rcBackImage && (
                          <DocThumb label="RC Back" alt="RC Back" url={selectedWorker.vehicles[0].rcBackImage} sizeClass="w-20 h-20" bg="bg-white" />
                        )}
                        {selectedWorker.vehicles[0].vehicleImage && (
                          <DocThumb label="Vehicle Photo" alt="Vehicle" url={selectedWorker.vehicles[0].vehicleImage} sizeClass="w-20 h-20" bg="bg-white" />
                        )}
                      </div>
                      {selectedWorker.vehicles[0].status === 'Pending' && hasPermission('page.partners') && (
                        <div className="flex gap-2 mt-3 pt-2 border-t">
                          <button onClick={() => { handleVehicleStatus(selectedWorker._id, selectedWorker.vehicles[0].id, 'Rejected'); setSelectedWorker(null); }} className="flex-1 bg-rose-100 hover:bg-rose-200 text-rose-700 py-1.5 rounded text-xs font-medium flex justify-center items-center gap-1"><X className="w-3.5 h-3.5" /> Reject Vehicle</button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-xs text-slate-500 italic">No vehicle registered.</div>
                  )}
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={queueOpen} onOpenChange={setQueueOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Verification Queue</DialogTitle>
            <DialogDescription>Review and approve new worker applications.</DialogDescription>
          </DialogHeader>
          
          {pendingWorkers.length === 0 ? (
            <div className="py-6 flex flex-col items-center justify-center text-center space-y-3">
              <div className="h-12 w-12 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-slate-900">All caught up!</p>
                <p className="text-sm text-slate-500">There are no workers pending verification.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-6 mt-4">
              {pendingWorkers.map((w: any) => (
                <div key={w._id} className="p-4 border rounded-lg bg-slate-50 space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-semibold text-slate-900">{w.name}</h4>
                      <p className="text-xs text-slate-500 font-mono">{w.phone}</p>
                    </div>
                    <button
                      onClick={() => { setQueueOpen(false); setSelectedWorker(w); }}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-1.5 rounded text-xs font-medium"
                    >
                      Edit
                    </button>
                    {hasPermission('page.partners') && (
                      <>
                        <button onClick={() => handleRejectApplication(w)} className="bg-rose-100 hover:bg-rose-200 text-rose-700 px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1"><X className="w-3.5 h-3.5" /> Reject Application</button>
                        <button onClick={() => handleApproveApplication(w)} className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Approve Application</button>
                      </>
                    )}
                  </div>

                  {/* Previously this queue card jumped straight to the KYC/
                      Bank/Vehicle sections below — an admin approving straight
                      from here never saw the worker's email, address, bio,
                      experience, or which services they registered for at
                      all, unlike the full worker detail dialog which shows
                      all of this under "Personal & Profile Details". The new
                      "Edit" button above opens that same full detail dialog
                      (with its Edit controls for profile/services/KYC/bank/
                      vehicle) instead of duplicating an edit form here. */}
                  <div className="bg-white p-3 rounded border shadow-sm">
                    <h5 className="font-medium text-sm mb-2">Personal & Profile Details</h5>
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                      <div><span className="font-medium">Email:</span> {w.email || 'N/A'}</div>
                      <div><span className="font-medium">Experience:</span> {w.experienceYears ?? 'N/A'} Years</div>
                      <div className="col-span-2"><span className="font-medium">Address:</span> {w.address || 'N/A'}</div>
                      <div className="col-span-2"><span className="font-medium">About:</span> {w.about || 'N/A'}</div>
                      <div className="col-span-2">
                        <span className="font-medium">Registered Services:</span>{' '}
                        {w.subcategories && w.subcategories.length > 0
                          ? w.subcategories.map((s: any) => s.name).join(', ')
                          : 'None selected'}
                      </div>
                    </div>
                  </div>

                  {w.kyc && w.kyc.status === 'Pending' && (
                    <div className="bg-white p-3 rounded border shadow-sm">
                      <div className="flex justify-between items-center mb-2">
                        <h5 className="font-medium text-sm">KYC Documents</h5>
                        <StatusBadge value="Pending" />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 mb-3 border-b pb-2">
                        <div><span className="font-medium">Aadhaar No:</span> {w.kyc.aadhaarNumber || 'Not provided'}</div>
                        <div><span className="font-medium">PAN No:</span> {w.kyc.panNumber || 'Not provided'}</div>
                        <div><span className="font-medium">DOB:</span> {w.dob || 'Not provided'}</div>
                        <div><span className="font-medium">Gender:</span> {w.gender || 'Not provided'}</div>
                        <div><span className="font-medium">Preferred Area:</span> {w.prefArea || 'Not provided'}</div>
                        <div><span className="font-medium">Languages:</span> {Array.isArray(w.languages) ? w.languages.join(', ') : (w.languages || 'Not provided')}</div>
                      </div>
                      
                      {/* Document Previews */}
                      <div className="mb-4">
                        <h6 className="font-semibold text-xs text-slate-500 mb-1.5">Document Previews (Click to View):</h6>
                        <div className="flex flex-wrap gap-2">
                          {w.avatar && w.avatar.length > 5 && (
                            <DocThumb label="Selfie" alt="Selfie" url={w.avatar} sizeClass="w-12 h-12" bg="bg-slate-50" />
                          )}
                          {w.kyc.aadhaarImage && (
                            <DocThumb label="Aadhaar Front" alt="Aadhaar Front" url={w.kyc.aadhaarImage} sizeClass="w-12 h-12" bg="bg-slate-50" />
                          )}
                          {w.kyc.aadhaarBackImage && (
                            <DocThumb label="Aadhaar Back" alt="Aadhaar Back" url={w.kyc.aadhaarBackImage} sizeClass="w-12 h-12" bg="bg-slate-50" />
                          )}
                          {w.kyc.panImage && (
                            <DocThumb label="PAN Card" alt="PAN Card" url={w.kyc.panImage} sizeClass="w-12 h-12" bg="bg-slate-50" />
                          )}
                          {w.kyc.drivingLicense && (
                            <DocThumb label="License Front" alt="Driving License Front" url={w.kyc.drivingLicense} sizeClass="w-12 h-12" bg="bg-slate-50" />
                          )}
                          {w.kyc.drivingLicenseBackImage && (
                            <DocThumb label="License Back" alt="Driving License Back" url={w.kyc.drivingLicenseBackImage} sizeClass="w-12 h-12" bg="bg-slate-50" />
                          )}
                          {w.vehicles?.[0]?.rcImage && (
                            <DocThumb label="RC Front" alt="RC Front" url={w.vehicles[0].rcImage} sizeClass="w-12 h-12" bg="bg-slate-50" />
                          )}
                          {w.vehicles?.[0]?.rcBackImage && (
                            <DocThumb label="RC Back" alt="RC Back" url={w.vehicles[0].rcBackImage} sizeClass="w-12 h-12" bg="bg-slate-50" />
                          )}
                          {w.vehicles?.[0]?.vehicleImage && (
                            <DocThumb label="Vehicle Photo" alt="Vehicle" url={w.vehicles[0].vehicleImage} sizeClass="w-12 h-12" bg="bg-slate-50" />
                          )}
                        </div>
                      </div>
                      {hasPermission('page.partners') && (
                        <div className="flex gap-2">
                          <button onClick={() => handleKycStatus(w._id, 'Rejected')} className="flex-1 bg-rose-100 hover:bg-rose-200 text-rose-700 py-1.5 rounded text-xs font-medium flex justify-center items-center gap-1"><X className="w-3.5 h-3.5" /> Reject KYC</button>
                        </div>
                      )}
                    </div>
                  )}

                  {w.bankInfo && w.bankInfo.status === 'Pending' && (
                    <div className="bg-white p-3 rounded border shadow-sm">
                      <div className="flex justify-between items-center mb-2">
                        <h5 className="font-medium text-sm">Bank Settlement Info</h5>
                        <StatusBadge value="Pending" />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm text-slate-600 mb-3">
                        <div><span className="font-medium">Holder Name:</span> {w.bankInfo.accountHolderName || 'Not provided'}</div>
                        <div><span className="font-medium">Bank:</span> {w.bankInfo.bankName || 'Not provided'}</div>
                        <div><span className="font-medium">Acc:</span> {w.bankInfo.accountNumber || 'Not provided'}</div>
                        <div><span className="font-medium">IFSC:</span> {w.bankInfo.ifscCode || 'Not provided'}</div>
                        <div><span className="font-medium">UPI:</span> {w.bankInfo.upiId || 'Not provided'}</div>
                      </div>
                      {hasPermission('page.partners') && (
                        <div className="flex gap-2">
                          <button onClick={() => handleBankStatus(w._id, 'Rejected')} className="flex-1 bg-rose-100 hover:bg-rose-200 text-rose-700 py-1.5 rounded text-xs font-medium flex justify-center items-center gap-1"><X className="w-3.5 h-3.5" /> Reject Bank</button>
                        </div>
                      )}
                    </div>
                  )}

                  {w.vehicles && w.vehicles.some((v: any) => v.status === 'Pending') && (
                    <div className="bg-white p-3 rounded border shadow-sm">
                      <div className="flex justify-between items-center mb-2">
                        <h5 className="font-medium text-sm">Vehicle Details</h5>
                        <StatusBadge value="Pending" />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 mb-3 border-b pb-2">
                        <div><span className="font-medium">Type:</span> {w.vehicles[0].type || 'N/A'}</div>
                        <div><span className="font-medium">Model:</span> {w.vehicles[0].model || 'N/A'}</div>
                        <div><span className="font-medium">Plate No:</span> {w.vehicles[0].plate || 'N/A'}</div>
                        <div><span className="font-medium">Capacity:</span> {w.vehicles[0].capacity || 'N/A'}</div>
                      </div>

                      {/* Vehicle Image Previews */}
                      {(w.vehicles[0].rcImage || w.vehicles[0].rcBackImage || w.vehicles[0].vehicleImage) && (
                        <div className="mb-4">
                          <h6 className="font-semibold text-xs text-slate-500 mb-1.5">Vehicle Images (Click to View):</h6>
                          <div className="flex flex-wrap gap-2">
                            {w.vehicles[0].rcImage && (
                              <DocThumb label="RC Front" alt="RC Front" url={w.vehicles[0].rcImage} sizeClass="w-12 h-12" bg="bg-slate-50" />
                            )}
                            {w.vehicles[0].rcBackImage && (
                              <DocThumb label="RC Back" alt="RC Back" url={w.vehicles[0].rcBackImage} sizeClass="w-12 h-12" bg="bg-slate-50" />
                            )}
                            {w.vehicles[0].vehicleImage && (
                              <DocThumb label="Vehicle Photo" alt="Vehicle" url={w.vehicles[0].vehicleImage} sizeClass="w-12 h-12" bg="bg-slate-50" />
                            )}
                          </div>
                        </div>
                      )}

                      {hasPermission('page.partners') && (
                        <div className="flex gap-2">
                          <button onClick={() => handleVehicleStatus(w._id, w.vehicles[0].id, 'Rejected')} className="flex-1 bg-rose-100 hover:bg-rose-200 text-rose-700 py-1.5 rounded text-xs font-medium flex justify-center items-center gap-1"><X className="w-3.5 h-3.5" /> Reject Vehicle</button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <PageHeader
        title="Partner Operations"
        description="Manage service partners, verifications, and onboarding."
        actions={
          <>
            <button onClick={() => setQueueOpen(true)} className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs hover:bg-accent relative">
              <ShieldCheck className="h-3.5 w-3.5" /> 
              Verification queue
              {pendingWorkers.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-rose-500 text-white text-[10px] w-4 h-4 flex items-center justify-center rounded-full font-bold">{pendingWorkers.length}</span>
              )}
            </button>
            <button onClick={onExport} className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs hover:bg-accent"><Download className="h-3.5 w-3.5" /> Export (Excel)</button>
          </>
        }
      />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard loading={isLoading} label="Total" value={workers.length.toString()} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Online Now" value={workers.filter((w: any) => w.onlineStatus).length.toString()} delta="" trend="up" />
          <KpiCard loading={isLoading} label="Pending Verifications" value={pendingWorkers.length.toString()} delta="" trend={pendingWorkers.length > 0 ? "down" : "up"} />
          <KpiCard loading={isLoading} label="Avg Rating" value={workers.length > 0 ? (workers.reduce((acc: number, w: any) => acc + (w.rating || 0), 0) / workers.filter((w: any) => w.rating > 0).length || 0).toFixed(1) : "0.0"} delta="" trend="up" />
        </div>
        <DataTable title="Worker Directory" columns={cols} rows={workers} loading={isLoading} onRowClick={(w) => { setEditingSection(null); setSelectedWorker(w); }} />
      </div>
    </AdminShell>
    </RequirePermission>
  );
}
