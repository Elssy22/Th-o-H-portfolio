import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { checkAdmin } from "./lib/admin";

// Appelée par la route /api/contact (qui détient ADMIN_SECRET) avant chaque envoi
const MAX_PER_WINDOW = 5; // messages autorisés…
const WINDOW_MS = 60 * 60 * 1000; // …par heure et par adresse IP

// Renvoie true si l'envoi est autorisé (et le compte), false au-delà de la limite
export const reserve = mutation({
  args: { token: v.string(), key: v.string() },
  handler: async (ctx, { token, key }) => {
    checkAdmin(token);
    const now = Date.now();
    // Ménage au passage : fenêtres expirées
    for (const row of await ctx.db.query("contactAttempts").collect()) {
      if (now - row.windowStart > WINDOW_MS) await ctx.db.delete(row._id);
    }
    const row = await ctx.db
      .query("contactAttempts")
      .withIndex("by_key", (q) => q.eq("key", key))
      .unique();
    if (!row) {
      await ctx.db.insert("contactAttempts", { key, count: 1, windowStart: now });
      return true;
    }
    if (row.count >= MAX_PER_WINDOW) return false;
    await ctx.db.patch(row._id, { count: row.count + 1 });
    return true;
  },
});
