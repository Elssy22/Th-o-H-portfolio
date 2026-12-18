import type { Id } from "../../../convex/_generated/dataModel";

export type Credit = { role: string; name: string };

// Textes du shoot enregistrés automatiquement pendant la frappe
export type ShootFields = {
  title: string;
  summary: string;
  location: string;
  shotOn: string;
  description: string;
  credits: Credit[];
  tags: string[];
};

// Appels aux routes /api/admin/* : une erreur est levée si la réponse n'est pas OK,
// pour que l'interface puisse l'afficher au lieu d'échouer en silence.
async function send<T = unknown>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(res.status === 401 ? "session" : `http ${res.status}`);
  return res.json() as Promise<T>;
}

export const adminApi = {
  // Les nouveaux shoots démarrent en brouillon : Théo les publie quand ils sont prêts
  createShoot: (title: string) =>
    send<{ ok: true; id: Id<"shoots"> }>("/api/admin/shoots", "POST", { title, summary: "", published: false }),
  setPublished: (id: Id<"shoots">, published: boolean) =>
    send("/api/admin/shoots", "PATCH", { id, published }),
  updateShoot: (id: Id<"shoots">, fields: Partial<ShootFields>) =>
    send("/api/admin/shoots", "PATCH", { id, ...fields }),
  schedule: (id: Id<"shoots">, publishAt: number) => send("/api/admin/schedule", "POST", { id, publishAt }),
  unschedule: (id: Id<"shoots">) => send("/api/admin/schedule", "DELETE", { id }),
  addTag: (name: string) => send<{ ok: true; name: string }>("/api/admin/tags", "POST", { name }),
  removeTag: (name: string) => send("/api/admin/tags", "DELETE", { name }),
  deleteShoot: (id: Id<"shoots">) => send<{ ok: true; trashId: string | null }>("/api/admin/shoots", "DELETE", { id }),
  // Annule une suppression (shoot ou photo) tant que le délai n'est pas écoulé
  restore: (trashId: string) => send("/api/admin/restore", "POST", { trashId }),
  reorderShoots: (orderedIds: string[]) => send("/api/admin/shoots-reorder", "POST", { orderedIds }),
  reorderItems: (orderedIds: string[]) => send("/api/admin/reorder", "POST", { orderedIds }),
  deleteItem: (id: Id<"items">) => send<{ ok: true; trashId: string | null }>("/api/admin/items", "DELETE", { id }),
  logout: (everywhere = false) => send("/api/admin/logout", "POST", { everywhere }),
  setAboutText: (text: string) => send("/api/admin/about", "PATCH", { text }),
  setPortrait: (storageId: string) => send("/api/admin/about", "POST", { storageId }),
  removePortrait: () => send("/api/admin/about", "DELETE"),
};

// Envoie un fichier dans le stockage Convex et renvoie son identifiant.
// XHR plutôt que fetch pour pouvoir suivre la progression de l'envoi.
export async function uploadFile(file: File, onProgress: (ratio: number) => void) {
  const { uploadUrl } = await send<{ uploadUrl: string }>("/api/admin/upload-url", "GET");

  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", uploadUrl);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    };
    xhr.onload = () => {
      try {
        if (xhr.status < 200 || xhr.status >= 300) throw new Error();
        resolve(JSON.parse(xhr.responseText).storageId);
      } catch {
        reject(new Error("upload"));
      }
    };
    xhr.onerror = () => reject(new Error("upload"));
    xhr.send(file);
  });
}

// Envoie un fichier dans le stockage Convex puis le rattache au shoot
export async function uploadMedia(
  file: File,
  shootId: Id<"shoots">,
  onProgress: (ratio: number) => void
) {
  const storageId = await uploadFile(file, onProgress);
  const type = file.type.startsWith("video") ? "video" : "image";
  await send("/api/admin/items", "POST", { storageId, type, shootId });
}
