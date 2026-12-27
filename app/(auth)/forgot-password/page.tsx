import type { Metadata } from "next";
import { AuthInfoPage } from "@/components/auth/info-page";
import { my } from "@/lib/i18n/my";

export const metadata: Metadata = { title: my.auth.forgotTitle };

export default function ForgotPasswordPage() {
  return <AuthInfoPage variant="forgot" />;
}
