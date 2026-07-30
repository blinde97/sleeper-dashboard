import { notFound } from "next/navigation";
import Link from "next/link";
import {
  getSeasonByYear,
  getRostersForLeague,
  getPlayoffBracket,
  getAllMatchups,
} from "@/lib/stats";

export const dynamic = "force-dynamic";

function teamLabel(r?: { teamName: string | null; managerName?: string | null; rosterId: number } | null): string {
  if (!r) return "TBD";
  return r.teamName ?? r.managerName ?? `Roster ${r.rosterId}`;
}

function placementLabel(placement: number | null): string | null {
  if (!placement) return null;
  if (placement === 1) return "Championship";
  const suffix = placement === 3 ? "rd" : "th";
  return `${placement}${suffix} Place Game`;
}

export default async function SeasonPage({ params }: { params: { season: string } }) {
  const season = Number(params.season);
  const league = await getSeasonByYear(season);
  if (!league) notFound();

  const [standings, bracket, allMatchups] = await Promise.all([
    getRostersForLeague(league.leagueId),
    getPlayoffBracket(league.leagueId),
    getAllMatchups(),
  ]);

  const teamByRoster = new Map(standings.map((r) => [r.rosterId, r]));
  const weeks = new Map<number, { id: number; rosterId: number; matchupId: number | null; points: string }[]>();
  for (const m of allMatchups) {
    if (m.leagueId !== league.leagueId) continue;
    const arr = weeks.get(m.week) ?? [];
    arr.push(m);
    weeks.set(m.week, arr);
  }

  return (
    <div className="flex flex-col gap-10">
      <div>
        <Link href="/" className="text-sm">
          ← All seasons
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{league.season} season</h1>
        <p className="text-sm text-sub">{league.name}</p>
      </div>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Final standings</h2>
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Team</th>
              <th>Manager</th>
              <th>Record</th>
              <th>PF</th>
              <th>PA</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((r) => (
              <tr key={r.id}>
                <td>{r.finalPlacement ?? "—"}</td>
                <td>{r.teamName ?? "—"}</td>
                <td>
                  {r.managerId ? <Link href={`/managers/${r.managerId}`}>{r.managerName}</Link> : "—"}
                </td>
                <td>
                  {r.wins}-{r.losses}
                  {r.ties ? `-${r.ties}` : ""}
                </td>
                <td>{Number(r.fpts).toFixed(1)}</td>
                <td>{Number(r.fptsAgainst).toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {bracket.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">Playoff bracket</h2>
          <div className="flex gap-8 overflow-x-auto pb-2">
            {[...new Map(bracket.map((g) => [g.round, bracket.filter((x) => x.round === g.round)])).entries()]
              .sort((a, b) => a[0] - b[0])
              .map(([round, games]) => (
                <div key={round} className="flex min-w-[220px] flex-col gap-2">
                  <h3 className="mb-1 text-center text-xs font-semibold uppercase tracking-wide text-sub">
                    Round {round}
                  </h3>
                  <div className="flex flex-1 flex-col justify-around gap-6">
                    {games.map((g) => {
                      const t1 = g.rosterId1 != null ? teamByRoster.get(g.rosterId1) : undefined;
                      const t2 = g.rosterId2 != null ? teamByRoster.get(g.rosterId2) : undefined;
                      const label = placementLabel(g.placement);
                      return (
                        <div key={g.id} className="flex flex-col gap-1">
                          {label && (
                            <div className="text-center text-[11px] font-semibold uppercase tracking-wide text-accent">
                              {label}
                            </div>
                          )}
                          <div className="overflow-hidden rounded border border-line text-sm">
                            <div
                              className={`px-2 py-1.5 ${
                                g.winnerRosterId != null && g.winnerRosterId === g.rosterId1
                                  ? "bg-panel font-semibold text-ink"
                                  : "text-sub"
                              }`}
                            >
                              {t1?.managerId ? (
                                <Link href={`/managers/${t1.managerId}`} className="no-underline">
                                  {teamLabel(t1)}
                                </Link>
                              ) : (
                                teamLabel(t1)
                              )}
                            </div>
                            <div
                              className={`border-t border-line px-2 py-1.5 ${
                                g.winnerRosterId != null && g.winnerRosterId === g.rosterId2
                                  ? "bg-panel font-semibold text-ink"
                                  : "text-sub"
                              }`}
                            >
                              {t2?.managerId ? (
                                <Link href={`/managers/${t2.managerId}`} className="no-underline">
                                  {teamLabel(t2)}
                                </Link>
                              ) : (
                                teamLabel(t2)
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {weeks.size > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">Weekly scores</h2>
          <div className="flex flex-col gap-6">
            {[...weeks.entries()]
              .sort((a, b) => a[0] - b[0])
              .map(([week, rows]) => {
                const byMatchup = new Map<number, typeof rows>();
                for (const r of rows) {
                  if (r.matchupId == null) continue;
                  const arr = byMatchup.get(r.matchupId) ?? [];
                  arr.push(r);
                  byMatchup.set(r.matchupId, arr);
                }
                return (
                  <div key={week}>
                    <h3 className="mb-1 text-sm font-semibold text-sub">Week {week}</h3>
                    <table>
                      <tbody>
                        {[...byMatchup.values()].map((pair, i) => (
                          <tr key={i}>
                            {pair.map((p) => (
                              <td key={p.id}>
                                {teamLabel(teamByRoster.get(p.rosterId))} —{" "}
                                {Number(p.points).toFixed(1)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
}
