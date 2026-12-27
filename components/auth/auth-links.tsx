"use client";

import Link from "next/link";
import { useLocale } from "@/components/providers/locale-provider";

export function AuthLinks({ mode }: { mode: "login" | "register" }) {
  const { t } = useLocale();
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
      {mode === "login" ? (
        <>
          <Link href="/forgot-password" className="hover:underline">
            {t.auth.forgotPassword}
          </Link>
          <span>
            {t.auth.noAccount}{" "}
            <Link href="/register" className="font-medium text-foreground hover:underline">
              {t.nav.register}
            </Link>
          </span>
        </>
      ) : (
        <span>
          {t.auth.hasAccount}{" "}
          <Link href="/login" className="font-medium text-foreground hover:underline">
            {t.nav.login}
          </Link>
        </span>
      )}
    </div>
  );
}
