import { mutation, query, type MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { v } from "convex/values";
import { checkAdmin } from "./lib/admin";

const MAX_TEXT = 6000;

async function current(ctx: MutationCtx) {
  return ctx.db.query("about").first();
}

async function deletePortrait(ctx: MutationCtx, storageId: string | undefined) {
  if (!storageId) return;
  try {
    await ctx.storage.delete(storageId as Id<"_storage">);
  } catch {
    // déjà absent, rien à faire
  }
}

// Public : texte et portrait de la page « À propos »
export const get = query({
  args: {},
  handler: async (ctx) => {
    const row = await ctx.db.query("about").first();
    return {
      text: row?.text ?? "",
      portraitUrl: row?.portraitStorageId ? await ctx.storage.getUrl(row.portraitStorageId) : null,
    };
  },
});

export const setText = mutation({
  args: { token: v.string(), text: v.string() },
  handler: async (ctx, { token, text }) => {
    checkAdmin(token);
    const clean = text.slice(0, MAX_TEXT);
    const row = await current(ctx);
    if (row) await ctx.db.patch(row._id, { text: clean, updatedAt: Date.now() });
    else await ctx.db.insert("about", { text: clean, updatedAt: Date.now() });
  },
});

// Remplace le portrait (storageId) ou le retire (null) ; l'ancien fichier est supprimé
export const setPortrait = mutation({
  args: { token: v.string(), storageId: v.union(v.string(), v.null()) },
  handler: async (ctx, { token, storageId }) => {
    checkAdmin(token);
    const row = await current(ctx);
    const next = storageId ?? undefined;
    if (row) {
      if (row.portraitStorageId !== next) await deletePortrait(ctx, row.portraitStorageId);
      await ctx.db.patch(row._id, { portraitStorageId: next, updatedAt: Date.now() });
    } else {
      await ctx.db.insert("about", { text: "", portraitStorageId: next, updatedAt: Date.now() });
    }
  },
});
