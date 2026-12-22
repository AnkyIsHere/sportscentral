/**
 * Curated reference facts that no free API exposes.
 *
 * These values are published circuit specifications (current layouts) and the
 * path slugs used by formula1.com for team logo images. They are shown in the
 * UI with a "Reference data" label so they are never confused with live data.
 * Unknown values are deliberately left out rather than guessed.
 */

/** Official lap length of the current layout, in kilometres. */
export const CIRCUIT_LENGTH_KM: Record<string, number> = {
  albert_park: 5.278,
  shanghai: 5.451,
  suzuka: 5.807,
  bahrain: 5.412,
  jeddah: 6.174,
  miami: 5.412,
  villeneuve: 4.361,
  monaco: 3.337,
  catalunya: 4.657,
  red_bull_ring: 4.318,
  silverstone: 5.891,
  spa: 7.004,
  hungaroring: 4.381,
  zandvoort: 4.259,
  monza: 5.793,
  baku: 6.003,
  marina_bay: 4.94,
  americas: 5.513,
  rodriguez: 4.304,
  interlagos: 4.309,
  vegas: 6.201,
  losail: 5.419,
  yas_marina: 5.281,
  imola: 4.909,
};

/** formula1.com logo slugs (2025 asset set). Teams without a published asset fall back to a monogram. */
const TEAM_LOGO_SLUG: Record<string, string> = {
  mercedes: "mercedes",
  red_bull: "red-bull-racing",
  ferrari: "ferrari",
  mclaren: "mclaren",
  aston_martin: "aston-martin",
  alpine: "alpine",
  williams: "williams",
  rb: "racing-bulls",
  haas: "haas",
  sauber: "kick-sauber",
};

export function teamLogoUrl(constructorId: string): string | null {
  const slug = TEAM_LOGO_SLUG[constructorId];
  return slug ? `https://media.formula1.com/content/dam/fom-website/teams/2025/${slug}-logo.png` : null;
}

/**
 * Fallback brand colours for constructors when OpenF1 has no current colour
 * (historical teams). Current teams use OpenF1's official `team_colour`.
 */
export const TEAM_FALLBACK_COLOUR: Record<string, string> = {
  ferrari: "#ED1131",
  mercedes: "#00D7B6",
  red_bull: "#4781D7",
  mclaren: "#F47600",
  williams: "#1868DB",
  aston_martin: "#229971",
  alpine: "#00A1E8",
  haas: "#9C9FA2",
  rb: "#6C98FF",
  sauber: "#01C00E",
  audi: "#F50537",
  cadillac: "#909090",
  lotus_f1: "#FFB800",
  renault: "#FFF500",
  team_lotus: "#2D5F2E",
  brawn: "#B8FD6E",
  toro_rosso: "#469BFF",
  force_india: "#F596C8",
  racing_point: "#F596C8",
  alphatauri: "#4E7C9B",
  alfa: "#B12039",
  brabham: "#2E6DB4",
  tyrrell: "#2A3E8C",
  benetton: "#00A651",
  cooper: "#004225",
  maserati: "#C8102E",
  vanwall: "#004225",
  matra: "#1B3A8C",
  jordan: "#F7D000",
};

export const NEUTRAL_TEAM_COLOUR = "#8A8F98";
