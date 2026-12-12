"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import {
  LogOutIcon,
  MenuIcon,
  SettingsIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { toast } from "sonner";
import { signOutAction } from "@/lib/actions/auth";
import { SIDEBAR_NAV_ITEMS } from "@/components/layout/nav-items";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

type AppShellProps = {
  userEmail: string | null;
  children: React.ReactNode;
};

function getInitials(email: string): string {
  const local = email.split("@")[0] ?? "IV";
  return local.slice(0, 2).toUpperCase();
}

function SidebarNavList({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Primary navigation" className="flex flex-col gap-1 px-3 py-2">
      {SIDEBAR_NAV_ITEMS.map((item) => {
        const isActive =
          pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{item.title}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ userEmail, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const initials = userEmail ? getInitials(userEmail) : "IV";

  function handleSignOut() {
    startTransition(async () => {
      try {
        await signOutAction();
      } catch (error) {
        // Next.js redirect throws a NEXT_REDIRECT error that should propagate
        const isRedirect =
          typeof error === "object" &&
          error !== null &&
          "digest" in error &&
          typeof (error as { digest?: unknown }).digest === "string" &&
          (error as { digest: string }).digest.startsWith("NEXT_REDIRECT");
        if (isRedirect) {
          throw error;
        }
        toast.error("Failed to sign out. Please try again.");
      }
    });
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden border-r border-sidebar-border bg-sidebar lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        <div className="flex h-14 items-center gap-2.5 border-b border-sidebar-border px-4">
          <div className="flex size-8 items-center justify-center rounded-lg border border-border bg-background text-foreground">
            <ShieldCheckIcon className="size-4" />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="font-heading truncate text-sm font-semibold tracking-tight text-sidebar-foreground">
              Interview Vault
            </span>
            <span className="truncate text-[11px] text-muted-foreground">
              Personal Prep &amp; MCP
            </span>
          </div>
        </div>

        <ScrollArea className="flex-1 py-2">
          <SidebarNavList pathname={pathname} />
        </ScrollArea>

        <div className="border-t border-sidebar-border p-3">
          <div className="flex items-center justify-between gap-2">
            {userEmail ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      variant="ghost"
                      className="h-auto flex-1 justify-start gap-2.5 px-2 py-1.5 text-left"
                    />
                  }
                >
                  <Avatar size="sm">
                    <AvatarFallback>{initials}</AvatarFallback>
                  </Avatar>
                  <span className="truncate text-xs font-medium text-sidebar-foreground">
                    {userEmail}
                  </span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" side="top" className="w-56">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="truncate">
                      {userEmail}
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      render={<Link href="/settings" />}
                    >
                      <SettingsIcon className="size-4" />
                      Settings
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      onClick={() => setSignOutConfirmOpen(true)}
                    >
                      <LogOutIcon className="size-4" />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link
                href="/settings"
                className="flex flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent/60 hover:text-sidebar-foreground"
              >
                <SettingsIcon className="size-4 shrink-0" />
                <span>Settings</span>
              </Link>
            )}

            <ThemeToggle />
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Mobile & Tablet Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/80 lg:hidden">
          <div className="flex items-center gap-2.5">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Open navigation menu"
                  />
                }
              >
                <MenuIcon className="size-5" />
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SheetHeader className="border-b border-border px-4 py-3">
                  <SheetTitle className="flex items-center gap-2 text-sm font-semibold">
                    <ShieldCheckIcon className="size-4" />
                    Interview Vault
                  </SheetTitle>
                </SheetHeader>
                <ScrollArea className="flex-1 py-2">
                  <SidebarNavList
                    pathname={pathname}
                    onNavigate={() => setMobileOpen(false)}
                  />
                </ScrollArea>
                {userEmail ? (
                  <div className="border-t border-border p-3">
                    <div className="mb-2 truncate px-2 text-xs text-muted-foreground">
                      {userEmail}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full justify-start gap-2"
                      onClick={() => {
                        setMobileOpen(false);
                        setSignOutConfirmOpen(true);
                      }}
                    >
                      <LogOutIcon className="size-4" />
                      Sign out
                    </Button>
                  </div>
                ) : null}
              </SheetContent>
            </Sheet>
            <Link
              href="/dashboard"
              className="font-heading text-sm font-semibold tracking-tight"
            >
              Interview Vault
            </Link>
          </div>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <ConfirmDialog
        open={signOutConfirmOpen}
        onOpenChange={setSignOutConfirmOpen}
        title="Sign out of Interview Vault?"
        description="You can sign back in anytime with your email and password."
        confirmLabel="Sign out"
        variant="destructive"
        pending={isPending}
        onConfirm={handleSignOut}
      />
    </div>
  );
}
