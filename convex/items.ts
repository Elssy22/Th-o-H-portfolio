import { mutation } from "./_generated/server";
import { v } from "convex/values";
import { trashItem } from "./trash";

function checkAdmin(token: string) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret || token !== secret) {
    throw new Error("Unauthorized");
  }
}

export const generateUploadUrl = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    checkAdmin(token);
    return await ctx.storage.generateUploadUrl();
  },
});

export const addToShoot = mutation({
  args: {
    token: v.string(),
    shootId: v.id("shoots"),
    storageId: v.string(),
    type: v.union(v.literal("image"), v.literal("video")),
  },
  handler: async (ctx, { token, shootId, storageId, type }) => {
    checkAdmin(token);
    // Une photo sans fichier ferait planter l'affichage de toute la liste
    if (!storageId.trim()) throw new Error("Fichier manquant");
    const items = await ctx.db
      .query("items")
      .withIndex("by_shoot", (q) => q.eq("shootId", shootId))
      .collect();
    const maxOrder = items.reduce((m, i) => Math.max(m, i.order), -1);
    await ctx.db.insert("items", {
      shootId,
      storageId,
      type,
      order: maxOrder + 1,
      createdAt: Date.now(),
    });
  },
});

// La photo part à la corbeille : « Annuler » reste possible quelques secondes
export const deleteItem = mutation({
  args: { token: v.string(), id: v.id("items") },
  handler: async (ctx, { token, id }) => {
    checkAdmin(token);
    const item = await ctx.db.get(id);
    if (!item) return null;
    return trashItem(ctx, item);
  },
});

export const reorderWithinShoot = mutation({
  args: { token: v.string(), orderedIds: v.array(v.id("items")) },
  handler: async (ctx, { token, orderedIds }) => {
    checkAdmin(token);
    await Promise.all(orderedIds.map((id, idx) => ctx.db.patch(id, { order: idx })));
  },
});

