import { createFileRoute } from "@tanstack/react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { DataTable, Column } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Download, Eye } from "lucide-react";
import { useEffect, useState } from "react";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api";
import { toast } from "sonner";
import { exportAllDetails, exportFileName } from "@/lib/exportRows";

// Tickets raised by the earlier app carried the category inside the
// description, as "[Category: X | Subcategory: Y]". Read it back out so
// those tickets show the same way as new ones.
const withLegacyCategory = (ticket: any) => {
  if (ticket.category) return ticket;
  const match = /^\s*\[Category:\s*([^|\]]+)\|\s*Subcategory:\s*([^\]]+)\]\s*/i.exec(ticket.description || "");
  if (!match) return ticket;
  return {
    ...ticket,
    category: match[1].trim(),
    subcategory: match[2].trim(),
    description: (ticket.description || "").slice(match[0].length),
  };
};

export const Route = createFileRoute("/complaints")({
  component: ComplaintsPage,
});

function ComplaintsPage() {
  const [complaints, setComplaints] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [reply, setReply] = useState("");
  const [replySaving, setReplySaving] = useState(false);

  const fetchTickets = () => {
    apiClient.get('/tickets')
      .then(({ data }) => {
        const mappedData = data.map(withLegacyCategory).map((ticket: any) => ({
          ...ticket,
          displayId: ticket.id.substring(0, 8).toUpperCase(),
          customerName: ticket.user?.name || (ticket.worker?.name ? `${ticket.worker.name} (Partner)` : 'Unknown'),
          customerPhone: ticket.user?.phone || ticket.worker?.phone || '',
          service: [ticket.category, ticket.subcategory, ticket.subService].filter(Boolean).join(' / '),
          date: format(new Date(ticket.createdAt), "MMM d, yyyy"),
        }));
        setComplaints(mappedData);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    // Was a one-shot fetch on mount only — a new complaint filed while this
    // page was already open never showed up until a manual reload.
    fetchTickets();
    const intervalId = setInterval(fetchTickets, 30_000);
    window.addEventListener('focus', fetchTickets);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', fetchTickets);
    };
  }, []);

  const handleUpdateStatus = (id: string, newStatus: string) => {
    setStatusUpdating(true);
    apiClient.patch(`/tickets/${id}`, { status: newStatus }).then(() => {
      fetchTickets();
      if (selectedTicket) {
        setSelectedTicket({ ...selectedTicket, status: newStatus });
      }
      setStatusUpdating(false);
    }).catch(() => setStatusUpdating(false));
  };

  const openTicketDetails = (ticket: any) => {
    setSelectedTicket(ticket);
    setReply(ticket.adminResponse || "");
    setIsModalOpen(true);
  };

  // The reply is what the customer sees on the ticket in the app.
  const handleSaveReply = () => {
    if (!selectedTicket) return;
    setReplySaving(true);
    apiClient.patch(`/tickets/${selectedTicket.id}`, { adminResponse: reply })
      .then(() => {
        setSelectedTicket({ ...selectedTicket, adminResponse: reply.trim() });
        fetchTickets();
        toast.success(reply.trim() ? "Reply sent to the customer" : "Reply removed");
      })
      .catch((err) => toast.error(err?.response?.data?.message || "Could not save the reply"))
      .finally(() => setReplySaving(false));
  };

  // Was a bare <button> with no onClick at all — the ticket data it needs is
  // already loaded client-side (`complaints`), so this builds a real CSV
  // rather than needing a new backend endpoint.
  const handleExportLogs = () => {
    if (complaints.length === 0) {
      toast.error("No tickets to export");
      return;
    }
    // The usual columns first, then every other detail of each ticket
    // (who raised it, the partner, dates …), as a real Excel file.
    exportAllDetails(exportFileName("support-tickets"), "Support tickets", complaints, {
      first: [
        { key: "displayId", label: "Ticket ID" },
        { key: "subject", label: "Subject" },
        { key: "issueType", label: "Issue Type" },
        { key: "category", label: "Category" },
        { key: "subcategory", label: "Subcategory" },
        { key: "subService", label: "Sub-Service" },
        { key: "bookingId", label: "Booking ID" },
        { key: "customerName", label: "Customer" },
        { key: "customerPhone", label: "Phone" },
        { key: "priority", label: "Priority" },
        { key: "createdAt", label: "Date Created" },
        { key: "status", label: "Status" },
        { key: "description", label: "Description" },
        { key: "adminResponse", label: "Support Reply" },
      ],
      // Shorter copies of fields already written.
      skip: ["date", "service"],
    });
    toast.success(`Exported ${complaints.length} tickets`);
  };

  const cols: Column<any>[] = [
    { key: "displayId", label: "Ticket ID", mono: true },
    { key: "subject", label: "Subject" },
    { key: "issueType", label: "Issue Type" },
    { key: "service", label: "Service", render: (r) => <span className="text-xs">{r.service || "—"}</span> },
    { key: "customerName", label: "Customer" },
    { key: "priority", label: "Priority", render: (r) => <StatusBadge value={r.priority} /> },
    { key: "date", label: "Date Created", mono: true },
    { key: "status", label: "Status", status: true },
    { 
      key: "actions", 
      label: "Actions", 
      render: (r) => (
        <button 
          onClick={() => openTicketDetails(r)}
          className="flex items-center text-xs text-accent-foreground hover:bg-accent/70 bg-accent px-2 py-1 rounded-md"
        >
          <Eye className="w-3 h-3 mr-1" /> View Details
        </button>
      ) 
    },
  ];

  return (
    <AdminShell>
      <PageHeader
        title="Complaints & Support"
        description="Manage customer escalations, view ticket descriptions, and update statuses."
        actions={
          <button onClick={handleExportLogs} className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs hover:bg-accent"><Download className="h-3.5 w-3.5" /> Export logs</button>
        }
      />
      <div className="p-6">
        <DataTable title="All Tickets" columns={cols} rows={complaints} loading={loading} />
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          {selectedTicket && (
            <>
              <DialogHeader>
                <DialogTitle>Ticket #{selectedTicket.displayId}</DialogTitle>
                <DialogDescription>
                  Submitted on {format(new Date(selectedTicket.createdAt), "MMM d, yyyy h:mm a")} by {selectedTicket.customerName}
                  {selectedTicket.customerPhone ? ` · ${selectedTicket.customerPhone}` : ""}
                </DialogDescription>
              </DialogHeader>
              
              <div className="py-4">
                <div className="mb-4 flex flex-row items-start justify-between gap-4">
                  <div className="flex-1">
                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Subject</Label>
                    <p className="text-sm font-medium">{selectedTicket.subject}</p>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block text-right">Issue Type</Label>
                    <div className="bg-accent text-accent-foreground px-2 py-1 rounded-md text-xs font-semibold inline-block">
                      {selectedTicket.issueType}
                    </div>
                  </div>
                </div>
                
                {(selectedTicket.service || selectedTicket.bookingId) && (
                  <div className="mb-4 grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Service</Label>
                      <p className="text-sm">{[selectedTicket.category, selectedTicket.subcategory, selectedTicket.subService].filter(Boolean).join(" > ") || "—"}</p>
                    </div>
                    <div>
                      <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Related Booking</Label>
                      <p className="text-sm font-mono">{selectedTicket.bookingId ? `#${String(selectedTicket.bookingId).substring(0, 8).toUpperCase()}` : "—"}</p>
                    </div>
                  </div>
                )}

                <div className="mb-4">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Description</Label>
                  <div className="bg-slate-50 border border-slate-100 p-3 rounded-md min-h-[100px]">
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">{selectedTicket.description}</p>
                  </div>
                </div>

                <div className="mb-6">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Reply to customer</Label>
                  <textarea
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    maxLength={2000}
                    rows={3}
                    placeholder="Shown to the customer on this ticket in the app"
                    className="w-full rounded-md border border-input bg-background p-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <div className="mt-2 flex justify-end">
                    <button
                      onClick={handleSaveReply}
                      disabled={replySaving || reply.trim() === (selectedTicket.adminResponse || "")}
                      className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                    >
                      {replySaving ? "Saving..." : "Send reply"}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Status</Label>
                    <Select 
                      value={selectedTicket.status} 
                      onValueChange={(val) => handleUpdateStatus(selectedTicket.id, val)}
                      disabled={statusUpdating}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Open">Open</SelectItem>
                        <SelectItem value="In Progress">In Progress</SelectItem>
                        <SelectItem value="Resolved">Resolved</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 block">Priority</Label>
                    <div className="mt-2">
                      <StatusBadge value={selectedTicket.priority} />
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
