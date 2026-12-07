import { ReactNode, useMemo, useState, isValidElement } from "react";
import { ArrowUpDown, Check, Download, Filter, Search, SlidersHorizontal, X } from "lucide-react";
import { StatusBadge } from "./StatusBadge";
import { TableRowsSkeleton } from "./Loading";
import { toast } from "sonner";
import { exportAllDetails, exportFileName } from "@/lib/exportRows";

export type Column<T> = {
  key: keyof T | string;
  label: string;
  className?: string;
  render?: (row: T) => ReactNode;
  status?: boolean;
  mono?: boolean;
  // What the column sorts by, when the shown text doesn't sort right (dates:
  // "10 Nov 2026" would otherwise sort by the day number).
  sortValue?: (row: T) => number | string | null | undefined;
};

function nodeToText(n: ReactNode): string {
  if (n == null || typeof n === "boolean") return "";
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (Array.isArray(n)) return n.map(nodeToText).join(" ");
  if (isValidElement(n)) {
    // If it's an image element, return its source URL for the CSV export
    if (n.type === "img") {
      return String((n.props as any).src || "");
    }
    // A component that takes its text as a prop (<StatusBadge value="Paid" />).
    const props = n.props as any;
    if (props?.children == null && typeof props?.value === "string") return props.value;
    return nodeToText(props?.children);
  }
  return "";
}

export function DataTable<T extends Record<string, any>>({
  columns, rows, toolbar = true, title, pageSize = 12, onRowClick, loading = false,
}: { columns: Column<T>[]; rows: T[]; toolbar?: boolean; title?: string; pageSize?: number; onRowClick?: (row: T) => void; loading?: boolean }) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [showCols, setShowCols] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [activeFilters, setActiveFilters] = useState<Record<string, Set<string>>>({});

  // status filter options derived from data
  const statusCols = columns.filter((c) => c.status);
  const statusOptions = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    statusCols.forEach((c) => {
      const set = new Set<string>();
      rows.forEach((r) => {
        const raw = c.render ? nodeToText(c.render(r)) : String(r[c.key as keyof T] ?? "");
        if (raw) set.add(raw);
      });
      map[String(c.key)] = set;
    });
    return map;
  }, [rows, columns]);

  const filtered = useMemo(() => {
    let out = rows;
    if (query.trim()) {
      const q = query.toLowerCase();
      out = out.filter((r) =>
        columns.some((c) => {
          const v = c.render ? nodeToText(c.render(r)) : String(r[c.key as keyof T] ?? "");
          return v.toLowerCase().includes(q);
        }),
      );
    }
    Object.entries(activeFilters).forEach(([k, set]) => {
      if (set.size === 0) return;
      const col = columns.find((c) => String(c.key) === k);
      if (!col) return;
      out = out.filter((r) => {
        const v = col.render ? nodeToText(col.render(r)) : String(r[col.key as keyof T] ?? "");
        return set.has(v);
      });
    });
    if (sortKey) {
      const col = columns.find((c) => String(c.key) === sortKey);
      if (col) {
        out = [...out].sort((a, b) => {
          if (col.sortValue) {
            // Rows with no value go last, whichever way it is sorted.
            const as = col.sortValue(a), bs = col.sortValue(b);
            const aNone = as == null || as === "", bNone = bs == null || bs === "";
            if (aNone || bNone) return aNone === bNone ? 0 : aNone ? 1 : -1;
            const cmp = typeof as === "number" && typeof bs === "number" ? as - bs : String(as).localeCompare(String(bs));
            return sortDir === "asc" ? cmp : -cmp;
          }
          const av = col.render ? nodeToText(col.render(a)) : a[col.key as keyof T];
          const bv = col.render ? nodeToText(col.render(b)) : b[col.key as keyof T];
          const an = typeof av === "number" ? av : parseFloat(String(av).replace(/[^\d.-]/g, ""));
          const bn = typeof bv === "number" ? bv : parseFloat(String(bv).replace(/[^\d.-]/g, ""));
          const cmp = !isNaN(an) && !isNaN(bn) ? an - bn : String(av).localeCompare(String(bv));
          return sortDir === "asc" ? cmp : -cmp;
        });
      }
    }
    return out;
  }, [rows, query, activeFilters, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const visibleCols = columns.filter((c) => !hidden.has(String(c.key)));

  const toggleSort = (k: string) => {
    if (sortKey === k) setSortDir(sortDir === "asc" ? "desc" : "asc");
    else { setSortKey(k); setSortDir("asc"); }
  };

  // Every detail of the rows shown (search and filters applied): the
  // table's columns first, as they read on screen, then every other field
  // each record carries (lib/exportRows.ts). Buttons-only columns are left
  // out. Was the visible columns only.
  const exportExcel = () => {
    const shown = visibleCols.filter((c) => !/^actions?$/i.test(String(c.key)) && c.label.trim() !== "" && !/^actions?$/i.test(c.label.trim()));
    const count = exportAllDetails(exportFileName((title || "export").toLowerCase().replace(/[^a-z0-9]+/g, "-")), title || "Export", filtered, {
      first: shown.map((c) => ({
        key: String(c.key),
        label: c.label,
        value: (r: T) => {
          if (!c.render) return r[c.key as keyof T];
          const v = c.render(r);
          return isValidElement(v) && v.type === "img" ? String((v.props as any).src || "") : nodeToText(v);
        },
      })),
    });
    toast.success(`Exported ${count} rows with all their details to Excel`);
  };

  const toggleFilter = (k: string, v: string) => {
    setActiveFilters((prev) => {
      const next = { ...prev };
      const set = new Set(next[k] ?? []);
      if (set.has(v)) set.delete(v); else set.add(v);
      next[k] = set;
      return next;
    });
    setPage(1);
  };

  const clearFilters = () => { setActiveFilters({}); setQuery(""); setPage(1); };
  const activeCount = Object.values(activeFilters).reduce((n, s) => n + s.size, 0);

  return (
    <div className="rounded-lg border border-border bg-card">
      {toolbar && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2 relative">
          {title && <div className="text-sm font-medium text-foreground mr-2">{title}</div>}
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(1); }}
              placeholder="Search"
              className="h-7 w-56 rounded-md border border-input bg-background pl-7 pr-2 text-xs focus:outline-none focus:ring-2 focus:ring-ring/40"
            />
          </div>
          <div className="relative">
            <button
              onClick={() => { setShowFilters((s) => !s); setShowCols(false); }}
              className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2 py-1 text-xs hover:bg-accent"
            >
              <Filter className="h-3 w-3" /> Filters{activeCount ? ` · ${activeCount}` : ""}
            </button>
            {showFilters && (
              <div className="absolute z-20 mt-1 w-72 max-h-[60vh] overflow-y-auto rounded-md border border-border bg-popover p-3 shadow-md">
                {statusCols.length === 0 && <div className="text-xs text-muted-foreground">No filterable columns</div>}
                {statusCols.map((c) => (
                  <div key={String(c.key)} className="mb-2">
                    <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{c.label}</div>
                    <div className="flex flex-wrap gap-1">
                      {[...(statusOptions[String(c.key)] ?? [])].map((opt) => {
                        const on = activeFilters[String(c.key)]?.has(opt);
                        return (
                          <button
                            key={opt}
                            onClick={() => toggleFilter(String(c.key), opt)}
                            className={`rounded-full border px-2 py-0.5 text-[11px] ${on ? "border-primary bg-primary/10 text-foreground" : "border-input bg-background text-muted-foreground hover:bg-accent"}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t border-border pt-2">
                  <button onClick={clearFilters} className="text-[11px] text-muted-foreground hover:text-foreground">Clear all</button>
                  <button onClick={() => setShowFilters(false)} className="text-[11px] font-medium text-primary">Done</button>
                </div>
              </div>
            )}
          </div>
          <div className="relative">
            <button
              onClick={() => { setShowCols((s) => !s); setShowFilters(false); }}
              className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2 py-1 text-xs hover:bg-accent"
            >
              <SlidersHorizontal className="h-3 w-3" /> Columns
            </button>
            {showCols && (
              <div className="absolute z-20 mt-1 w-52 rounded-md border border-border bg-popover p-2 shadow-md">
                {columns.map((c) => {
                  const k = String(c.key);
                  const on = !hidden.has(k);
                  return (
                    <button
                      key={k}
                      onClick={() => setHidden((prev) => { const n = new Set(prev); on ? n.add(k) : n.delete(k); return n; })}
                      className="flex w-full items-center justify-between rounded px-2 py-1 text-xs hover:bg-accent"
                    >
                      <span>{c.label}</span>
                      {on ? <Check className="h-3 w-3 text-primary" /> : <X className="h-3 w-3 text-muted-foreground" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          {(activeCount > 0 || query) && (
            <button onClick={clearFilters} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground">
              <X className="h-3 w-3" /> Clear
            </button>
          )}
          <div className="ml-auto flex items-center gap-2">
            <span className="text-[11px] text-muted-foreground num">{filtered.length} rows</span>
            <button onClick={exportExcel} className="inline-flex items-center gap-1 rounded-md border border-input bg-background px-2 py-1 text-xs hover:bg-accent">
              <Download className="h-3 w-3" /> Export
            </button>
          </div>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-muted/60 backdrop-blur">
            <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
              {visibleCols.map((c) => (
                <th key={String(c.key)} className={`px-3 py-2 font-medium ${c.className ?? ""}`}>
                  <button onClick={() => toggleSort(String(c.key))} className="inline-flex items-center gap-1 hover:text-foreground">
                    {c.label}
                    <ArrowUpDown className={`h-3 w-3 ${sortKey === String(c.key) ? "text-primary opacity-100" : "opacity-50"}`} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 && (loading
              ? <TableRowsSkeleton columns={visibleCols.length} rows={8} label={`Loading ${title || "rows"}`} />
              : <tr><td colSpan={visibleCols.length} className="px-3 py-10 text-center text-xs text-muted-foreground">No results match your filters</td></tr>
            )}
            {pageRows.map((row, i) => (
              <tr 
                key={i} 
                onClick={() => onRowClick?.(row)}
                className={`border-t border-border hover:bg-accent/40 transition-colors ${onRowClick ? "cursor-pointer" : ""}`}
              >
                {visibleCols.map((c) => {
                  const v = c.render ? c.render(row) : row[c.key as keyof T];
                  return (
                    <td key={String(c.key)} className={`px-3 py-2 align-middle ${c.className ?? ""} ${c.mono ? "num font-mono text-[11.5px]" : ""}`}>
                      {c.status && (!c.render || typeof v === "string") ? <StatusBadge value={String(v)} /> : (v as ReactNode)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-border px-3 py-2 text-[11px] text-muted-foreground">
        <span>Page {safePage} of {totalPages}</span>
        <div className="flex gap-1">
          <button
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border border-input bg-background px-2 py-0.5 hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed"
          >Prev</button>
          <button
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded border border-input bg-background px-2 py-0.5 hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed"
          >Next</button>
        </div>
      </div>
    </div>
  );
}
