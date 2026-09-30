import { Search, Bell, Siren, Command, Activity, Sun, Moon } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useNavigate } from "@tanstack/react-router";

export function TopBar() {
  const navigate = useNavigate();
  const [dark, setDark] = useState(false);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);

  const { data } = useQuery({
    queryKey: ['topbarStats'],
    queryFn: api.getTopbarStats,
    refetchInterval: 30000,
  });

  const isOperational = data?.operational ?? true;
  const liveCount = data?.liveCount ?? 0;
  const sosCount = data?.sosCount ?? 0;

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center gap-2 border-b border-border bg-background/90 backdrop-blur px-3">
      <SidebarTrigger className="h-7 w-7" />
      <Separator orientation="vertical" className="h-5" />

      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">Operations</span>
        <span>/</span>
        <span>Dashboard</span>
      </div>

      <div className="relative ml-4 hidden md:flex items-center flex-1 max-w-md">
        <Search className="absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
        <input
          placeholder="Search users, workers, bookings, tickets…"
          className="h-8 w-full rounded-md border border-input bg-card pl-8 pr-16 text-xs placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/40"
        />
        <kbd className="absolute right-2 hidden md:inline-flex items-center gap-1 rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
          <Command className="h-2.5 w-2.5" /> K
        </kbd>
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <div className="hidden lg:flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-[11px]">
          <span className="relative flex h-1.5 w-1.5">
            {isOperational && <span className="absolute inset-0 animate-ping rounded-full bg-success/60" />}
            <span className={`relative h-1.5 w-1.5 rounded-full ${isOperational ? 'bg-success' : 'bg-destructive'}`} />
          </span>
          <span className="text-muted-foreground">All systems</span>
          <span className="font-medium text-foreground">{isOperational ? 'operational' : 'degraded'}</span>
        </div>

        <button onClick={() => navigate({ to: '/live-ops' })} className="hidden md:flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-1 text-[11px] hover:bg-accent">
          <Activity className="h-3.5 w-3.5 text-muted-foreground" />
          <span className="text-muted-foreground">Live</span>
        </button>

        <button onClick={() => navigate({ to: '/emergency' })} className="flex items-center gap-1.5 rounded-md border border-destructive/30 bg-destructive/10 px-2 py-1 text-[11px] text-destructive hover:bg-destructive/15">
          <Siren className="h-3.5 w-3.5" />
          <span className="font-medium">SOS</span>
          <span className="num">{sosCount}</span>
        </button>

        <button
          onClick={() => setDark((v) => !v)}
          className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-border bg-card hover:bg-accent"
          aria-label="Toggle theme"
        >
          {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </button>

        <button className="relative h-8 w-8 inline-flex items-center justify-center rounded-md border border-border bg-card hover:bg-accent">
          <Bell className="h-3.5 w-3.5" />
          <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-destructive" />
        </button>

        <div className="ml-1 h-7 w-7 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[11px] font-semibold">
          AR
        </div>
      </div>
    </header>
  );
}
