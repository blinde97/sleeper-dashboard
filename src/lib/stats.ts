// All the read-side query/aggregation logic for the site lives here. The
// dataset is tiny (one 14-team league across a handful of seasons, a
// thousand-ish matchup rows) so it's simplest and most maintainable to pull
// the raw rows once per request and do the aggregation in JS rather than
// writing increasingly baroque SQL.
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db/client";
import { managers, leagueSeasons, rosters, matchups, playoffResults, players, playerWeeks } from "@/db/schema";

export async function getSeasons() {
  const db = await getDb();
  return db.select().from(leagueSeasons).orderBy(asc(leagueSeasons.season));
}

export async function getSeasonByYear(season: number) {
  const db = await getDb();
  const rows = await db.select().from(leagueSeasons).where(eq(leagueSeasons.season, season));
  return rows[0] ?? null;
}

export interface RosterRow {
  id: number;
  leagueId: string;
  rosterId: number;
  teamName: string | null;
  wins: number;
  losses: number;
  ties: number;
  fpts: string;
  fptsAgainst: string;
  finalPlacement: number | null;
  managerId: string | null;
  managerName: string | null;
  season: number;
}

export async function getAllRosters(): Promise<RosterRow[]> {
  const db = await getDb();
  const rows = await db
    .select({
      id: rosters.id,
      leagueId: rosters.leagueId,
      rosterId: rosters.rosterId,
      teamName: rosters.teamName,
      wins: rosters.wins,
      losses: rosters.losses,
      ties: rosters.ties,
      fpts: rosters.fpts,
      fptsAgainst: rosters.fptsAgainst,
      finalPlacement: rosters.finalPlacement,
      managerId: rosters.managerId,
      managerName: managers.displayName,
      season: leagueSeasons.season,
    })
    .from(rosters)
    .leftJoin(managers, eq(rosters.managerId, managers.userId))
    .leftJoin(leagueSeasons, eq(rosters.leagueId, leagueSeasons.leagueId));
  return rows as RosterRow[];
}

export async function getRostersForLeague(leagueId: string) {
  const all = await getAllRosters();
  return all
    .filter((r) => r.leagueId === leagueId)
    .sort((a, b) => (a.finalPlacement ?? 99) - (b.finalPlacement ?? 99));
}

export async function getAllMatchups() {
  const db = await getDb();
  return db.select().from(matchups);
}

export async function getPlayoffBracket(leagueId: string) {
  const db = await getDb();
  return db
    .select()
    .from(playoffResults)
    .where(eq(playoffResults.leagueId, leagueId))
    .orderBy(asc(playoffResults.round), asc(playoffResults.matchId));
}

export interface CareerStats {
  managerId: string;
  name: string;
  seasons: number;
  wins: number;
  losses: number;
  ties: number;
  fpts: number;
  fptsAgainst: number;
  championships: number;
  avgFinish: number;
}

export async function getCareerStats(): Promise<CareerStats[]> {
  const rows = await getAllRosters();
  const byManager = new Map<
    string,
    Omit<CareerStats, "avgFinish"> & { finishSum: number; finishCount: number }
  >();

  for (const r of rows) {
    if (!r.managerId) continue;
    const cur =
      byManager.get(r.managerId) ??
      {
        managerId: r.managerId,
        name: r.managerName ?? r.managerId,
        seasons: 0,
        wins: 0,
        losses: 0,
        ties: 0,
        fpts: 0,
        fptsAgainst: 0,
        championships: 0,
        finishSum: 0,
        finishCount: 0,
      };
    cur.seasons += 1;
    cur.wins += r.wins;
    cur.losses += r.losses;
    cur.ties += r.ties;
    cur.fpts += Number(r.fpts);
    cur.fptsAgainst += Number(r.fptsAgainst);
    if (r.finalPlacement === 1) cur.championships += 1;
    if (r.finalPlacement != null) {
      cur.finishSum += r.finalPlacement;
      cur.finishCount += 1;
    }
    byManager.set(r.managerId, cur);
  }

  return [...byManager.values()]
    .map((c) => ({ ...c, avgFinish: c.finishCount ? c.finishSum / c.finishCount : 0 }))
    .sort((a, b) => b.championships - a.championships || b.wins - a.wins);
}

export async function getManagerCareer(managerId: string) {
  const [rosterRows, career] = await Promise.all([getAllRosters(), getCareerStats()]);
  const seasons = rosterRows
    .filter((r) => r.managerId === managerId)
    .sort((a, b) => a.season - b.season);
  const summary = career.find((c) => c.managerId === managerId) ?? null;
  return { summary, seasons };
}

// Pairs up matchup rows into games (two rosters sharing a league/week/matchup_id).
async function getGames() {
  const [allMatchups, rosterRows] = await Promise.all([getAllMatchups(), getAllRosters()]);
  const rosterByKey = new Map(rosterRows.map((r) => [`${r.leagueId}:${r.rosterId}`, r]));

  const groups = new Map<string, typeof allMatchups>();
  for (const m of allMatchups) {
    if (m.matchupId == null) continue;
    const key = `${m.leagueId}:${m.week}:${m.matchupId}`;
    const arr = groups.get(key) ?? [];
    arr.push(m);
    groups.set(key, arr);
  }

  return [...groups.values()]
    .filter((g) => g.length === 2)
    .map((g) => {
      const [a, b] = g;
      return {
        leagueId: a.leagueId,
        week: a.week,
        a: { ...a, roster: rosterByKey.get(`${a.leagueId}:${a.rosterId}`) },
        b: { ...b, roster: rosterByKey.get(`${b.leagueId}:${b.rosterId}`) },
        margin: Math.abs(Number(a.points) - Number(b.points)),
      };
    });
}

export interface HeadToHeadRow {
  opponentId: string;
  opponentName: string;
  wins: number;
  losses: number;
  ties: number;
}

export async function getHeadToHead(managerId: string): Promise<HeadToHeadRow[]> {
  const games = await getGames();
  const tally = new Map<string, HeadToHeadRow>();

  for (const g of games) {
    const aMgr = g.a.roster?.managerId;
    const bMgr = g.b.roster?.managerId;
    if (!aMgr || !bMgr) continue;
    if (aMgr !== managerId && bMgr !== managerId) continue;

    const [me, opp] = aMgr === managerId ? [g.a, g.b] : [g.b, g.a];
    const oppId = aMgr === managerId ? bMgr : aMgr;
    const oppName = (aMgr === managerId ? g.b.roster?.managerName : g.a.roster?.managerName) ?? oppId;

    const row = tally.get(oppId) ?? { opponentId: oppId, opponentName: oppName, wins: 0, losses: 0, ties: 0 };
    const myPts = Number(me.points);
    const oppPts = Number(opp.points);
    if (myPts > oppPts) row.wins += 1;
    else if (myPts < oppPts) row.losses += 1;
    else row.ties += 1;
    tally.set(oppId, row);
  }

  return [...tally.values()].sort((a, b) => b.wins - a.wins);
}

export async function getRecords() {
  const games = await getGames();
  const rosterRows = await getAllRosters();

  const allScores = games
    .flatMap((g) => [g.a, g.b])
    .filter((m) => Number(m.points) > 0)
    .sort((x, y) => Number(y.points) - Number(x.points));

  const weeklyHigh = allScores.slice(0, 5);
  const weeklyLow = [...allScores].sort((x, y) => Number(x.points) - Number(y.points)).slice(0, 5);

  const blowouts = [...games].sort((x, y) => y.margin - x.margin).slice(0, 5);
  const nailbiters = [...games]
    .filter((g) => g.margin > 0)
    .sort((x, y) => x.margin - y.margin)
    .slice(0, 5);

  // Longest active-manager win/loss streaks, in chronological (season, week)
  // order across the whole league history.
  const byManager = new Map<string, { season: number; week: number; won: boolean }[]>();
  for (const g of games) {
    const aMgr = g.a.roster?.managerId;
    const bMgr = g.b.roster?.managerId;
    const season = g.a.roster?.season ?? 0;
    if (Number(g.a.points) === Number(g.b.points)) continue; // ties don't extend/break streaks here
    if (aMgr) byManager.get(aMgr) ?? byManager.set(aMgr, []);
    if (bMgr) byManager.get(bMgr) ?? byManager.set(bMgr, []);
    if (aMgr)
      byManager.get(aMgr)!.push({ season, week: g.week, won: Number(g.a.points) > Number(g.b.points) });
    if (bMgr)
      byManager.get(bMgr)!.push({ season, week: g.week, won: Number(g.b.points) > Number(g.a.points) });
  }

  let bestStreak = { managerId: "", length: 0, type: "W" as "W" | "L" };
  for (const [managerId, results] of byManager) {
    results.sort((x, y) => x.season - y.season || x.week - y.week);
    let run = 0;
    let runType: "W" | "L" | null = null;
    for (const r of results) {
      const type = r.won ? "W" : "L";
      if (type === runType) run += 1;
      else {
        run = 1;
        runType = type;
      }
      if (run > bestStreak.length) {
        bestStreak = { managerId, length: run, type };
      }
    }
  }
  const managerNames = new Map(rosterRows.map((r) => [r.managerId, r.managerName]));

  return {
    weeklyHigh,
    weeklyLow,
    blowouts,
    nailbiters,
    bestStreak: bestStreak.length
      ? { ...bestStreak, managerName: managerNames.get(bestStreak.managerId) ?? bestStreak.managerId }
      : null,
  };
}

// ---- Player-level stats ----

export interface PlayerRow {
  playerId: string;
  fullName: string | null;
  position: string | null;
  team: string | null;
}

async function getAllPlayerRows(): Promise<PlayerRow[]> {
  const db = await getDb();
  return db.select().from(players);
}

async function getAllPlayerWeeks() {
  const db = await getDb();
  return db.select().from(playerWeeks);
}

export interface PlayerStint {
  managerId: string;
  managerName: string;
  playerId: string;
  playerName: string;
  position: string | null;
  team: string | null;
  seasons: number[];
  teamNames: string[];
  starts: number;
  regularStarts: number;
  playoffStarts: number;
  weeksRostered: number;
  pointsAsStarter: number;
  regularPoints: number;
  playoffPoints: number;
}

// Sleeper doesn't tag a matchup as "regular season" vs "playoffs" -- and
// critically, weeks at or after settings.playoff_week_start also include
// "consolation" games between teams that *didn't* make the playoffs (they
// still need something to play each week). Counting every game in a
// playoff week as a playoff game would credit those meaningless games as
// playoff stats. Instead, a game only counts as playoff if it's an actual
// row in that league's bracket (playoff_results) -- i.e. one of the real
// games that decided final placement.
async function getPlayoffWeekStartByLeague(): Promise<Map<string, number>> {
  const seasons = await getSeasons();
  const map = new Map<string, number>();
  for (const s of seasons) {
    const settings = (s.settings ?? {}) as Record<string, unknown>;
    const start = typeof settings.playoff_week_start === "number" ? settings.playoff_week_start : 15;
    map.set(s.leagueId, start);
  }
  return map;
}

// Set of "leagueId:week:rosterId" keys for rosters that played in an actual
// bracket game that week (each bracket round = one week, starting at
// playoff_week_start). Built from playoff_results, not from the week
// number alone, so consolation-bracket games are correctly excluded.
async function getPlayoffGameRosterWeeks(): Promise<Set<string>> {
  const db = await getDb();
  const [allPlayoffResults, playoffStartByLeague] = await Promise.all([
    db.select().from(playoffResults),
    getPlayoffWeekStartByLeague(),
  ]);
  const keys = new Set<string>();
  for (const g of allPlayoffResults) {
    const start = playoffStartByLeague.get(g.leagueId) ?? 15;
    const week = start + (g.round - 1);
    if (g.rosterId1 != null) keys.add(`${g.leagueId}:${week}:${g.rosterId1}`);
    if (g.rosterId2 != null) keys.add(`${g.leagueId}:${week}:${g.rosterId2}`);
  }
  return keys;
}

// One row per (manager, player) they've ever rostered, with their stats as
// a starter for that specific manager, split into regular season vs
// playoffs. A player who's been traded around the league shows up as a
// separate stint per manager, which is the point -- "stats as a starter on
// that team."
export async function getPlayerStints(): Promise<PlayerStint[]> {
  const [pw, rosterRows, playerRows, playoffStartByLeague, playoffGameRosterWeeks] = await Promise.all([
    getAllPlayerWeeks(),
    getAllRosters(),
    getAllPlayerRows(),
    getPlayoffWeekStartByLeague(),
    getPlayoffGameRosterWeeks(),
  ]);
  const rosterByKey = new Map(rosterRows.map((r) => [`${r.leagueId}:${r.rosterId}`, r]));
  const playerByKey = new Map(playerRows.map((p) => [p.playerId, p]));

  const stints = new Map<string, PlayerStint>();
  for (const row of pw) {
    const roster = rosterByKey.get(`${row.leagueId}:${row.rosterId}`);
    if (!roster?.managerId) continue;
    const key = `${roster.managerId}:${row.playerId}`;
    const player = playerByKey.get(row.playerId);
    const cur =
      stints.get(key) ??
      {
        managerId: roster.managerId,
        managerName: roster.managerName ?? roster.managerId,
        playerId: row.playerId,
        playerName: player?.fullName ?? row.playerId,
        position: player?.position ?? null,
        team: player?.team ?? null,
        seasons: [] as number[],
        teamNames: [] as string[],
        starts: 0,
        regularStarts: 0,
        playoffStarts: 0,
        weeksRostered: 0,
        pointsAsStarter: 0,
        regularPoints: 0,
        playoffPoints: 0,
      };
    cur.weeksRostered += 1;
    const playoffStart = playoffStartByLeague.get(row.leagueId) ?? 15;
    const isRealPlayoffGame = playoffGameRosterWeeks.has(`${row.leagueId}:${row.week}:${row.rosterId}`);
    // Weeks at/after playoff_week_start where this roster ISN'T in an
    // actual bracket game are consolation games -- excluded from both
    // buckets rather than miscounted as either.
    const isConsolationWeek = !isRealPlayoffGame && row.week >= playoffStart;
    if (row.started && !isConsolationWeek) {
      cur.starts += 1;
      cur.pointsAsStarter += Number(row.points);
      if (isRealPlayoffGame) {
        cur.playoffStarts += 1;
        cur.playoffPoints += Number(row.points);
      } else {
        cur.regularStarts += 1;
        cur.regularPoints += Number(row.points);
      }
    }
    if (!cur.seasons.includes(roster.season)) cur.seasons.push(roster.season);
    if (roster.teamName && !cur.teamNames.includes(roster.teamName)) cur.teamNames.push(roster.teamName);
    stints.set(key, cur);
  }

  return [...stints.values()].sort((a, b) => b.pointsAsStarter - a.pointsAsStarter);
}

export interface ManagerMvps {
  managerId: string;
  managerName: string;
  mostTenure: PlayerStint | null;
  mostStarts: PlayerStint | null;
  mostPoints: PlayerStint | null;
}

// For each manager: the player they've rostered the longest, started the
// most, and scored the most points with. Often the same guy; sometimes not.
export async function getManagerMvps(): Promise<ManagerMvps[]> {
  const stints = await getPlayerStints();
  const byManager = new Map<string, PlayerStint[]>();
  for (const s of stints) {
    const arr = byManager.get(s.managerId) ?? [];
    arr.push(s);
    byManager.set(s.managerId, arr);
  }

  const top = (arr: PlayerStint[], key: (s: PlayerStint) => number) =>
    arr.reduce<PlayerStint | null>((best, s) => (best === null || key(s) > key(best) ? s : best), null);

  return [...byManager.entries()]
    .map(([managerId, arr]) => ({
      managerId,
      managerName: arr[0]?.managerName ?? managerId,
      mostTenure: top(arr, (s) => s.weeksRostered),
      mostStarts: top(arr, (s) => s.starts),
      mostPoints: top(arr, (s) => s.pointsAsStarter),
    }))
    .sort((a, b) => a.managerName.localeCompare(b.managerName));
}

export interface LeagueFunFacts {
  mostRosteredPlayer: { playerId: string; playerName: string; distinctManagers: number; totalWeeks: number } | null;
  bestSingleWeek: {
    playerId: string;
    playerName: string;
    managerName: string;
    season: number;
    week: number;
    points: number;
  } | null;
  ironMan: { managerName: string; playerName: string; consecutiveStarts: number } | null;
  playoffPerformer: { managerName: string; playerName: string; playoffPoints: number } | null;
}

export async function getLeagueFunFacts(): Promise<LeagueFunFacts> {
  const [pw, rosterRows, playerRows] = await Promise.all([
    getAllPlayerWeeks(),
    getAllRosters(),
    getAllPlayerRows(),
  ]);
  const rosterByKey = new Map(rosterRows.map((r) => [`${r.leagueId}:${r.rosterId}`, r]));
  const playerByKey = new Map(playerRows.map((p) => [p.playerId, p]));
  const nameFor = (id: string) => playerByKey.get(id)?.fullName ?? id;

  // Most rostered, league-wide, regardless of manager.
  const byPlayer = new Map<string, { weeks: number; managers: Set<string> }>();
  for (const row of pw) {
    const roster = rosterByKey.get(`${row.leagueId}:${row.rosterId}`);
    const cur = byPlayer.get(row.playerId) ?? { weeks: 0, managers: new Set<string>() };
    cur.weeks += 1;
    if (roster?.managerId) cur.managers.add(roster.managerId);
    byPlayer.set(row.playerId, cur);
  }
  let mostRostered: LeagueFunFacts["mostRosteredPlayer"] = null;
  for (const [playerId, v] of byPlayer) {
    if (!mostRostered || v.weeks > mostRostered.totalWeeks) {
      mostRostered = { playerId, playerName: nameFor(playerId), distinctManagers: v.managers.size, totalWeeks: v.weeks };
    }
  }

  // Best single-week individual performance (as a starter).
  let bestSingleWeek: LeagueFunFacts["bestSingleWeek"] = null;
  for (const row of pw) {
    if (!row.started) continue;
    const pts = Number(row.points);
    if (!bestSingleWeek || pts > bestSingleWeek.points) {
      const roster = rosterByKey.get(`${row.leagueId}:${row.rosterId}`);
      bestSingleWeek = {
        playerId: row.playerId,
        playerName: nameFor(row.playerId),
        managerName: roster?.managerName ?? "—",
        season: roster?.season ?? 0,
        week: row.week,
        points: pts,
      };
    }
  }

  // Iron man: longest consecutive-week starter streak for one (manager, player).
  const chrono = new Map<string, { season: number; week: number; started: boolean }[]>();
  for (const row of pw) {
    const roster = rosterByKey.get(`${row.leagueId}:${row.rosterId}`);
    if (!roster?.managerId) continue;
    const key = `${roster.managerId}:${row.playerId}`;
    const arr = chrono.get(key) ?? [];
    arr.push({ season: roster.season, week: row.week, started: row.started });
    chrono.set(key, arr);
  }
  let ironMan: LeagueFunFacts["ironMan"] = null;
  for (const [key, rows] of chrono) {
    rows.sort((a, b) => a.season - b.season || a.week - b.week);
    let run = 0;
    let best = 0;
    for (const r of rows) {
      run = r.started ? run + 1 : 0;
      if (run > best) best = run;
    }
    if (!ironMan || best > ironMan.consecutiveStarts) {
      const [managerId, playerId] = key.split(":");
      const roster = rosterRows.find((r) => r.managerId === managerId);
      ironMan = {
        managerName: roster?.managerName ?? managerId,
        playerName: nameFor(playerId),
        consecutiveStarts: best,
      };
    }
  }

  const stints = await getPlayerStints();
  const topPlayoffStint = stints.reduce<PlayerStint | null>(
    (best, s) => (s.playoffPoints > (best?.playoffPoints ?? -1) ? s : best),
    null
  );
  const playoffPerformer =
    topPlayoffStint && topPlayoffStint.playoffPoints > 0
      ? {
          managerName: topPlayoffStint.managerName,
          playerName: topPlayoffStint.playerName,
          playoffPoints: topPlayoffStint.playoffPoints,
        }
      : null;

  return { mostRosteredPlayer: mostRostered, bestSingleWeek, ironMan, playoffPerformer };
}
