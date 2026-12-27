import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/register-form";
import { my } from "@/lib/i18n/my";

export const metadata: Metadata = { title: my.pages.registerTitle };

export default function RegisterPage() {
  return <RegisterForm />;
}
