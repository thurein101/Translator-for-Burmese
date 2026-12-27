import type { Metadata } from "next";
import { AuthInfoPage } from "@/components/auth/info-page";
import { my } from "@/lib/i18n/my";

export const metadata: Metadata = { title: my.auth.verifyTitle };

export default function VerifyEmailPage() {
  return <AuthInfoPage variant="verify" />;
}
