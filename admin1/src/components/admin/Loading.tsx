import { useEffect, useState } from "react";
import { useIsFetching } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";
import { Skeleton } from "@/components/ui/skeleton";

// Same layout as the opening screen in index.html, so handing over from one
// to the other doesn't move anything.
export function BrandLoader() {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-screen flex-col items-center justify-center gap-7 bg-background">
      <div className="rounded-xl bg-white p-2">
        <img src="/brand/logo-full.webp" width={168} height={130} alt="" />
      </div>
      <div className="brand-progress-track relative w-[168px]" />
    </div>
  );
}

// A thin bar across the top of the window, for changing page and for a page
// waiting on its first data. Polls of data already on screen don't count, and
// neither does hover prefetching (no page is waiting on those yet).
export function TopProgress() {
  const changingPage = useRouterState({ select: (s) => s.isLoading });
  const waitingForData = useIsFetching({
    predicate: (query) => query.state.status === "pending" && query.getObserversCount() > 0,
  }) > 0;
  const active = changingPage || waitingForData;
  const [shown, setShown] = useState(false);

  useEffect(() => {
    // A wait under 150 ms would only flicker.
    const timer = setTimeout(() => setShown(active), active ? 150 : 0);
    return () => clearTimeout(timer);
  }, [active]);

  if (!shown) return null;
  return <div role="progressbar" aria-label="Loading" className="brand-progress-track fixed inset-x-0 top-0 z-[60] rounded-none" />;
}

// The logo's four squares, for short waits inside a page: a chat opening, a
// list inside a dialog.
export function BrandSquares({ label = "Loading", className = "" }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-label={label} className={`flex items-center justify-center ${className}`}>
      <span className="brand-squares" aria-hidden="true"><i /><i /><i /><i /></span>
    </div>
  );
}

// Table rows only, for pages that draw their own <table>.
export function TableRowsSkeleton({ columns, rows = 6, label = "Loading" }: { columns: number; rows?: number; label?: string }) {
  return (
    <>
      {Array.from({ length: rows }, (_, row) => (
        <tr key={row} className="border-t border-border" role={row === 0 ? "status" : undefined} aria-label={row === 0 ? label : undefined}>
          {Array.from({ length: columns }, (_, column) => (
            <td key={column} className="px-3 py-3">
              <Skeleton className={`h-3 ${column === 0 ? "w-3/4" : "w-1/2"}`} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

// A whole table's worth, for a page that has no table on screen yet.
export function TableSkeleton({ rows = 8, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="rounded-lg border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border p-3">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-7 w-20" />
        <Skeleton className="ml-auto h-7 w-20" />
      </div>
      <div className="space-y-4 p-4">
        {Array.from({ length: rows }, (_, row) => (
          <div key={row} className="grid grid-cols-[2fr_1fr_1fr_1fr] gap-4">
            <Skeleton className="h-3" />
            <Skeleton className="h-3" />
            <Skeleton className="h-3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}

// For plans, coupons and other pages laid out as cards. Renders only the
// cards, so it can go straight inside a page's own grid.
export function CardsSkeleton({ count = 6, label = "Loading" }: { count?: number; label?: string }) {
  return (
    <>
      {Array.from({ length: count }, (_, card) => (
        <div key={card} role={card === 0 ? "status" : undefined} aria-label={card === 0 ? label : undefined} className="space-y-3 rounded-lg border border-border bg-card p-4">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
          <Skeleton className="h-7 w-24" />
        </div>
      ))}
    </>
  );
}

// For settings forms: a label and a field, a few times over.
export function FormSkeleton({ fields = 4, label = "Loading" }: { fields?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-5 p-1">
      {Array.from({ length: fields }, (_, field) => (
        <div key={field} className="space-y-2">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-9 w-full max-w-md" />
        </div>
      ))}
    </div>
  );
}

// A chart waiting for its code or its data: bars rather than a blank box, at
// the height the chart will take.
export function ChartSkeleton({ className = "h-[260px]", label = "Loading chart" }: { className?: string; label?: string }) {
  const bars = [45, 70, 55, 85, 60, 95, 75, 50];
  return (
    <div role="status" aria-label={label} className={`flex items-end gap-2 ${className}`}>
      {bars.map((height, bar) => (
        <Skeleton key={bar} className="flex-1" style={{ height: `${height}%` }} />
      ))}
    </div>
  );
}
