"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLocale } from "@/components/providers/locale-provider";
import { MotionSection } from "@/components/shared/motion";

export function AuthInfoPage({ variant }: { variant: "forgot" | "verify" }) {
  const { t } = useLocale();
  const title = variant === "forgot" ? t.auth.forgotTitle : t.auth.verifyTitle;
  const notice = variant === "forgot" ? t.auth.forgotNotice : t.auth.verifyNotice;
  const buttonVariant = variant === "forgot" ? "outline" : "default";

  return (
    <MotionSection className="w-full max-w-md">
      <Card>
        <CardContent className="space-y-4 p-6 sm:p-7">
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="text-sm text-muted-foreground">{notice}</p>
          <Button asChild variant={buttonVariant}>
            <Link href="/login">{t.auth.backToLogin}</Link>
          </Button>
        </CardContent>
      </Card>
    </MotionSection>
  );
}
