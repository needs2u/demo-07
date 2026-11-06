import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";

export function KpiCard({
  label, value, delta, trend, hint, onClick, loading = false
}: { label: string; value: string; delta?: string; trend?: string; hint?: string; onClick?: () => void; loading?: boolean }) {
  const tone =
    trend === "up" ? "text-success" : trend === "down" ? "text-destructive" : trend === "warn" ? "text-warning-foreground/90" : "text-muted-foreground";
  const Icon = trend === "up" ? ArrowUpRight : trend === "down" ? ArrowDownRight : Minus;

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper 
      onClick={onClick}
      className={cn(
        "group relative rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/40 text-left w-full",
        onClick && "cursor-pointer hover:bg-accent/5"
      )}
    >
      <div className="flex items-start justify-between">
        <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
        {delta && !loading && (
          <span className={cn("inline-flex items-center gap-0.5 text-[11px] font-medium num", tone)}>
            <Icon className="h-3 w-3" />
            {delta}
          </span>
        )}
      </div>
      {loading
        ? <Skeleton className="mt-3 h-6 w-2/3" />
        : <div className="mt-2 text-2xl font-semibold tracking-tight text-foreground num">{value}</div>}
      {hint && <div className="mt-1 text-[11px] text-muted-foreground">{hint}</div>}
      <div className="absolute inset-x-0 bottom-0 h-0.5 origin-left scale-x-0 bg-primary transition-transform group-hover:scale-x-100" />
    </Wrapper>
  );
}
