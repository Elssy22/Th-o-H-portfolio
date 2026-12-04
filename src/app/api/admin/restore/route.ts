import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, isValidSession } from "@/lib/adminSession";
import { getConvexServerClient } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";
import type { Id } from "../../../../../convex/_generated/dataModel";

// « Annuler » après la suppression d'un shoot ou d'une photo
export async function POST(req: NextRequest) {
  const cookieStore = await cookies();
  if (!(await isValidSession(cookieStore.get(SESSION_COOKIE)?.value))) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const { trashId } = await req.json().catch(() => ({ trashId: null }));
  if (typeof trashId !== "string") return NextResponse.json({ ok: false }, { status: 400 });
  try {
    await getConvexServerClient().mutation(api.trash.restore, {
      token: process.env.ADMIN_SECRET as string,
      id: trashId as Id<"trash">,
    });
  } catch {
    // Délai dépassé (fichiers déjà supprimés) ou shoot parent supprimé entre-temps
    return NextResponse.json({ ok: false }, { status: 410 });
  }
  return NextResponse.json({ ok: true });
}
