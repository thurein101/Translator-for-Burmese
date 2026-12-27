import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { getGoogleOAuthConfig } from "@/lib/env";
import { my } from "@/lib/i18n/my";

export const metadata: Metadata = { title: my.pages.loginTitle };

export default function LoginPage() {
  return <LoginForm googleEnabled={Boolean(getGoogleOAuthConfig())} />;
}
