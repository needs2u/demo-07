import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { KpiCard } from "@/components/admin/KpiCard";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, resolveImageUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { RequirePermission } from "@/components/admin/RequirePermission";
import { useState } from "react";
import { MessageSquare, X, Flag, Eye, CheckCircle, IndianRupee, HandCoins } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/our-team-bookings")({
  head: () => ({ meta: [{ title: "Our Team Bookings — needs2u Admin" }, { name: "description", content: "Bookings routed to admin for manual worker assignment." }] }),
  component: OurTeamBookingsPage,
});

const BOOKING_STATUSES = ["Pending", "Accepted", "Arrived", "InProgress", "PaymentPending", "Completed", "Cancelled", "Quality Issue", "Verified"];

function OurTeamBookingsPage() {
  const [selectedChatBookingId, setSelectedChatBookingId] = useState<string | null>(null);
  const [selectedDetailsBookingId, setSelectedDetailsBookingId] = useState<string | null>(null);
  const [showFlagForm, setShowFlagForm] = useState(false);
  const [issueDescription, setIssueDescription] = useState("");
  const [isSubmittingIssue, setIsSubmittingIssue] = useState(false);
  const [showQualityForm, setShowQualityForm] = useState(false);
  const [qualityReason, setQualityReason] = useState("");
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedSubcategory, setSelectedSubcategory] = useState<string>("all");
  // "Needs Assignment" is the default view — that's the actual work queue for
  // this page; "All" and "Assigned" exist so admin can still audit/search
  // Our Team bookings that already have a worker.
  const [assignmentFilter, setAssignmentFilter] = useState<"all" | "unassigned" | "assigned">("unassigned");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [assignWorkerId, setAssignWorkerId] = useState<string>("");
  const [isAssigning, setIsAssigning] = useState(false);
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();

  const handleAssignWorker = async (bookingId: string) => {
    if (!assignWorkerId) return;
    setIsAssigning(true);
    try {
      await api.assignWorkerToBooking(bookingId, assignWorkerId);
      toast.success("Worker assigned");
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      setAssignWorkerId("");
    } catch (e) {
      toast.error("Failed to assign worker");
    } finally {
      setIsAssigning(false);
    }
  };

  const handleUpdateStatus = async (status: string, reason?: string) => {
    if (!selectedBooking) return;
    setIsUpdatingStatus(true);
    try {
      await api.updateBookingStatus(selectedBooking._id, status);
      if (reason) {
        await api.createTicket({
          subject: `Admin Flag: Quality Issue for Booking ${selectedBooking._id}`,
          description: reason,
          issueType: 'Quality Issue',
          userId: selectedBooking.customerId?._id || selectedBooking.customerId?.id || selectedBooking.customerId,
          workerId: selectedBooking.workerId?._id || selectedBooking.workerId?.id || selectedBooking.workerId,
        });
      }
      toast.success(`Job marked as ${status}`);
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      setShowQualityForm(false);
      setQualityReason("");
      if (status === 'Verified') {
        setSelectedDetailsBookingId(null);
      }
    } catch (e) {
      toast.error("Failed to update status");
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['bookings'],
    queryFn: api.getBookings,
    refetchInterval: 5000, // Poll every 5 seconds for real-time updates
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: api.getCategories,
  });

  const { data: subcategories = [] } = useQuery({
    queryKey: ['allSubcategories'],
    queryFn: api.getAllSubcategories,
  });

  // Only needed to populate the "Assign Worker" dropdown, itself gated
  // behind 'bookings.assign' — an admin with bookings.read but not
  // workers.read would otherwise fire this and get a 403 in the background
  // on every page load for a feature they can't even use.
  const { data: workers = [] } = useQuery({
    queryKey: ['workers'],
    queryFn: api.getWorkers,
    enabled: hasPermission('page.our-team-bookings'),
  });

  // This page is scoped to Our Team bookings only — a property visit always
  // routes to the property owner regardless of any subcategory/sub-service
  // setting, so it's excluded here the same way the Bookings page's own
  // "Routing" badge treats it as its own separate lane.
  const ourTeamBookings = bookings.filter((b: any) => !b.propertyId && b.resolvedServiceRequestType === 'Our Team');

  const filteredBookings = ourTeamBookings.filter((b: any) => {
    if (selectedCategory !== 'all' && b.subcategoryId?.categoryId !== selectedCategory) return false;

    if (selectedSubcategory !== 'all') {
      const bSubId = b.subcategoryId?._id || b.subcategoryId?.id;
      if (bSubId !== selectedSubcategory) return false;
    }

    if (assignmentFilter === 'unassigned' && b.workerId) return false;
    if (assignmentFilter === 'assigned' && !b.workerId) return false;

    if (statusFilter !== 'all' && b.status !== statusFilter) return false;

    return true;
  });

  const { data: chatHistory = [], isLoading: isChatLoading } = useQuery({
    queryKey: ['bookingChat', selectedChatBookingId],
    queryFn: () => selectedChatBookingId ? api.getBookingChat(selectedChatBookingId) : Promise.resolve([]),
    enabled: !!selectedChatBookingId,
    refetchInterval: selectedChatBookingId ? 3000 : false, // poll chat if open
  });

  const cols: Column<any>[] = [
    { key: "_id", label: "Booking ID", mono: true },
    { key: "serviceName", label: "Service" },
    { key: "customerId", label: "Customer", render: (r) => r.customerId?.name || 'Guest' },
    { key: "assignment", label: "Assignment", render: (r) => (
      r.workerId
        ? <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded-full font-medium">Assigned — {r.workerId.name}</span>
        : <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-full font-medium">Needs Assignment</span>
    ) },
    { key: "status", label: "Status", status: true, render: (r) => (
      <div className="flex flex-col gap-1 items-start">
        <StatusBadge value={r.status} />
        {r.rating && <span className="text-[10px] bg-slate-100 text-slate-600 px-1 rounded inline-flex items-center gap-0.5">⭐ {r.rating}</span>}
      </div>
    ) },
    { key: "totalAmount", label: "Amount", render: (r) => (
      <div className="flex flex-col gap-1 items-start">
        <span className="font-medium">₹{r.totalAmount}</span>
        <span className="text-[10px] text-muted-foreground whitespace-nowrap">
          (Taxes & Fees: {(r.subcategoryId?.gstRate ?? 18) + (r.subcategoryId?.convenienceRate ?? 10)}%)
        </span>
      </div>
    ) },
    { key: "createdAt", label: "Created At", mono: true, render: (r) => new Date(r.createdAt).toLocaleString() },
    { key: "actions", label: "Actions", render: (r) => (
      <div className="flex gap-2">
        <button
          onClick={() => {
            setSelectedChatBookingId(r._id);
            setShowFlagForm(false);
            setIssueDescription("");
          }}
          className="text-primary hover:bg-primary/10 flex items-center gap-1.5 text-xs border border-primary/20 px-2.5 py-1.5 rounded-md transition-colors"
        >
          <MessageSquare className="w-3.5 h-3.5" /> Chat
        </button>
        <button
          onClick={() => setSelectedDetailsBookingId(r._id)}
          className="text-slate-600 hover:bg-slate-100 flex items-center gap-1.5 text-xs border border-slate-200 px-2.5 py-1.5 rounded-md transition-colors"
        >
          <Eye className="w-3.5 h-3.5" /> Details
        </button>
      </div>
    ) }
  ];

  const selectedBooking = bookings.find((b: any) => b._id === selectedChatBookingId || b._id === selectedDetailsBookingId);

  const handleFlagIssue = async () => {
    if (!selectedBooking || !issueDescription.trim()) return;
    setIsSubmittingIssue(true);
    try {
      await api.createTicket({
        subject: `Admin Flag: Unusual Activity in Booking ${selectedBooking._id}`,
        description: issueDescription,
        issueType: 'Admin Review',
        userId: selectedBooking.customerId?._id || selectedBooking.customerId?.id || selectedBooking.customerId,
        workerId: selectedBooking.workerId?._id || selectedBooking.workerId?.id || selectedBooking.workerId,
      });
      toast.success("Issue logged successfully. It can be viewed in the Complaints section.");
      setIssueDescription("");
      setShowFlagForm(false);
    } catch (e) {
      toast.error("Failed to log issue");
    } finally {
      setIsSubmittingIssue(false);
    }
  };

  return (
    <RequirePermission permission="page.our-team-bookings">
    <AdminShell>
      <PageHeader
        title="Our Team Bookings"
        description="Services marked 'Our Team' arrive here unassigned — call the customer, then assign a worker."
      />
      <div className="p-6 space-y-5">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard label="Total (Our Team)" value={ourTeamBookings.length.toString()} delta="" trend="up" />
          <KpiCard
            label="Needs Assignment"
            value={ourTeamBookings.filter((b: any) => !b.workerId).length.toString()}
            delta=""
            trend={ourTeamBookings.some((b: any) => !b.workerId) ? "warn" : "up"}
          />
          <KpiCard label="Assigned" value={ourTeamBookings.filter((b: any) => !!b.workerId).length.toString()} delta="" trend="up" />
          <KpiCard label="Completed" value={ourTeamBookings.filter((b: any) => b.status === 'Completed').length.toString()} delta="" trend="up" />
        </div>

        <div className="flex flex-wrap gap-4 items-center bg-muted/30 p-4 rounded-xl border border-border">
          <div className="flex flex-col gap-1.5 w-56">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Assignment</label>
            <select
              className="border border-input rounded-lg px-3 py-2 text-sm bg-background shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={assignmentFilter}
              onChange={(e) => setAssignmentFilter(e.target.value as "all" | "unassigned" | "assigned")}
            >
              <option value="unassigned">Needs Assignment</option>
              <option value="assigned">Assigned</option>
              <option value="all">All</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5 w-56">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Booking Status</label>
            <select
              className="border border-input rounded-lg px-3 py-2 text-sm bg-background shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 w-56">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Category</label>
            <select
              className="border border-input rounded-lg px-3 py-2 text-sm bg-background shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setSelectedSubcategory('all');
              }}
            >
              <option value="all">All Categories</option>
              {categories.map((c: any) => (
                <option key={c.id || c._id} value={c.id || c._id}>{c.title || c.name}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 w-56">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Service</label>
            <select
              className="border border-input rounded-lg px-3 py-2 text-sm bg-background shadow-sm focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-50"
              value={selectedSubcategory}
              onChange={(e) => setSelectedSubcategory(e.target.value)}
              disabled={selectedCategory === 'all'}
            >
              <option value="all">All Services</option>
              {subcategories
                .filter((s: any) => selectedCategory === 'all' || s.categoryId === selectedCategory || s.categoryId?.id === selectedCategory)
                .map((s: any) => (
                <option key={s.id || s._id} value={s.id || s._id}>{s.name}</option>
              ))}
            </select>
          </div>
        </div>

        <DataTable title="Our Team Bookings" columns={cols} rows={filteredBookings} />
      </div>

      {/* Chat Modal */}
      {selectedChatBookingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-background rounded-xl shadow-2xl w-full max-w-md max-h-[85vh] flex flex-col border border-border">
            <div className="flex items-center justify-between border-b px-5 py-4 bg-muted/30">
              <div>
                <h3 className="font-bold text-foreground flex items-center gap-2">
                  Live Booking Chat
                  <button
                    onClick={() => setShowFlagForm(!showFlagForm)}
                    className="flex items-center gap-1 text-[10px] uppercase tracking-wider font-semibold bg-destructive/10 text-destructive hover:bg-destructive/20 px-2 py-1 rounded transition-colors"
                  >
                    <Flag className="w-3 h-3" /> Flag Issue
                  </button>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5 font-mono">{selectedChatBookingId}</p>
              </div>
              <button
                onClick={() => setSelectedChatBookingId(null)}
                className="p-1.5 hover:bg-accent rounded-md text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {showFlagForm && (
              <div className="p-4 bg-muted/50 border-b border-border">
                <p className="text-sm font-semibold text-foreground mb-2">Report Unusual Activity</p>
                <textarea
                  value={issueDescription}
                  onChange={(e) => setIssueDescription(e.target.value)}
                  placeholder="Describe the issue you noticed in the chat..."
                  className="w-full text-sm border border-input rounded-md p-2 bg-background mb-2 focus:outline-none focus:ring-1 focus:ring-primary min-h-[80px]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    onClick={() => setShowFlagForm(false)}
                    className="text-xs px-3 py-1.5 rounded-md hover:bg-accent text-foreground"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleFlagIssue}
                    disabled={isSubmittingIssue || !issueDescription.trim()}
                    className="text-xs bg-destructive text-destructive-foreground px-3 py-1.5 rounded-md font-medium disabled:opacity-50"
                  >
                    {isSubmittingIssue ? "Logging..." : "Log Issue"}
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {isChatLoading ? (
                <div className="flex items-center justify-center h-32">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                </div>
              ) : chatHistory.length === 0 ? (
                <div className="text-center text-muted-foreground text-sm py-10 bg-muted/20 rounded-lg border border-dashed border-border">
                  No messages exchanged yet.
                </div>
              ) : (
                chatHistory.map((msg: any) => (
                  <div key={msg._id} className={`flex flex-col ${msg.senderRole === 'worker' ? 'items-end' : 'items-start'}`}>
                    <span className="text-[10px] font-medium text-muted-foreground mb-1.5 px-1 uppercase tracking-wider">
                      {msg.senderRole === 'worker' ? 'Partner' : 'Customer'} • {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <div className={`px-4 py-2.5 rounded-2xl max-w-[85%] text-sm leading-relaxed shadow-sm ${
                      msg.senderRole === 'worker'
                        ? 'bg-primary text-primary-foreground rounded-tr-sm'
                        : 'bg-muted text-foreground border border-border/50 rounded-tl-sm'
                    }`}>
                      {msg.text}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {selectedDetailsBookingId && selectedBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-background rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col border border-border overflow-hidden">
            <div className="flex items-center justify-between border-b px-6 py-4 bg-muted/30">
              <div>
                <h3 className="font-bold text-foreground flex items-center gap-2">
                  Booking Details
                  <span className="text-[10px] bg-primary/10 text-primary px-2 py-0.5 rounded-full uppercase tracking-wider font-semibold">{selectedBooking.status}</span>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5 font-mono">{selectedBooking._id}</p>
              </div>
              <button
                onClick={() => setSelectedDetailsBookingId(null)}
                className="p-1.5 hover:bg-accent rounded-md text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h4 className="font-semibold text-sm border-b pb-2">Service Info</h4>
                  <div className="space-y-2 text-sm">
                    <p><span className="text-muted-foreground inline-block w-24">Service:</span> <span className="font-medium">{selectedBooking.serviceName}</span></p>
                    <p><span className="text-muted-foreground inline-block w-24">Amount:</span> <span className="font-medium">₹{selectedBooking.totalAmount}</span></p>
                    <p><span className="text-muted-foreground inline-block w-24">Date/Time:</span> <span className="font-medium">{selectedBooking.date} at {selectedBooking.time}</span></p>
                    <p><span className="text-muted-foreground inline-block w-24">Address:</span> <span className="font-medium">{typeof selectedBooking.address === 'object' ? `${selectedBooking.address.street || ''}, ${selectedBooking.address.city || ''}` : selectedBooking.address}</span></p>
                    {selectedBooking.dropAddress && (
                      <p><span className="text-muted-foreground inline-block w-24">Drop-off:</span> <span className="font-medium">{selectedBooking.dropAddress}</span></p>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <h4 className="font-semibold text-sm border-b pb-2">People</h4>
                  <div className="space-y-2 text-sm">
                    <p><span className="text-muted-foreground inline-block w-24">Customer:</span> <span className="font-medium">{selectedBooking.customerId?.name || 'Guest'}</span> {selectedBooking.customerId?.phone && <span className="text-muted-foreground">({selectedBooking.customerId.phone})</span>}</p>
                    <p><span className="text-muted-foreground inline-block w-24">Partner:</span> <span className="font-medium">{selectedBooking.workerId?.name || selectedBooking.propertyOwnerId?.name || 'Unassigned'}</span></p>
                  </div>
                  {selectedBooking.rating && (
                    <div className="mt-4 p-3 bg-muted/30 rounded-lg border border-border">
                      <p className="text-sm font-semibold mb-1">Customer Review</p>
                      <p className="text-sm">⭐ {selectedBooking.rating}/5</p>
                      {selectedBooking.review && <p className="text-xs text-muted-foreground mt-1 italic">"{selectedBooking.review}"</p>}
                    </div>
                  )}
                  {!selectedBooking.propertyId && !selectedBooking.workerId && selectedBooking.resolvedServiceRequestType === 'Our Team' && hasPermission('page.our-team-bookings') && (
                    <div className="mt-4 p-3 bg-amber-50 rounded-lg border border-amber-200 space-y-2">
                      <p className="text-sm font-semibold text-amber-800">Assign Worker (Our Team)</p>
                      <p className="text-xs text-amber-700">Call the customer first, then assign a worker below.</p>
                      <div className="flex gap-2">
                        <select
                          className="flex-1 h-9 rounded-md border border-input bg-background px-2 text-sm"
                          value={assignWorkerId}
                          onChange={(e) => setAssignWorkerId(e.target.value)}
                        >
                          <option value="">Select a worker...</option>
                          {workers
                            .filter((w: any) => (w.subcategories || []).some((s: any) => (s.id || s._id) === (selectedBooking.subcategoryId?._id || selectedBooking.subcategoryId?.id)))
                            .map((w: any) => (
                              <option key={w.id || w._id} value={w.id || w._id}>{w.name} ({w.phone})</option>
                            ))}
                        </select>
                        <button
                          onClick={() => handleAssignWorker(selectedBooking._id)}
                          disabled={!assignWorkerId || isAssigning}
                          className="text-xs bg-amber-600 text-white px-3 py-1.5 rounded-md font-medium disabled:opacity-50 whitespace-nowrap"
                        >
                          {isAssigning ? "Assigning..." : "Assign"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-semibold text-sm border-b pb-2">Service Proof Images</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div className="border rounded-lg overflow-hidden flex flex-col bg-slate-50">
                    <div className="p-2 border-b bg-slate-100 font-medium text-xs text-center text-slate-600">Before Service</div>
                    {selectedBooking.beforeImage ? (
                      <img src={resolveImageUrl(selectedBooking.beforeImage)} alt="Before Service" className="w-full h-48 object-cover" />
                    ) : (
                      <div className="h-48 flex items-center justify-center text-slate-400 text-xs italic">No image uploaded</div>
                    )}
                  </div>
                  <div className="border rounded-lg overflow-hidden flex flex-col bg-slate-50">
                    <div className="p-2 border-b bg-slate-100 font-medium text-xs text-center text-slate-600">After Service</div>
                    {selectedBooking.afterImage ? (
                      <img src={resolveImageUrl(selectedBooking.afterImage)} alt="After Service" className="w-full h-48 object-cover" />
                    ) : (
                      <div className="h-48 flex items-center justify-center text-slate-400 text-xs italic">No image uploaded</div>
                    )}
                  </div>
                </div>
              </div>

              {selectedBooking.callLogs && selectedBooking.callLogs.length > 0 && (
                <div className="space-y-4">
                  <h4 className="font-semibold text-sm border-b pb-2">Call Recordings</h4>
                  <div className="grid grid-cols-1 gap-3">
                    {selectedBooking.callLogs.map((call: any) => (
                      <div key={call.id} className="border rounded-lg p-3 bg-slate-50 flex flex-col gap-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-semibold">Call from: {call.from}</span>
                          <span className="text-muted-foreground">{new Date(call.startTime).toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-muted-foreground">To: {call.to}</span>
                          <span className={`px-2 py-0.5 rounded-full ${call.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-slate-200 text-slate-700'}`}>
                            {call.status}
                          </span>
                        </div>
                        {call.duration && (
                          <div className="text-xs text-muted-foreground">Duration: {call.duration}s</div>
                        )}
                        {call.recordingUrl ? (
                          <div className="mt-2">
                            <audio controls className="w-full h-8">
                              <source src={call.recordingUrl} type="audio/mpeg" />
                              Your browser does not support the audio element.
                            </audio>
                          </div>
                        ) : (
                          <div className="mt-2 text-xs italic text-slate-400">No recording available.</div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {showQualityForm && (
              <div className="p-4 border-t border-border bg-destructive/5 flex flex-col gap-2">
                <p className="text-sm font-semibold text-destructive">Report Quality Issue</p>
                <textarea
                  value={qualityReason}
                  onChange={(e) => setQualityReason(e.target.value)}
                  placeholder="Describe the quality issue..."
                  className="w-full text-sm border border-destructive/20 rounded-md p-2 bg-background min-h-[80px]"
                />
                <div className="flex justify-end gap-2">
                  <button onClick={() => setShowQualityForm(false)} className="text-xs px-3 py-1.5 rounded-md hover:bg-accent">Cancel</button>
                  <button
                    onClick={() => handleUpdateStatus('Quality Issue', qualityReason)}
                    disabled={isUpdatingStatus || !qualityReason.trim()}
                    className="text-xs bg-destructive text-destructive-foreground px-3 py-1.5 rounded-md font-medium disabled:opacity-50"
                  >
                    {isUpdatingStatus ? "Submitting..." : "Submit Issue"}
                  </button>
                </div>
              </div>
            )}
            <div className="p-4 border-t bg-muted/10 flex justify-end gap-3">
              <button
                onClick={() => {
                  // Dynamic Fees & Snapshotted values
                  const gstRate = selectedBooking.subcategoryId?.gstRate ?? 18;
                  const convenienceRate = selectedBooking.subcategoryId?.convenienceRate ?? 10;
                  const taxAmount = selectedBooking.gstAmount !== undefined ? selectedBooking.gstAmount.toFixed(2) : (selectedBooking.totalAmount * (gstRate / 100)).toFixed(2);
                  const convenienceAmount = selectedBooking.convenienceFee !== undefined ? selectedBooking.convenienceFee.toFixed(2) : (selectedBooking.totalAmount * (convenienceRate / 100)).toFixed(2);
                  const insuranceAmount = selectedBooking.insuranceFee !== undefined ? selectedBooking.insuranceFee.toFixed(2) : "0.00";
                  const chargesType = selectedBooking.chargesType || 'Inclusive';
                  const baseAmountStr = selectedBooking.baseAmount !== undefined ? selectedBooking.baseAmount.toFixed(2) : selectedBooking.totalAmount.toFixed(2);

                  // Map and Tracking
                  const hasTracking = selectedBooking.workerStartLat && selectedBooking.lat;
                  const mapUrl = hasTracking
                    ? `https://staticmap.openstreetmap.de/staticmap.php?center=${(selectedBooking.workerStartLat + selectedBooking.lat)/2},${(selectedBooking.workerStartLng + selectedBooking.lng)/2}&zoom=12&size=600x200&markers=${selectedBooking.workerStartLat},${selectedBooking.workerStartLng},lightblue-pushpin|${selectedBooking.lat},${selectedBooking.lng},red-pushpin`
                    : '';

                  const trackingHtml = hasTracking ? `
                    <div style="margin-top: 20px;">
                      <img src="${mapUrl}" style="width: 100%; border-radius: 8px; border: 1px solid #ddd;" />
                    </div>
                    <div style="margin-top: 15px; font-size: 0.9em; display: flex; justify-content: space-between; background: #f8fafc; padding: 15px; border-radius: 8px;">
                      <div>
                        <span style="color: #666">Start Location (Partner):</span><br/>
                        <strong>${selectedBooking.workerStartAddress || 'Unknown'}</strong><br/>
                        <span style="color: #666">Started: ${selectedBooking.startedAt ? new Date(selectedBooking.startedAt).toLocaleString() : 'N/A'}</span>
                      </div>
                      <div style="text-align: right">
                        <span style="color: #666">End Location (Customer):</span><br/>
                        <strong>${typeof selectedBooking.address === 'object' ? `${selectedBooking.address.street || ''}, ${selectedBooking.address.city || ''}` : selectedBooking.address}</strong><br/>
                        <span style="color: #666">Completed: ${selectedBooking.completedAt ? new Date(selectedBooking.completedAt).toLocaleString() : 'N/A'}</span>
                      </div>
                    </div>
                  ` : '';

                  // Customer Invoice
                  const invoiceHtml = `
                    <html>
                      <head>
                        <title>Customer Invoice - ${selectedBooking._id}</title>
                        <style>
                          body { font-family: sans-serif; padding: 40px; color: #333; max-width: 800px; margin: 0 auto; }
                          h1 { color: #2563eb; margin-bottom: 5px; }
                          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #eee; padding-bottom: 20px; margin-bottom: 30px; }
                          .row { display: flex; justify-content: space-between; padding: 15px 0; border-bottom: 1px solid #eee; }
                          .total { font-weight: bold; font-size: 1.2em; border-top: 2px solid #333; padding-top: 15px; margin-top: 20px; }
                          .details { margin-bottom: 30px; }
                          .label { color: #666; font-size: 0.9em; margin-bottom: 5px; }
                          .value { font-weight: 500; font-size: 1.1em; }
                        </style>
                      </head>
                      <body>
                        <div class="header">
                          <div>
                            <h1>Needs2U Services</h1>
                            <p>TAX INVOICE #${selectedBooking._id.substring(0,8).toUpperCase()}</p>
                          </div>
                          <div style="text-align: right">
                            <p>Date: ${selectedBooking.date}</p>
                            <p>Status: ${selectedBooking.status}</p>
                            <p>Payment: ${selectedBooking.paymentMethod || 'Cash'}</p>
                          </div>
                        </div>

                        <div class="details" style="display: flex; justify-content: space-between;">
                          <div>
                            <div class="label">Billed To</div>
                            <div class="value">${selectedBooking.customerId?.name || 'Guest'}</div>
                            <div style="color: #666; margin-top: 5px;">${typeof selectedBooking.address === 'object' ? `${selectedBooking.address.street || ''}, ${selectedBooking.address.city || ''}` : selectedBooking.address}</div>
                          </div>
                          <div style="text-align: right">
                            <div class="label">Service Partner</div>
                            <div class="value">${selectedBooking.workerId?.name || selectedBooking.propertyOwnerId?.name || 'Unassigned'}</div>
                          </div>
                        </div>

                        ${trackingHtml}

                        <div style="margin-top: 40px;">
                          <div class="row" style="background: #f8fafc; font-weight: bold; border-top: 1px solid #eee; padding: 15px 10px;">
                            <span>Description</span>
                            <span>Amount</span>
                          </div>
                          <div class="row" style="padding: 15px 10px;">
                            <span>Service Cost (${chargesType === 'Exclusive' ? 'Base Price' : 'Includes Taxes & Fees'})</span>
                            <span>₹${chargesType === 'Exclusive' ? baseAmountStr : selectedBooking.totalAmount}</span>
                          </div>
                          ${chargesType === 'Exclusive' ? `
                          <div class="row" style="padding: 5px 10px; font-size: 14px; color: #666; border: none;">
                            <span>Insurance Fee</span>
                            <span>₹${insuranceAmount}</span>
                          </div>
                          ` : ''}
                          <div class="row" style="padding: 5px 10px; font-size: 14px; color: #666; border: none;">
                            <span>${chargesType === 'Exclusive' ? 'Add Taxes and Fees' : 'Includes Taxes and Fees'} (${gstRate}% + ${convenienceRate}%)</span>
                            <span>₹${(Number(taxAmount) + Number(convenienceAmount)).toFixed(2)}</span>
                          </div>

                          <div class="row total" style="padding: 15px 10px;">
                            <span>Total Amount Paid</span>
                            <span>₹${selectedBooking.totalAmount}</span>
                          </div>
                        </div>

                        <div style="margin-top: 60px; text-align: center; color: #666; font-size: 0.9em;">
                          Thank you for choosing Needs2U Services!
                        </div>
                      </body>
                    </html>
                  `;
                  const printWindow = window.open('', '_blank');
                  if (printWindow) {
                    printWindow.document.write(invoiceHtml);
                    printWindow.document.close();
                    printWindow.focus();
                    setTimeout(() => { printWindow.print(); }, 250);
                  }
                }}
                className="text-sm px-4 py-2 border rounded-md hover:bg-slate-50 font-medium flex items-center gap-2"
              >
                <IndianRupee className="w-4 h-4" /> Customer Invoice
              </button>

              <button
                onClick={() => {
                  // Dynamic Fees & Snapshotted values
                  const gstRate = selectedBooking.subcategoryId?.gstRate ?? 18;
                  const convenienceRate = selectedBooking.subcategoryId?.convenienceRate ?? 10;
                  const total = selectedBooking.totalAmount;
                  const gstAmount = selectedBooking.gstAmount !== undefined ? selectedBooking.gstAmount.toFixed(2) : (total * (gstRate / 100)).toFixed(2);
                  const convenienceAmount = selectedBooking.convenienceFee !== undefined ? selectedBooking.convenienceFee.toFixed(2) : (total * (convenienceRate / 100)).toFixed(2);
                  const insuranceAmount = selectedBooking.insuranceFee !== undefined ? selectedBooking.insuranceFee.toFixed(2) : "0.00";
                  const platformFeeRate = selectedBooking.subcategoryId?.platformFee ?? 0;
                  const platformFeeAmount = selectedBooking.platformFee !== undefined ? selectedBooking.platformFee.toFixed(2) : (total * (platformFeeRate / 100)).toFixed(2);
                  const net = (total - Number(gstAmount) - Number(convenienceAmount) - Number(insuranceAmount) - Number(platformFeeAmount)).toFixed(2);
                  const totalDeductions = (Number(gstAmount) + Number(convenienceAmount) + Number(insuranceAmount) + Number(platformFeeAmount)).toFixed(2);
                  const isCash = !selectedBooking.paymentMethod || selectedBooking.paymentMethod === 'Cash' || selectedBooking.paymentMethod === 'COD';

                  // Map and Tracking
                  const hasTracking = selectedBooking.workerStartLat && selectedBooking.lat;
                  const mapUrl = hasTracking
                    ? `https://staticmap.openstreetmap.de/staticmap.php?center=${(selectedBooking.workerStartLat + selectedBooking.lat)/2},${(selectedBooking.workerStartLng + selectedBooking.lng)/2}&zoom=12&size=600x200&markers=${selectedBooking.workerStartLat},${selectedBooking.workerStartLng},lightblue-pushpin|${selectedBooking.lat},${selectedBooking.lng},red-pushpin`
                    : '';

                  const trackingHtml = hasTracking ? `
                    <div style="margin-top: 20px;">
                      <img src="${mapUrl}" style="width: 100%; border-radius: 8px; border: 1px solid #ddd;" />
                    </div>
                    <div style="margin-top: 15px; font-size: 0.9em; display: flex; justify-content: space-between; background: #f8fafc; padding: 15px; border-radius: 8px;">
                      <div>
                        <span style="color: #666">Started Trip At:</span><br/>
                        <strong>${selectedBooking.workerStartAddress || 'Unknown'}</strong><br/>
                        <span style="color: #666">${selectedBooking.startedAt ? new Date(selectedBooking.startedAt).toLocaleString() : 'N/A'}</span>
                      </div>
                      <div style="text-align: right">
                        <span style="color: #666">Completed Service At:</span><br/>
                        <strong>${typeof selectedBooking.address === 'object' ? `${selectedBooking.address.street || ''}, ${selectedBooking.address.city || ''}` : selectedBooking.address}</strong><br/>
                        <span style="color: #666">${selectedBooking.completedAt ? new Date(selectedBooking.completedAt).toLocaleString() : 'N/A'}</span>
                      </div>
                    </div>
                  ` : '';

                  // Partner Earnings Statement
                  const statementHtml = `
                    <html>
                      <head>
                        <title>Partner Earnings - ${selectedBooking._id}</title>
                        <style>
                          body { font-family: sans-serif; padding: 40px; color: #333; max-width: 800px; margin: 0 auto; background: #fafafa; }
                          .card { background: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.05); }
                          h1 { color: #10b981; margin-bottom: 5px; }
                          .header { border-bottom: 2px solid #eee; padding-bottom: 20px; margin-bottom: 30px; }
                          .row { display: flex; justify-content: space-between; padding: 15px 0; border-bottom: 1px solid #eee; }
                          .total { font-weight: bold; font-size: 1.2em; border-top: 2px solid #333; padding-top: 15px; margin-top: 20px; color: #10b981; }
                          .deduction { color: #ef4444; }
                          .settlement { background: ${isCash ? '#fef2f2' : '#ecfdf5'}; padding: 15px; border-radius: 8px; margin-top: 20px; text-align: center; font-weight: bold; color: ${isCash ? '#ef4444' : '#10b981'}; }
                        </style>
                      </head>
                      <body>
                        <div class="card">
                          <div class="header">
                            <h1>Earnings Statement</h1>
                            <p>Job #${selectedBooking._id.substring(0,8).toUpperCase()} • ${selectedBooking.date}</p>
                            <p>Partner: <strong>${selectedBooking.workerId?.name || selectedBooking.propertyOwnerId?.name || 'Unassigned'}</strong></p>
                          </div>

                          ${trackingHtml}

                          <h3>Earnings Breakdown</h3>
                          <div class="row">
                            <span>Amount Collected from Customer</span>
                            <span>₹${total}</span>
                          </div>
                          <div class="row deduction">
                            <span>Taxes and Fees (${gstRate}% + ${convenienceRate}%)</span>
                            <span>- ₹${(Number(gstAmount) + Number(convenienceAmount)).toFixed(2)}</span>
                          </div>
                          ${Number(insuranceAmount) > 0 ? `
                          <div class="row deduction">
                            <span>Insurance Fee Deduction</span>
                            <span>- ₹${insuranceAmount}</span>
                          </div>
                          ` : ''}
                          ${Number(platformFeeAmount) > 0 ? `
                          <div class="row deduction">
                            <span>Platform Fee</span>
                            <span>- ₹${platformFeeAmount}</span>
                          </div>
                          ` : ''}

                          <div class="row total">
                            <span>Net Earnings</span>
                            <span>₹${net}</span>
                          </div>

                          <div class="settlement">
                            ${isCash
                              ? `You collected ₹${total} in Cash. You owe the platform ₹${totalDeductions} for this job.`
                              : `Customer paid Online. Platform will transfer ₹${net} to your bank account.`
                            }
                          </div>
                        </div>
                      </body>
                    </html>
                  `;
                  const printWindow = window.open('', '_blank');
                  if (printWindow) {
                    printWindow.document.write(statementHtml);
                    printWindow.document.close();
                    printWindow.focus();
                    setTimeout(() => { printWindow.print(); }, 250);
                  }
                }}
                className="text-sm px-4 py-2 border rounded-md hover:bg-slate-50 font-medium flex items-center gap-2"
              >
                <HandCoins className="w-4 h-4" /> Partner Statement
              </button>
              <button
                onClick={() => {
                  setSelectedChatBookingId(selectedBooking._id);
                  setSelectedDetailsBookingId(null);
                }}
                className="text-sm px-4 py-2 border rounded-md hover:bg-slate-50 font-medium flex items-center gap-2"
              >
                <MessageSquare className="w-4 h-4" /> Message History
              </button>
              <button
                onClick={() => setShowQualityForm(!showQualityForm)}
                className="text-sm px-4 py-2 border border-destructive text-destructive rounded-md hover:bg-destructive/10 font-medium flex items-center gap-2"
              >
                <Flag className="w-4 h-4" /> Quality Issue
              </button>
              <button
                onClick={() => handleUpdateStatus('Verified')}
                disabled={isUpdatingStatus}
                className="text-sm px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 font-medium flex items-center gap-2 disabled:opacity-50"
              >
                <CheckCircle className="w-4 h-4" /> Approve Job Quality
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
    </RequirePermission>
  );
}
