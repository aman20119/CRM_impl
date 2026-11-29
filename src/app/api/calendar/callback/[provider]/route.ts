import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { audit, getCurrentUser } from "@/lib/auth";
import { encryptSecret } from "@/lib/calendar/crypto";
import { OAUTH_AUDIENCE, OAUTH_COOKIE, parseProvider } from "@/lib/calendar/oauth";
import { PROVIDERS } from "@/lib/calendar/providers";
import { isProviderReady, redirectUri, scheduleCalendarSync } from "@/lib/calendar/sync";
import { db } from "@/lib/db";
import { verifyPurposeToken } from "@/lib/session";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const back = (result: string) => {
    const res = NextResponse.redirect(new URL(`/settings?calendar=${result}`, req.url));
    res.cookies.set(OAUTH_COOKIE, "", { path: "/api/calendar", maxAge: 0 });
    return res;
  };

  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  const provider = parseProvider((await params).provider);
  if (!provider || !isProviderReady(provider)) return back("not-configured");

  const sp = req.nextUrl.searchParams;
  if (sp.get("error")) return back("denied");
  const code = sp.get("code");
  const state = sp.get("state");
  const saved = await verifyPurposeToken(OAUTH_AUDIENCE, req.cookies.get(OAUTH_COOKIE)?.value);
  if (!code || !state || !saved || saved.sub !== user.id || saved.provider !== provider || typeof saved.state !== "string" || !same(saved.state, state)) {
    return back("error");
  }

  try {
    const tokens = await PROVIDERS[provider].exchangeCode({ code, codeVerifier: String(saved.verifier), redirectUri: redirectUri(provider) });
    const data = {
      accountEmail: tokens.email.slice(0, 200),
      accessToken: encryptSecret(tokens.accessToken),
      refreshToken: encryptSecret(tokens.refreshToken),
      expiresAt: tokens.expiresAt,
      cursor: null,
      cursorAt: null,
      status: "OK",
    };
    const conn = await db.calendarConnection.upsert({
      where: { userId_provider: { userId: user.id, provider } },
      create: { ...data, provider, userId: user.id },
      update: data,
    });
    await audit(user.id, "CONNECT", "CalendarConnection", conn.id);
    scheduleCalendarSync({ userIds: [user.id] });
    return back("connected");
  } catch (e) {
    console.error(`[calendar] connect ${provider} failed:`, e instanceof Error ? e.message : "unknown");
    return back("error");
  }
}
