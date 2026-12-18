import { NextRequest, NextResponse } from "next/server";
import { attemptKey } from "@/lib/adminSession";
import { getConvexServerClient } from "@/lib/convexServer";
import { api } from "../../../../convex/_generated/api";

// Formulaire de contact : le message part par mail (Resend) à Théo.
// Rien n'est conservé sur le site, seulement un compteur anti-spam par IP (empreinte).
//
// Variables d'environnement (Vercel) :
// - RESEND_API_KEY  (obligatoire)
// - CONTACT_TO      destinataire, par défaut hamelthe@icloud.com
// - CONTACT_FROM    expéditeur ; par défaut l'adresse de test de Resend, qui
//                   n'envoie qu'à l'adresse du compte Resend. Avec un domaine
//                   vérifié : « Portfolio Théo Hamel <contact@domaine.fr> »

const LIMITS = { name: 100, email: 200, message: 5000 };
// Un humain met plus de 3 s à remplir le formulaire ; un robot non
const MIN_FILL_MS = 3000;
const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const name = str(body.name);
  const email = str(body.email);
  const message = str(body.message);
  const startedAt = typeof body.startedAt === "number" ? body.startedAt : 0;

  // Pièges à robots : champ caché rempli ou formulaire envoyé trop vite.
  // On répond « ok » pour ne pas leur apprendre qu'ils sont repérés.
  if (str(body.website) || Date.now() - startedAt < MIN_FILL_MS) {
    return NextResponse.json({ ok: true });
  }

  if (
    !name ||
    !message ||
    !EMAIL_RE.test(email) ||
    name.length > LIMITS.name ||
    email.length > LIMITS.email ||
    message.length > LIMITS.message
  ) {
    return NextResponse.json({ ok: false, error: "invalid" }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("Formulaire de contact : RESEND_API_KEY absente");
    return NextResponse.json({ ok: false, error: "unavailable" }, { status: 503 });
  }

  const allowed = await getConvexServerClient().mutation(api.contact.reserve, {
    token: process.env.ADMIN_SECRET as string,
    key: attemptKey(req.headers),
  });
  if (!allowed) return NextResponse.json({ ok: false, error: "rate" }, { status: 429 });

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM || "Portfolio Théo Hamel <onboarding@resend.dev>",
      to: [process.env.CONTACT_TO || "hamelthe@icloud.com"],
      // « Répondre » dans la messagerie écrit directement au visiteur
      reply_to: [email],
      subject: `Nouveau message de ${name.replace(/[\r\n]+/g, " ")} (portfolio)`,
      text: `${message}\n\n—\n${name}\n${email}\n\nEnvoyé depuis le formulaire de contact du portfolio.`,
    }),
  });

  if (!res.ok) {
    console.error("Formulaire de contact : échec Resend", res.status, await res.text());
    return NextResponse.json({ ok: false, error: "send" }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
