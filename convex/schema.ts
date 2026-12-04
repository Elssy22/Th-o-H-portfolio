import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  shoots: defineTable({
    title: v.string(),
    summary: v.optional(v.string()),
    // false = brouillon, visible seulement dans le back office.
    // Absent (shoots créés avant le mode brouillon) = en ligne.
    published: v.optional(v.boolean()),
    // Fiche du shoot (toutes facultatives) : affichées sur le site si remplies
    location: v.optional(v.string()),
    // "2026-09" (mois + année) ou "2026" (année seule)
    shotOn: v.optional(v.string()),
    description: v.optional(v.string()),
    credits: v.optional(v.array(v.object({ role: v.string(), name: v.string() }))),
    tags: v.optional(v.array(v.string())),
    // Publication programmée : date prévue (ms) et tâche Convex qui s'en charge
    publishAt: v.optional(v.number()),
    publishJobId: v.optional(v.id("_scheduled_functions")),
    order: v.number(),
    createdAt: v.number(),
  }).index("by_order", ["order"]),

  // Liste des tags proposés (vide = liste par défaut, voir convex/tags.ts)
  tags: defineTable({
    name: v.string(),
    createdAt: v.number(),
  }),

  items: defineTable({
    shootId: v.optional(v.id("shoots")),
    storageId: v.string(),
    type: v.union(v.literal("image"), v.literal("video")),
    caption: v.optional(v.string()),
    order: v.number(),
    createdAt: v.number(),
  })
    .index("by_order", ["order"])
    .index("by_shoot", ["shootId", "order"]),
});
