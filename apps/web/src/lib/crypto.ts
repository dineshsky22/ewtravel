// Encryption for personal data the database must not hold in plain text, such as passport numbers.
// AES-256-GCM with a random 12-byte nonce; the stored text is "v1.<nonce>.<tag>.<ciphertext>" in base64url.
// The key is DATA_ENCRYPTION_KEY: 32 random bytes in base64 (`openssl rand -base64 32`). Losing it loses the data,
// so it is kept in the hosting's secret settings and in the company password manager.
import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Only for development, so the app runs without setup. Never used in production.
const DEV_KEY = createHash("sha256").update("ewtravel-development-only-key").digest();

function key(): Buffer {
  const value = process.env.DATA_ENCRYPTION_KEY;
  if (value) {
    const k = Buffer.from(value, "base64");
    if (k.length !== 32) throw new Error("DATA_ENCRYPTION_KEY must be 32 bytes in base64.");
    return k;
  }
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEV_ENCRYPTION_KEY !== "true") {
    throw new Error("DATA_ENCRYPTION_KEY is not set.");
  }
  return DEV_KEY;
}

export function encrypt(plain: string): string {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), nonce);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", nonce, cipher.getAuthTag(), data].map((x) => (typeof x === "string" ? x : x.toString("base64url"))).join(".");
}

export function decrypt(stored: string): string {
  const [version, nonce, tag, data] = stored.split(".");
  if (version !== "v1" || !nonce || !tag || data === undefined) throw new Error("Unknown encrypted value.");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(nonce, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
}

/** "A12345678" becomes "•••••678", for staff screens. */
export function maskEnd(value: string, show = 3): string {
  return value.length <= show ? "•".repeat(value.length) : "•".repeat(value.length - show) + value.slice(-show);
}
