"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Languages, LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/settings/theme-toggle";
import { getErrorMessage } from "@/components/shared/error-banner";
import { useLocale } from "@/components/providers/locale-provider";
import { signOut, useSession } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const { locale, t } = useLocale();
  const user = session?.user;

  const navItems = [
    { href: "/", label: t.nav.translate },
    { href: "/history", label: t.nav.history },
    { href: "/favorites", label: t.nav.favorites },
    { href: "/settings", label: t.nav.settings },
  ] as const;

  async function handleSignOut() {
    try {
      await signOut();
      router.push("/");
      router.refresh();
    } catch (error) {
      toast.error(getErrorMessage(error, locale));
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-4 lg:gap-6">
          <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold">
            <Languages className="size-5" aria-hidden="true" />
            <span>{t.brand}</span>
          </Link>
          <nav aria-label={t.nav.mainNavLabel} className="hidden items-center gap-1 sm:flex">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                  pathname === item.href && "bg-accent font-medium text-foreground",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          {isPending ? (
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {t.common.loading}
            </span>
          ) : user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm">
                  <span className="max-w-24 truncate sm:max-w-40">
                    {user.name || t.nav.account}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuLabel>{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/settings">{t.nav.settings}</Link>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={handleSignOut}>
                  <LogOut className="size-4" />
                  {t.nav.logout}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="flex items-center gap-1">
              <Button asChild variant="ghost" size="sm">
                <Link href="/login">{t.nav.login}</Link>
              </Button>
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link href="/register">{t.nav.register}</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
      <nav
        aria-label={t.nav.mobileNavLabel}
        className="flex items-center gap-1 overflow-x-auto border-t px-4 py-2 sm:hidden"
      >
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "shrink-0 rounded-lg px-3 py-1 text-sm text-muted-foreground transition-colors",
              pathname === item.href && "bg-accent font-medium text-foreground",
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
