import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, isValidSession } from "@/lib/adminSession";
import { getConvexServerClient } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import type { Id } from "../../../../../convex/_generated/dataModel";

async function requireAuth() {
  const cookieStore = await cookies();
  return isValidSession(cookieStore.get(SESSION_COOKIE)?.value);
}

// Programme la mise en ligne d'un shoot à une date donnée (en millisecondes)
export async function POST(req: NextRequest) {
  if (!(await requireAuth())) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const { id, publishAt } = await req.json();
  if (typeof publishAt !== "number" || !Number.isFinite(publishAt)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  try {
    await getConvexServerClient().mutation(api.shoots.schedule, {
      token: process.env.ADMIN_SECRET as string,
      id: id as Id<"shoots">,
      publishAt,
    });
  } catch {
    // Pas de photo, ou date déjà passée
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

// Annule la programmation : le shoot reste en brouillon
export async function DELETE(req: NextRequest) {
  if (!(await requireAuth())) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const { id } = await req.json();
  await getConvexServerClient().mutation(api.shoots.unschedule, {
    token: process.env.ADMIN_SECRET as string,
    id: id as Id<"shoots">,
  });
  return NextResponse.json({ ok: true });
}
