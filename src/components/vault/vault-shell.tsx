"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CheckSquare,
  FolderOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Presentation,
  Search,
  Settings,
  Upload,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOutAction } from "@/actions/auth";
import { cn, formatBytes, getInitials } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/files", label: "Vault", icon: FolderOpen },
  { href: "/presentations", label: "Present", icon: Presentation },
  { href: "/tasks", label: "To-Do", icon: CheckSquare },
  { href: "/settings", label: "Settings", icon: Settings },
];

export interface VaultShellProps {
  user: {
    id: string;
    email: string;
    fullName: string;
  };
  storageUsedBytes: number;
  storageQuotaBytes: number;
  showStorageWidget?: boolean;
  children: React.ReactNode;
}

export function VaultShell({
  user,
  storageUsedBytes,
  storageQuotaBytes,
  showStorageWidget = true,
  children,
}: VaultShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [signingOut, startSignOut] = React.useTransition();

  const isPresenterStage = /^\/presentations\/[^/]+\/present$/.test(pathname);
  if (isPresenterStage) {
    return <>{children}</>;
  }

  const safeQuota = Math.max(storageQuotaBytes, 1);
  const usagePct = Math.min(100, Math.round((storageUsedBytes / safeQuota) * 100));

  function handleGlobalSearch(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    router.push(trimmed ? `/files?q=${encodeURIComponent(trimmed)}` : "/files");
    setMobileOpen(false);
  }

  function handleSignOut() {
    startSignOut(async () => {
      await signOutAction();
    });
  }

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-border px-5">
        <BrandLogo href="/dashboard" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-[8px] p-1.5 text-muted-foreground hover:bg-surface-elevated hover:text-foreground lg:hidden transition-colors"
          aria-label="Close navigation menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Vault navigation" className="flex-1 space-y-1.5 p-3 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "group tv-nav-link flex items-center gap-3 rounded-[12px] px-3.5 py-2.5 text-sm font-medium",
                active
                  ? "bg-primary/15 text-primary border border-primary/25 shadow-xs"
                  : "text-muted-foreground border border-transparent hover:bg-surface-elevated hover:text-foreground"
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="h-4 w-4 shrink-0 tv-icon-pop" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {showStorageWidget && (
        <div className="border-t border-border p-4">
          <div className="rounded-[14px] border border-border bg-surface p-3.5 transition-colors hover:border-primary/40">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-foreground">Storage</span>
              <span className="font-mono text-primary font-semibold">{usagePct}%</span>
            </div>
            <Progress
              value={usagePct}
              className="mt-2.5 h-2"
              indicatorClassName={
                usagePct >= 90 ? "bg-danger" : usagePct >= 75 ? "bg-warning" : "bg-primary"
              }
            />
            <p className="mt-2 text-[11px] text-muted-foreground">
              {formatBytes(storageUsedBytes)} / {formatBytes(storageQuotaBytes)}
            </p>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 border-r border-border bg-secondary-bg z-30">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative flex w-64 max-w-[85vw] flex-col bg-secondary-bg border-r border-border shadow-2xl z-10 animate-fade-up">
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:pl-60 min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-border/80 glass-nav px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-border bg-surface text-foreground hover:bg-surface-elevated lg:hidden shrink-0 transition-transform active:scale-95"
            aria-label="Open navigation menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          <form onSubmit={handleGlobalSearch} className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search vault..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9 bg-surface/75 transition-shadow focus-visible:shadow-md"
              aria-label="Search files"
            />
          </form>

          <div className="ml-auto flex items-center gap-2">
            <Button asChild size="sm" className="hidden sm:inline-flex tv-btn-shine">
              <Link href="/files?upload=1">
                <Upload className="h-3.5 w-3.5" />
                Upload
              </Link>
            </Button>

            <ThemeToggle />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-surface p-1 pr-2.5 text-left transition-all hover:border-primary/50 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
                  aria-label="Account menu"
                >
                  <Avatar className="h-7 w-7 border-0">
                    <AvatarFallback>{getInitials(user.fullName || user.email)}</AvatarFallback>
                  </Avatar>
                  <span className="hidden max-w-[110px] truncate text-xs font-medium text-foreground md:inline">
                    {user.fullName || user.email}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-0.5">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {user.fullName || "Member"}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/settings">
                    <Settings className="h-4 w-4" />
                    Settings
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="text-danger focus:text-danger focus:bg-danger/10"
                >
                  <LogOut className="h-4 w-4" />
                  {signingOut ? "Signing out..." : "Sign out"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
