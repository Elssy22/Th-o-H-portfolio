import type { MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";

export function checkAdmin(token: string) {
  const secret = process.env.ADMIN_SECRET;
  if (!secret || token !== secret) {
    throw new Error("Unauthorized");
  }
}

// Supprime le fichier en stockage UNIQUEMENT s'il n'est référencé par aucun
// autre item encore existant. Évite de casser un fichier partagé par erreur
// (cause du bug du 26/10 : des items de démo pointaient tous vers le même
// fichier, et en supprimer un cassait les autres).
export async function deleteStorageIfUnused(ctx: MutationCtx, storageId: string, excludeItemId?: Id<"items">) {
  const stillUsed = await ctx.db
    .query("items")
    .filter((q) =>
      excludeItemId
        ? q.and(q.eq(q.field("storageId"), storageId), q.neq(q.field("_id"), excludeItemId))
        : q.eq(q.field("storageId"), storageId)
    )
    .first();
  if (stillUsed) return;
  try {
    // storageId est stocké en string dans le schéma : on le type comme Id de fichier
    await ctx.storage.delete(storageId as Id<"_storage">);
  } catch {
    // déjà absent, rien à faire
  }
}
