import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { ThemeProvider } from "@/components/shell/theme-toggle";
import { ThemedToaster } from "@/components/shell/themed-toaster";
import { I18nProvider } from "@/i18n/client";
import { getLocale } from "@/i18n/server";
import { isTheme, THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "AutoPilot CRM", template: "%s · AutoPilot CRM" },
  description: "AI-powered CRM for car dealerships",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#060a12" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, store] = await Promise.all([getLocale(), cookies()]);
  const cookieTheme = store.get(THEME_COOKIE)?.value;
  const theme = isTheme(cookieTheme) ? cookieTheme : "light";
  return (
    <html lang={locale} data-theme={theme} suppressHydrationWarning>
      <body className="min-h-screen">
        <ThemeProvider initial={theme}>
          <I18nProvider locale={locale}>
            {children}
            <ThemedToaster />
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
