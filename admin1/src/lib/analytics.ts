import { apiClient } from "@/lib/api";

// Admin panel usage → POST /api/analytics/events (App Analytics, app "admin"):
// which pages admins open and how long they stay. AdminShell calls
// trackPage on every page. Sent in batches; failures are ignored.

const FLUSH_MS = 20_000;
const DEVICE_KEY = "n2u_admin_analytics_device_id";
const SESSION_KEY = "n2u_admin_analytics_session_id";

type AdminEvent = { type: string; name: string; screen?: string | null; durationMs?: number; ts: number };

const randomId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
const stored = (storage: Storage | undefined, key: string) => {
  try {
    if (!storage) return randomId();
    let v = storage.getItem(key);
    if (!v) { v = randomId(); storage.setItem(key, v); }
    return v;
  } catch {
    return randomId();
  }
};

let queue: AdminEvent[] = [];
let current: string | null = null;
let startedAt = 0;
let timer: ReturnType<typeof setInterval> | null = null;

const flush = () => {
  if (queue.length === 0 || typeof window === "undefined") return;
  const events = queue.splice(0, 100);
  apiClient.post("/analytics/events", {
    app: "admin",
    deviceId: stored(window.localStorage, DEVICE_KEY),
    sessionId: stored(window.sessionStorage, SESSION_KEY),
    platform: "web",
    events,
  }).catch(() => {});
};

const endPage = () => {
  if (!current) return;
  queue.push({ type: "screen_view", name: current, durationMs: Date.now() - startedAt, ts: Date.now() });
  current = null;
};

const start = () => {
  if (timer || typeof window === "undefined") return;
  timer = setInterval(flush, FLUSH_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      const page = current;
      endPage();
      current = page;
      flush();
    } else if (current) {
      startedAt = Date.now();
    }
  });
};

// One call per page; the path's first segment names it ("/b2b" → "b2b").
export const trackPage = (pathname: string) => {
  start();
  const name = pathname === "/" ? "dashboard" : pathname.split("/").filter(Boolean)[0] || "dashboard";
  if (name === current) return;
  endPage();
  current = name;
  startedAt = Date.now();
};
