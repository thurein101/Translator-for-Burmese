import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppToaster } from "@/components/providers/app-toaster";
import { LocaleProvider } from "@/components/providers/locale-provider";
import { MotionProvider } from "@/components/providers/motion-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { my } from "@/lib/i18n/my";
import "./globals.css";

// Burmese is the server default; LocaleProvider updates document.title after mount.
export const metadata: Metadata = {
  title: {
    default: my.meta.title,
    template: my.meta.template,
  },
  description: my.meta.description,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="my" suppressHydrationWarning>
      <body className="min-h-screen flex flex-col bg-background text-foreground">
        <ThemeProvider>
          <LocaleProvider>
            <MotionProvider>
              {children}
              <AppToaster />
            </MotionProvider>
          </LocaleProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
