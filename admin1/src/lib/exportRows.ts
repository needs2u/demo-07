// "Export" that gives every detail of each record, not only the columns a
// page shows. Writes a real Excel file (.xlsx, see lib/xlsx.ts).
//
// Columns: the ones asked for first (a page's own columns, in its order),
// then every other field the records carry, in the order first seen.
//   - a nested record (e.g. a partner's KYC, a ticket's user) is spread into
//     its own columns: "Kyc › Status", "Kyc › Aadhaar Number" …
//   - a list is written in one cell, separated by "; " (a list of records by
//     their name or title)
//   - dates are written in India time, Yes/No for true/false, numbers as
//     numbers (so amounts can be summed)
// Passwords, hashes, tokens, codes and secrets are never written.
import { downloadXlsx, XlsxCell, XlsxColumn } from "./xlsx";

const SECRET = /(password|hash|secret|token|otp|salt|apikey|api_key|privatekey|cvv|pin$)/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
// Excel refuses a cell longer than this.
const MAX_CELL = 32000;
// How deep nested records are spread into columns; deeper ones are written
// as text.
const MAX_DEPTH = 2;

export interface ExportColumn<T = any> {
  // The field it shows (dotted for a nested one, e.g. "kyc.status"); the
  // same field is then not repeated among "every other field".
  key?: string;
  label: string;
  // What to write, when it is not simply the field's value.
  value?: (row: T) => unknown;
}

// "walletBalance" → "Wallet Balance", "kyc.aadhaarNumber" → "Kyc › Aadhaar Number"
export const fieldLabel = (key: string): string =>
  key
    .split(".")
    .map((part) =>
      part
        .replace(/^_+/, "")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[_-]+/g, " ")
        .replace(/\bid\b/gi, "ID")
        .replace(/^./, (c) => c.toUpperCase()),
    )
    .join(" › ");

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date);

const withoutSecrets = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(withoutSecrets);
  if (isPlainObject(v)) return Object.fromEntries(Object.entries(v).filter(([k]) => !SECRET.test(k)).map(([k, x]) => [k, withoutSecrets(x)]));
  return v;
};

// One record in a list, in a word or two.
const summary = (v: Record<string, unknown>): string => {
  const named = v.name ?? v.title ?? v.label ?? v.subject ?? v.number;
  if (named != null && typeof named !== "object") return String(named);
  return JSON.stringify(withoutSecrets(v));
};

const dateText = (d: Date) =>
  Number.isNaN(d.getTime()) ? "" : d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const cellOf = (v: unknown): XlsxCell => {
  if (v == null) return "";
  if (typeof v === "number") return Number.isFinite(v) ? v : "";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (v instanceof Date) return dateText(v);
  if (typeof v === "string") return (ISO_DATE.test(v) ? dateText(new Date(v)) : v).slice(0, MAX_CELL);
  if (Array.isArray(v)) {
    return v
      .map((x) => (isPlainObject(x) ? summary(x) : x instanceof Date ? dateText(x) : String(x ?? "")))
      .filter(Boolean)
      .join("; ")
      .slice(0, MAX_CELL);
  }
  if (isPlainObject(v)) return summary(v).slice(0, MAX_CELL);
  return String(v).slice(0, MAX_CELL);
};

// { kyc: { status: "x" } } → { "kyc.status": "x" }, secrets left out.
export const flattenRecord = (row: Record<string, unknown>, prefix = "", depth = 0, out: Record<string, unknown> = {}) => {
  for (const [key, value] of Object.entries(row || {})) {
    if (key.startsWith("__") || SECRET.test(key)) continue;
    const path = `${prefix}${key}`;
    if (isPlainObject(value) && depth < MAX_DEPTH) flattenRecord(value, `${path}.`, depth + 1, out);
    else out[path] = value;
  }
  return out;
};

// Every field of every row, after `first`. `skip` drops fields by key (e.g.
// a "wallet" that is only a formatted copy of "walletBalance").
export const exportAllDetails = <T extends Record<string, any>>(
  fileName: string,
  sheetName: string,
  rows: T[],
  options: { first?: ExportColumn<T>[]; skip?: string[] } = {},
): number => {
  const first = options.first ?? [];
  const skip = new Set(options.skip ?? []);
  const flat = rows.map((row) => flattenRecord(row));
  const covered = new Set(first.map((c) => c.key).filter(Boolean) as string[]);
  const rest: string[] = [];
  const seen = new Set<string>();
  for (const record of flat) {
    for (const key of Object.keys(record)) {
      if (seen.has(key)) continue;
      seen.add(key);
      // A field shown already, or one inside a nested record shown already.
      if (covered.has(key) || [...covered].some((c) => key.startsWith(`${c}.`)) || skip.has(key)) continue;
      rest.push(key);
    }
  }
  // A column empty on every row is left out.
  const restUsed = rest.filter((key) => flat.some((record) => cellOf(record[key]) !== ""));
  const data: XlsxCell[][] = rows.map((row, i) => [
    ...first.map((c) => cellOf(c.value ? c.value(row) : c.key ? (flat[i][c.key] ?? row[c.key]) : "")),
    ...restUsed.map((key) => cellOf(flat[i][key])),
  ]);
  // Wide enough for the header and the longer values, up to a point.
  const headers = [...first.map((c) => c.label), ...restUsed.map(fieldLabel)];
  const columns: XlsxColumn[] = headers.map((header, ci) => ({
    header,
    width: Math.min(50, Math.max(header.length + 2, 10, ...data.slice(0, 300).map((r) => String(r[ci] ?? "").length + 2))),
  }));
  downloadXlsx(fileName, sheetName.slice(0, 31), columns, data);
  return rows.length;
};

// "users-2026-12-02"
export const exportFileName = (what: string) => `needs2u-${what}-${new Date().toISOString().slice(0, 10)}`;
