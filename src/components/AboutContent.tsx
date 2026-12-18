"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "../../convex/_generated/api";

// Texte et portrait saisis par Théo dans le back office (Atelier > À propos)
export default function AboutContent() {
  const about = useQuery(api.about.get);
  // Une ligne vide sépare deux paragraphes
  const paragraphs = (about?.text ?? "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <main className="flex-1 px-6 py-16 md:py-24">
      <div
        className={`mx-auto grid max-w-5xl gap-12 ${about?.portraitUrl ? "md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-16" : "max-w-2xl"}`}
      >
        {about?.portraitUrl && (
          <div className="relative aspect-[4/5] overflow-hidden bg-[#0a0a0a] select-none" onContextMenu={(e) => e.preventDefault()}>
            <img
              src={about.portraitUrl}
              alt="Portrait de Théo Hamel"
              draggable={false}
              className="h-full w-full object-cover"
            />
          </div>
        )}
        <div className="md:self-center">
          <p className="uppercase tracking-widest text-sm text-white/50">À propos</p>
          <h1 className="mt-4 font-serif text-3xl md:text-5xl">Théo Hamel</h1>

          {about === undefined ? (
            <div className="mt-10 space-y-3" aria-hidden>
              {[100, 92, 96, 60].map((w, i) => (
                <div key={i} className="h-3 animate-pulse rounded bg-white/5" style={{ width: `${w}%` }} />
              ))}
            </div>
          ) : (
            <div className="mt-10 space-y-5 text-[15px] leading-relaxed text-white/75">
              {paragraphs.length > 0 ? (
                paragraphs.map((p, i) => (
                  <p key={i} className="whitespace-pre-line">
                    {p}
                  </p>
                ))
              ) : (
                <p className="text-white/50">Photographe et vidéaste.</p>
              )}
            </div>
          )}

          <Link
            href="/contact"
            className="mt-12 inline-block rounded-full border border-white px-8 py-3 text-[11px] uppercase tracking-[0.3em] transition-colors hover:bg-white hover:text-black"
          >
            Me contacter
          </Link>
        </div>
      </div>
    </main>
  );
}
