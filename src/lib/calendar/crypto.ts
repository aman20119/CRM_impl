import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/** 32-byte key from CALENDAR_ENCRYPTION_KEY (base64 / base64url). Returns null when not configured. */
function key() {
  const raw = process.env.CALENDAR_ENCRYPTION_KEY;
  if (!raw) return null;
  const buf = Buffer.from(raw, "base64url");
  return buf.length === 32 ? buf : null;
}

export function hasEncryptionKey() {
  return key() !== null;
}

/** AES-256-GCM; output = v1.<iv>.<tag>.<ciphertext> (base64url). */
export function encryptSecret(plain: string) {
  const k = key();
  if (!k) throw new Error("CALENDAR_ENCRYPTION_KEY missing or invalid");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function decryptSecret(token: string) {
  const k = key();
  if (!k) throw new Error("CALENDAR_ENCRYPTION_KEY missing or invalid");
  const [v, iv, tag, data] = token.split(".");
  if (v !== "v1" || !iv || !tag || !data) throw new Error("Malformed secret");
  const decipher = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}
