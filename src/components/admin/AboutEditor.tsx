"use client";

import { useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { api } from "../../../convex/_generated/api";
import { adminApi, uploadFile } from "./api";
import { prepareImage, UnreadableImageError } from "./compress";
import { ArrowUpRightIcon, TrashIcon, UploadIcon } from "./icons";
import { errorMessage, SaveIndicator, useAdminUI, type SaveState } from "./ui";

const SAVE_DELAY_MS = 900;
const MAX_TEXT = 6000;
const label = "text-[10px] uppercase tracking-[0.3em] text-white/35";

// Texte enregistré automatiquement pendant la frappe, comme les infos d'un shoot
function useAutosavedText(serverText: string | undefined) {
  const [text, setText] = useState<string | null>(null);
  const [state, setState] = useState<SaveState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef("");
  const saved = useRef<string | null>(null);

  // Première arrivée des données : le champ démarre avec le texte enregistré
  if (text === null && serverText !== undefined) {
    setText(serverText);
  }
  useEffect(() => {
    if (serverText !== undefined && saved.current === null) saved.current = serverText;
  }, [serverText]);

  async function save() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const value = latest.current;
    if (value === saved.current) {
      setState((s) => (s === "dirty" ? "idle" : s));
      return;
    }
    setState("saving");
    try {
      await adminApi.setAboutText(value);
      saved.current = value;
      // Une frappe pendant l'envoi garde l'état « Modifié »
      setState(latest.current === value ? "saved" : "dirty");
      if (latest.current !== value) timer.current = setTimeout(save, SAVE_DELAY_MS);
    } catch {
      setState("error");
    }
  }

  function edit(value: string) {
    latest.current = value;
    setText(value);
    setState("dirty");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_DELAY_MS);
  }

  // Quitter la page avec un texte non enregistré : le navigateur prévient
  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (state === "dirty" || state === "saving" || state === "error") e.preventDefault();
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [state]);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return { text, state, edit, flush: save };
}

function Portrait({ url }: { url: string | null | undefined }) {
  const { toast, confirm } = useAdminUI();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);

  async function upload(file: File) {
    setProgress(0);
    try {
      const prepared = await prepareImage(file);
      const storageId = await uploadFile(prepared, setProgress);
      await adminApi.setPortrait(storageId);
      toast("Portrait mis à jour");
    } catch (e) {
      toast(
        e instanceof UnreadableImageError
          ? "Format de photo non lu par le navigateur : exporte-la en JPEG"
          : errorMessage(e, "Le portrait n'a pas pu être envoyé"),
        "error"
      );
    } finally {
      setProgress(null);
    }
  }

  async function remove() {
    const ok = await confirm({ title: "Retirer le portrait ?", body: "La page À propos s'affichera sans photo." });
    if (!ok) return;
    try {
      await adminApi.removePortrait();
      toast("Portrait retiré");
    } catch (e) {
      toast(errorMessage(e, "Le portrait n'a pas pu être retiré"), "error");
    }
  }

  return (
    <div>
      <p className={label}>Portrait</p>
      <div className="relative mt-3 aspect-[4/5] overflow-hidden rounded-[3px] border border-white/10 bg-white/[0.03]">
        {url === undefined ? (
          <div className="h-full w-full animate-pulse bg-white/[0.04]" />
        ) : url ? (
          <img src={url} alt="Portrait" className="h-full w-full object-cover" />
        ) : (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex h-full w-full flex-col items-center justify-center gap-3 text-xs text-white/40 transition-colors hover:text-ivory"
          >
            <UploadIcon size={20} />
            Ajouter une photo
          </button>
        )}
        {progress !== null && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70 text-xs text-ivory">
            Envoi… {Math.round(progress * 100)} %
          </div>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      {url && (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={progress !== null}
            className="flex items-center gap-2 rounded-full border border-white/12 px-3.5 py-2 text-xs text-white/60 transition-colors hover:border-white/35 hover:text-ivory disabled:opacity-50"
          >
            <UploadIcon size={12} /> Remplacer
          </button>
          <button
            type="button"
            onClick={remove}
            disabled={progress !== null}
            className="flex items-center gap-2 rounded-full px-3.5 py-2 text-xs text-white/40 transition-colors hover:text-ember disabled:opacity-50"
          >
            <TrashIcon size={12} /> Retirer
          </button>
        </div>
      )}
    </div>
  );
}

export default function AboutEditor() {
  const about = useQuery(api.about.get);
  const { text, state, edit, flush } = useAutosavedText(about?.text);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-8 pt-8 sm:pt-12 pb-28">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="font-display text-[44px] sm:text-[56px] leading-none text-ivory">
            À <em className="font-light">propos</em>
          </h1>
          <p className="mt-3 text-[11px] uppercase tracking-[0.25em] text-white/40">Ta présentation sur le site</p>
        </div>
        <div className="flex items-center gap-5">
          <SaveIndicator state={state} onRetry={flush} />
          <a
            href="/a-propos"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-xs text-white/55 transition-colors hover:text-ivory"
          >
            <span className="admin-link">Voir la page</span>
            <ArrowUpRightIcon size={13} />
          </a>
        </div>
      </div>

      <div className="mt-10 grid gap-10 sm:grid-cols-[260px_1fr] sm:gap-12">
        <Portrait url={about === undefined ? undefined : about.portraitUrl} />

        <div>
          <div className="flex items-baseline justify-between gap-4">
            <label htmlFor="about-text" className={label}>
              Texte
            </label>
            <span className="text-[10px] tabular-nums text-white/25">
              {(text ?? "").length} / {MAX_TEXT}
            </span>
          </div>
          {text === null ? (
            <div className="mt-3 h-64 animate-pulse rounded bg-white/[0.04]" />
          ) : (
            <textarea
              id="about-text"
              value={text}
              onChange={(e) => edit(e.target.value)}
              onBlur={flush}
              maxLength={MAX_TEXT}
              rows={12}
              placeholder={"Qui tu es, ton parcours, ce que tu aimes photographier, les clients avec qui tu as travaillé…\n\nLaisse une ligne vide pour commencer un nouveau paragraphe."}
              className="admin-underline mt-3 min-h-[16rem] w-full resize-none border-b border-white/10 bg-transparent pb-3 text-[15px] leading-relaxed text-white/80 outline-none placeholder:text-white/20 [field-sizing:content]"
            />
          )}
          <p className="mt-2 text-[11px] text-white/30">
            Enregistré automatiquement. Une ligne vide entre deux blocs = un nouveau paragraphe sur le site.
          </p>
        </div>
      </div>
    </main>
  );
}
