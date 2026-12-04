import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { SESSION_COOKIE, isValidSession } from "@/lib/adminSession";
import { getConvexServerClient } from "@/lib/convexServer";
import { api } from "../../../../../convex/_generated/api";

async function requireAuth() {
  const cookieStore = await cookies();
  return isValidSession(cookieStore.get(SESSION_COOKIE)?.value);
}

async function nameFrom(req: NextRequest) {
  const { name } = await req.json();
  return typeof name === "string" ? name : "";
}

// Ajoute un tag à la liste ; renvoie son nom tel qu'enregistré
export async function POST(req: NextRequest) {
  if (!(await requireAuth())) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const name = await nameFrom(req);
  if (!name.trim()) return NextResponse.json({ ok: false }, { status: 400 });
  const saved = await getConvexServerClient().mutation(api.tags.add, {
    token: process.env.ADMIN_SECRET as string,
    name,
  });
  return NextResponse.json({ ok: true, name: saved });
}

// Retire un tag de la liste (refusé s'il sert encore à un shoot)
export async function DELETE(req: NextRequest) {
  if (!(await requireAuth())) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  try {
    await getConvexServerClient().mutation(api.tags.remove, {
      token: process.env.ADMIN_SECRET as string,
      name: await nameFrom(req),
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 409 });
  }
  return NextResponse.json({ ok: true });
}
