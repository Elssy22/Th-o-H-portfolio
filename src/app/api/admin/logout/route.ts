import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, isValidSession, sessionHash } from "@/lib/adminSession";
import { getConvexServerClient } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";

// { everywhere: true } déconnecte tous les appareils, sinon seulement celui-ci
export async function POST(req: NextRequest) {
  const cookie = req.cookies.get(SESSION_COOKIE)?.value;
  const { everywhere } = await req.json().catch(() => ({ everywhere: false }));
  const token = process.env.ADMIN_SECRET;
  if (cookie && token) {
    try {
      const convex = getConvexServerClient();
      if (everywhere === true && (await isValidSession(cookie))) {
        await convex.mutation(api.auth.endAllSessions, { token });
      } else {
        await convex.mutation(api.auth.endSession, { token, hash: sessionHash(cookie) });
      }
    } catch {
      // Convex injoignable : le cookie est quand même effacé ci-dessous
    }
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}
