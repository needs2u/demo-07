import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  Navigate,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { ADMIN_PAGES, pageForPath } from "../lib/adminPages";
import { AccessRestricted } from "../components/admin/RequirePermission";

import { AuthProvider, useAuth } from "../lib/auth";
import appCss from "../styles.css?url";
import { Login } from "../components/admin/Login";
import { Toaster } from "sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <AuthProvider>
      <AuthGuard />
      <Toaster position="top-right" richColors />
    </AuthProvider>
  );
}

function AuthGuard() {
  const { admin, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!admin) {
    return <Login />;
  }

  return <PageAccessGuard />;
}

// Every admin page is checked here, before the page itself loads (so it
// never fetches data it isn't allowed to): pages the role doesn't include
// show the lock screen. An admin without Dashboard access who lands on "/"
// (e.g. right after login) is taken to their first allowed page instead.
function PageAccessGuard() {
  const { hasPermission } = useAuth();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const page = pageForPath(pathname);

  if (!page || hasPermission(page.key)) return <Outlet />;

  if (page.url === "/") {
    const firstAllowed = ADMIN_PAGES.find((p) => hasPermission(p.key));
    if (firstAllowed) return <Navigate to={firstAllowed.url as any} replace />;
  }
  return <AccessRestricted pageTitle={page.title} />;
}
