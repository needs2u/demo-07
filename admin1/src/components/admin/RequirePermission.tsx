import { Lock } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import { AdminShell } from "@/components/admin/AdminShell";
import { ADMIN_PAGES } from "@/lib/adminPages";

// Shown instead of a page the admin's role doesn't include — whether they
// clicked its (locked) sidebar link or typed the address directly.
export function AccessRestricted({ pageTitle }: { pageTitle?: string }) {
  const { hasPermission } = useAuth();
  const firstAllowed = ADMIN_PAGES.find((p) => hasPermission(p.key));
  return (
    <AdminShell>
      <div className="flex flex-col items-center justify-center h-[70vh] text-center px-6">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
          <Lock className="h-8 w-8 text-muted-foreground" />
        </div>
        <h2 className="text-lg font-semibold">Access restricted</h2>
        <p className="text-sm text-muted-foreground mt-1.5 max-w-sm">
          Your role doesn't have access to {pageTitle ? <span className="font-medium text-foreground">{pageTitle}</span> : "this page"}.
          Ask your super admin to give your role access in Roles &amp; Access.
        </p>
        {firstAllowed && (
          <Link
            to={firstAllowed.url as any}
            className="mt-5 inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Go to {firstAllowed.title}
          </Link>
        )}
      </div>
    </AdminShell>
  );
}

// Wraps a page: renders it only if the admin's role includes `permission`
// (a page key such as "page.partners"); otherwise the lock screen.
export function RequirePermission({ permission, children }: { permission: string; children: React.ReactNode }) {
  const { hasPermission } = useAuth();
  if (hasPermission(permission)) return <>{children}</>;
  const page = ADMIN_PAGES.find((p) => p.key === permission);
  return <AccessRestricted pageTitle={page?.title} />;
}
