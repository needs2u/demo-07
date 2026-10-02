import { createFileRoute } from "@tanstack/react-router";
import { useState, useRef } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageHeader } from "@/components/admin/PageHeader";
import { KpiCard } from "@/components/admin/KpiCard";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Send,
  Plus,
  Pencil,
  Trash2,
  Sparkles,
  Smartphone,
  Tag,
  RefreshCw,
  Search,
  ExternalLink,
  Upload,
  Loader2,
  CheckCircle2,
  Image as ImageIcon,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toast } from "sonner";

export const Route = createFileRoute("/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications & Push Campaigns — needs2u Admin" },
      { name: "description", content: "Mobile push notifications, offer broadcasts, and templates management." },
    ],
  }),
  component: Notifications,
});

type NotificationTemplate = {
  id: string;
  name: string;
  title: string;
  body: string;
  category: "Offer" | "Update" | "Reminder" | "Alert" | "Promo";
  targetAudience: "ALL" | "CUSTOMERS" | "WORKERS";
  icon?: string;
  imageUrl?: string;
  route?: string;
  createdAt?: string;
  updatedAt?: string;
};

// Reusable Image Upload Widget with preview, upload spinner, and remove action
function ImageUploadWidget({
  value,
  onChange,
  label = "Banner Image (Optional)",
}: {
  value: string;
  onChange: (url: string) => void;
  label?: string;
}) {
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate size (max 8MB)
    if (file.size > 8 * 1024 * 1024) {
      toast.error("File too large. Please select an image under 8MB.");
      return;
    }

    try {
      setIsUploading(true);
      const res = await api.uploadImage(file);
      if (res?.url) {
        onChange(res.url);
        toast.success("Image uploaded successfully! 🎉");
      } else {
        throw new Error("No image URL returned");
      }
    } catch (err: any) {
      console.error("Upload error:", err);
      toast.error("Failed to upload image. Please try again.");
    } finally {
      setIsUploading(false);
      if (e.target) e.target.value = "";
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs font-semibold">{label}</Label>
        {value && (
          <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
            <CheckCircle2 className="h-3 w-3" /> Image attached
          </span>
        )}
      </div>

      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />

      {value ? (
        <div className="flex items-center gap-3 p-2.5 bg-muted/40 border border-border rounded-xl">
          <div className="relative w-16 h-12 rounded-lg overflow-hidden bg-slate-900 border border-border flex-shrink-0">
            <img
              src={value}
              alt="Uploaded Banner"
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLElement).style.display = "none";
              }}
            />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-foreground truncate">
              {value.split("/").pop() || "Uploaded banner"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5 truncate">
              Ready for mobile lock screen & in-app alerts
            </p>
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="h-8 px-2.5 text-xs"
            >
              {isUploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5 mr-1" />
              )}
              Change
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={isUploading}
              onClick={() => onChange("")}
              className="h-8 w-8 text-muted-foreground hover:text-destructive"
              title="Remove image"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          className="w-full h-14 border-dashed border-border hover:border-primary/50 hover:bg-primary/5 text-xs text-muted-foreground hover:text-foreground flex items-center justify-center gap-2 rounded-xl transition-all"
        >
          {isUploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span className="font-semibold text-primary">Uploading image...</span>
            </>
          ) : (
            <>
              <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                <Upload className="h-4 w-4" />
              </div>
              <div className="text-left">
                <div className="font-semibold text-foreground text-xs">Upload Banner Image</div>
                <div className="text-[10px] text-muted-foreground">Tap to browse PNG, JPG or WebP from your computer</div>
              </div>
            </>
          )}
        </Button>
      )}
    </div>
  );
}

function Notifications() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"campaigns" | "templates">("campaigns");

  // Push Compose Dialog State
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeForm, setComposeForm] = useState({
    title: "",
    message: "",
    category: "Offer",
    audience: "ALL",
    route: "",
    imageUrl: "",
  });

  // Template Form Dialog State
  const [templateDialogOpen, setTemplateDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Partial<NotificationTemplate> | null>(null);
  const [templateFilter, setTemplateFilter] = useState<string>("ALL");
  const [templateSearch, setTemplateSearch] = useState<string>("");

  // Queries
  const { data: campaigns = [], isLoading: campaignsLoading } = useQuery({
    queryKey: ["campaigns"],
    queryFn: api.getCampaigns,
    refetchInterval: 10000,
  });

  const { data: stats } = useQuery({
    queryKey: ["notification-stats"],
    queryFn: api.getNotificationStats,
    refetchInterval: 15000,
  });

  const { data: templates = [], isLoading: templatesLoading } = useQuery({
    queryKey: ["notification-templates"],
    queryFn: api.getNotificationTemplates,
  });

  // Mutations
  const dispatchCampaign = useMutation({
    mutationFn: (payload: any) => api.createCampaign(payload),
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["campaigns"] });
      queryClient.invalidateQueries({ queryKey: ["notification-stats"] });
      setComposeOpen(false);
      const inApp = `Saved to ${data.audience || 0} in-app feeds.`;
      if (!data.pushTokensFound) {
        toast.warning("No push sent — no registered devices", {
          description: `${inApp} None of the targeted accounts has a push token, so nothing reached a phone.`,
          duration: 10000,
        });
      } else if (data.pushFailed) {
        toast.warning(`Push sent to ${data.pushDelivered || 0} of ${data.pushTokensFound} devices`, {
          description: `${inApp} ${data.pushError || `${data.pushFailed} failed.`}`,
          duration: 10000,
        });
      } else {
        toast.success("Mobile Push Dispatched! 🚀", {
          description: `${inApp} Push sent to ${data.pushDelivered || 0} devices.`,
        });
      }
      setComposeForm({
        title: "",
        message: "",
        category: "Offer",
        audience: "ALL",
        route: "",
        imageUrl: "",
      });
    },
    onError: (err: any) => {
      toast.error("Failed to send push notification", {
        description: err.response?.data?.message || err.message,
      });
    },
  });

  const saveTemplateMutation = useMutation({
    mutationFn: async (template: Partial<NotificationTemplate>) => {
      if (template.id) {
        return await api.updateNotificationTemplate(template.id, template);
      } else {
        return await api.createNotificationTemplate(template);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-templates"] });
      setTemplateDialogOpen(false);
      setEditingTemplate(null);
      toast.success(editingTemplate?.id ? "Template updated" : "Template created successfully");
    },
    onError: (err: any) => {
      toast.error("Failed to save template", {
        description: err.response?.data?.message || err.message,
      });
    },
  });

  const deleteTemplateMutation = useMutation({
    mutationFn: (id: string) => api.deleteNotificationTemplate(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-templates"] });
      toast.success("Template deleted");
    },
    onError: (err: any) => {
      toast.error("Failed to delete template", {
        description: err.response?.data?.message || err.message,
      });
    },
  });

  // KPI calculations
  const totalSent = stats?.totalNotifications ?? campaigns.reduce((sum: number, c: any) => sum + parseInt(c.sent || "0", 10), 0);
  const totalRead = stats?.readNotifications ?? campaigns.reduce((sum: number, c: any) => sum + (c.readCount || 0), 0);
  const avgReadRate = stats?.avgReadRate ?? (totalSent > 0 ? `${((totalRead / totalSent) * 100).toFixed(1)}%` : "0.0%");
  const pushDevices = stats?.totalPushDevices ?? 0;

  // Template Handlers
  const handleOpenComposeWithTemplate = (tpl: NotificationTemplate) => {
    setComposeForm({
      title: tpl.title,
      message: tpl.body,
      category: tpl.category || "Offer",
      audience: tpl.targetAudience || "ALL",
      route: tpl.route || "",
      imageUrl: tpl.imageUrl || "",
    });
    setComposeOpen(true);
  };

  const handleApplyTemplateInCompose = (templateId: string) => {
    const tpl = templates.find((t: NotificationTemplate) => t.id === templateId);
    if (tpl) {
      setComposeForm({
        title: tpl.title,
        message: tpl.body,
        category: tpl.category || "Offer",
        audience: tpl.targetAudience || "ALL",
        route: tpl.route || "",
        imageUrl: tpl.imageUrl || "",
      });
      toast.info(`Loaded template: "${tpl.name}"`);
    }
  };

  const filteredTemplates = templates.filter((tpl: NotificationTemplate) => {
    const matchesCategory =
      templateFilter === "ALL" || tpl.category?.toUpperCase() === templateFilter.toUpperCase();
    const matchesSearch =
      !templateSearch ||
      tpl.name.toLowerCase().includes(templateSearch.toLowerCase()) ||
      tpl.title.toLowerCase().includes(templateSearch.toLowerCase()) ||
      tpl.body.toLowerCase().includes(templateSearch.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const getCategoryBadgeClass = (category: string) => {
    switch (category?.toUpperCase()) {
      case "OFFER":
        return "bg-emerald-500/10 text-emerald-600 border-emerald-500/20";
      case "PROMO":
        return "bg-purple-500/10 text-purple-600 border-purple-500/20";
      case "UPDATE":
        return "bg-blue-500/10 text-blue-600 border-blue-500/20";
      case "ALERT":
        return "bg-amber-500/10 text-amber-600 border-amber-500/20";
      case "REMINDER":
        return "bg-cyan-500/10 text-cyan-600 border-cyan-500/20";
      default:
        return "bg-slate-500/10 text-slate-600 border-slate-500/20";
    }
  };

  return (
    <AdminShell>
      <PageHeader
        title="Push Notifications & Campaigns"
        description="Broadcast mobile push notifications, promotional offers, and manage reusable message templates."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingTemplate({
                  name: "",
                  title: "",
                  body: "",
                  category: "Offer",
                  targetAudience: "ALL",
                  route: "",
                  imageUrl: "",
                });
                setTemplateDialogOpen(true);
              }}
              className="text-xs"
            >
              <Plus className="h-3.5 w-3.5 mr-1.5" /> New Template
            </Button>
            <Button
              size="sm"
              onClick={() => setComposeOpen(true)}
              className="bg-primary text-primary-foreground text-xs shadow-sm hover:bg-primary/90"
            >
              <Send className="h-3.5 w-3.5 mr-1.5" /> Send Push Notification
            </Button>
          </div>
        }
      />

      <div className="p-6 space-y-6">
        {/* KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KpiCard
            label="Total Notifications"
            value={totalSent.toLocaleString()}
            delta=""
            trend="up"
            hint="Delivered across all campaigns"
          />
          <KpiCard
            label="Mobile Push Devices"
            value={pushDevices > 0 ? pushDevices.toLocaleString() : `${stats?.usersWithPush || 0} users`}
            delta=""
            trend="up"
            hint="Active registered Expo push tokens"
          />
          <KpiCard
            label="Avg Read Rate"
            value={avgReadRate}
            delta=""
            trend="up"
            hint="Opened / total sent"
          />
          <KpiCard
            label="Saved Templates"
            value={templates.length.toString()}
            delta=""
            trend=""
            hint="Ready for instant re-use"
          />
        </div>

        {/* Tab Switcher */}
        <Tabs value={activeTab} onValueChange={(val: any) => setActiveTab(val)} className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
            <TabsList className="bg-muted/70">
              <TabsTrigger value="campaigns" className="text-xs flex items-center gap-1.5">
                <Send className="h-3.5 w-3.5" /> Push Campaigns ({campaigns.length})
              </TabsTrigger>
              <TabsTrigger value="templates" className="text-xs flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5" /> Notification Templates ({templates.length})
              </TabsTrigger>
            </TabsList>

            {activeTab === "templates" && (
              <div className="flex items-center gap-2">
                <div className="relative w-48">
                  <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <Input
                    placeholder="Search templates..."
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    className="pl-8 h-8 text-xs bg-card"
                  />
                </div>
                <Select value={templateFilter} onValueChange={setTemplateFilter}>
                  <SelectTrigger className="h-8 text-xs w-32 bg-card">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Types</SelectItem>
                    <SelectItem value="OFFER">Offers</SelectItem>
                    <SelectItem value="PROMO">Promos</SelectItem>
                    <SelectItem value="UPDATE">Updates</SelectItem>
                    <SelectItem value="ALERT">Alerts</SelectItem>
                    <SelectItem value="REMINDER">Reminders</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* TAB 1: CAMPAIGNS & RECENT BROADCASTS */}
          <TabsContent value="campaigns" className="space-y-4">
            <div className="rounded-lg border border-border bg-card overflow-hidden shadow-sm">
              <div className="border-b border-border px-4 py-3 flex items-center justify-between bg-muted/30">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Recent Push Campaigns</h3>
                  <p className="text-xs text-muted-foreground">
                    History of dispatched mobile push broadcasts and promotional messages
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => queryClient.invalidateQueries({ queryKey: ["campaigns"] })}
                  className="h-8 text-xs"
                >
                  <RefreshCw className="h-3.5 w-3.5 mr-1" /> Refresh
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/60">
                    <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="px-4 py-2.5 font-medium">Campaign Name</th>
                      <th className="px-4 py-2.5 font-medium">Message Body</th>
                      <th className="px-4 py-2.5 font-medium">Channel</th>
                      <th className="px-4 py-2.5 font-medium">Target</th>
                      <th className="px-4 py-2.5 font-medium text-right">Audience</th>
                      <th className="px-4 py-2.5 font-medium text-right">Read Rate</th>
                      <th className="px-4 py-2.5 font-medium">Date</th>
                      <th className="px-4 py-2.5 font-medium text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {campaignsLoading && (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-muted-foreground text-xs">
                          Loading campaigns...
                        </td>
                      </tr>
                    )}
                    {campaigns.length === 0 && !campaignsLoading && (
                      <tr>
                        <td colSpan={8} className="p-8 text-center text-muted-foreground text-xs">
                          No campaigns dispatched yet. Click "Send Push Notification" above to send your first offer!
                        </td>
                      </tr>
                    )}
                    {campaigns.map((c: any) => (
                      <tr key={c.id} className="hover:bg-accent/40 transition-colors">
                        <td className="px-4 py-3 font-semibold text-foreground max-w-[180px] truncate">
                          {c.name}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground max-w-[280px] truncate">
                          {c.message || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 rounded bg-blue-500/10 px-2 py-0.5 text-[10.5px] font-medium text-blue-600 border border-blue-500/20">
                            <Smartphone className="h-3 w-3" /> Push
                          </span>
                          {typeof c.pushTokens === "number" && (
                            <div
                              className={`mt-1 text-[10.5px] ${
                                c.pushFailed || !c.pushTokens ? "text-amber-600" : "text-muted-foreground"
                              }`}
                              title={c.pushError || undefined}
                            >
                              {c.pushTokens ? `${c.pushSent || 0}/${c.pushTokens} devices` : "No devices"}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1 rounded bg-slate-500/10 px-2 py-0.5 text-[10.5px] font-medium text-slate-700 dark:text-slate-300">
                            {c.category ? c.category.toUpperCase() : "PROMO"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-medium">{c.sent || c.audience}</td>
                        <td className="px-4 py-3 text-right font-mono text-emerald-600 font-semibold">
                          {c.readRate || "0.0%"}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                          {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "Just now"}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <StatusBadge value="Completed" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </TabsContent>

          {/* TAB 2: TEMPLATES (CRUD) */}
          <TabsContent value="templates" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {templatesLoading && (
                <div className="col-span-full p-8 text-center text-muted-foreground text-xs">
                  Loading templates...
                </div>
              )}
              {filteredTemplates.length === 0 && !templatesLoading && (
                <div className="col-span-full p-12 text-center border border-dashed border-border rounded-xl bg-card">
                  <Sparkles className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-50" />
                  <p className="text-sm font-semibold text-foreground">No templates found</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Try adjusting your filters or click "+ New Template" to add one.
                  </p>
                </div>
              )}
              {filteredTemplates.map((tpl: NotificationTemplate) => (
                <div
                  key={tpl.id}
                  className="rounded-xl border border-border bg-card p-4 flex flex-col justify-between shadow-sm hover:border-primary/40 transition-all group"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold border ${getCategoryBadgeClass(
                          tpl.category
                        )}`}
                      >
                        <Tag className="h-3 w-3" /> {tpl.category || "Offer"}
                      </span>
                      <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider bg-muted/60 px-2 py-0.5 rounded">
                        {tpl.targetAudience === "CUSTOMERS"
                          ? "Customers"
                          : tpl.targetAudience === "WORKERS"
                          ? "Workers"
                          : "All Users"}
                      </span>
                    </div>

                    <div>
                      <h4 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                        {tpl.name}
                      </h4>
                      <p className="text-xs font-semibold text-foreground/90 mt-1 line-clamp-1">
                        {tpl.title}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-3 leading-relaxed">
                        {tpl.body}
                      </p>
                    </div>

                    {tpl.imageUrl && (
                      <div className="w-full h-24 rounded-lg overflow-hidden bg-slate-900 border border-border">
                        <img
                          src={tpl.imageUrl}
                          alt={tpl.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLElement).style.display = "none";
                          }}
                        />
                      </div>
                    )}

                    {tpl.route && (
                      <div className="flex items-center gap-1 text-[11px] font-medium text-primary bg-primary/5 px-2 py-1 rounded w-fit">
                        <ExternalLink className="h-3 w-3" /> Opens {tpl.route}
                      </div>
                    )}
                  </div>

                  <div className="pt-4 mt-4 border-t border-border flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        onClick={() => {
                          setEditingTemplate(tpl);
                          setTemplateDialogOpen(true);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          if (confirm(`Are you sure you want to delete template "${tpl.name}"?`)) {
                            deleteTemplateMutation.mutate(tpl.id);
                          }
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>

                    <Button
                      size="sm"
                      onClick={() => handleOpenComposeWithTemplate(tpl)}
                      className="h-8 text-xs font-semibold bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground border border-primary/20"
                    >
                      <Send className="h-3 w-3 mr-1" /> Use Template
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* SEND PUSH NOTIFICATION MODAL WITH IMAGE UPLOAD & LIVE PREVIEW  */}
      {/* ------------------------------------------------------------- */}
      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="h-5 w-5 text-primary" /> Send Push Notification
            </DialogTitle>
            <DialogDescription>
              Broadcast a mobile push notification and in-app offer alert to your customers or service partners.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {/* Template quick loader */}
            {templates.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Load from Saved Template (Optional)</Label>
                <Select onValueChange={handleApplyTemplateInCompose}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue placeholder="Choose a template to autofill..." />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map((tpl: NotificationTemplate) => (
                      <SelectItem key={tpl.id} value={tpl.id}>
                        {tpl.name} ({tpl.category})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Category & Audience Row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Category / Type</Label>
                <Select
                  value={composeForm.category}
                  onValueChange={(val) => setComposeForm({ ...composeForm, category: val })}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Offer">🏷️ Offer / Discount</SelectItem>
                    <SelectItem value="Promo">🎁 Promotional</SelectItem>
                    <SelectItem value="Update">📣 Announcement</SelectItem>
                    <SelectItem value="Reminder">⏰ Reminder</SelectItem>
                    <SelectItem value="Alert">🚨 High Demand Alert</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Target Audience</Label>
                <Select
                  value={composeForm.audience}
                  onValueChange={(val) => setComposeForm({ ...composeForm, audience: val })}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">👥 All Users (Customers & Workers)</SelectItem>
                    <SelectItem value="CUSTOMERS">👤 Customers Only</SelectItem>
                    <SelectItem value="WORKERS">🛠️ Workers / Partners Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Title */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <Label className="text-xs font-semibold">Notification Title</Label>
                <span className="text-[10px] text-muted-foreground">{composeForm.title.length}/60</span>
              </div>
              <Input
                placeholder="e.g. 🎉 Special Offer: 20% Off Home Cleaning!"
                value={composeForm.title}
                maxLength={65}
                onChange={(e) => setComposeForm({ ...composeForm, title: e.target.value })}
                className="h-9 text-xs"
              />
            </div>

            {/* Message */}
            <div className="space-y-1.5">
              <div className="flex justify-between items-center">
                <Label className="text-xs font-semibold">Message Body</Label>
                <span className="text-[10px] text-muted-foreground">{composeForm.message.length}/200</span>
              </div>
              <Textarea
                placeholder="e.g. Use code WEEKEND20 at checkout to save on all services today. Tap to book now!"
                value={composeForm.message}
                maxLength={220}
                rows={3}
                onChange={(e) => setComposeForm({ ...composeForm, message: e.target.value })}
                className="text-xs resize-none"
              />
            </div>

            {/* Tap Action Route */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Tap Action Route (Optional)</Label>
              <Select
                value={composeForm.route}
                onValueChange={(val) => setComposeForm({ ...composeForm, route: val })}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="Default (Home)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Coupons">🎟️ Coupons & Offers</SelectItem>
                  <SelectItem value="Services">🛠️ Services Catalog</SelectItem>
                  <SelectItem value="RentalsHome">🏡 Rental Properties</SelectItem>
                  <SelectItem value="B2BMain">💼 B2B Marketplace</SelectItem>
                  <SelectItem value="Wallet">💳 Wallet Recharges</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Image Upload Widget */}
            <ImageUploadWidget
              value={composeForm.imageUrl}
              onChange={(url) => setComposeForm({ ...composeForm, imageUrl: url })}
              label="Banner Image (Optional)"
            />
          </div>

          <DialogFooter className="pt-4 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!composeForm.title.trim() || !composeForm.message.trim() || dispatchCampaign.isPending}
              onClick={() => dispatchCampaign.mutate(composeForm)}
              className="bg-primary text-primary-foreground font-semibold"
            >
              {dispatchCampaign.isPending ? (
                "Dispatching..."
              ) : (
                <>
                  <Send className="h-3.5 w-3.5 mr-1.5" /> Send Now
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ------------------------------------------------------------- */}
      {/* CREATE / EDIT TEMPLATE MODAL WITH IMAGE UPLOAD                */}
      {/* ------------------------------------------------------------- */}
      <Dialog open={templateDialogOpen} onOpenChange={setTemplateDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingTemplate?.id ? "Edit Notification Template" : "New Notification Template"}
            </DialogTitle>
            <DialogDescription>
              Create a reusable message template for seasonal offers, reminders, or updates.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3.5 pt-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Template Name</Label>
              <Input
                placeholder="e.g. Weekend Flash Sale 20%"
                value={editingTemplate?.name || ""}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, name: e.target.value })}
                className="h-9 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Category</Label>
                <Select
                  value={editingTemplate?.category || "Offer"}
                  onValueChange={(val: any) => setEditingTemplate({ ...editingTemplate, category: val })}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Offer">Offer</SelectItem>
                    <SelectItem value="Promo">Promo</SelectItem>
                    <SelectItem value="Update">Update</SelectItem>
                    <SelectItem value="Reminder">Reminder</SelectItem>
                    <SelectItem value="Alert">Alert</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Target Audience</Label>
                <Select
                  value={editingTemplate?.targetAudience || "ALL"}
                  onValueChange={(val: any) => setEditingTemplate({ ...editingTemplate, targetAudience: val })}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">All Users</SelectItem>
                    <SelectItem value="CUSTOMERS">Customers</SelectItem>
                    <SelectItem value="WORKERS">Workers</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Notification Title</Label>
              <Input
                placeholder="e.g. 🎉 Special Offer: Flat 20% OFF!"
                value={editingTemplate?.title || ""}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, title: e.target.value })}
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Message Body</Label>
              <Textarea
                placeholder="Enter the template message text..."
                value={editingTemplate?.body || ""}
                rows={3}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, body: e.target.value })}
                className="text-xs resize-none"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Link Route / Screen (Optional)</Label>
              <Select
                value={editingTemplate?.route || ""}
                onValueChange={(val) => setEditingTemplate({ ...editingTemplate, route: val })}
              >
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue placeholder="None (Home)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Coupons">Coupons Screen</SelectItem>
                  <SelectItem value="Services">Services Screen</SelectItem>
                  <SelectItem value="RentalsHome">Rentals Screen</SelectItem>
                  <SelectItem value="B2BMain">B2B Marketplace Screen</SelectItem>
                  <SelectItem value="Wallet">Wallet Screen</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Template Image Upload */}
            <ImageUploadWidget
              value={editingTemplate?.imageUrl || ""}
              onChange={(url) => setEditingTemplate({ ...editingTemplate, imageUrl: url })}
              label="Banner Image (Optional)"
            />
          </div>

          <DialogFooter className="pt-3 border-t border-border">
            <Button variant="outline" size="sm" onClick={() => setTemplateDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={
                !editingTemplate?.name?.trim() ||
                !editingTemplate?.title?.trim() ||
                !editingTemplate?.body?.trim() ||
                saveTemplateMutation.isPending
              }
              onClick={() => saveTemplateMutation.mutate(editingTemplate!)}
              className="bg-primary text-primary-foreground font-semibold"
            >
              {saveTemplateMutation.isPending ? "Saving..." : "Save Template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminShell>
  );
}
export default Notifications;
