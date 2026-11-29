import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { hasEncryptionKey } from "@/lib/calendar/crypto";
import { PROVIDERS } from "@/lib/calendar/providers";
import { appUrl, isProviderReady, redirectUri } from "@/lib/calendar/sync";
import { CALENDAR_PROVIDERS } from "@/lib/constants";
import { db } from "@/lib/db";
import { SettingsView } from "./settings-view";

export const metadata: Metadata = { title: "Settings" };

const RESULTS = ["connected", "denied", "error", "not-configured"] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ calendar?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const isOwner = user.role === "OWNER";
  const connections = await db.calendarConnection.findMany({
    where: { userId: user.id },
    select: { provider: true, accountEmail: true, status: true, lastSyncAt: true, shareCustomerNames: true },
  });

  return (
    <SettingsView
      result={(RESULTS as readonly string[]).includes(sp.calendar ?? "") ? (sp.calendar as (typeof RESULTS)[number]) : null}
      providers={CALENDAR_PROVIDERS.map((p) => {
        const c = connections.find((x) => x.provider === p);
        return {
          id: p,
          ready: isProviderReady(p),
          connection: c ? { email: c.accountEmail, status: c.status, lastSyncAt: c.lastSyncAt?.toISOString() ?? null, shareCustomerNames: c.shareCustomerNames } : null,
        };
      })}
      setup={
        isOwner
          ? {
              appUrl: !!appUrl(),
              encryptionKey: hasEncryptionKey(),
              cronSecret: (process.env.CRON_SECRET?.length ?? 0) >= 32,
              providers: CALENDAR_PROVIDERS.map((p) => ({ id: p, configured: PROVIDERS[p].isConfigured(), redirectUri: appUrl() ? redirectUri(p) : null })),
            }
          : null
      }
    />
  );
}
