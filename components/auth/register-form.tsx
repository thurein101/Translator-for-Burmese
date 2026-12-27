"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthLinks } from "@/components/auth/auth-links";
import { useLocale } from "@/components/providers/locale-provider";
import { ErrorBanner } from "@/components/shared/error-banner";
import { MotionSection } from "@/components/shared/motion";
import { signUp } from "@/lib/auth-client";
import { getErrorMessageForLocale } from "@/lib/i18n";
import type { RegisterInput } from "@/lib/validation/auth";
import { createRegisterFormSchema } from "@/lib/validation/client-schemas";

export function RegisterForm() {
  const { locale, t } = useLocale();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const registerSchema = useMemo(() => createRegisterFormSchema(t), [t]);
  const authFailedMessage = getErrorMessageForLocale(locale, "AUTH_FAILED");

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(values: RegisterInput) {
    setError(null);
    try {
      const result = await signUp.email({
        name: values.name,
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

  return (
    <MotionSection className="w-full max-w-md">
      <Card>
        <CardContent className="space-y-5 p-6 sm:p-7">
          <div>
            <h1 className="text-xl font-semibold">{t.pages.registerTitle}</h1>
            <p className="text-sm text-muted-foreground">{t.tagline}</p>
          </div>

          <ErrorBanner message={error} />

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="register-name">{t.auth.nameLabel}</Label>
              <Input
                id="register-name"
                autoComplete="name"
                placeholder={t.auth.namePlaceholder}
                {...form.register("name")}
              />
              {form.formState.errors.name ? (
                <p className="text-xs text-destructive">
                  {form.formState.errors.name.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="register-email">{t.auth.emailLabel}</Label>
              <Input
                id="register-email"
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
              <Label htmlFor="register-password">{t.auth.passwordLabel}</Label>
              <Input
                id="register-password"
                type="password"
                autoComplete="new-password"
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
              {t.auth.submitRegister}
            </Button>
          </form>

          <AuthLinks mode="register" />
        </CardContent>
      </Card>
    </MotionSection>
  );
}
