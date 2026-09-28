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
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api";
import { toast } from "sonner";

export const Route = createFileRoute("/complaints")({
  component: ComplaintsPage,
});

function ComplaintsPage() {
  const [complaints, setComplaints] = useState<any[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const fetchTickets = () => {
    apiClient.get('/tickets')
      .then(({ data }) => {
        const mappedData = data.map((ticket: any) => ({
          ...ticket,
          displayId: ticket.id.substring(0, 8).toUpperCase(),
          customerName: ticket.user?.name || 'Unknown',
          date: format(new Date(ticket.createdAt), "MMM d, yyyy"),
        }));
        setComplaints(mappedData);
      })
      .catch(console.error);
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
    setIsModalOpen(true);
  };

  // Was a bare <button> with no onClick at all — the ticket data it needs is
  // already loaded client-side (`complaints`), so this builds a real CSV
  // rather than needing a new backend endpoint.
  const handleExportLogs = () => {
    if (complaints.length === 0) {
      toast.error("No tickets to export");
      return;
    }
    const headers = ["Ticket ID", "Subject", "Category", "Customer", "Priority", "Date Created", "Status", "Description"];
    const escapeCsv = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = complaints.map((c) => [
      c.displayId, c.subject, c.issueType, c.customerName, c.priority, c.date, c.status, c.description
    ].map(escapeCsv).join(","));
    const csv = [headers.map(escapeCsv).join(","), ...rows].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `support-tickets-${format(new Date(), "yyyy-MM-dd")}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success(`Exported ${complaints.length} tickets`);
  };

  const cols: Column<any>[] = [
    { key: "displayId", label: "Ticket ID", mono: true },
    { key: "subject", label: "Subject" },
    { key: "issueType", label: "Category" },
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
          className="flex items-center text-xs text-blue-600 hover:text-blue-700 bg-blue-50 px-2 py-1 rounded-md"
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
        <DataTable title="All Tickets" columns={cols} rows={complaints} />
      </div>

      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[500px]">
          {selectedTicket && (
            <>
              <DialogHeader>
                <DialogTitle>Ticket #{selectedTicket.displayId}</DialogTitle>
                <DialogDescription>
                  Submitted on {format(new Date(selectedTicket.createdAt), "MMM d, yyyy h:mm a")} by {selectedTicket.customerName}
                </DialogDescription>
              </DialogHeader>
              
              <div className="py-4">
                <div className="mb-4 flex flex-row items-start justify-between gap-4">
                  <div className="flex-1">
                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Subject</Label>
                    <p className="text-sm font-medium">{selectedTicket.subject}</p>
                  </div>
                  <div>
                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block text-right">Category</Label>
                    <div className="bg-blue-50 text-blue-700 px-2 py-1 rounded-md text-xs font-semibold inline-block">
                      {selectedTicket.issueType}
                    </div>
                  </div>
                </div>
                
                <div className="mb-6">
                  <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">Description</Label>
                  <div className="bg-slate-50 border border-slate-100 p-3 rounded-md min-h-[100px]">
                    <p className="text-sm text-slate-700 whitespace-pre-wrap">{selectedTicket.description}</p>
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
