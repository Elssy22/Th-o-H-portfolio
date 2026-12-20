"use client";

import { useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import Header from "@/components/Header";
import { shootMeta } from "@/lib/shootFormat";

const LAYOUTS = [
  { key: "list", cols: "grid-cols-1 md:grid-cols-2", icon: "list", label: "Affichage en liste" },
  { key: "grid", cols: "grid-cols-2 md:grid-cols-4", icon: "grid", label: "Affichage en grille" },
  { key: "dense", cols: "grid-cols-3 md:grid-cols-6", icon: "dense", label: "Affichage en grille serrée" },
  // Toutes les photos de tous les shoots, mélangées (nouvel ordre à chaque visite).
  // Affichage par défaut à l'arrivée sur le site
  { key: "mix", cols: "grid-cols-3 md:grid-cols-5", icon: "mix", label: "Toutes les photos, au hasard" },
] as const;

// Rang pseudo-aléatoire d'un média, stable pendant la visite : la grille
// mélangée ne se réordonne pas quand un shoot est ajouté ou retiré en direct
function shuffleRank(seed: number, id: string) {
  let h = seed >>> 0;
  for (let i = 0; i < id.length; i++) {
    h = Math.imul(h ^ id.charCodeAt(i), 2654435761);
    h ^= h >>> 15;
  }
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function LayoutIcon({ kind }: { kind: string }) {
  if (kind === "list") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="1" y="2" width="14" height="3" fill="currentColor" />
        <rect x="1" y="7" width="14" height="3" fill="currentColor" />
        <rect x="1" y="12" width="14" height="2" fill="currentColor" />
      </svg>
    );
  }
  if (kind === "grid") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <rect x="1" y="1" width="6" height="6" fill="currentColor" />
        <rect x="9" y="1" width="6" height="6" fill="currentColor" />
        <rect x="1" y="9" width="6" height="6" fill="currentColor" />
        <rect x="9" y="9" width="6" height="6" fill="currentColor" />
      </svg>
    );
  }
  if (kind === "mix") {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1.5 4h2.5c3 0 5 8 8 8h2.5" />
        <path d="M1.5 12h2.5c3 0 5-8 8-8h2.5" />
        <path d="M12.5 2l2 2-2 2" />
        <path d="M12.5 10l2 2-2 2" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((c) => (
          <rect key={`${r}-${c}`} x={c * 5.5 + 1} y={r * 5.5 + 1} width="4" height="4" fill="currentColor" />
        ))
      )}
    </svg>
  );
}

// Vidéo de couverture qui ne se charge/joue que quand elle est (presque)
// visible à l'écran, et se décharge en la quittant. Évite de télécharger
// toutes les vidéos de la grille dès l'arrivée sur la page (coût de bande
// passante), tout en gardant l'autoplay pour celles qu'on regarde vraiment.
// Textes alternatifs (lecteurs d'écran, référencement) tirés du titre et des infos du shoot
type AltSource = { title: string; location?: string; shotOn?: string; items: unknown[] };
function coverAlt(shoot: AltSource) {
  const meta = shootMeta(shoot);
  return [shoot.title || "Shoot photo", meta].filter(Boolean).join(" · ");
}
function mediaAlt(shoot: AltSource, index: number) {
  const n = shoot.items.length;
  return `${shoot.title || "Shoot photo"}${n > 1 ? ` · ${index + 1} sur ${n}` : ""}`;
}

function CoverVideo({ src, className, label }: { src: string; className: string; label: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: "150px", threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      aria-label={label}
      src={inView ? src : undefined}
      muted
      loop
      playsInline
      autoPlay={inView}
      preload="none"
      controlsList="nodownload"
      disablePictureInPicture
      className={className}
    />
  );
}

// key change quand la grille affiche d'autres shoots (nombre ou filtre)
function useRevealOnScroll(key: string) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.1 }
    );

    refs.current.forEach((el, i) => {
      if (!el) return;
      if (prefersReduced) {
        el.classList.add("is-visible");
        return;
      }
      el.style.transitionDelay = `${Math.min(i % 12, 11) * 40}ms`;
      observer.observe(el);
    });

    return () => observer.disconnect();
  }, [key]);

  return refs;
}

export default function Home() {
  const shoots = useQuery(api.shoots.list);
  const tagOrder = useQuery(api.tags.list);
  const [tag, setTag] = useState<string | null>(null);
  const withMedia = shoots?.filter((s) => s.items.length > 0) ?? [];
  // ?? [] : tolère une base Convex pas encore à jour (aperçus de branche)
  const tagsOf = (s: (typeof withMedia)[number]) => s.tags ?? [];
  // Seuls les tags d'au moins un shoot visible deviennent des filtres,
  // dans l'ordre de la liste du back office
  const used = new Set(withMedia.flatMap(tagsOf));
  const filters = [...(tagOrder ?? []).filter((t) => used.has(t)), ...[...used].filter((t) => !(tagOrder ?? []).includes(t))];
  const activeTag = tag !== null && used.has(tag) ? tag : null;
  const visibleShoots = activeTag ? withMedia.filter((s) => tagsOf(s).includes(activeTag)) : withMedia;

  // On retient l'identifiant du shoot ouvert, pas sa place : si un shoot passe
  // en ligne en tête pendant la visite, la visionneuse reste sur le bon shoot
  const [activeShoot, setActiveShoot] = useState<string | null>(null);
  const [activePhoto, setActivePhoto] = useState(0);
  const [closing, setClosing] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [layout, setLayout] = useState<typeof LAYOUTS[number]["key"]>("mix");
  // Graine tirée une fois par visite : l'ordre mélangé change à chaque visite
  const [seed] = useState(() => Math.floor(Math.random() * 2 ** 32));
  const isMix = layout === "mix";
  const mixItems = isMix
    ? visibleShoots
        .flatMap((shoot) => shoot.items.map((item, index) => ({ shoot, item, index })))
        .sort((a, b) => shuffleRank(seed, a.item._id) - shuffleRank(seed, b.item._id))
    : [];

  const tileCount = isMix ? mixItems.length : visibleShoots.length;
  const refs = useRevealOnScroll(`${layout}:${activeTag ?? ""}:${tileCount}`);
  const currentLayout = LAYOUTS.find((l) => l.key === layout) ?? LAYOUTS[1];
  // Introuvable (shoot retiré entre-temps) : la visionneuse se ferme d'elle-même
  const openShoot = activeShoot !== null ? (withMedia.find((s) => s._id === activeShoot) ?? null) : null;
  // Borne la photo affichée si le shoot a perdu des photos entre-temps
  const photo = openShoot ? Math.min(activePhoto, openShoot.items.length - 1) : 0;

  function openAt(i: number) {
    setClosing(false);
    setInfoOpen(false);
    setActivePhoto(0);
    setActiveShoot(visibleShoots[i]?._id ?? null);
  }

  // Grille mélangée : ouvre le shoot directement sur la photo cliquée
  function openItem(shootId: string, index: number) {
    setClosing(false);
    setInfoOpen(false);
    setActivePhoto(index);
    setActiveShoot(shootId);
  }

  function closeLightbox() {
    setClosing(true);
    setTimeout(() => {
      setActiveShoot(null);
      setClosing(false);
    }, 250);
  }

  function nextPhoto(e?: React.MouseEvent) {
    e?.stopPropagation();
    if (!openShoot) return;
    setActivePhoto((photo + 1) % openShoot.items.length);
  }

  function prevPhoto(e?: React.MouseEvent) {
    e?.stopPropagation();
    if (!openShoot) return;
    setActivePhoto((photo - 1 + openShoot.items.length) % openShoot.items.length);
  }

  useEffect(() => {
    if (!openShoot) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        // Échap ferme d'abord le panneau Infos, puis la visionneuse
        if (infoOpen) setInfoOpen(false);
        else closeLightbox();
      }
      if (e.key === "ArrowRight") nextPhoto();
      if (e.key === "ArrowLeft") prevPhoto();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openShoot, infoOpen, photo]);

  const openMeta = openShoot ? shootMeta(openShoot) : "";
  // ?? : tolère une base Convex pas encore à jour (aperçus de branche)
  const openDescription = openShoot?.description ?? "";
  const openCredits = openShoot?.credits ?? [];
  const hasDetails = openDescription.trim() !== "" || openCredits.length > 0;

  return (
    <>
      <Header />
      <main className="flex-1 pb-20">
        {filters.length > 0 && (
          <nav
            aria-label="Filtrer par thème"
            className="flex gap-6 overflow-x-auto px-6 py-4 text-[11px] uppercase tracking-[0.25em] sm:justify-center"
          >
            {[null, ...filters].map((t) => {
              const on = activeTag === t;
              return (
                <button
                  key={t ?? "__all"}
                  type="button"
                  onClick={() => setTag(t)}
                  aria-pressed={on}
                  className={`shrink-0 border-b pb-1 uppercase tracking-[0.25em] transition-colors ${
                    on ? "border-white text-white" : "border-transparent text-white/45 hover:text-white"
                  }`}
                >
                  {t ?? "Tout"}
                </button>
              );
            })}
          </nav>
        )}
        {shoots === undefined && (
          <div className="grid grid-cols-3 md:grid-cols-5 gap-[2px]">
            {Array.from({ length: 15 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[3/4] bg-white/5 animate-pulse"
                style={{ animationDelay: `${(i % 5) * 120}ms` }}
              />
            ))}
          </div>
        )}
        {shoots && visibleShoots.length === 0 && (
          <p className="text-center py-20 text-white/50">
            Le portfolio arrive bientôt.
          </p>
        )}
        <div
          className={`grid ${currentLayout.cols} gap-[2px] select-none`}
          onContextMenu={(e) => e.preventDefault()}
        >
          {isMix &&
            mixItems.map(({ shoot, item, index }, i) => (
              <button
                key={item._id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                onClick={() => openItem(shoot._id, index)}
                className="reveal relative aspect-[3/4] overflow-hidden bg-[#0a0a0a] group"
              >
                {item.type === "image" ? (
                  <img
                    src={item.url ?? ""}
                    alt={mediaAlt(shoot, index)}
                    draggable={false}
                    loading={i < 15 ? "eager" : "lazy"}
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <CoverVideo src={item.url ?? ""} label={mediaAlt(shoot, index)} className="w-full h-full object-cover" />
                )}
                {shoot.title && (
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/55 transition-colors duration-300 flex items-center justify-center">
                    <p className="px-3 text-[11px] uppercase tracking-wide opacity-0 group-hover:opacity-100 transition-opacity duration-300 text-center">
                      {shoot.title}
                    </p>
                  </div>
                )}
              </button>
            ))}
          {!isMix && visibleShoots.map((shoot, i) => {
            const cover = shoot.items[0];
            return (
              <button
                key={shoot._id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                onClick={() => openAt(i)}
                className="reveal relative aspect-[3/4] overflow-hidden bg-[#0a0a0a] group"
              >
                {cover.type === "image" ? (
                  <img
                    src={cover.url ?? ""}
                    alt={coverAlt(shoot)}
                    draggable={false}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <CoverVideo src={cover.url ?? ""} label={coverAlt(shoot)} className="w-full h-full object-cover" />
                )}
                {(shoot.title || shoot.summary) && (
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/55 transition-colors duration-300 flex items-center justify-center">
                    <div className="px-6 opacity-0 group-hover:opacity-100 scale-95 group-hover:scale-100 transition-all duration-300 text-center">
                      {shoot.title && (
                        <p className="text-sm uppercase tracking-wide">{shoot.title}</p>
                      )}
                      {shoot.summary && (
                        <p className="text-xs text-white/70 mt-1 line-clamp-4">{shoot.summary}</p>
                      )}
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </main>

      {visibleShoots.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex gap-1 bg-black/80 border border-white/15 rounded-full px-2 py-2 backdrop-blur">
          {LAYOUTS.map((l) => (
            <button
              key={l.key}
              aria-label={l.label}
              title={l.label}
              aria-pressed={layout === l.key}
              onClick={() => setLayout(l.key)}
              className={`p-2 rounded-full transition-colors ${
                layout === l.key ? "bg-white text-black" : "text-white/60 hover:text-white"
              }`}
            >
              <LayoutIcon kind={l.icon} />
            </button>
          ))}
        </div>
      )}

      {openShoot && (
        <div
          className={`lightbox-backdrop fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-6 select-none transition-[padding] duration-300 ${
            closing ? "" : "is-open"
          } ${infoOpen ? "md:pr-[404px]" : ""}`}
          onClick={closeLightbox}
          onContextMenu={(e) => e.preventDefault()}
        >
          {openShoot.items.length > 1 && (
            <button
              onClick={prevPhoto}
              aria-label="Photo précédente"
              className="absolute left-3 md:left-8 top-1/2 -translate-y-1/2 text-white/70 hover:text-white text-3xl px-3 py-2 z-10"
            >
              ‹
            </button>
          )}

          {openShoot.items[photo].type === "image" ? (
            <img
              src={openShoot.items[photo].url ?? ""}
              alt={mediaAlt(openShoot, photo)}
              draggable={false}
              className={`lightbox-media ${openMeta || hasDetails ? "max-h-[72vh]" : "max-h-[80vh]"} max-w-full object-contain ${closing ? "" : "is-open"}`}
              onClick={(e) => e.stopPropagation()}
              onContextMenu={(e) => e.preventDefault()}
            />
          ) : (
            <video
              src={openShoot.items[photo].url ?? ""}
              aria-label={mediaAlt(openShoot, photo)}
              controls
              controlsList="nodownload"
              disablePictureInPicture
              autoPlay
              className={`lightbox-media ${openMeta || hasDetails ? "max-h-[72vh]" : "max-h-[80vh]"} max-w-full object-contain ${closing ? "" : "is-open"}`}
              onClick={(e) => e.stopPropagation()}
              onContextMenu={(e) => e.preventDefault()}
            />
          )}

          {openShoot.items.length > 1 && (
            <button
              onClick={nextPhoto}
              aria-label="Photo suivante"
              className={`absolute right-3 top-1/2 -translate-y-1/2 text-white/70 hover:text-white text-3xl px-3 py-2 z-10 ${
                infoOpen ? "md:right-[404px]" : "md:right-8"
              }`}
            >
              ›
            </button>
          )}

          {(openShoot.title || openShoot.summary || openMeta || hasDetails) && (
            <div
              className={`absolute bottom-6 left-0 right-0 text-center px-6 transition-[right] duration-300 ${
                infoOpen ? "md:right-[380px]" : ""
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {openShoot.title && <p className="uppercase tracking-wide text-sm">{openShoot.title}</p>}
              {openShoot.summary && (
                <p className="text-white/60 text-xs mt-1 max-w-xl mx-auto">{openShoot.summary}</p>
              )}
              {(openMeta || hasDetails) && (
                <p className="mt-1.5 flex items-center justify-center gap-3 text-xs text-white/60">
                  {openMeta && <span>{openMeta}</span>}
                  {hasDetails && (
                    <button
                      type="button"
                      onClick={() => setInfoOpen((o) => !o)}
                      aria-expanded={infoOpen}
                      className="rounded-full border border-white/30 px-3 py-1 text-white transition-colors hover:border-white/70"
                    >
                      Infos {infoOpen ? "−" : "+"}
                    </button>
                  )}
                </p>
              )}
            </div>
          )}

          {hasDetails && (
            <aside
              aria-label="Infos du shoot"
              aria-hidden={!infoOpen}
              onClick={(e) => e.stopPropagation()}
              className={`fixed z-20 overflow-y-auto bg-[#0b0b0b] transition-transform duration-300 ease-out
                inset-x-0 bottom-0 max-h-[55vh] rounded-t-2xl border-t border-white/10 px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3
                md:inset-x-auto md:right-0 md:top-0 md:bottom-0 md:max-h-none md:w-[380px] md:rounded-none md:border-l md:border-t-0 md:px-9 md:pt-12
                ${infoOpen ? "translate-y-0 md:translate-x-0" : "translate-y-full md:translate-y-0 md:translate-x-full"}`}
            >
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label="Fermer les infos"
                className="mx-auto mb-4 block h-6 w-16 md:hidden"
              >
                <span className="mx-auto block h-1 w-10 rounded-full bg-white/25" />
              </button>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label="Fermer les infos"
                className="absolute right-5 top-5 hidden text-white/50 hover:text-white md:block"
              >
                ✕
              </button>
              {openShoot.title && <h2 className="font-serif text-2xl leading-tight">{openShoot.title}</h2>}
              {openMeta && <p className="mt-2 text-xs text-white/50">{openMeta}</p>}
              {openShoot.summary && <p className="mt-5 text-sm text-white/60">{openShoot.summary}</p>}
              {openDescription && (
                <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-white/75">{openDescription}</p>
              )}
              {openCredits.length > 0 && (
                <>
                  <p className="mt-8 text-[10px] uppercase tracking-[0.3em] text-white/40">Crédits</p>
                  <dl className="mt-3 text-[13px]">
                    {openCredits.map((c, i) => (
                      <div key={i} className="flex justify-between gap-6 border-b border-white/[0.08] py-2">
                        <dt className="text-white/45">{c.role}</dt>
                        <dd className="text-right">{c.name}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              )}
            </aside>
          )}

          {openShoot.items.length > 1 && (
            <div
              className={`absolute top-4 right-4 text-xs text-white/50 ${infoOpen ? "md:right-[400px]" : ""}`}
              onClick={(e) => e.stopPropagation()}
            >
              {photo + 1} / {openShoot.items.length}
            </div>
          )}
        </div>
      )}
    </>
  );
}
