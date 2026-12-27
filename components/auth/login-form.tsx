"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { AuthLinks } from "@/components/auth/auth-links";
import { useLocale } from "@/components/providers/locale-provider";
import { ErrorBanner } from "@/components/shared/error-banner";
import { MotionSection } from "@/components/shared/motion";
import { signIn, useSession } from "@/lib/auth-client";
import { getErrorMessageForLocale } from "@/lib/i18n";
import { createLoginFormSchema } from "@/lib/validation/client-schemas";
import type { LoginInput } from "@/lib/validation/auth";

export function LoginForm({ googleEnabled }: { googleEnabled: boolean }) {
  const { locale, t } = useLocale();
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [socialLoading, setSocialLoading] = useState(false);

  const loginSchema = useMemo(() => createLoginFormSchema(t), [t]);
  const authFailedMessage = getErrorMessageForLocale(locale, "AUTH_FAILED");

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginInput) {
    setError(null);
    try {
      const result = await signIn.email({
        email: values.email,
        password: values.password,
      });
      if (result.error) {
        setError(authFailedMessage);
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError(authFailedMessage);
    }
  }

  async function handleGoogle() {
    setError(null);
    setSocialLoading(true);
    try {
      const result = await signIn.social({
        provider: "google",
        callbackURL: "/",
      });
      if (result.error) setError(authFailedMessage);
    } catch {
      setError(authFailedMessage);
    } finally {
      setSocialLoading(false);
    }
  }

  return (
    <MotionSection className="w-full max-w-md">
      <Card>
        <CardContent className="space-y-5 p-6 sm:p-7">
          <div>
            <h1 className="text-xl font-semibold">{t.pages.loginTitle}</h1>
            <p className="text-sm text-muted-foreground">{t.tagline}</p>
          </div>

          <ErrorBanner message={error} />

          {session && !isPending ? (
            <div className="rounded-lg border bg-muted/40 p-3 text-sm">
              <span>{t.nav.account}: {session.user.email}</span>
              <div className="mt-2">
                <Button asChild size="sm">
                  <Link href="/">{t.nav.translate}</Link>
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-email">{t.auth.emailLabel}</Label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  placeholder={t.auth.emailPlaceholder}
                  {...form.register("email")}
                />
                {form.formState.errors.email ? (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.email.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="login-password">{t.auth.passwordLabel}</Label>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder={t.auth.passwordPlaceholder}
                  {...form.register("password")}
                />
                {form.formState.errors.password ? (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.password.message}
                  </p>
                ) : null}
              </div>
              <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                {t.auth.submitLogin}
              </Button>
            </form>
          )}

          {googleEnabled && !session ? (
            <>
              <Separator />
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={handleGoogle}
                disabled={socialLoading}
              >
                {t.auth.continueWithGoogle}
              </Button>
            </>
          ) : null}

          <AuthLinks mode="login" />
        </CardContent>
      </Card>
    </MotionSection>
  );
}
