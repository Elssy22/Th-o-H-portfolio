import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, isValidSession } from "@/lib/adminSession";
import { getConvexServerClient } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";

async function requireAuth() {
  const cookieStore = await cookies();
  return isValidSession(cookieStore.get(SESSION_COOKIE)?.value);
}

const token = () => process.env.ADMIN_SECRET as string;

// Texte de la page « À propos »
export async function PATCH(req: NextRequest) {
  if (!(await requireAuth())) return NextResponse.json({ ok: false }, { status: 401 });
  const { text } = await req.json();
  if (typeof text !== "string") return NextResponse.json({ ok: false }, { status: 400 });
  await getConvexServerClient().mutation(api.about.setText, { token: token(), text });
  return NextResponse.json({ ok: true });
}

// Nouveau portrait (fichier déjà envoyé dans le stockage Convex)
export async function POST(req: NextRequest) {
  if (!(await requireAuth())) return NextResponse.json({ ok: false }, { status: 401 });
  const { storageId } = await req.json();
  if (typeof storageId !== "string" || !storageId) return NextResponse.json({ ok: false }, { status: 400 });
  await getConvexServerClient().mutation(api.about.setPortrait, { token: token(), storageId });
  return NextResponse.json({ ok: true });
}

// Retire le portrait
export async function DELETE() {
  if (!(await requireAuth())) return NextResponse.json({ ok: false }, { status: 401 });
  await getConvexServerClient().mutation(api.about.setPortrait, { token: token(), storageId: null });
  return NextResponse.json({ ok: true });
}
