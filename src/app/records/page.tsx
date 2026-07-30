import Link from "next/link";
import { getRecords } from "@/lib/stats";

export const dynamic = "force-dynamic";

function teamLabel(roster: any): string {
  return roster?.teamName ?? roster?.managerName ?? (roster ? `Roster ${roster.rosterId}` : "—");
}

function ScoreRow({ m }: { m: any }) {
  const team = m.roster;
  return (
    <tr>
      <td>{team?.season ?? "—"}</td>
      <td>Week {m.week}</td>
      <td>{team ? <Link href={`/managers/${team.managerId}`}>{teamLabel(team)}</Link> : "—"}</td>
      <td>{Number(m.points).toFixed(1)}</td>
    </tr>
  );
}

function GameRow({ g }: { g: any }) {
  return (
    <tr>
      <td>{g.a.roster?.season ?? "—"}</td>
      <td>Week {g.week}</td>
      <td>
        {teamLabel(g.a.roster)} ({Number(g.a.points).toFixed(1)}) vs {teamLabel(g.b.roster)} (
        {Number(g.b.points).toFixed(1)})
      </td>
      <td>{g.margin.toFixed(1)} pt margin</td>
    </tr>
  );
}

export default async function RecordsPage() {
  const { weeklyHigh, weeklyLow, blowouts, nailbiters, bestStreak } = await getRecords();

  return (
    <div className="flex flex-col gap-10">
      <div>
        <h1 className="text-2xl font-semibold">Records book</h1>
        <p className="text-sm text-sub">The leaderboard of weird stuff that happened.</p>
      </div>

      {bestStreak && (
        <section>
          <h2 className="mb-2 text-xl font-semibold">Longest streak</h2>
          <p className="text-sm">
            <Link href={`/managers/${bestStreak.managerId}`}>{bestStreak.managerName}</Link> —{" "}
            {bestStreak.length} game {bestStreak.type === "W" ? "win" : "losing"} streak
          </p>
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xl font-semibold">Highest single-week scores</h2>
        <table>
          <thead>
            <tr>
              <th>Season</th>
              <th>Week</th>
              <th>Team</th>
              <th>Points</th>
            </tr>
          </thead>
          <tbody>
            {weeklyHigh.map((m, i) => (
              <ScoreRow key={i} m={m} />
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Lowest single-week scores</h2>
        <table>
          <thead>
            <tr>
              <th>Season</th>
              <th>Week</th>
              <th>Team</th>
              <th>Points</th>
            </tr>
          </thead>
          <tbody>
            {weeklyLow.map((m, i) => (
              <ScoreRow key={i} m={m} />
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Biggest blowouts</h2>
        <table>
          <thead>
            <tr>
              <th>Season</th>
              <th>Week</th>
              <th>Matchup</th>
              <th>Margin</th>
            </tr>
          </thead>
          <tbody>
            {blowouts.map((g, i) => (
              <GameRow key={i} g={g} />
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-semibold">Closest finishes</h2>
        <table>
          <thead>
            <tr>
              <th>Season</th>
              <th>Week</th>
              <th>Matchup</th>
              <th>Margin</th>
            </tr>
          </thead>
          <tbody>
            {nailbiters.map((g, i) => (
              <GameRow key={i} g={g} />
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
