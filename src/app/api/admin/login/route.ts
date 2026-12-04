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

  // Après 5 essais ratés en 15 min depuis la même adresse : 15 min d'attente
  const wait = await convex.mutation(api.auth.lockedFor, { token, key });
  if (wait > 0) {
    return NextResponse.json({ ok: false, retryAfter: wait }, { status: 429, headers: { "Retry-After": String(wait) } });
  }

  const { password } = await req.json().catch(() => ({ password: undefined }));
  if (!isCorrectPassword(password)) {
    await convex.mutation(api.auth.recordFailure, { token, key });
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const session = newSessionToken();
  await convex.mutation(api.auth.startSession, { token, key, hash: sessionHash(session) });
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
