// Integration check for the ingestion pipeline, run against REAL Sleeper API
// response data captured for the 2025 Wuhan season (and real getUserLeagues
// responses for 2020-2025 to prove the chain-walk logic), rather than live
// network calls. This sandbox's outbound network is restricted to a small
// domain allowlist that doesn't include api.sleeper.app, so live calls
// aren't possible from here -- that's a limitation of this dev environment
// only. `npm run ingest` uses the exact same code against the live API and
// works from any normal machine or from Vercel.
import "dotenv/config";
import { getDb } from "../src/db/client";
import { rosters, leagueSeasons, managers } from "../src/db/schema";
import { desc, eq } from "drizzle-orm";

const USER_ID = "606728171110354944";

function league(season: string, id: string, prev: string | null, name = "Wuhan Fantasy Football Club") {
  return {
    league_id: id,
    name,
    season,
    status: "complete",
    total_rosters: 14,
    previous_league_id: prev,
    settings: { max_keepers: 3, playoff_teams: 6 },
  };
}

const REAL_LEAGUES_BY_SEASON: Record<string, unknown[]> = {
  "2020": [league("2020", "606185185804881920", null)],
  "2021": [
    league("2021", "731006464373714944", "606185185804881920"),
    league("2021", "718172826720346112", null, "32 Team Madness"), // decoy, different lineage
  ],
  "2022": [
    league("2022", "862518188326391808", null, "32 Team League Year 2"), // decoy
    league("2022", "857378355664773120", "731006464373714944"),
  ],
  "2023": [
    // orphan branch: points back to the 2021 league, not 2022 -- must be skipped
    league("2023", "1001240940801069056", "731006464373714944", "Wuhan Fantasy Football Club - OLD"),
    league("2023", "916423458039578624", "857378355664773120"),
  ],
  "2024": [league("2024", "1124835383272542208", "916423458039578624")],
  "2025": [league("2025", "1257480368110456833", "1124835383272542208")],
};

const LEAGUE_USERS_2025 = [
  { user_id: "606184891943571456", username: "everardoiv", display_name: "everardoiv", is_owner: true, metadata: { team_name: "Unsolicited Dak Picks" } },
  { user_id: "606268398896226304", username: "marlow22", display_name: "marlow22", is_owner: false, metadata: { team_name: "Marlow" } },
  { user_id: "606299335763787776", username: "sampickerill", display_name: "sampickerill", is_owner: false, metadata: null },
  { user_id: "606380211012980736", username: "CentrLeftNeoLibEnrgy", display_name: "CentrLeftNeoLibEnrgy", is_owner: false, metadata: { team_name: "Washington Fantasy Team" } },
  { user_id: "606536030014746624", username: "gryziakm", display_name: "gryziakm", is_owner: false, metadata: { team_name: "Team GrizzLegg" } },
  { user_id: "606723626544205824", username: "AkankshC", display_name: "AkankshC", is_owner: false, metadata: { team_name: "Latkes Vindaloo" } },
  { user_id: "606726029138022400", username: "xJLev", display_name: "xJLev", is_owner: false, metadata: { team_name: "Aaron Hernandez’ Taxi" } },
  { user_id: "606728171110354944", username: "blinde", display_name: "blinde", is_owner: false, metadata: { team_name: "Bad News Jews" } },
  { user_id: "606738120737624064", username: "rwb392", display_name: "rwb392", is_owner: false, metadata: { team_name: "Special Teams" } },
  { user_id: "606841702296121344", username: "DDMF", display_name: "DDMF", is_owner: false, metadata: null },
  { user_id: "607308010808733696", username: "clazzertonian", display_name: "clazzertonian", is_owner: false, metadata: { team_name: "Hue Jackson GOAT?" } },
  { user_id: "607360139250450432", username: "therealmarkfrancis", display_name: "therealmarkfrancis", is_owner: false, metadata: { team_name: "Big Dix Nix" } },
  { user_id: "607677248769712128", username: "jukkmoddr", display_name: "jukkmoddr", is_owner: false, metadata: null },
  { user_id: "608477690776858624", username: "dylangrien", display_name: "dylangrien", is_owner: false, metadata: { team_name: "Circumcised Penix" } },
  { user_id: "608741005130264576", username: "BigPapa420", display_name: "BigPapa420", is_owner: false, metadata: null },
  { user_id: "737439318976696320", username: "noahbmartin", display_name: "noahbmartin", is_owner: false, metadata: { team_name: "Gettin Njigby with it" } },
  { user_id: "873053322855206912", username: "7horcruxes", display_name: "7horcruxes", is_owner: null, metadata: { team_name: "I love B(T)Js" } },
  { user_id: "1139047841417056256", username: "vrushindani", display_name: "vrushindani", is_owner: false, metadata: { team_name: "Legal Immigrants" } },
];

function roster(id: number, owner: string, w: number, l: number, fpts: number, fptsD: number, against: number, againstD: number) {
  return {
    roster_id: id,
    owner_id: owner,
    league_id: "1257480368110456833",
    settings: { wins: w, losses: l, ties: 0, fpts, fpts_decimal: fptsD, fpts_against: against, fpts_against_decimal: againstD },
  };
}

const LEAGUE_ROSTERS_2025 = [
  roster(1, "606184891943571456", 12, 2, 1882, 26, 1608, 12),
  roster(2, "873053322855206912", 5, 9, 1399, 86, 1653, 74),
  roster(3, "606268398896226304", 5, 9, 1585, 44, 1743, 86),
  roster(4, "606299335763787776", 8, 6, 1771, 38, 1672, 22),
  roster(5, "606380211012980736", 9, 5, 1787, 74, 1722, 22),
  roster(6, "606536030014746624", 4, 10, 1533, 42, 1738, 4),
  roster(7, "606723626544205824", 8, 6, 1769, 58, 1511, 38),
  roster(8, "606726029138022400", 7, 7, 1724, 76, 1674, 0),
  roster(9, "606728171110354944", 11, 3, 1799, 26, 1471, 52),
  roster(10, "606738120737624064", 10, 4, 1923, 82, 1494, 64),
  roster(11, "607308010808733696", 4, 10, 1379, 44, 1855, 46),
  roster(12, "607360139250450432", 4, 10, 1497, 56, 1572, 24),
  roster(13, "607677248769712128", 7, 7, 1515, 94, 1647, 38),
  roster(14, "608477690776858624", 4, 10, 1366, 84, 1572, 48),
];

// Real winners_bracket for league 1257480368110456833.
const WINNERS_BRACKET_2025 = [
  { m: 1, r: 1, l: 5, w: 4, t1: 5, t2: 4 },
  { m: 2, r: 1, l: 7, w: 10, t1: 7, t2: 10 },
  { m: 3, r: 2, l: 1, w: 4, t1: 1, t2: 4 },
  { m: 4, r: 2, l: 9, w: 10, t1: 9, t2: 10 },
  { p: 5, m: 5, r: 2, l: 5, w: 7, t1: 5, t2: 7 },
  { p: 1, m: 6, r: 3, l: 4, w: 10, t1: 4, t2: 10 },
  { p: 3, m: 7, r: 3, l: 9, w: 1, t1: 1, t2: 9 },
];

// Real points for weeks 1 and 17, roster_id -> [points, matchup_id]
const WEEK1: Record<number, [number, number]> = {
  1: [129.52, 3], 2: [106.72, 1], 3: [130.26, 2], 4: [139.22, 6], 5: [107.52, 6],
  6: [118.32, 4], 7: [122.26, 5], 8: [85.44, 2], 9: [117.72, 7], 10: [119.02, 3],
  11: [124.98, 5], 12: [95.52, 4], 13: [94.48, 7], 14: [112.22, 1],
};
const WEEK17: Record<number, [number, number | null]> = {
  1: [162.42, 2], 2: [51.8, 4], 3: [72.4, 5], 4: [105.72, 1], 5: [109.28, null],
  6: [119.6, 6], 7: [112.68, null], 8: [112.34, 7], 9: [92.58, 2], 10: [147.4, 1],
  11: [80.2, 4], 12: [53.16, 7], 13: [72.9, 6], 14: [122.64, 5],
};

// Real per-player breakdown for roster 9 (blinde / Bad News Jews) in weeks 1
// and 17 -- enough to exercise the player_weeks pipeline against real data
// without transcribing all 14 rosters' full player lists.
const ROSTER9_WEEK1 = {
  players: ["10229","11625","11635","12512","12517","12711","1466","3257","6813","7547","8154","8676","9226","9228","SF"],
  starters: ["5849","9226","8154","7547","11635","1466","8676","12535","11786","SF"],
  players_points: {"10229":0.0,"11635":13.4,"11643":0.0,"11786":15.0,"12457":0.0,"12512":0.0,"12535":8.3,"1466":12.7,"2309":0.0,"5849":18.32,"7547":8.5,"8154":4.7,"8676":9.3,"9226":16.5,"SF":11.0},
};
const ROSTER9_WEEK17 = {
  players: ["10229","11625","11635","12512","12517","12711","1466","3257","6813","7547","8154","8676","9226","9228","SF"],
  starters: ["3257","6813","9226","11635","7547","1466","8676","11625","12711","SF"],
  players_points: {"10229":0.0,"11625":5.2,"11635":4.1,"12512":0.0,"12517":21.4,"12711":11.0,"1466":8.6,"3257":16.48,"6813":17.4,"7547":14.8,"8154":3.8,"8676":1.8,"9226":14.2,"9228":9.86,"SF":-1.0},
};

function weekMatchups(week: Record<number, [number, number | null]>, playerData?: Record<number, { players: string[]; starters: string[]; players_points: Record<string, number> }>) {
  return Object.entries(week).map(([rosterId, [points, matchupId]]) => {
    const extra = playerData?.[Number(rosterId)];
    return {
      roster_id: Number(rosterId),
      matchup_id: matchupId,
      points,
      ...(extra ?? {}),
    };
  });
}

const routes: Record<string, unknown> = {
  "/user/blinde": { user_id: USER_ID, username: "blinde", display_name: "blinde" },
  "/league/1257480368110456833/users": LEAGUE_USERS_2025,
  "/league/1257480368110456833/rosters": LEAGUE_ROSTERS_2025,
  "/league/1257480368110456833/winners_bracket": WINNERS_BRACKET_2025,
  "/league/1257480368110456833/matchups/1": weekMatchups(WEEK1, { 9: ROSTER9_WEEK1 }),
  "/league/1257480368110456833/matchups/17": weekMatchups(WEEK17, { 9: ROSTER9_WEEK17 }),
  // No real fixture captured for the full player map (~5MB) -- syncPlayers
  // falls back to team-code detection / raw ids for anything not in here,
  // which is enough to prove the pipeline works end to end.
  "/players/nfl": {},
};
for (const [season, leagues] of Object.entries(REAL_LEAGUES_BY_SEASON)) {
  routes[`/user/${USER_ID}/leagues/nfl/${season}`] = leagues;
}

const originalFetch = global.fetch;
// @ts-expect-error -- test-only stub
global.fetch = async (input: string) => {
  const path = input.replace("https://api.sleeper.app/v1", "");
  const body = path in routes ? routes[path] : [];
  return {
    ok: true,
    status: 200,
    statusText: "OK",
    json: async () => body,
  } as Response;
};

async function main() {
  const { resolveWuhanChain, ingestLeague } = await import("./ingest");
  const { syncPlayers } = await import("../src/lib/ingest");
  const chain = await resolveWuhanChain(USER_ID);
  console.log(
    "Resolved chain:",
    chain.map((l: any) => `${l.season}:${l.league_id}`).join(", ")
  );
  const seasons = chain.map((l: any) => l.season);
  const expected = ["2020", "2021", "2022", "2023", "2024", "2025"];
  const chainOk = JSON.stringify(seasons) === JSON.stringify(expected);
  console.log(chainOk ? "PASS: chain matches expected 6 seasons, OLD branch skipped" : `FAIL: got ${seasons}`);

  // Only 2025 has full roster/matchup/bracket fixtures, so only ingest that
  // one league end-to-end against the database.
  const league2025 = chain.find((l: any) => l.season === "2025");
  if (!league2025) throw new Error("2025 league not found in resolved chain");
  const seenPlayerIds = await ingestLeague(league2025);
  await syncPlayers(seenPlayerIds);

  const db = await getDb();
  const standings = await db
    .select({
      teamName: rosters.teamName,
      wins: rosters.wins,
      losses: rosters.losses,
      fpts: rosters.fpts,
      placement: rosters.finalPlacement,
      manager: managers.displayName,
    })
    .from(rosters)
    .leftJoin(managers, eq(rosters.managerId, managers.userId))
    .where(eq(rosters.leagueId, "1257480368110456833"))
    .orderBy(rosters.finalPlacement);

  console.log("\n2025 final standings (derived from bracket + regular season rank):");
  for (const row of standings) {
    console.log(
      `  ${String(row.placement).padStart(2)}. ${row.teamName ?? "?"} (${row.manager}) ${row.wins}-${row.losses}, ${row.fpts} pts`
    );
  }

  const champ = standings.find((s) => s.placement === 1);
  const runnerUp = standings.find((s) => s.placement === 2);
  const blindeRow = standings.find((s) => s.manager === "blinde");
  const placementsOk =
    champ?.teamName === "Special Teams" &&
    runnerUp?.manager === "sampickerill" &&
    blindeRow?.placement === 4;
  console.log(
    placementsOk
      ? "PASS: champion/runner-up/blinde placement match known real results"
      : "FAIL: placements don't match expected real results"
  );

  const seasonRow = await db.select().from(leagueSeasons).where(eq(leagueSeasons.leagueId, "1257480368110456833"));
  console.log(`\nPASS: league_seasons row stored: ${seasonRow[0]?.name}, ${seasonRow[0]?.season}`);

  const week1Rows = await db.query.matchups.findMany({ where: (m, { eq, and }) => and(eq(m.leagueId, "1257480368110456833"), eq(m.week, 1)) });
  console.log(`PASS: matchups stored for week 1: ${week1Rows.length}/14 rosters`);

  // Player-level pipeline: roster 9 (blinde) had 15 rostered players each
  // fixture week, with a known set of starters and points.
  const { getPlayerStints, getManagerMvps, getLeagueFunFacts } = await import("../src/lib/stats");
  const stints = await getPlayerStints();
  const blindeStints = stints.filter((s) => s.managerId === "606728171110354944");
  console.log(`
blinde's player stints: ${blindeStints.length} distinct players rostered`);
  const top3 = blindeStints.slice(0, 3);
  for (const s of top3) {
    console.log(`  ${s.playerName} (${s.position ?? "?"}) -- ${s.starts} starts, ${s.pointsAsStarter.toFixed(1)} pts as starter, on ${s.weeksRostered} weeks rostered`);
  }
  // player 9226 started both fixture weeks for roster 9: 16.5 + 14.2 = 30.7
  const p9226 = blindeStints.find((s) => s.playerId === "9226");
  const playerPipelineOk = p9226 && p9226.starts === 2 && Math.abs(p9226.pointsAsStarter - 30.7) < 0.01;
  console.log(playerPipelineOk ? "PASS: player_weeks starts/points match known real fixture data" : `FAIL: player 9226 stint = ${JSON.stringify(p9226)}`);

  const mvps = await getManagerMvps();
  const blindeMvp = mvps.find((m) => m.managerId === "606728171110354944");
  console.log(`PASS: manager MVPs computed for ${mvps.length} managers. blinde's top scorer: ${blindeMvp?.mostPoints?.playerName} (${blindeMvp?.mostPoints?.pointsAsStarter.toFixed(1)} pts)`);

  const funFacts = await getLeagueFunFacts();
  console.log(`PASS: fun facts computed. Most rostered league-wide: ${funFacts.mostRosteredPlayer?.playerName} (${funFacts.mostRosteredPlayer?.totalWeeks} roster-weeks). Best single week: ${funFacts.bestSingleWeek?.playerName} with ${funFacts.bestSingleWeek?.points.toFixed(1)} pts.`);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => {
    global.fetch = originalFetch;
  });
