import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { OAUTH_AUDIENCE, OAUTH_COOKIE, parseProvider } from "@/lib/calendar/oauth";
import { PROVIDERS } from "@/lib/calendar/providers";
import { isProviderReady, redirectUri } from "@/lib/calendar/sync";
import { signPurposeToken } from "@/lib/session";

/** Starts the OAuth authorisation-code flow (with PKCE + signed state cookie). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  const provider = parseProvider((await params).provider);
  if (!provider || !isProviderReady(provider)) return NextResponse.redirect(new URL("/settings?calendar=not-configured", req.url));

  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  const res = NextResponse.redirect(PROVIDERS[provider].authUrl({ state, codeChallenge: challenge, redirectUri: redirectUri(provider) }));
  res.cookies.set(OAUTH_COOKIE, await signPurposeToken(OAUTH_AUDIENCE, user.id, { state, verifier, provider }, 600), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/calendar",
    maxAge: 600,
  });
  return res;
}
