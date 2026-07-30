import Link from "next/link";
import { getManagerMvps, getLeagueFunFacts } from "@/lib/stats";

export const dynamic = "force-dynamic";

function fmt(n: number) {
  return n.toFixed(1);
}

export default async function PlayersPage() {
  const [mvps, funFacts] = await Promise.all([getManagerMvps(), getLeagueFunFacts()]);

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-2xl font-semibold">Player stats</h1>
        <p className="text-sm text-sub">
          League-wide player highlights. For the full roster history of a specific team, click through to that
          manager's page below.
        </p>
      </div>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Manager MVPs</h2>
        <p className="mb-3 text-sm text-sub">
          For each manager: the player they've rostered the longest, started the most, and scored the most
          points with. Often the same guy. Click a manager to see their full player roster history, broken down
          by regular season and playoffs.
        </p>
        <table>
          <thead>
            <tr>
              <th>Manager</th>
              <th>Longest tenure</th>
              <th>Most started</th>
              <th>Most points</th>
            </tr>
          </thead>
          <tbody>
            {mvps.map((m) => (
              <tr key={m.managerId}>
                <td>
                  <Link href={`/managers/${m.managerId}`}>{m.managerName}</Link>
                </td>
                <td>
                  {m.mostTenure ? `${m.mostTenure.playerName} (${m.mostTenure.weeksRostered} wks)` : "—"}
                </td>
                <td>{m.mostStarts ? `${m.mostStarts.playerName} (${m.mostStarts.starts} starts)` : "—"}</td>
                <td>
                  {m.mostPoints ? `${m.mostPoints.playerName} (${fmt(m.mostPoints.pointsAsStarter)} pts)` : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Fun facts</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {funFacts.mostRosteredPlayer && (
            <li>
              <span className="text-sub">Most rostered, league-wide:</span>{" "}
              {funFacts.mostRosteredPlayer.playerName} — {funFacts.mostRosteredPlayer.totalWeeks} roster-weeks
              across {funFacts.mostRosteredPlayer.distinctManagers} different manager
              {funFacts.mostRosteredPlayer.distinctManagers === 1 ? "" : "s"}.
            </li>
          )}
          {funFacts.bestSingleWeek && (
            <li>
              <span className="text-sub">Best individual week ever:</span> {funFacts.bestSingleWeek.playerName}{" "}
              scored {fmt(funFacts.bestSingleWeek.points)} for {funFacts.bestSingleWeek.managerName} in{" "}
              {funFacts.bestSingleWeek.season} Week {funFacts.bestSingleWeek.week}.
            </li>
          )}
          {funFacts.playoffPerformer && (
            <li>
              <span className="text-sub">Playoff performer:</span> {funFacts.playoffPerformer.playerName} has{" "}
              {fmt(funFacts.playoffPerformer.playoffPoints)} career playoff points as a starter for{" "}
              {funFacts.playoffPerformer.managerName} — more than anyone else has gotten from one player.
            </li>
          )}
          {funFacts.ironMan && (
            <li>
              <span className="text-sub">Iron man:</span> {funFacts.ironMan.playerName} started{" "}
              {funFacts.ironMan.consecutiveStarts} weeks in a row for {funFacts.ironMan.managerName}.
            </li>
          )}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Browse by team</h2>
        <div className="flex flex-wrap gap-2 text-sm">
          {mvps.map((m) => (
            <Link
              key={m.managerId}
              href={`/managers/${m.managerId}`}
              className="rounded border border-line px-3 py-1 no-underline hover:border-accent"
            >
              {m.managerName}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
