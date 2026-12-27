"use client";

import Link from "next/link";
import { useLocale } from "@/components/providers/locale-provider";

export function SiteFooter() {
  const { t } = useLocale();

  return (
    <footer className="border-t py-5 text-center text-xs text-muted-foreground">
      <div>
        {t.brand} · {t.tagline}
      </div>

      <div className="mt-2">
        Developed by{" "}
        <Link
          href="https://thurein-portfolio-nplg.vercel.app/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-foreground transition-colors hover:text-primary hover:underline"
        >
          Thurein MyoMin
        </Link>
      </div>
    </footer>
  );
}