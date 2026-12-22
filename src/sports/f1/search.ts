import "server-only";
import type { SearchHit } from "@/lib/domain/types";
import { getDriverStandings, getCurrentSeason, getSearchIndex } from "./service";

const normalise = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** Search every F1 driver, constructor and circuit in the Jolpica archive. */
export async function searchF1(query: string): Promise<SearchHit[]> {
  const q = normalise(query);
  if (q.length < 2) return [];
  const [index, season] = await Promise.all([getSearchIndex(), getCurrentSeason()]);
  const standings = await getDriverStandings(season).catch(() => null);
  const current = new Map(standings?.data.rows.map((r) => [r.driver.id, r]) ?? []);

  const drivers: SearchHit[] = index.data.drivers
    .filter((d) => normalise(`${d.givenName} ${d.familyName} ${d.code ?? ""}`).includes(q))
    .map((d) => {
      const cur = current.get(d.driverId);
      return {
        sport: "f1",
        kind: "athlete",
        id: d.driverId,
        title: `${d.givenName} ${d.familyName}`,
        subtitle: [d.nationality, cur ? `${cur.team?.name} · ${season} grid` : "Formula 1 driver"].filter(Boolean).join(" · "),
        href: `/f1/drivers/${d.driverId}`,
        imageUrl: cur?.driver.headshotUrl ?? null,
        colour: cur?.team?.colour,
      } satisfies SearchHit;
    })
    // Current drivers first, then alphabetical.
    .sort((a, b) => Number(current.has(b.id)) - Number(current.has(a.id)) || a.title.localeCompare(b.title));

  const teams: SearchHit[] = index.data.constructors
    .filter((c) => normalise(c.name).includes(q))
    .map((c) => ({
      sport: "f1",
      kind: "team",
      id: c.constructorId,
      title: c.name,
      subtitle: [c.nationality, "Formula 1 constructor"].filter(Boolean).join(" · "),
      href: `/f1/teams/${c.constructorId}`,
    }));

  const circuits: SearchHit[] = index.data.circuits
    .filter((c) => normalise(`${c.name} ${c.locality} ${c.country}`).includes(q))
    .map((c) => ({
      sport: "f1",
      kind: "venue",
      id: c.id,
      title: c.name,
      subtitle: `${c.locality}, ${c.country}`,
      href: `/f1/circuits/${c.id}`,
    }));

  return [...drivers.slice(0, 20), ...teams.slice(0, 10), ...circuits.slice(0, 10)];
}
