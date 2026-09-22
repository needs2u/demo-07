import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Mean time from createdAt to updatedAt across resolved tickets — used by
// emergency.tsx and live-ops.tsx, which previously showed a fixed "2m 04s"
// / "0m" regardless of actual ticket data.
export function averageResolutionTime(tickets: { status: string; createdAt: string | Date; updatedAt: string | Date }[]): string {
  const resolved = tickets.filter(t => t.status === 'Resolved');
  if (resolved.length === 0) return '—';
  const totalMs = resolved.reduce((sum, t) => sum + (new Date(t.updatedAt).getTime() - new Date(t.createdAt).getTime()), 0);
  const avgSec = Math.max(0, Math.round(totalMs / resolved.length / 1000));
  const mins = Math.floor(avgSec / 60);
  const secs = avgSec % 60;
  return mins > 0 ? `${mins}m ${secs.toString().padStart(2, '0')}s` : `${secs}s`;
}
