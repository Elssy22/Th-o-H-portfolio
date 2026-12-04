import { mutation, query, type MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import { checkAdmin } from "./lib/admin";

// Toutes ces fonctions ne sont appelées que par les routes /api/admin du site,
// qui détiennent ADMIN_SECRET. Le navigateur ne les appelle jamais directement.

const SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000; // 90 jours
const MAX_FAILURES = 5; // essais ratés autorisés…
const WINDOW_MS = 15 * 60 * 1000; // …sur 15 minutes
const LOCK_MS = 15 * 60 * 1000; // puis blocage de 15 minutes

export const checkSession = query({
  args: { token: v.string(), hash: v.string() },
  handler: async (ctx, { token, hash }) => {
    checkAdmin(token);
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_hash", (q) => q.eq("hash", hash))
      .unique();
    return !!session && session.expiresAt > Date.now();
  },
});

export const endSession = mutation({
  args: { token: v.string(), hash: v.string() },
  handler: async (ctx, { token, hash }) => {
    checkAdmin(token);
    const session = await ctx.db
      .query("sessions")
      .withIndex("by_hash", (q) => q.eq("hash", hash))
      .unique();
    if (session) await ctx.db.delete(session._id);
  },
});

// « Déconnecter tous les appareils »
export const endAllSessions = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    checkAdmin(token);
    for (const s of await ctx.db.query("sessions").collect()) await ctx.db.delete(s._id);
  },
});

async function attemptsOf(ctx: MutationCtx, key: string) {
  return ctx.db
    .query("loginAttempts")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
}

// Appelée AVANT de vérifier le code : chaque essai est compté d'emblée, dans
// une seule mutation (Convex les exécute l'une après l'autre). Des centaines
// d'essais envoyés en même temps ne passent donc pas : au-delà du 5e, refus.
// Renvoie le nombre de secondes d'attente, ou 0 si l'essai est autorisé.
export const reserveAttempt = mutation({
  args: { token: v.string(), key: v.string() },
  handler: async (ctx, { token, key }) => {
    checkAdmin(token);
    const now = Date.now();
    const row = await attemptsOf(ctx, key);
    if (row?.lockedUntil && row.lockedUntil > now) return Math.ceil((row.lockedUntil - now) / 1000);
    if (!row || now - row.windowStart > WINDOW_MS) {
      if (row) await ctx.db.delete(row._id);
      await ctx.db.insert("loginAttempts", { key, failures: 1, windowStart: now });
      return 0;
    }
    if (row.failures >= MAX_FAILURES) {
      await ctx.db.patch(row._id, { lockedUntil: now + LOCK_MS });
      return Math.ceil(LOCK_MS / 1000);
    }
    await ctx.db.patch(row._id, { failures: row.failures + 1 });
    return 0;
  },
});

// Code correct : on efface les échecs de cette adresse et on ouvre une session
export const startSession = mutation({
  args: { token: v.string(), key: v.string(), hash: v.string() },
  handler: async (ctx, { token, key, hash }) => {
    checkAdmin(token);
    const now = Date.now();
    const row = await attemptsOf(ctx, key);
    if (row) await ctx.db.delete(row._id);
    // Ménage au passage : sessions expirées et vieux compteurs
    for (const s of await ctx.db.query("sessions").collect()) {
      if (s.expiresAt <= now) await ctx.db.delete(s._id);
    }
    for (const a of await ctx.db.query("loginAttempts").collect()) {
      if (now - a.windowStart > WINDOW_MS && (!a.lockedUntil || a.lockedUntil <= now)) await ctx.db.delete(a._id);
    }
    await ctx.db.insert("sessions", { hash, createdAt: now, expiresAt: now + SESSION_TTL_MS });
  },
});
