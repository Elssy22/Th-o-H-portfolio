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

  // Corbeille de quelques secondes : un shoot ou une photo supprimés y
  // patientent (fichiers compris) le temps que Théo puisse annuler
  trash: defineTable({
    kind: v.union(v.literal("shoot"), v.literal("item")),
    payload: v.any(),
    purgeJobId: v.optional(v.id("_scheduled_functions")),
    createdAt: v.number(),
  }),

  // Sessions du back office : le cookie contient un jeton aléatoire,
  // on n'en garde ici que l'empreinte (sha256). Supprimer une ligne déconnecte.
  sessions: defineTable({
    hash: v.string(),
    createdAt: v.number(),
    expiresAt: v.number(),
  }).index("by_hash", ["hash"]),

  // Tentatives de connexion ratées, par adresse IP (empreinte, jamais l'IP en clair)
  loginAttempts: defineTable({
    key: v.string(),
    failures: v.number(),
    windowStart: v.number(),
    lockedUntil: v.optional(v.number()),
  }).index("by_key", ["key"]),

  // Page « À propos » : une seule ligne, modifiée depuis le back office
  about: defineTable({
    text: v.string(),
    portraitStorageId: v.optional(v.string()),
    updatedAt: v.number(),
  }),

  // Anti-spam du formulaire de contact : messages envoyés par adresse IP
  // (empreinte, jamais l'IP en clair) sur une fenêtre d'une heure
  contactAttempts: defineTable({
    key: v.string(),
    count: v.number(),
    windowStart: v.number(),
  }).index("by_key", ["key"]),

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
