import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";

// Liste de départ, tant que Théo n'a rien ajouté ni supprimé
export const DEFAULT_TAGS = ["Football", "Sport", "Mode", "Musique", "Studio", "Coulisses"];

function checkAdmin(token: string) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret || token !== secret) {
    throw new Error("Unauthorized");
  }
}

async function names(ctx: QueryCtx) {
  const rows = await ctx.db.query("tags").collect();
  if (rows.length === 0) return DEFAULT_TAGS;
  return rows.sort((a, b) => a.createdAt - b.createdAt).map((r) => r.name);
}

// La table reste vide tant qu'on n'y touche pas : la liste par défaut y est
// recopiée au premier ajout ou à la première suppression.
async function materialize(ctx: MutationCtx) {
  const existing = await ctx.db.query("tags").first();
  if (existing) return;
  // Dates dans le passé : un tag créé juste après passe bien en dernier
  const now = Date.now();
  for (const [i, name] of DEFAULT_TAGS.entries()) {
    await ctx.db.insert("tags", { name, createdAt: now - DEFAULT_TAGS.length + i });
  }
}

const same = (a: string, b: string) => a.localeCompare(b, "fr", { sensitivity: "base" }) === 0;

// Public : le site s'en sert pour l'ordre des filtres
export const list = query({
  args: {},
  handler: async (ctx) => names(ctx),
});

export const add = mutation({
  args: { token: v.string(), name: v.string() },
  handler: async (ctx, { token, name }) => {
    checkAdmin(token);
    const trimmed = name.trim().replace(/\s+/g, " ").slice(0, 40);
    if (!trimmed) throw new Error("Nom vide");
    // « triathlon » devient « Triathlon », comme les tags de départ
    const clean = trimmed.charAt(0).toLocaleUpperCase("fr") + trimmed.slice(1);
    const current = await names(ctx);
    // « football » ne crée pas un doublon de « Football »
    const existing = current.find((n) => same(n, clean));
    if (existing) return existing;
    await materialize(ctx);
    await ctx.db.insert("tags", { name: clean, createdAt: Date.now() });
    return clean;
  },
});

export const remove = mutation({
  args: { token: v.string(), name: v.string() },
  handler: async (ctx, { token, name }) => {
    checkAdmin(token);
    const shoots = await ctx.db.query("shoots").collect();
    if (shoots.some((s) => s.tags?.includes(name))) {
      throw new Error("Tag utilisé");
    }
    await materialize(ctx);
    const rows = await ctx.db.query("tags").collect();
    // Une liste vide serait lue comme « jamais personnalisée » et les tags
    // par défaut reviendraient : on garde donc toujours au moins un tag
    if (rows.filter((r) => r.name !== name).length === 0) {
      throw new Error("Dernier tag");
    }
    for (const row of rows) {
      if (row.name === name) await ctx.db.delete(row._id);
    }
  },
});
