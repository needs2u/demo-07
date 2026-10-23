import { ReactNode, useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";
import { trackPage } from "@/lib/analytics";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { TopBar } from "./TopBar";

export function AdminShell({ children }: { children: ReactNode }) {
  // App Analytics: which admin pages are used, and for how long
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  useEffect(() => { trackPage(pathname); }, [pathname]);

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar />
        <SidebarInset className="flex flex-col min-w-0">
          <TopBar />
          <div className="flex-1 min-w-0">{children}</div>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
