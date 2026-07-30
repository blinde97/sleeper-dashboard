// Shared ingestion logic: discovering the Wuhan Fantasy Football Club league
// chain and pulling one season's worth of data into Postgres. Used by both
// the CLI (scripts/ingest.ts, for `npm run ingest`) and the scheduled
// refresh API route (src/app/api/cron/refresh/route.ts).
//
// The league chain is discovered, not hardcoded: Sleeper issues a new
// league_id every season and links it back to the previous one via
// `previous_league_id`. We start at the known 2020 root league and walk
// forward each season, matching the league whose previous_league_id equals
// the prior season's league_id. This correctly skips the orphaned 2023
// "Wuhan Fantasy Football Club - OLD" branch, which links back to 2021
// instead of 2022, and it means a new season gets picked up automatically
// once Sleeper creates that season's league -- no code changes needed.

import { eq, sql, inArray } from "drizzle-orm";
import { getDb } from "@/db/client";
import {
  leagueSeasons,
  managers,
  rosters,
  matchups,
  playoffResults,
  players,
  playerWeeks,
} from "@/db/schema";
import {
  getUser,
  getUserLeagues,
  getLeagueUsers,
  getLeagueRosters,
  getMatchups,
  getWinnersBracket,
  getAllPlayers,
  type SleeperLeague,
} from "@/lib/sleeper";

export const OWNER_USERNAME = "blinde";
export const ROOT_LEAGUE_ID = "606185185804881920"; // 2020 season -- first Wuhan FFC league, no predecessor
const MAX_WEEK = 18;

export async function resolveWuhanChain(userId: string): Promise<SleeperLeague[]> {
  const chain: SleeperLeague[] = [];
  let tipId: string | null = null;
  const currentYear = new Date().getFullYear();

  for (let season = 2020; season <= currentYear + 1; season++) {
    const leagues = await getUserLeagues(userId, String(season));
    const match =
      chain.length === 0
        ? leagues.find((l) => l.league_id === ROOT_LEAGUE_ID)
        : leagues.find((l) => l.previous_league_id === tipId);

    if (!match) break;
    chain.push(match);
    tipId = match.league_id;
  }

  return chain;
}

function centsToDecimal(whole: number, decimal: number): string {
  return (whole + decimal / 100).toFixed(2);
}

export async function ingestLeague(league: SleeperLeague): Promise<Set<string>> {
  const db = await getDb();
  console.log(`\n== ${league.season} :: ${league.name} (${league.league_id}) ==`);

  await db
    .insert(leagueSeasons)
    .values({
      leagueId: league.league_id,
      season: Number(league.season),
      name: league.name,
      previousLeagueId: league.previous_league_id,
      totalRosters: league.total_rosters,
      status: league.status,
      settings: league.settings,
    })
    .onConflictDoUpdate({
      target: leagueSeasons.leagueId,
      set: {
        name: league.name,
        status: league.status,
        totalRosters: league.total_rosters,
        settings: league.settings,
      },
    });

  const [leagueUsers, leagueRosters] = await Promise.all([
    getLeagueUsers(league.league_id),
    getLeagueRosters(league.league_id),
  ]);

  const teamNameByOwner = new Map<string, string>();
  for (const u of leagueUsers) {
    await db
      .insert(managers)
      .values({ userId: u.user_id, username: u.username, displayName: u.display_name })
      .onConflictDoUpdate({
        target: managers.userId,
        set: { username: u.username, displayName: u.display_name },
      });
    if (u.metadata?.team_name) teamNameByOwner.set(u.user_id, u.metadata.team_name);
  }
  console.log(`  managers: ${leagueUsers.length}`);

  for (const r of leagueRosters) {
    const values = {
      leagueId: league.league_id,
      rosterId: r.roster_id,
      managerId: r.owner_id,
      teamName: r.owner_id ? teamNameByOwner.get(r.owner_id) ?? null : null,
      wins: r.settings.wins ?? 0,
      losses: r.settings.losses ?? 0,
      ties: r.settings.ties ?? 0,
      fpts: centsToDecimal(r.settings.fpts ?? 0, r.settings.fpts_decimal ?? 0),
      fptsAgainst: centsToDecimal(r.settings.fpts_against ?? 0, r.settings.fpts_against_decimal ?? 0),
    };
    await db
      .insert(rosters)
      .values(values)
      .onConflictDoUpdate({ target: [rosters.leagueId, rosters.rosterId], set: values });
  }
  console.log(`  rosters: ${leagueRosters.length}`);

  let weeksWithData = 0;
  const seenPlayerIds = new Set<string>();
  for (let week = 1; week <= MAX_WEEK; week++) {
    const weekMatchups = await getMatchups(league.league_id, week);
    if (weekMatchups.length === 0) continue;
    weeksWithData++;
    for (const m of weekMatchups) {
      const values = {
        leagueId: league.league_id,
        week,
        rosterId: m.roster_id,
        matchupId: m.matchup_id,
        points: (m.points ?? 0).toFixed(2),
      };
      await db
        .insert(matchups)
        .values(values)
        .onConflictDoUpdate({
          target: [matchups.leagueId, matchups.week, matchups.rosterId],
          set: { matchupId: values.matchupId, points: values.points },
        });

      // Per-player lines for this roster this week -- who started, and how
      // many points they scored, straight from Sleeper's own breakdown.
      const starters = new Set(m.starters ?? []);
      const rosterPlayers = m.players ?? [];
      const playerPoints = m.players_points ?? {};
      for (const playerId of rosterPlayers) {
        if (!playerId || playerId === "0") continue; // Sleeper uses "0" for an empty slot
        seenPlayerIds.add(playerId);
        const pwValues = {
          leagueId: league.league_id,
          week,
          rosterId: m.roster_id,
          playerId,
          started: starters.has(playerId),
          points: (playerPoints[playerId] ?? 0).toFixed(2),
        };
        await db
          .insert(playerWeeks)
          .values(pwValues)
          .onConflictDoUpdate({
            target: [playerWeeks.leagueId, playerWeeks.week, playerWeeks.rosterId, playerWeeks.playerId],
            set: { started: pwValues.started, points: pwValues.points },
          });
      }
    }
  }
  console.log(`  weeks with matchup data: ${weeksWithData}, distinct players seen: ${seenPlayerIds.size}`);

  // Playoff bracket + derived final placements.
  const placements = new Map<number, number>();
  try {
    const bracket = await getWinnersBracket(league.league_id);
    await db.delete(playoffResults).where(eq(playoffResults.leagueId, league.league_id));
    for (const g of bracket) {
      await db.insert(playoffResults).values({
        leagueId: league.league_id,
        round: g.r,
        matchId: g.m,
        rosterId1: typeof g.t1 === "number" ? g.t1 : null,
        rosterId2: typeof g.t2 === "number" ? g.t2 : null,
        winnerRosterId: g.w,
        loserRosterId: g.l,
        placement: g.p ?? null,
      });
      if (g.p && g.w != null) placements.set(g.w, g.p);
      if (g.p && g.l != null) placements.set(g.l, g.p + 1);
    }
    console.log(`  playoff games: ${bracket.length}, placements from bracket: ${placements.size}`);
  } catch (err) {
    console.log(`  no playoff bracket available (${(err as Error).message})`);
  }

  // Fill in remaining rosters (missed the playoffs, or bracket unavailable)
  // ranked by regular-season record, continuing the placement numbering
  // after whatever the bracket already assigned.
  const rankedRest = [...leagueRosters]
    .filter((r) => !placements.has(r.roster_id))
    .sort((a, b) => {
      if (b.settings.wins !== a.settings.wins) return b.settings.wins - a.settings.wins;
      return (b.settings.fpts ?? 0) - (a.settings.fpts ?? 0);
    });
  let nextPlacement = placements.size > 0 ? Math.max(...placements.values()) + 1 : 1;
  for (const r of rankedRest) {
    placements.set(r.roster_id, nextPlacement++);
  }

  for (const [rosterId, placement] of placements) {
    await db
      .update(rosters)
      .set({ finalPlacement: placement })
      .where(sql`${rosters.leagueId} = ${league.league_id} AND ${rosters.rosterId} = ${rosterId}`);
  }
  console.log(`  final placements assigned: ${placements.size}/${leagueRosters.length}`);

  return seenPlayerIds;
}

// Resolves names/positions/teams for a set of player_ids against Sleeper's
// full player map, and upserts just those into our `players` table. Called
// once per full run (see ingestAll) rather than per league, since the
// player map is a single ~5MB fetch regardless of how many leagues/weeks
// reference it.
export async function syncPlayers(playerIds: Set<string>) {
  if (playerIds.size === 0) return;
  const db = await getDb();
  console.log(`\nResolving ${playerIds.size} distinct players seen across all seasons...`);
  const allPlayers = await getAllPlayers();

  for (const id of playerIds) {
    const p = allPlayers[id];
    const isTeamCode = !p && /^[A-Z]{2,4}$/.test(id);
    const fullName = p?.full_name ?? ([p?.first_name, p?.last_name].filter(Boolean).join(" ") || null);
    const values = {
      playerId: id,
      fullName: fullName || (isTeamCode ? id : null),
      position: p?.position ?? (isTeamCode ? "DEF" : null),
      team: p?.team ?? (isTeamCode ? id : null),
    };
    await db
      .insert(players)
      .values(values)
      .onConflictDoUpdate({ target: players.playerId, set: values });
  }
  console.log(`  players table updated: ${playerIds.size}`);
}

export async function ingestAll() {
  const user = await getUser(OWNER_USERNAME);
  const chain = await resolveWuhanChain(user.user_id);
  const allPlayerIds = new Set<string>();
  for (const league of chain) {
    const seen = await ingestLeague(league);
    for (const id of seen) allPlayerIds.add(id);
  }
  await syncPlayers(allPlayerIds);
  return chain;
}
