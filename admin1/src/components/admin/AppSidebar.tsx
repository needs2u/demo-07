import { useRef } from "react";
import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { prefetchPage } from "@/lib/prefetch";
import {
  LayoutDashboard, Users, HardHat, ClipboardList, Radio, Siren,
  CreditCard, Repeat, Building2, LifeBuoy, Bell, Boxes,
  BarChart3, ShieldCheck, Settings, Home, Briefcase, UserX,
  LogOut, Wallet, Lock, Layers, UserCheck, Store, Tag, Gift, MessageSquare, Landmark, History, Activity,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader, SidebarFooter,
} from "@/components/ui/sidebar";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

// Every page has its own permission (Roles & Access → page access). Pages the
// admin's role doesn't include stay listed but greyed out with a lock, and
// open the "Access restricted" screen.
//
// Pages are grouped by what they are for, and within a group the page used
// most often comes first.
const groups = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard, permission: "page.dashboard" },
      { title: "Live Operations", url: "/live-ops", icon: Radio, permission: "page.live-ops" },
      { title: "Analytics", url: "/analytics", icon: BarChart3, permission: "page.analytics" },
      { title: "App Analytics", url: "/app-analytics", icon: Activity, permission: "page.analytics" },
    ],
  },
  {
    label: "Bookings",
    items: [
      { title: "All Bookings", url: "/bookings", icon: ClipboardList, permission: "page.bookings" },
      { title: "Category Bookings", url: "/category-bookings", icon: Layers, permission: "page.category-bookings" },
      { title: "Our Team Bookings", url: "/our-team-bookings", icon: UserCheck, permission: "page.our-team-bookings" },
    ],
  },
  {
    label: "Services & Listings",
    items: [
      { title: "Catalog", url: "/catalog", icon: Boxes, permission: "page.catalog" },
      { title: "Properties", url: "/properties", icon: Home, permission: "page.properties" },
      { title: "B2B Businesses", url: "/b2b", icon: Briefcase, permission: "page.b2b" },
      { title: "N2U", url: "/n2u", icon: Store, permission: "page.n2u" },
    ],
  },
  {
    label: "People",
    items: [
      { title: "Users", url: "/users", icon: Users, permission: "page.users" },
      { title: "Partners", url: "/workers", icon: HardHat, permission: "page.partners" },
      { title: "Companies", url: "/companies", icon: Building2, permission: "page.companies" },
      { title: "Account Deletions", url: "/account-deletions", icon: UserX, permission: "page.account-deletions" },
    ],
  },
  {
    label: "Payments & Offers",
    items: [
      { title: "Payments", url: "/payments", icon: CreditCard, permission: "page.payments" },
      { title: "Withdraw Requests", url: "/withdraw-requests", icon: Landmark, permission: "page.withdraw-requests" },
      { title: "Subscriptions", url: "/subscriptions", icon: Repeat, permission: "page.subscriptions" },
      { title: "Coupons", url: "/coupons", icon: Tag, permission: "page.coupons" },
      { title: "Rewards", url: "/rewards", icon: Gift, permission: "page.rewards" },
      { title: "Loan & Insurance", url: "/loan-insurance", icon: Wallet, permission: "page.loan-insurance" },
    ],
  },
  {
    label: "Support",
    items: [
      { title: "Emergency", url: "/emergency", icon: Siren, permission: "page.emergency" },
      { title: "Support Chat", url: "/support", icon: LifeBuoy, permission: "page.support" },
      { title: "Complaints", url: "/complaints", icon: MessageSquare, permission: "page.complaints" },
      { title: "Notifications", url: "/notifications", icon: Bell, permission: "page.notifications" },
    ],
  },
  {
    label: "Administration",
    items: [
      { title: "Roles & Access", url: "/roles", icon: ShieldCheck, permission: "page.roles" },
      { title: "Audit Log", url: "/audit-log", icon: History, permission: "page.roles" },
      { title: "Settings", url: "/settings", icon: Settings, permission: "page.settings" },
    ],
  },
];

export function AppSidebar() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const { admin, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const isActive = (url: string) => (url === "/" ? pathname === "/" : pathname.startsWith(url));

  // A short pause, so moving the mouse down the sidebar doesn't fetch every
  // page it crosses.
  const queryClient = useQueryClient();
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const cancelPrefetch = () => clearTimeout(hoverTimer.current);
  const prefetchSoon = (url: string) => {
    cancelPrefetch();
    hoverTimer.current = setTimeout(() => prefetchPage(queryClient, url), 120);
  };

  const handleLogout = () => {
    logout();
    navigate({ to: "/" });
  };

  const visibleGroups = groups.map((g) => ({
    ...g,
    items: g.items.map((item: any) => ({ ...item, locked: !hasPermission(item.permission) })),
  }));

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <Link to="/" aria-label="Needs2U Admin, go to the dashboard" className="flex w-full items-center gap-2.5 rounded-md py-1 pl-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0">
          {/* Always on white: the logo's navy would vanish on the sidebar. */}
          <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded-md bg-white group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:w-8">
            <img src="/brand/logo-mark.webp" alt="" className="h-auto w-10 group-data-[collapsible=icon]:w-7" />
          </div>
          <div className="flex-1 overflow-hidden group-data-[collapsible=icon]:hidden">
            <div className="text-sm font-semibold text-sidebar-foreground leading-tight">Needs2U</div>
            <div className="text-[11px] text-sidebar-foreground/70 leading-tight">Admin</div>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {visibleGroups.map((g) => (
          <SidebarGroup key={g.label}>
            <SidebarGroupLabel className="text-[10px] uppercase tracking-wider text-sidebar-foreground/60">
              {g.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive(item.url)}
                      tooltip={item.locked ? `${item.title} (no access)` : item.title}
                      className={item.locked ? "opacity-45 hover:opacity-70" : undefined}
                    >
                      <Link
                        to={item.url}
                        className="flex items-center gap-2"
                        aria-disabled={item.locked || undefined}
                        onMouseEnter={item.locked ? undefined : () => prefetchSoon(item.url)}
                        onMouseLeave={cancelPrefetch}
                        onFocus={item.locked ? undefined : () => prefetchPage(queryClient, item.url)}
                      >
                        <item.icon className="h-4 w-4 shrink-0" />
                        <span className="truncate flex-1">{item.title}</span>
                        {item.locked && <Lock className="h-3.5 w-3.5 shrink-0 group-data-[collapsible=icon]:hidden" />}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex w-full items-center gap-2 px-2 py-1.5 cursor-pointer hover:bg-sidebar-accent rounded-md transition-colors">
              <div className="h-7 w-7 rounded-full bg-sidebar-primary flex items-center justify-center text-[11px] font-semibold text-sidebar-primary-foreground shrink-0">
                {admin?.username?.substring(0, 2).toUpperCase() || 'AD'}
              </div>
              <div className="flex-1 min-w-0 text-left group-data-[collapsible=icon]:hidden">
                <div className="text-xs font-medium text-sidebar-foreground truncate">{admin?.username || 'Admin'}</div>
                <div className="text-[10px] text-sidebar-foreground/60 truncate">{admin?.role?.name || 'Administrator'}</div>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-56">
            <div className="px-2 py-1.5">
              <div className="text-sm font-medium truncate">{admin?.username || 'Admin'}</div>
              <div className="text-xs text-muted-foreground truncate">{admin?.role?.name || 'Administrator'}</div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-destructive focus:text-destructive focus:bg-destructive/10">
              <LogOut className="h-4 w-4" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
