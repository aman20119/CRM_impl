import { jwtVerify, SignJWT } from "jose";

export const SESSION_COOKIE = "ah_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 10;

export type SessionPayload = { sub: string; role: string; name: string };

function secretKey() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET must be set (min. 32 chars)");
  return new TextEncoder().encode(secret);
}

export async function signSession(payload: SessionPayload) {
  return new SignJWT({ role: payload.role, name: payload.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secretKey());
}

export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    // Tokens with an audience are purpose-bound (e.g. OAuth state) and must never act as a session.
    if (!payload.sub || payload.aud !== undefined) return null;
    return { sub: payload.sub, role: String(payload.role), name: String(payload.name) };
  } catch {
    return null;
  }
}

/** Short-lived signed token bound to a purpose (audience), e.g. the OAuth state cookie. */
export async function signPurposeToken(audience: string, sub: string, claims: Record<string, string>, ttlSeconds: number) {
  return new SignJWT(claims).setProtectedHeader({ alg: "HS256" }).setSubject(sub).setAudience(audience).setIssuedAt().setExpirationTime(`${ttlSeconds}s`).sign(secretKey());
}

export async function verifyPurposeToken(audience: string, token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"], audience });
    return payload;
  } catch {
    return null;
  }
}
