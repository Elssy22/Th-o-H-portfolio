const MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

// "2026-09" → "Septembre 2026", "2026" → "2026", "" → ""
export function formatShotOn(shotOn: string) {
  const [year, month] = shotOn.split("-");
  if (!year) return "";
  const name = month ? MONTHS[Number(month) - 1] : undefined;
  return name ? `${name.charAt(0).toUpperCase()}${name.slice(1)} ${year}` : year;
}

// « Granville · Septembre 2026 », en sautant ce qui est vide
export function shootMeta(shoot: { location?: string; shotOn?: string }) {
  return [shoot.location?.trim(), formatShotOn(shoot.shotOn ?? "")].filter(Boolean).join(" · ");
}
