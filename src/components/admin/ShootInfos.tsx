"use client";

import { useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { adminApi, type Credit, type ShootFields } from "./api";
import { PlusIcon } from "./icons";
import { errorMessage, useAdminUI } from "./ui";
import { useAdminShoots } from "./useShoots";

const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

// Rôles proposés ; Théo peut aussi en taper un autre
const ROLES = ["Photo", "Vidéo", "Direction artistique", "Stylisme", "Maquillage", "Assistant", "Client"];

const label = "text-[10px] uppercase tracking-[0.3em] text-white/35";
const underline =
  "admin-underline w-full border-b border-white/10 bg-transparent pb-3 text-[15px] text-white/80 outline-none placeholder:text-white/20";
const select =
  "admin-underline w-full appearance-none border-b border-white/10 bg-transparent pb-3 pr-6 text-[15px] text-white/80 outline-none [&>option]:bg-[#111] [&>option]:text-white";

function Chevron() {
  return (
    <span aria-hidden className="pointer-events-none absolute right-1 top-1 text-[10px] text-white/35">
      ▼
    </span>
  );
}

// Date du shoot : mois facultatif + année. Deux listes plutôt qu'un champ
// « mois » du navigateur, que Safari sur Mac n'affiche pas comme un calendrier.
function ShotOnPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [year = "", month = ""] = value.split("-");
  const now = new Date().getFullYear();
  const years = Array.from({ length: now + 1 - 2010 + 1 }, (_, i) => String(now + 1 - i));
  if (year && !years.includes(year)) years.push(year);

  function set(nextYear: string, nextMonth: string) {
    onChange(nextYear ? (nextMonth ? `${nextYear}-${nextMonth}` : nextYear) : "");
  }

  return (
    <div className="mt-2 grid grid-cols-[1fr_110px] gap-4">
      <div className="relative">
        <select
          aria-label="Mois du shoot"
          value={month}
          onChange={(e) => set(year || String(now), e.target.value)}
          className={select}
        >
          <option value="">Mois</option>
          {MONTHS.map((m, i) => (
            <option key={m} value={String(i + 1).padStart(2, "0")}>
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </option>
          ))}
        </select>
        <Chevron />
      </div>
      <div className="relative">
        <select
          aria-label="Année du shoot"
          value={year}
          onChange={(e) => set(e.target.value, e.target.value ? month : "")}
          className={select}
        >
          <option value="">Année</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <Chevron />
      </div>
    </div>
  );
}

function Credits({
  credits,
  onChange,
  onCommit,
}: {
  credits: Credit[];
  onChange: (next: Credit[], immediate?: boolean) => void;
  onCommit: () => void;
}) {
  const lastName = useRef<HTMLInputElement>(null);

  function patch(index: number, next: Partial<Credit>) {
    onChange(credits.map((c, i) => (i === index ? { ...c, ...next } : c)));
  }

  function add() {
    onChange([...credits, { role: "", name: "" }], true);
    // Le curseur va directement dans la nouvelle ligne
    requestAnimationFrame(() => lastName.current?.focus());
  }

  return (
    <div className="mt-8">
      <p className={label}>Crédits</p>
      <p className="mt-1.5 text-[11px] leading-relaxed text-white/35">
        Ces noms seront visibles sur le site : vérifie que chaque personne est d&apos;accord. Jamais le nom
        d&apos;un mineur.
      </p>
      <datalist id="credit-roles">
        {ROLES.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>
      <ul className="mt-1">
        {credits.map((credit, i) => (
          <li
            key={i}
            className="grid grid-cols-[1fr_auto] items-center gap-x-3 border-b border-white/[0.07] py-2 sm:grid-cols-[220px_1fr_auto]"
          >
            <input
              ref={i === credits.length - 1 ? lastName : undefined}
              list="credit-roles"
              value={credit.role}
              onChange={(e) => patch(i, { role: e.target.value })}
              onBlur={onCommit}
              placeholder="Rôle"
              aria-label={`Rôle ${i + 1}`}
              className="bg-transparent py-1.5 text-[11px] uppercase tracking-[0.15em] text-white/55 outline-none placeholder:text-white/20 sm:text-[14px] sm:normal-case sm:tracking-normal sm:text-white/70"
            />
            <input
              value={credit.name}
              onChange={(e) => patch(i, { name: e.target.value })}
              onBlur={onCommit}
              placeholder="Prénom Nom"
              aria-label={`Nom ${i + 1}`}
              className="col-start-1 bg-transparent py-1.5 text-[15px] text-ivory outline-none placeholder:text-white/20 sm:col-start-auto"
            />
            <button
              type="button"
              onClick={() => onChange(credits.filter((_, j) => j !== i), true)}
              aria-label={`Retirer ${credit.name || credit.role || "cette ligne"}`}
              className="col-start-2 row-span-2 row-start-1 flex h-9 w-9 items-center justify-center rounded-full text-white/30 transition-colors hover:bg-white/5 hover:text-ember sm:col-start-auto sm:row-span-1"
            >
              ✕
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={add}
        className="mt-3 flex items-center gap-2 rounded-full py-2 text-xs text-white/50 transition-colors hover:text-ivory"
      >
        <PlusIcon size={12} /> Ajouter une personne
      </button>
    </div>
  );
}

const chip =
  "flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs transition-colors active:scale-[0.97]";

function Tags({ selected, onChange }: { selected: string[]; onChange: (next: string[]) => void }) {
  const { toast } = useAdminUI();
  const tags = useQuery(api.tags.list);
  const shoots = useAdminShoots();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [managing, setManaging] = useState(false);
  // Sélection à jour même pendant l'enregistrement d'un nouveau tag : un tag
  // coché entre-temps ne doit pas être décoché quand la réponse arrive
  const selectedRef = useRef(selected);
  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  // Un tag ne peut quitter la liste que s'il ne sert à aucun shoot
  const used = new Set((shoots ?? []).flatMap((s) => s.tags));
  // Un tag retiré de la liste mais encore coché ici reste affiché
  const all = [...(tags ?? []), ...selected.filter((s) => !(tags ?? []).includes(s))];

  function toggle(name: string) {
    onChange(selected.includes(name) ? selected.filter((t) => t !== name) : [...selected, name]);
  }

  async function create() {
    const name = draft.trim();
    setAdding(false);
    setDraft("");
    if (!name) return;
    try {
      const { name: saved } = await adminApi.addTag(name);
      const current = selectedRef.current;
      if (!current.includes(saved)) onChange([...current, saved]);
    } catch (e) {
      toast(errorMessage(e, "Le tag n'a pas pu être créé"), "error");
    }
  }

  async function remove(name: string) {
    try {
      await adminApi.removeTag(name);
      toast(`Tag « ${name} » supprimé`);
    } catch (e) {
      toast(errorMessage(e, "Ce tag ne peut pas être supprimé (il sert encore, ou c'est le dernier)"), "error");
    }
  }

  return (
    <div className="mt-8">
      <div className="flex items-baseline justify-between gap-4">
        <p className={label}>Tags</p>
        <button
          type="button"
          onClick={() => setManaging((m) => !m)}
          className="text-[11px] text-white/35 transition-colors hover:text-ivory"
        >
          {managing ? "Terminé" : "Gérer la liste"}
        </button>
      </div>
      {managing && (
        <p className="mt-2 text-[11px] text-white/35">
          Seuls les tags qui ne servent à aucun shoot peuvent être supprimés. La liste garde au moins un tag.
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {tags === undefined && <span className="h-9 w-40 animate-pulse rounded-full bg-white/[0.05]" />}
        {all.map((name) => {
          const on = selected.includes(name);
          if (managing) {
            const removable = !used.has(name) && !on && (tags ?? []).length > 1;
            return (
              <span key={name} className={`${chip} border-white/12 text-white/55`}>
                {name}
                {removable && (
                  <button
                    type="button"
                    onClick={() => remove(name)}
                    aria-label={`Supprimer le tag ${name}`}
                    className="-mr-1 ml-0.5 text-white/40 hover:text-ember"
                  >
                    ✕
                  </button>
                )}
              </span>
            );
          }
          return (
            <button
              key={name}
              type="button"
              onClick={() => toggle(name)}
              aria-pressed={on}
              className={`${chip} ${
                on ? "border-ivory bg-ivory text-black" : "border-white/12 text-white/60 hover:border-white/35 hover:text-ivory"
              }`}
            >
              {on && <span aria-hidden>✓</span>}
              {name}
            </button>
          );
        })}
        {!managing &&
          (adding ? (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={create}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
                if (e.key === "Escape") {
                  setDraft("");
                  setAdding(false);
                }
              }}
              maxLength={40}
              placeholder="Nom du tag"
              enterKeyHint="done"
              className="w-36 rounded-full border border-ivory/40 bg-transparent px-3.5 py-2 text-xs text-ivory outline-none placeholder:text-white/25"
            />
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={`${chip} border-dashed border-white/20 text-white/45 hover:border-white/40 hover:text-ivory`}
            >
              <PlusIcon size={11} /> Nouveau tag
            </button>
          ))}
      </div>
    </div>
  );
}

export default function ShootInfos({
  fields,
  edit,
  flush,
}: {
  fields: ShootFields;
  edit: (next: Partial<ShootFields>, immediate?: boolean) => void;
  flush: () => void;
}) {
  return (
    <section className="mt-12 border-t border-white/[0.07] pt-7">
      <h2 className="font-display text-[28px] font-light italic text-ivory">Infos du shoot</h2>
      <p className="mt-1 text-xs text-white/35">Tout est facultatif. Un champ vide n&apos;apparaît pas sur le site.</p>
      <p className="mt-3 rounded-md border border-[#d8b46a]/25 bg-[#d8b46a]/[0.05] px-3.5 py-2.5 text-[11px] leading-relaxed text-white/55">
        Mineurs reconnaissables sur les photos : publie seulement avec l&apos;accord écrit d&apos;un parent ou du club,
        et ne mets jamais leur nom ni d&apos;info qui permette de les retrouver.
      </p>

      <div className="mt-6 grid gap-7 sm:grid-cols-[1fr_280px] sm:gap-8">
        <div>
          <label htmlFor="shoot-location" className={label}>
            Lieu
          </label>
          <input
            id="shoot-location"
            value={fields.location}
            onChange={(e) => edit({ location: e.target.value })}
            onBlur={flush}
            placeholder="Stade, ville…"
            className={`${underline} mt-2`}
          />
        </div>
        <div>
          <p className={label}>Date du shoot</p>
          <ShotOnPicker value={fields.shotOn} onChange={(shotOn) => edit({ shotOn }, true)} />
        </div>
      </div>

      <div className="mt-8 flex items-baseline justify-between gap-4">
        <label htmlFor="shoot-description" className={label}>
          Description
        </label>
        <span className="text-[10px] tabular-nums text-white/25">{fields.description.length} car.</span>
      </div>
      <textarea
        id="shoot-description"
        value={fields.description}
        onChange={(e) => edit({ description: e.target.value })}
        onBlur={flush}
        rows={3}
        placeholder="L'histoire du shoot, le contexte, ce qu'on voulait montrer…"
        className={`${underline} mt-2 resize-none leading-relaxed [field-sizing:content] min-h-[5.5rem]`}
      />
      <p className="mt-1.5 text-[11px] text-white/30">Long : visible dans le panneau « Infos » de la visionneuse.</p>

      <Credits credits={fields.credits} onChange={(credits, immediate) => edit({ credits }, immediate)} onCommit={flush} />

      <Tags selected={fields.tags} onChange={(tags) => edit({ tags }, true)} />
    </section>
  );
}
