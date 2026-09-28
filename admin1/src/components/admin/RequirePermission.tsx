import { ShieldAlert } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { AdminShell } from "@/components/admin/AdminShell";

// Hiding a page's sidebar link for a role that lacks its permission (see
// AppSidebar.tsx) only stops the accidental click — a restricted admin who
// already knows or guesses the URL (e.g. /settings, /roles) could still
// load the full page directly, since TanStack Router's file routes render
// unconditionally otherwise. Wrapping a route's page component with this
// closes that gap for the handful of pages sensitive enough to need it,
// without having to duplicate the check at the top of every route.
export function RequirePermission({ permission, children }: { permission: string; children: React.ReactNode }) {
  const { hasPermission } = useAuth();
  if (hasPermission(permission)) return <>{children}</>;
  return (
    <AdminShell>
      <div className="flex flex-col items-center justify-center h-[70vh] text-center px-6">
        <ShieldAlert className="h-10 w-10 text-muted-foreground mb-3" />
        <h2 className="text-lg font-semibold">Access restricted</h2>
        <p className="text-sm text-muted-foreground mt-1 max-w-sm">
          Your role doesn't have the "{permission}" permission needed to view this page. Ask an admin with Roles &amp; Access management to grant it if you need access.
        </p>
      </div>
    </AdminShell>
  );
}
