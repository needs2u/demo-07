import { cn } from "@/lib/utils";

const tones: Record<string, string> = {
  success: "bg-success/10 text-success border-success/20",
  warn: "bg-warning/15 text-warning-foreground/90 border-warning/30",
  danger: "bg-destructive/10 text-destructive border-destructive/20",
  info: "bg-info/10 text-info border-info/20",
  muted: "bg-muted text-muted-foreground border-border",
  primary: "bg-primary/10 text-primary border-primary/20",
};

const mapping: Record<string, keyof typeof tones> = {
  Active: "success", Verified: "success", Completed: "success", Success: "success", Resolved: "success", Online: "success",
  Pending: "warn", "In Review": "warn", "Under Review": "warn", Assigned: "warn", "En route": "info",
  "In progress": "info", Refunded: "info", Scheduled: "info", Expired: "muted",
  Failed: "danger", Blocked: "danger", Rejected: "danger", Escalated: "danger", Cancelled: "danger", Emergency: "danger",
  Restricted: "warn", High: "danger", Medium: "warn", Low: "muted", Normal: "muted",
  P1: "danger", P2: "warn", P3: "muted",
  Paid: "success", "Part paid": "warn", "Not paid": "danger",
  New: "primary", Contacted: "info", "Package assigned": "success", Declined: "danger",
  "Payment pending": "warn", "Plan ended": "danger", "On plan": "info", "Plan assigned": "success",
  Booking: "primary", Subscription: "info", Payout: "primary", Refund: "warn",
};

export function StatusBadge({ value }: { value: string }) {
  const tone = tones[mapping[value] ?? "muted"];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium uppercase tracking-wide", tone)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {value}
    </span>
  );
}
