import { internalMutation, mutation, type MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { v } from "convex/values";
import { checkAdmin, deleteStorageIfUnused } from "./lib/admin";

// Délai avant suppression définitive. Le bouton « Annuler » du back office
// reste affiché moins longtemps : la marge couvre un réseau lent.
export const PURGE_DELAY_MS = 30_000;

type ItemSnapshot = Omit<Doc<"items">, "_id" | "_creationTime">;
type ShootSnapshot = Omit<Doc<"shoots">, "_id" | "_creationTime" | "publishJobId">;

const strip = <T extends { _id: unknown; _creationTime: unknown }>({ _id, _creationTime, ...rest }: T) => rest;

// Met un shoot et ses fichiers à la corbeille ; renvoie l'identifiant à passer à restore
export async function trashShoot(ctx: MutationCtx, shoot: Doc<"shoots">) {
  const items = await ctx.db
    .query("items")
    .withIndex("by_shoot", (q) => q.eq("shootId", shoot._id))
    .collect();
  const { publishJobId, ...rest } = strip(shoot);
  if (publishJobId) await ctx.scheduler.cancel(publishJobId);
  for (const item of items) await ctx.db.delete(item._id);
  await ctx.db.delete(shoot._id);
  return store(ctx, "shoot", { oldId: shoot._id, shoot: rest, items: items.map(strip) });
}

export async function trashItem(ctx: MutationCtx, item: Doc<"items">) {
  await ctx.db.delete(item._id);
  return store(ctx, "item", { item: strip(item) });
}

async function store(ctx: MutationCtx, kind: "shoot" | "item", payload: unknown) {
  const id = await ctx.db.insert("trash", { kind, payload, createdAt: Date.now() });
  const purgeJobId = await ctx.scheduler.runAfter(PURGE_DELAY_MS, internal.trash.purge, { id });
  await ctx.db.patch(id, { purgeJobId });
  return id;
}

function storageIds(row: Doc<"trash">): string[] {
  if (row.kind === "item") return [(row.payload.item as ItemSnapshot).storageId];
  return (row.payload.items as ItemSnapshot[]).map((i) => i.storageId);
}

// Suppression définitive des fichiers, une fois le délai d'annulation passé
export const purge = internalMutation({
  args: { id: v.id("trash") },
  handler: async (ctx, { id }) => {
    const row = await ctx.db.get(id);
    if (!row) return;
    await ctx.db.delete(id);
    // Un fichier partagé avec un élément encore annulable dans la corbeille est gardé :
    // sa propre purge s'en chargera plus tard
    const others = await ctx.db.query("trash").collect();
    const stillRestorable = new Set(others.flatMap(storageIds));
    for (const storageId of storageIds(row)) {
      if (!stillRestorable.has(storageId)) await deleteStorageIfUnused(ctx, storageId);
    }
  },
});

export const restore = mutation({
  args: { token: v.string(), id: v.id("trash") },
  handler: async (ctx, { token, id }) => {
    checkAdmin(token);
    const row = await ctx.db.get(id);
    if (!row) throw new Error("Trop tard");
    if (row.purgeJobId) await ctx.scheduler.cancel(row.purgeJobId);
    await ctx.db.delete(id);

    if (row.kind === "item") {
      const item = row.payload.item as ItemSnapshot;
      if (!item.shootId || !(await ctx.db.get(item.shootId))) throw new Error("Shoot supprimé");
      // Retour à sa place : les photos qui la suivent reculent d'un cran
      const siblings = await ctx.db
        .query("items")
        .withIndex("by_shoot", (q) => q.eq("shootId", item.shootId))
        .collect();
      for (const other of siblings) {
        if (other.order >= item.order) await ctx.db.patch(other._id, { order: other.order + 1 });
      }
      await ctx.db.insert("items", item);
      return;
    }

    const shoot = row.payload.shoot as ShootSnapshot;
    // Programmation encore à venir : on la relance ; sinon le shoot revient en brouillon
    const stillScheduled = shoot.publishAt !== undefined && shoot.publishAt > Date.now() + 5_000;
    const shootId: Id<"shoots"> = await ctx.db.insert("shoots", {
      ...shoot,
      publishAt: stillScheduled ? shoot.publishAt : undefined,
    });
    if (stillScheduled) {
      const publishJobId = await ctx.scheduler.runAt(shoot.publishAt as number, internal.shoots.publishScheduled, {
        id: shootId,
      });
      await ctx.db.patch(shootId, { publishJobId });
    }
    for (const item of row.payload.items as ItemSnapshot[]) {
      await ctx.db.insert("items", { ...item, shootId });
    }
    // Photos supprimées juste avant le shoot : leur « Annuler » doit viser le shoot restauré
    const oldId = row.payload.oldId as Id<"shoots"> | undefined;
    if (oldId) {
      for (const other of await ctx.db.query("trash").collect()) {
        if (other.kind === "item" && other.payload.item.shootId === oldId) {
          await ctx.db.patch(other._id, { payload: { item: { ...other.payload.item, shootId } } });
        }
      }
    }
  },
});
