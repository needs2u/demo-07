import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { useAuth } from "@/lib/auth";
import {
  LayoutDashboard, Users, HardHat, ClipboardList, Radio, Siren,
  CreditCard, Repeat, Building2, LifeBuoy, Bell, Boxes,
  BarChart3, ShieldCheck, Settings, ChevronDown, Home, Briefcase, Ticket, UserX,
  LogOut, Wallet,
} from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader, SidebarFooter,
} from "@/components/ui/sidebar";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

const groups = [
  {
    label: "Overview",
    items: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard },
      { title: "Live Operations", url: "/live-ops", icon: Radio },
      { title: "Analytics", url: "/analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Operations",
    items: [
      { title: "Bookings", url: "/bookings", icon: ClipboardList },
      { title: "Category Bookings", url: "/category-bookings", icon: ClipboardList },
      { title: "Properties", url: "/properties", icon: Home },
      { title: "B2B Businesses", url: "/b2b", icon: Briefcase },
      { title: "N2U", url: "/n2u", icon: Briefcase },
      { title: "Emergency", url: "/emergency", icon: Siren },
      { title: "Support Chat", url: "/support", icon: LifeBuoy },
      { title: "Complaints", url: "/complaints", icon: LifeBuoy },
      { title: "Notifications", url: "/notifications", icon: Bell },
    ],
  },
  {
    label: "People",
    items: [
      { title: "Users", url: "/users", icon: Users },
      { title: "Partners", url: "/workers", icon: HardHat },
      { title: "Companies", url: "/companies", icon: Building2 },
      { title: "Account Deletions", url: "/account-deletions", icon: UserX },
    ],
  },
  {
    label: "Commerce",
    items: [
      { title: "Payments", url: "/payments", icon: CreditCard },
      { title: "Loan & Insurance", url: "/loan-insurance", icon: Wallet },
      { title: "Rewards", url: "/rewards", icon: Ticket },
      { title: "Coupons", url: "/coupons", icon: Ticket },
      { title: "Subscriptions", url: "/subscriptions", icon: Repeat },
      { title: "Catalog", url: "/catalog", icon: Boxes },
    ],
  },
  {
    label: "Platform",
    items: [
      { title: "Roles & Access", url: "/roles", icon: ShieldCheck },
      { title: "Settings", url: "/settings", icon: Settings },
    ],
  },
];

export function AppSidebar() {
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const isActive = (url: string) => (url === "/" ? pathname === "/" : pathname.startsWith(url));

  const handleLogout = () => {
    logout();
    navigate({ to: "/" });
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <button className="flex w-full items-center gap-2 px-2 py-2 text-left">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground text-xs font-bold">
            HK
          </div>
          <div className="flex-1 overflow-hidden group-data-[collapsible=icon]:hidden">
            <div className="text-sm font-semibold text-sidebar-foreground leading-tight">needs2u</div>
            <div className="text-[11px] text-sidebar-foreground/60 leading-tight">Admin · Bengaluru</div>
          </div>
          <ChevronDown className="h-3.5 w-3.5 text-sidebar-foreground/60 group-data-[collapsible=icon]:hidden" />
        </button>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((g) => (
          <SidebarGroup key={g.label}>
            <SidebarGroupLabel className="text-[10px] uppercase tracking-wider text-sidebar-foreground/50">
              {g.label}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((item) => (
                  <SidebarMenuItem key={item.url}>
                    <SidebarMenuButton asChild isActive={isActive(item.url)} tooltip={item.title}>
                      <Link to={item.url} className="flex items-center gap-2">
                        <item.icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.title}</span>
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
