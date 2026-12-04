// « 9 photos · 1 vidéo », ou « Vide »
export function countLabel(items: { type: "image" | "video" }[]) {
  const photos = items.filter((i) => i.type === "image").length;
  const videos = items.length - photos;
  const parts = [];
  if (photos) parts.push(`${photos} photo${photos > 1 ? "s" : ""}`);
  if (videos) parts.push(`${videos} vidéo${videos > 1 ? "s" : ""}`);
  return parts.join(" · ") || "Vide";
}

// « samedi 12 déc. à 18 h », « … à 18 h 30 » ; heure de Paris
export function scheduleLabel(ms: number, withWeekday = true) {
  const d = new Date(ms);
  const day = d.toLocaleDateString("fr-FR", {
    timeZone: "Europe/Paris",
    weekday: withWeekday ? "long" : undefined,
    day: "numeric",
    month: "short",
  });
  const [h, m] = d
    .toLocaleTimeString("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" })
    .split(":");
  return `${day} à ${Number(h)} h${m === "00" ? "" : ` ${m}`}`;
}
