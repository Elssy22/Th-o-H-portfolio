// Prépare une photo avant l'envoi : redimensionnée à 2400 px sur le plus grand côté
// et réencodée en JPEG. Un fichier de boîtier de 15-30 Mo tombe autour de 1 Mo,
// ce qui accélère l'envoi (surtout en 4G) et l'affichage du site.
//
// La photo est toujours redessinée, même petite : les métadonnées (EXIF, GPS)
// ne sont pas recopiées, la position de prise de vue ne part donc jamais sur le site.
// Un format que le navigateur ne sait pas lire (HEIC hors Safari, RAW…) est refusé
// plutôt qu'envoyé brut avec sa localisation.

const MAX_SIDE = 2400;
const QUALITY = 0.86;
// Photo déjà à la bonne taille : qualité un peu plus haute pour ne rien perdre
const QUALITY_NO_RESIZE = 0.92;

// Levée quand le navigateur ne sait pas lire la photo
export class UnreadableImageError extends Error {
  constructor() {
    super("unreadable-image");
  }
}

export async function prepareImage(file: File): Promise<File> {
  // GIF et SVG n'ont pas de position GPS : envoyés tels quels (animation, vectoriel)
  if (!file.type.startsWith("image/") || /gif|svg/.test(file.type)) return file;

  let bitmap: ImageBitmap;
  try {
    // "from-image" applique l'orientation EXIF : une photo prise en portrait reste en portrait
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new UnreadableImageError();
  }

  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new UnreadableImageError();

    // Fond noir (celui du site) pour les PNG transparents, le JPEG n'ayant pas de transparence
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, width, height);

    const quality = scale === 1 ? QUALITY_NO_RESIZE : QUALITY;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    // Même un peu plus lourde que l'original, la version nettoyée est préférée
    if (!blob) throw new UnreadableImageError();

    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
  } finally {
    bitmap.close();
  }
}

export function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo` : `${Math.round(bytes / 1024)} Ko`;
}
