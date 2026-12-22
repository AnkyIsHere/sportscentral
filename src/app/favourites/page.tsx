import type { Metadata } from "next";
import Link from "next/link";
import { Star } from "lucide-react";
import { settle } from "@/lib/data/types";
import { formatPoints, ordinal } from "@/lib/format";
import { getFavourites } from "@/lib/favourites";
import { getConstructor, getConstructorStandings, getCurrentSeason, getDriver, getDriverStandings } from "@/sports/f1/service";
import { Container, EmptyState, PageHeader } from "@/components/ui/primitives";
import { DriverAvatar, TeamBadge } from "@/components/f1/Media";
import { FavouriteButton } from "@/components/favourites/FavouriteButton";

export const metadata: Metadata = { title: "My favourites" };
export const dynamic = "force-dynamic";

/** Personal dashboard built from the favourites cookie. */
export default async function FavouritesPage() {
  const favourites = await getFavourites();
  const season = await getCurrentSeason();
  const driverIds = favourites.filter((k) => k.startsWith("f1:driver:")).map((k) => k.split(":")[2]);
  const teamIds = favourites.filter((k) => k.startsWith("f1:team:")).map((k) => k.split(":")[2]);

  const [driverStandings, teamStandings, drivers, teams] = await Promise.all([
    driverIds.length ? settle(getDriverStandings(season)) : null,
    teamIds.length ? settle(getConstructorStandings(season)) : null,
    Promise.all(driverIds.map((id) => settle(getDriver(id)))),
    Promise.all(teamIds.map((id) => settle(getConstructor(id)))),
  ]);

  return (
    <Container className="py-10">
      <PageHeader title="My favourites" description="Your followed drivers and teams with their current championship position. Saved in this browser — accounts are coming in a future version." />

      {favourites.length === 0 ? (
        <EmptyState
          icon={<Star className="size-6" />}
          title="No favourites yet"
          message="Open any driver or team page and tap “Add to favourites” to build your personal dashboard."
        />
      ) : (
        <div className="space-y-10">
          {drivers.length > 0 && (
            <section>
              <h2 className="eyebrow mb-3">Drivers</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {drivers.map((d, i) => {
                  if (!d.ok || !d.value.data) return null;
                  const driver = d.value.data;
                  const row = driverStandings?.ok ? driverStandings.value.data.rows.find((r) => r.driver.id === driver.id) : undefined;
                  return (
                    <div key={driverIds[i]} className="card p-4">
                      <Link href={`/f1/drivers/${driver.id}`} className="flex items-center gap-3 hover:text-f1-soft">
                        <DriverAvatar name={driver.fullName} src={driver.headshotUrl} colour={row?.team?.colour} size={52} />
                        <div>
                          <p className="font-display text-lg font-bold">{driver.fullName}</p>
                          <p className="text-sm text-mute">
                            {row ? `${row.team?.name} · ${row.position ? ordinal(row.position) : row.positionText} · ${formatPoints(row.points)} pts` : `Not on the ${season} grid`}
                          </p>
                        </div>
                      </Link>
                      <div className="mt-3"><FavouriteButton favKey={`f1:driver:${driver.id}`} initial label={driver.fullName} /></div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          {teams.length > 0 && (
            <section>
              <h2 className="eyebrow mb-3">Teams</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {teams.map((t, i) => {
                  if (!t.ok || !t.value.data) return null;
                  const team = t.value.data;
                  const row = teamStandings?.ok ? teamStandings.value.data.rows.find((r) => r.team.id === team.id) : undefined;
                  return (
                    <div key={teamIds[i]} className="card p-4">
                      <Link href={`/f1/teams/${team.id}`} className="flex items-center gap-3 hover:text-f1-soft">
                        <TeamBadge name={team.name} logoUrl={team.logoUrl} colour={team.colour} size={52} />
                        <div>
                          <p className="font-display text-lg font-bold">{team.name}</p>
                          <p className="text-sm text-mute">
                            {row ? `${row.position ? ordinal(row.position) : row.positionText} · ${formatPoints(row.points)} pts` : `Not competing in ${season}`}
                          </p>
                        </div>
                      </Link>
                      <div className="mt-3"><FavouriteButton favKey={`f1:team:${team.id}`} initial label={team.name} /></div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </Container>
  );
}
