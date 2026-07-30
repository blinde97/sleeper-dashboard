import Link from "next/link";
import { getCareerStats, getSeasons, getRostersForLeague } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const [career, seasons] = await Promise.all([getCareerStats(), getSeasons()]);

  const seasonSummaries = await Promise.all(
    seasons.map(async (s) => {
      const standings = await getRostersForLeague(s.leagueId);
      const champ = standings.find((r) => r.finalPlacement === 1);
      const runnerUp = standings.find((r) => r.finalPlacement === 2);
      return { ...s, champ, runnerUp };
    })
  );

  return (
    <div className="flex flex-col gap-10">
      <section>
        <h1 className="mb-1 text-2xl font-semibold">All-time standings</h1>
        <p className="mb-4 text-sm text-sub">
          Every manager who has played in the league, ranked by championships then career wins.
        </p>
        <table>
          <thead>
            <tr>
              <th>Manager</th>
              <th>Seasons</th>
              <th>Record</th>
              <th>Win%</th>
              <th>Titles</th>
              <th>Avg finish</th>
              <th>PF</th>
              <th>PA</th>
            </tr>
          </thead>
          <tbody>
            {career.map((c) => {
              const games = c.wins + c.losses + c.ties;
              const winPct = games ? ((c.wins + c.ties * 0.5) / games) * 100 : 0;
              return (
                <tr key={c.managerId}>
                  <td>
                    <Link href={`/managers/${c.managerId}`}>{c.name}</Link>
                  </td>
                  <td>{c.seasons}</td>
                  <td>
                    {c.wins}-{c.losses}
                    {c.ties ? `-${c.ties}` : ""}
                  </td>
                  <td>{winPct.toFixed(1)}%</td>
                  <td>{c.championships || ""}</td>
                  <td>{c.avgFinish.toFixed(1)}</td>
                  <td>{c.fpts.toFixed(0)}</td>
                  <td>{c.fptsAgainst.toFixed(0)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-1 text-xl font-semibold">Seasons</h2>
        <p className="mb-4 text-sm text-sub">One row per year of the league.</p>
        <table>
          <thead>
            <tr>
              <th>Season</th>
              <th>Champion</th>
              <th>Runner-up</th>
            </tr>
          </thead>
          <tbody>
            {seasonSummaries
              .sort((a, b) => b.season - a.season)
              .map((s) => (
                <tr key={s.leagueId}>
                  <td>
                    <Link href={`/seasons/${s.season}`}>{s.season}</Link>
                  </td>
                  <td>{s.champ ? `${s.champ.teamName ?? "—"} (${s.champ.managerName ?? "—"})` : "—"}</td>
                  <td>
                    {s.runnerUp ? `${s.runnerUp.teamName ?? "—"} (${s.runnerUp.managerName ?? "—"})` : "—"}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
