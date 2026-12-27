"use client";

import Link from "next/link";
import { Languages } from "lucide-react";
import { useLocale } from "@/components/providers/locale-provider";

export function AuthBrand() {
  const { t } = useLocale();

  return (
    <Link href="/" className="flex items-center gap-2 font-semibold">
      <Languages className="size-5" aria-hidden="true" />
      <span>{t.brand}</span>
    </Link>
  );
}
