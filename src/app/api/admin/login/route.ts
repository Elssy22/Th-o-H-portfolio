import { NextRequest, NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  attemptKey,
  isCorrectPassword,
  newSessionToken,
  sessionHash,
} from "@/lib/adminSession";
import { getConvexServerClient } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";

export async function POST(req: NextRequest) {
  const token = process.env.ADMIN_SECRET;
  if (!token) return NextResponse.json({ ok: false }, { status: 401 });
  const convex = getConvexServerClient();
  const key = attemptKey(req.headers);
  const { password } = await req.json().catch(() => ({ password: undefined }));
  const session = newSessionToken();

  try {
    // L'essai est compté avant la vérification : 5 essais par 15 min et par adresse
    const wait = await convex.mutation(api.auth.reserveAttempt, { token, key });
    if (wait > 0) {
      return NextResponse.json(
        { ok: false, retryAfter: wait },
        { status: 429, headers: { "Retry-After": String(wait) } }
      );
    }
    if (!isCorrectPassword(password)) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }
    // Code bon : compteur remis à zéro et session ouverte
    await convex.mutation(api.auth.startSession, { token, key, hash: sessionHash(session) });
  } catch {
    // Convex injoignable : on ne dit pas « code incorrect » à tort
    return NextResponse.json({ ok: false }, { status: 503 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, session, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
