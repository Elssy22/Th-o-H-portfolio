import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { getConvexServerClient } from "@/lib/convexServer";
import { api } from "../../convex/_generated/api";

export const SESSION_COOKIE = "admin_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 90; // 90 jours, comme dans convex/auth.ts

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const adminToken = () => process.env.ADMIN_SECRET ?? "";

// Jeton aléatoire mis dans le cookie ; Convex n'en garde que l'empreinte.
// Supprimer la session dans Convex suffit donc à déconnecter l'appareil.
export function newSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export const sessionHash = (cookieValue: string) => sha256(cookieValue);

// Comparaison à temps constant du code saisi
export function isCorrectPassword(password: unknown): boolean {
  const secret = process.env.ADMIN_SECRET;
  if (!secret || typeof password !== "string") return false;
  return timingSafeEqual(Buffer.from(sha256(password)), Buffer.from(sha256(secret)));
}

// Clé de limitation des essais : empreinte de l'IP, jamais l'IP en clair
export function attemptKey(headers: Headers): string {
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "inconnue";
  return sha256("ip:" + ip);
}

// Jeton de lecture des brouillons, transmis au navigateur du back office.
// Doit donner exactement la même valeur que convex/lib/readToken.ts.
export function readToken(): string {
  return sha256("read:" + adminToken());
}

export async function isValidSession(cookieValue: string | undefined): Promise<boolean> {
  if (!cookieValue || !process.env.ADMIN_SECRET) return false;
  try {
    return await getConvexServerClient().query(api.auth.checkSession, {
      token: adminToken(),
      hash: sessionHash(cookieValue),
    });
  } catch {
    return false;
  }
}
