import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { ShieldCheck, Download, Check, X } from "lucide-react";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, resolveImageUrl } from "@/lib/api";
import React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

export const Route = createFileRoute("/workers")({
  head: () => ({ meta: [{ title: "Partners — needs2u Admin" }, { name: "description", content: "Onboarding, verification, performance and payouts for partners." }] }),
  component: WorkersPage,
});

const cols: Column<any>[] = [
  { key: "_id", label: "Partner ID", mono: true },
  { key: "name", label: "Name" },
  { key: "profession", label: "Category", render: (r) => r.subcategories?.[0]?.name || "N/A" },
  { key: "address", label: "Location", render: (r) => <span className="truncate block max-w-[180px]" title={r.address || ''}>{r.address || 'N/A'}</span> },
  { key: "rating", label: "Rating", mono: true, className: "text-right",
    render: (r) => <span className="num">★ {r.rating || 0}</span> },
  { key: "jobs", label: "Jobs", mono: true, className: "text-right", render: (r) => r.completedJobs || 0 },
  { key: "walletBalance", label: "Wallet", mono: true, className: "text-right",
    render: (r) => <span className="num">₹{Number(r.walletBalance || 0).toFixed(2)}</span> },
  { key: "onlineStatus", label: "Status",
    render: (r) => <StatusBadge value={r.onlineStatus ? "Online" : "Offline"} /> },
  { key: "verification", label: "KYC", status: true, render: (r) => r.kyc?.status || "Not Submitted" },
  { key: "bank", label: "Bank", status: true, render: (r) => r.bankInfo?.status || "Not Submitted" },
];

const ImageWithFallback = ({ src, alt, className }: { src: string; alt: string; className: string }) => {
  const [error, setError] = React.useState(false);
  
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
      <ImageWithFallback src={resolveImageUrl(url)} alt={label} className="w-20 h-20 object-cover rounded border" />
    ) : (
      <div className="w-20 h-20 flex items-center justify-center text-[9px] text-slate-400 bg-slate-100 rounded border">No image</div>
    )}
    <label className="mt-1 text-[10px] text-primary cursor-pointer hover:underline">
      {uploading ? 'Uploading...' : 'Replace'}
      <input
        type="file"
        accept="image/*"
        className="hidden"
        disabled={uploading}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) onUpload(f); e.target.value = ''; }}
      />
    </label>
  </div>
);

function WorkersPage() {
  const queryClient = useQueryClient();
  const { data: workers = [], isLoading } = useQuery({
    queryKey: ['workers'],
    queryFn: api.getWorkers,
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

  // Worker detail dialog was view + approve/reject only — admin had no way
  // to correct a typo or replace a bad document scan without the worker
  // redoing it themselves. These reuse the exact same POST /kyc, /bank,
  // /vehicles routes the worker's own app calls (requireSelfOrAdmin already
  // lets an admin token through), so a saved edit resets that section back
  // to Pending the same way a worker's own edit would — the new "Approve
  // Application" button immediately re-approves it if the admin is done.
  const [editingSection, setEditingSection] = React.useState<'kyc' | 'bank' | 'vehicle' | null>(null);
  const [kycForm, setKycForm] = React.useState<any>({});
  const [bankForm, setBankForm] = React.useState<any>({});
  const [vehicleForm, setVehicleForm] = React.useState<any>({});
  const [savingSection, setSavingSection] = React.useState(false);
  const [uploadingField, setUploadingField] = React.useState<string | null>(null);

  const startEditKyc = (w: any) => {
    setKycForm({
      aadhaarNumber: w.kyc?.aadhaarNumber || '', panNumber: w.kyc?.panNumber || '',
      aadhaarImage: w.kyc?.aadhaarImage || '', aadhaarBackImage: w.kyc?.aadhaarBackImage || '',
      panImage: w.kyc?.panImage || '', panBackImage: w.kyc?.panBackImage || '',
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

  const onExport = () => {
    const csvContent = [
      ["Partner ID", "Name", "Location", "Rating", "Jobs", "Joined"],
      ...workers.map((w: any) => [
        // Address is free text and likely contains commas — quote it so
        // the CSV column alignment doesn't break (every other field here
        // is an id/number/date we control, so left unquoted).
        w._id, w.name, `"${(w.address || '').replace(/"/g, '""')}"`, w.rating, w.completedJobs, new Date(w.createdAt || Date.now()).toLocaleDateString()
      ])
    ].map(e => e.join(",")).join("\n");
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `workers_export_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Partners exported successfully");
  };

  return (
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
                  <div>
                    <DialogTitle className="text-lg">{selectedWorker.name}</DialogTitle>
                    <DialogDescription className="font-mono text-xs">{selectedWorker.phone}</DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              {hasPendingSections(selectedWorker) && (
                <div className="flex justify-end mt-2">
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
                  <h4 className="font-semibold text-slate-900 border-b pb-1 text-sm">Personal & Profile Details</h4>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-slate-600">
                    <div><span className="font-medium text-slate-900">Partner ID:</span> <span className="font-mono">{selectedWorker._id}</span></div>
                    <div><span className="font-medium text-slate-900">Email:</span> {selectedWorker.email || 'N/A'}</div>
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
                      {editingSection !== 'kyc' && (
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
                        <DocumentEditField label="PAN Front" url={kycForm.panImage} uploading={uploadingField === 'panImage'} onUpload={f => handleReplaceDocument('panImage', f, setKycForm)} />
                        <DocumentEditField label="PAN Back" url={kycForm.panBackImage} uploading={uploadingField === 'panBackImage'} onUpload={f => handleReplaceDocument('panBackImage', f, setKycForm)} />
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
                          <div className="flex flex-col items-center p-1 border rounded bg-white">
                            <span className="text-[10px] text-slate-400 font-medium mb-1">Aadhaar Front</span>
                            <a href={resolveImageUrl(selectedWorker.kyc.aadhaarImage)} target="_blank" rel="noopener noreferrer">
                              <ImageWithFallback src={resolveImageUrl(selectedWorker.kyc.aadhaarImage)} alt="Aadhaar Front" className="w-20 h-20 object-cover rounded border hover:opacity-85" />
                            </a>
                          </div>
                        )}
                        {selectedWorker.kyc.aadhaarBackImage && (
                          <div className="flex flex-col items-center p-1 border rounded bg-white">
                            <span className="text-[10px] text-slate-400 font-medium mb-1">Aadhaar Back</span>
                            <a href={resolveImageUrl(selectedWorker.kyc.aadhaarBackImage)} target="_blank" rel="noopener noreferrer">
                              <ImageWithFallback src={resolveImageUrl(selectedWorker.kyc.aadhaarBackImage)} alt="Aadhaar Back" className="w-20 h-20 object-cover rounded border hover:opacity-85" />
                            </a>
                          </div>
                        )}
                        {selectedWorker.kyc.panImage && (
                          <div className="flex flex-col items-center p-1 border rounded bg-white">
                            <span className="text-[10px] text-slate-400 font-medium mb-1">PAN Front</span>
                            <a href={resolveImageUrl(selectedWorker.kyc.panImage)} target="_blank" rel="noopener noreferrer">
                              <ImageWithFallback src={resolveImageUrl(selectedWorker.kyc.panImage)} alt="PAN Front" className="w-20 h-20 object-cover rounded border hover:opacity-85" />
                            </a>
                          </div>
                        )}
                        {selectedWorker.kyc.panBackImage && (
                          <div className="flex flex-col items-center p-1 border rounded bg-white">
                            <span className="text-[10px] text-slate-400 font-medium mb-1">PAN Back</span>
                            <a href={resolveImageUrl(selectedWorker.kyc.panBackImage)} target="_blank" rel="noopener noreferrer">
                              <ImageWithFallback src={resolveImageUrl(selectedWorker.kyc.panBackImage)} alt="PAN Back" className="w-20 h-20 object-cover rounded border hover:opacity-85" />
                            </a>
                          </div>
                        )}
                        {selectedWorker.kyc.drivingLicense && (
                          <div className="flex flex-col items-center p-1 border rounded bg-white">
                            <span className="text-[10px] text-slate-400 font-medium mb-1">License Front</span>
                            <a href={resolveImageUrl(selectedWorker.kyc.drivingLicense)} target="_blank" rel="noopener noreferrer">
                              <ImageWithFallback src={resolveImageUrl(selectedWorker.kyc.drivingLicense)} alt="License Front" className="w-20 h-20 object-cover rounded border hover:opacity-85" />
                            </a>
                          </div>
                        )}
                        {selectedWorker.kyc.drivingLicenseBackImage && (
                          <div className="flex flex-col items-center p-1 border rounded bg-white">
                            <span className="text-[10px] text-slate-400 font-medium mb-1">License Back</span>
                            <a href={resolveImageUrl(selectedWorker.kyc.drivingLicenseBackImage)} target="_blank" rel="noopener noreferrer">
                              <ImageWithFallback src={resolveImageUrl(selectedWorker.kyc.drivingLicenseBackImage)} alt="License Back" className="w-20 h-20 object-cover rounded border hover:opacity-85" />
                            </a>
                          </div>
                        )}
                      </div>

                      {selectedWorker.kyc.status === 'Pending' && (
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
                      {editingSection !== 'bank' && (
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

                      {selectedWorker.bankInfo.status === 'Pending' && (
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
                      {editingSection !== 'vehicle' && (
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
                          <div className="flex flex-col items-center p-1 border rounded bg-white">
                            <span className="text-[10px] text-slate-400 font-medium mb-1">RC Front</span>
                            <a href={resolveImageUrl(selectedWorker.vehicles[0].rcImage)} target="_blank" rel="noopener noreferrer">
                              <ImageWithFallback src={resolveImageUrl(selectedWorker.vehicles[0].rcImage)} alt="RC Front" className="w-20 h-20 object-cover rounded border hover:opacity-85" />
                            </a>
                          </div>
                        )}
                        {selectedWorker.vehicles[0].rcBackImage && (
                          <div className="flex flex-col items-center p-1 border rounded bg-white">
                            <span className="text-[10px] text-slate-400 font-medium mb-1">RC Back</span>
                            <a href={resolveImageUrl(selectedWorker.vehicles[0].rcBackImage)} target="_blank" rel="noopener noreferrer">
                              <ImageWithFallback src={resolveImageUrl(selectedWorker.vehicles[0].rcBackImage)} alt="RC Back" className="w-20 h-20 object-cover rounded border hover:opacity-85" />
                            </a>
                          </div>
                        )}
                        {selectedWorker.vehicles[0].vehicleImage && (
                          <div className="flex flex-col items-center p-1 border rounded bg-white">
                            <span className="text-[10px] text-slate-400 font-medium mb-1">Vehicle Photo</span>
                            <a href={resolveImageUrl(selectedWorker.vehicles[0].vehicleImage)} target="_blank" rel="noopener noreferrer">
                              <ImageWithFallback src={resolveImageUrl(selectedWorker.vehicles[0].vehicleImage)} alt="Vehicle" className="w-20 h-20 object-cover rounded border hover:opacity-85" />
                            </a>
                          </div>
                        )}
                      </div>
                      {selectedWorker.vehicles[0].status === 'Pending' && (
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
                    <button onClick={() => handleApproveApplication(w)} className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded text-xs font-medium flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Approve Application</button>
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
                            <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                              <span className="text-[10px] text-slate-400 font-medium">Selfie</span>
                              <a href={resolveImageUrl(w.avatar)} target="_blank" rel="noopener noreferrer">
                                <ImageWithFallback src={resolveImageUrl(w.avatar)} alt="Selfie" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                              </a>
                            </div>
                          )}
                          {w.kyc.aadhaarImage && (
                            <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                              <span className="text-[10px] text-slate-400 font-medium">Aadhaar Front</span>
                              <a href={resolveImageUrl(w.kyc.aadhaarImage)} target="_blank" rel="noopener noreferrer">
                                <ImageWithFallback src={resolveImageUrl(w.kyc.aadhaarImage)} alt="Aadhaar Front" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                              </a>
                            </div>
                          )}
                          {w.kyc.aadhaarBackImage && (
                            <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                              <span className="text-[10px] text-slate-400 font-medium">Aadhaar Back</span>
                              <a href={resolveImageUrl(w.kyc.aadhaarBackImage)} target="_blank" rel="noopener noreferrer">
                                <ImageWithFallback src={resolveImageUrl(w.kyc.aadhaarBackImage)} alt="Aadhaar Back" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                              </a>
                            </div>
                          )}
                          {w.kyc.panImage && (
                            <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                              <span className="text-[10px] text-slate-400 font-medium">PAN Front</span>
                              <a href={resolveImageUrl(w.kyc.panImage)} target="_blank" rel="noopener noreferrer">
                                <ImageWithFallback src={resolveImageUrl(w.kyc.panImage)} alt="PAN Front" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                              </a>
                            </div>
                          )}
                          {w.kyc.panBackImage && (
                            <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                              <span className="text-[10px] text-slate-400 font-medium">PAN Back</span>
                              <a href={resolveImageUrl(w.kyc.panBackImage)} target="_blank" rel="noopener noreferrer">
                                <ImageWithFallback src={resolveImageUrl(w.kyc.panBackImage)} alt="PAN Back" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                              </a>
                            </div>
                          )}
                          {w.kyc.drivingLicense && (
                            <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                              <span className="text-[10px] text-slate-400 font-medium">License Front</span>
                              <a href={resolveImageUrl(w.kyc.drivingLicense)} target="_blank" rel="noopener noreferrer">
                                <ImageWithFallback src={resolveImageUrl(w.kyc.drivingLicense)} alt="Driving License Front" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                              </a>
                            </div>
                          )}
                          {w.kyc.drivingLicenseBackImage && (
                            <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                              <span className="text-[10px] text-slate-400 font-medium">License Back</span>
                              <a href={resolveImageUrl(w.kyc.drivingLicenseBackImage)} target="_blank" rel="noopener noreferrer">
                                <ImageWithFallback src={resolveImageUrl(w.kyc.drivingLicenseBackImage)} alt="Driving License Back" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                              </a>
                            </div>
                          )}
                          {w.vehicles?.[0]?.rcImage && (
                            <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                              <span className="text-[10px] text-slate-400 font-medium">RC Front</span>
                              <a href={resolveImageUrl(w.vehicles[0].rcImage)} target="_blank" rel="noopener noreferrer">
                                <ImageWithFallback src={resolveImageUrl(w.vehicles[0].rcImage)} alt="RC Front" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                              </a>
                            </div>
                          )}
                          {w.vehicles?.[0]?.rcBackImage && (
                            <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                              <span className="text-[10px] text-slate-400 font-medium">RC Back</span>
                              <a href={resolveImageUrl(w.vehicles[0].rcBackImage)} target="_blank" rel="noopener noreferrer">
                                <ImageWithFallback src={resolveImageUrl(w.vehicles[0].rcBackImage)} alt="RC Back" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                              </a>
                            </div>
                          )}
                          {w.vehicles?.[0]?.vehicleImage && (
                            <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                              <span className="text-[10px] text-slate-400 font-medium">Vehicle Photo</span>
                              <a href={resolveImageUrl(w.vehicles[0].vehicleImage)} target="_blank" rel="noopener noreferrer">
                                <ImageWithFallback src={resolveImageUrl(w.vehicles[0].vehicleImage)} alt="Vehicle" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => handleKycStatus(w._id, 'Rejected')} className="flex-1 bg-rose-100 hover:bg-rose-200 text-rose-700 py-1.5 rounded text-xs font-medium flex justify-center items-center gap-1"><X className="w-3.5 h-3.5" /> Reject KYC</button>
                      </div>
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
                      <div className="flex gap-2">
                        <button onClick={() => handleBankStatus(w._id, 'Rejected')} className="flex-1 bg-rose-100 hover:bg-rose-200 text-rose-700 py-1.5 rounded text-xs font-medium flex justify-center items-center gap-1"><X className="w-3.5 h-3.5" /> Reject Bank</button>
                      </div>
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
                              <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                                <span className="text-[10px] text-slate-400 font-medium">RC Front</span>
                                <a href={resolveImageUrl(w.vehicles[0].rcImage)} target="_blank" rel="noopener noreferrer">
                                  <ImageWithFallback src={resolveImageUrl(w.vehicles[0].rcImage)} alt="RC Front" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                                </a>
                              </div>
                            )}
                            {w.vehicles[0].rcBackImage && (
                              <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                                <span className="text-[10px] text-slate-400 font-medium">RC Back</span>
                                <a href={resolveImageUrl(w.vehicles[0].rcBackImage)} target="_blank" rel="noopener noreferrer">
                                  <ImageWithFallback src={resolveImageUrl(w.vehicles[0].rcBackImage)} alt="RC Back" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                                </a>
                              </div>
                            )}
                            {w.vehicles[0].vehicleImage && (
                              <div className="flex flex-col items-center p-1 border rounded bg-slate-50">
                                <span className="text-[10px] text-slate-400 font-medium">Vehicle Photo</span>
                                <a href={resolveImageUrl(w.vehicles[0].vehicleImage)} target="_blank" rel="noopener noreferrer">
                                  <ImageWithFallback src={resolveImageUrl(w.vehicles[0].vehicleImage)} alt="Vehicle" className="w-12 h-12 object-cover rounded border hover:opacity-85" />
                                </a>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="flex gap-2">
                        <button onClick={() => handleVehicleStatus(w._id, w.vehicles[0].id, 'Rejected')} className="flex-1 bg-rose-100 hover:bg-rose-200 text-rose-700 py-1.5 rounded text-xs font-medium flex justify-center items-center gap-1"><X className="w-3.5 h-3.5" /> Reject Vehicle</button>
                      </div>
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
          <KpiCard label="Total" value={workers.length.toString()} delta="" trend="up" />
          <KpiCard label="Online Now" value={workers.filter((w: any) => w.onlineStatus).length.toString()} delta="" trend="up" />
          <KpiCard label="Pending Verifications" value={pendingWorkers.length.toString()} delta="" trend={pendingWorkers.length > 0 ? "down" : "up"} />
          <KpiCard label="Avg Rating" value={workers.length > 0 ? (workers.reduce((acc: number, w: any) => acc + (w.rating || 0), 0) / workers.filter((w: any) => w.rating > 0).length || 0).toFixed(1) : "0.0"} delta="" trend="up" />
        </div>
        <DataTable title="Worker Directory" columns={cols} rows={workers} onRowClick={(w) => { setEditingSection(null); setSelectedWorker(w); }} />
      </div>
    </AdminShell>
  );
}
