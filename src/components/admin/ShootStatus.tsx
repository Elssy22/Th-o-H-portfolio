"use client";

import { useEffect, useRef, useState } from "react";
import type { Id } from "../../../convex/_generated/dataModel";
import { adminApi } from "./api";
import { scheduleLabel } from "./labels";
import { errorMessage, useAdminUI } from "./ui";

export type StatusKind = "draft" | "scheduled" | "published";
type Status = { kind: StatusKind; publishAt: number | null };

const GOLD = "#d8b46a";

export function statusOf(shoot: { published: boolean; publishAt: number | null }): Status {
  if (shoot.published) return { kind: "published", publishAt: null };
  if (shoot.publishAt) return { kind: "scheduled", publishAt: shoot.publishAt };
  return { kind: "draft", publishAt: null };
}

// Statut du shoot, affiché tout de suite pendant l'enregistrement et annulé s'il échoue
export function useShootStatus(shoot: { _id: Id<"shoots">; published: boolean; publishAt: number | null }) {
  const { toast } = useAdminUI();
  const server = statusOf(shoot);
  const [pending, setPending] = useState<Status | null>(null);
  // Le serveur a confirmé : on rend la main à la vraie valeur
  if (pending && pending.kind === server.kind && pending.publishAt === server.publishAt) setPending(null);
  const status = pending ?? server;

  async function run(next: Status, action: () => Promise<unknown>, done: string, failed: string) {
    setPending(next);
    try {
      await action();
      toast(done);
    } catch (e) {
      setPending(null);
      toast(errorMessage(e, failed), "error");
    }
  }

  return {
    ...status,
    saving: pending !== null,
    publish: () =>
      run(
        { kind: "published", publishAt: null },
        () => adminApi.setPublished(shoot._id, true),
        "Shoot en ligne, en tête du site",
        "Le changement n'a pas pu être enregistré"
      ),
    unpublish: () =>
      run(
        { kind: "draft", publishAt: null },
        () => adminApi.setPublished(shoot._id, false),
        "Repassé en brouillon : retiré du site",
        "Le changement n'a pas pu être enregistré"
      ),
    schedule: (publishAt: number) =>
      run(
        { kind: "scheduled", publishAt },
        () => adminApi.schedule(shoot._id, publishAt),
        `Programmé pour ${scheduleLabel(publishAt)}`,
        "La programmation a échoué : vérifie la date"
      ),
    unschedule: () =>
      run(
        { kind: "draft", publishAt: null },
        () => adminApi.unschedule(shoot._id),
        "Programmation annulée : le shoot reste en brouillon",
        "L'annulation n'a pas pu être enregistrée"
      ),
  };
}

export function StatusPill({ kind }: { kind: StatusKind }) {
  if (kind === "published") {
    return (
      <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.25em] text-ivory">
        <span className="h-1.5 w-1.5 rounded-full bg-[#7fbf8a]" /> En ligne
      </span>
    );
  }
  if (kind === "scheduled") {
    return (
      <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.25em]" style={{ color: GOLD }}>
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: GOLD }} /> Programmé
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.25em] text-white/55">
      <span className="h-1.5 w-1.5 rounded-full border border-white/60" /> Brouillon
    </span>
  );
}

// --- Heure de Paris, quel que soit le fuseau de l'appareil ---

const parisFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

// ms → { date: "2026-12-12", time: "18:00" } à l'heure de Paris
function toParis(ms: number) {
  const [date, time] = parisFormat.format(new Date(ms)).split(" ");
  return { date, time };
}

// « 2026-12-12 » + « 18:00 » à Paris → ms
function fromParis(date: string, time: string) {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let ms = wall;
  // Deux passes suffisent, y compris autour des changements d'heure
  for (let i = 0; i < 2; i++) {
    const shown = toParis(ms);
    const [sy, smo, sd] = shown.date.split("-").map(Number);
    const [sh, smi] = shown.time.split(":").map(Number);
    ms += wall - Date.UTC(sy, smo - 1, sd, sh, smi);
  }
  return ms;
}

// Par défaut : demain à 18 h
function defaultSlot() {
  const tomorrow = toParis(Date.now() + 24 * 3600 * 1000);
  return { date: tomorrow.date, time: "18:00" };
}

export function ScheduleDialog({
  title,
  current,
  onClose,
  onConfirm,
}: {
  title: string;
  current: number | null;
  onClose: () => void;
  onConfirm: (publishAt: number) => void;
}) {
  // Calculés une seule fois, à l'ouverture de la fenêtre
  const [initial] = useState(() => (current ? toParis(current) : defaultSlot()));
  const [today] = useState(() => toParis(Date.now()).date);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [error, setError] = useState("");
  const dateRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    dateRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!date || !time) return setError("Choisis une date et une heure.");
    const ms = fromParis(date, time);
    if (Number.isNaN(ms) || ms < Date.now() + 60_000) return setError("Choisis un moment à venir.");
    onConfirm(ms);
    onClose();
  }

  const field =
    "admin-underline mt-2 w-full border-b border-white/10 bg-transparent pb-3 text-[15px] text-white/85 outline-none [color-scheme:dark]";

  return (
    <div
      className="admin-backdrop fixed inset-0 z-[80] flex items-end justify-center bg-black/75 p-4 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="schedule-title"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="admin-pop w-full max-w-md rounded-2xl border border-white/10 bg-[#0b0b0b] p-7 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] sm:p-8"
      >
        <p className="text-[10px] uppercase tracking-[0.35em] text-white/40">Programmer la publication</p>
        <h2 id="schedule-title" className="mt-2 font-display text-[28px] leading-tight text-ivory">
          {title || "Sans titre"}
        </h2>

        <div className="mt-6 grid grid-cols-[1fr_120px] gap-4">
          <label className="block">
            <span className="text-[10px] uppercase tracking-[0.3em] text-white/35">Date</span>
            <input
              ref={dateRef}
              type="date"
              value={date}
              min={today}
              onChange={(e) => {
                setDate(e.target.value);
                setError("");
              }}
              className={field}
            />
          </label>
          <label className="block">
            <span className="text-[10px] uppercase tracking-[0.3em] text-white/35">Heure</span>
            <input
              type="time"
              step={900}
              value={time}
              onChange={(e) => {
                setTime(e.target.value);
                setError("");
              }}
              className={field}
            />
          </label>
        </div>

        <p className="mt-5 text-[13px] leading-relaxed text-white/50">
          Heure de Paris. Le shoot apparaîtra <span className="text-ivory">en tête du site</span> à ce moment-là. Tu peux
          changer l&apos;heure ou annuler jusqu&apos;au dernier moment.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-[13px] text-[#f3c9c4]">
            {error}
          </p>
        )}

        <div className="mt-7 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-5 py-3 text-sm text-white/70 transition-colors hover:bg-white/5 hover:text-white sm:py-2.5"
          >
            Annuler
          </button>
          <button
            type="submit"
            className="rounded-full bg-ivory px-6 py-3 text-[11px] uppercase tracking-[0.22em] text-black transition-colors hover:bg-white sm:py-2.5"
          >
            Programmer
          </button>
        </div>
      </form>
    </div>
  );
}

// Encadré en haut de la page d'un shoot
export function StatusBox({
  status,
  empty,
  onOpenSchedule,
  publishButton,
}: {
  status: ReturnType<typeof useShootStatus>;
  empty: boolean;
  onOpenSchedule: () => void;
  publishButton: React.ReactNode;
}) {
  const ghost =
    "rounded-full border border-white/15 px-4 py-2 text-[11px] uppercase tracking-[0.2em] text-white/60 transition-colors hover:border-white/40 hover:text-ivory disabled:opacity-40";

  let text: React.ReactNode;
  let actions: React.ReactNode;
  if (status.kind === "published") {
    text = empty
      ? "Publié, mais invisible sur le site tant qu'il n'y a pas de photo."
      : "Visible sur le site. Chaque modification y apparaît tout de suite.";
    actions = (
      <button type="button" onClick={status.unpublish} disabled={status.saving} className={ghost}>
        Repasser en brouillon
      </button>
    );
  } else if (status.kind === "scheduled" && status.publishAt) {
    text = empty ? (
      <>
        Prévu <span className="text-ivory">{scheduleLabel(status.publishAt)}</span>, mais sans photo il restera en
        brouillon. Ajoute au moins une photo.
      </>
    ) : (
      <>
        En ligne <span className="text-ivory">{scheduleLabel(status.publishAt)}</span>, en tête du site.
      </>
    );
    actions = (
      <>
        <button type="button" onClick={onOpenSchedule} disabled={status.saving} className={ghost}>
          Changer l&apos;heure
        </button>
        <button type="button" onClick={status.unschedule} disabled={status.saving} className={ghost}>
          Annuler
        </button>
        {!empty && publishButton}
      </>
    );
  } else {
    text = empty
      ? "Visible seulement ici. Ajoute au moins une photo pour pouvoir le publier."
      : "Visible seulement ici. Publie-le maintenant ou programme sa mise en ligne.";
    actions = (
      <>
        <button type="button" onClick={onOpenSchedule} disabled={empty || status.saving} className={ghost}>
          Programmer
        </button>
        {publishButton}
      </>
    );
  }

  const frame =
    status.kind === "published"
      ? "border-white/[0.08] bg-white/[0.02]"
      : status.kind === "scheduled"
        ? "border-[#d8b46a]/45 bg-[#d8b46a]/[0.05]"
        : "border-dashed border-ivory/25 bg-ivory/[0.03]";

  return (
    <div
      className={`mt-6 flex flex-col gap-4 rounded-lg border px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${frame}`}
    >
      <div>
        <StatusPill kind={status.kind} />
        <p className="mt-1.5 text-[13px] leading-relaxed text-white/50">{text}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}
