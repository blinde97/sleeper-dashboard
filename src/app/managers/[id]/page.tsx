import { notFound } from "next/navigation";
import Link from "next/link";
import { getManagerCareer, getHeadToHead, getPlayerStints } from "@/lib/stats";

export const dynamic = "force-dynamic";

export default async function ManagerPage({ params }: { params: { id: string } }) {
  const [{ summary, seasons }, headToHead, allStints] = await Promise.all([
    getManagerCareer(params.id),
    getHeadToHead(params.id),
    getPlayerStints(),
  ]);

  if (!summary) notFound();

  const playerStints = allStints
    .filter((s) => s.managerId === params.id)
    .sort((a, b) => b.pointsAsStarter - a.pointsAsStarter);

  return (
    <div className="flex flex-col gap-10">
      <div>
        <Link href="/" className="text-sm">
          ← All-time standings
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{summary.name}</h1>
        <p className="text-sm text-sub">
          {summary.seasons} season{summary.seasons === 1 ? "" : "s"} · {summary.wins}-{summary.losses}
          {summary.ties ? `-${summary.ties}` : ""} · {summary.championships} championship
          {summary.championships === 1 ? "" : "s"} · avg finish {summary.avgFinish.toFixed(1)}
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Season by season</h2>
        <table>
          <thead>
            <tr>
              <th>Season</th>
              <th>Team</th>
              <th>Finish</th>
              <th>Record</th>
              <th>PF</th>
              <th>PA</th>
            </tr>
          </thead>
          <tbody>
            {seasons.map((s) => (
              <tr key={s.id}>
                <td>
                  <Link href={`/seasons/${s.season}`}>{s.season}</Link>
                </td>
                <td>{s.teamName ?? "—"}</td>
                <td>{s.finalPlacement ?? "—"}</td>
                <td>
                  {s.wins}-{s.losses}
                  {s.ties ? `-${s.ties}` : ""}
                </td>
                <td>{Number(s.fpts).toFixed(1)}</td>
                <td>{Number(s.fptsAgainst).toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Players rostered</h2>
        <p className="mb-3 text-sm text-sub">
          Every player on this team's roster across every season, split into regular season and playoff
          performance as a starter.
        </p>
        <table>
          <thead>
            <tr>
              <th rowSpan={2} className="align-bottom">Player</th>
              <th rowSpan={2} className="align-bottom">Pos</th>
              <th rowSpan={2} className="align-bottom">Seasons</th>
              <th colSpan={2}>Regular season</th>
              <th colSpan={2}>Playoffs</th>
            </tr>
            <tr>
              <th>Starts</th>
              <th>Pts</th>
              <th>Starts</th>
              <th>Pts</th>
            </tr>
          </thead>
          <tbody>
            {playerStints.map((s) => (
              <tr key={s.playerId}>
                <td>{s.playerName}</td>
                <td>{s.position ?? "—"}</td>
                <td>{s.seasons.sort().join(", ")}</td>
                <td>{s.regularStarts}</td>
                <td>{s.regularPoints.toFixed(1)}</td>
                <td>{s.playoffStarts}</td>
                <td>{s.playoffPoints.toFixed(1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Head-to-head</h2>
        <p className="mb-3 text-sm text-sub">All-time record against every manager who's been in the league.</p>
        <table>
          <thead>
            <tr>
              <th>Opponent</th>
              <th>Record</th>
            </tr>
          </thead>
          <tbody>
            {headToHead.map((h) => (
              <tr key={h.opponentId}>
                <td>
                  <Link href={`/managers/${h.opponentId}`}>{h.opponentName}</Link>
                </td>
                <td>
                  {h.wins}-{h.losses}
                  {h.ties ? `-${h.ties}` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
