"use client";

import Link from "next/link";
import { useState } from "react";

type Status = "idle" | "sending" | "sent" | "error";

const ERRORS: Record<string, string> = {
  invalid: "Vérifiez votre nom, votre adresse email et votre message.",
  rate: "Trop de messages envoyés. Réessayez dans une heure ou écrivez directement par mail.",
};
const FALLBACK = "Le message n'a pas pu partir. Réessayez ou écrivez directement par mail.";

const field =
  "w-full border-b border-white/20 bg-transparent pb-3 pt-1 text-[15px] text-white outline-none transition-colors placeholder:text-white/25 focus:border-white";
const label = "text-[10px] uppercase tracking-[0.3em] text-white/45";

export default function ContactForm({ email }: { email: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");
  // Heure d'affichage du formulaire : un envoi trop rapide trahit un robot
  const [startedAt] = useState(() => Date.now());

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "sending") return;
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    setStatus("sending");
    setError("");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, startedAt }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) throw new Error(json.error ?? "send");
      form.reset();
      setStatus("sent");
    } catch (err) {
      setError(ERRORS[err instanceof Error ? err.message : ""] ?? FALLBACK);
      setStatus("error");
    }
  }

  if (status === "sent") {
    return (
      <div className="text-center" role="status">
        <p className="font-serif text-3xl">Merci !</p>
        <p className="mt-4 text-sm text-white/60">Votre message est bien parti. Je vous réponds rapidement.</p>
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="mt-10 text-[11px] uppercase tracking-[0.3em] text-white/45 transition-colors hover:text-white"
        >
          Envoyer un autre message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="w-full space-y-8" noValidate={false}>
      <div className="grid gap-8 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className={label}>
            Nom
          </label>
          <input id="contact-name" name="name" required maxLength={100} autoComplete="name" className={field} />
        </div>
        <div>
          <label htmlFor="contact-email" className={label}>
            Email
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            maxLength={200}
            autoComplete="email"
            className={field}
          />
        </div>
      </div>
      <div>
        <label htmlFor="contact-message" className={label}>
          Message
        </label>
        <textarea
          id="contact-message"
          name="message"
          required
          maxLength={5000}
          rows={5}
          placeholder="Un projet, un shoot, une collaboration…"
          className={`${field} resize-none leading-relaxed [field-sizing:content] min-h-[8rem]`}
        />
      </div>

      {/* Piège à robots : invisible pour les visiteurs, rempli par les robots */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="contact-website">Site web</label>
        <input id="contact-website" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {status === "error" && (
        <p role="alert" className="text-sm text-[#e7a39f]">
          {error}{" "}
          <a href={`mailto:${email}`} className="underline underline-offset-4">
            {email}
          </a>
        </p>
      )}

      <div className="flex flex-col items-center gap-5 pt-2">
        <button
          type="submit"
          disabled={status === "sending"}
          className="rounded-full border border-white px-10 py-3 text-[11px] uppercase tracking-[0.3em] transition-colors hover:bg-white hover:text-black disabled:opacity-50"
        >
          {status === "sending" ? "Envoi…" : "Envoyer"}
        </button>
        <p className="max-w-sm text-center text-[11px] leading-relaxed text-white/35">
          Vos informations servent uniquement à vous répondre.{" "}
          <Link href="/mentions-legales" className="underline underline-offset-4 hover:text-white">
            En savoir plus
          </Link>
        </p>
      </div>
    </form>
  );
}
