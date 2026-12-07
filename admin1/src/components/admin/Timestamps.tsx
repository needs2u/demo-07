// Created / last-updated date and time for a record, as one table cell or
// as detail rows. Times are in the admin's own timezone, with seconds left
// out ("14 Oct 2026, 3:45 pm").

export const formatDateTime = (v: unknown): string => {
  if (!v) return "—";
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
};

// Updated more than a minute after it was created (a save straight after
// creating it doesn't count as an edit).
const wasEdited = (created: unknown, updated: unknown) => {
  if (!created || !updated) return false;
  return new Date(String(updated)).getTime() - new Date(String(created)).getTime() > 60_000;
};

export function TimestampCell({ createdAt, updatedAt }: { createdAt?: unknown; updatedAt?: unknown }) {
  return (
    <div className="text-xs leading-tight whitespace-nowrap">
      <div title="Created">{formatDateTime(createdAt)}</div>
      {wasEdited(createdAt, updatedAt) && (
        <div className="text-[11px] text-muted-foreground mt-0.5" title="Last updated">Updated {formatDateTime(updatedAt)}</div>
      )}
    </div>
  );
}

// Column definition for DataTable: newest-first data reads naturally.
export const timestampColumn = <T extends { createdAt?: unknown; updatedAt?: unknown }>(label = "Created / Updated") => ({
  key: "createdAt",
  label,
  render: (r: T) => <TimestampCell createdAt={r.createdAt} updatedAt={r.updatedAt} />,
  sortValue: (r: T) => timeValue(r.createdAt),
});

// A date as a number to sort by; null when there is none.
export const timeValue = (v: unknown): number | null => {
  if (!v) return null;
  const t = new Date(String(v)).getTime();
  return Number.isNaN(t) ? null : t;
};

// "Created … · Last updated …" line for a details view.
export function TimestampDetails({ createdAt, updatedAt, className = "" }: { createdAt?: unknown; updatedAt?: unknown; className?: string }) {
  return (
    <div className={`text-xs text-muted-foreground ${className}`}>
      Created {formatDateTime(createdAt)}
      {updatedAt ? <> · Last updated {formatDateTime(updatedAt)}</> : null}
    </div>
  );
}
