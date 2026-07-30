import {
  pgTable,
  text,
  integer,
  numeric,
  jsonb,
  serial,
  boolean,
  primaryKey,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// One row per real person. user_id is the only thing Sleeper guarantees is
// stable across seasons -- team names and league ids change every year.
export const managers = pgTable("managers", {
  userId: text("user_id").primaryKey(),
  username: text("username"),
  displayName: text("display_name"),
});

// One row per Sleeper league_id, i.e. one season of the Wuhan lineage.
export const leagueSeasons = pgTable("league_seasons", {
  leagueId: text("league_id").primaryKey(),
  season: integer("season").notNull(),
  name: text("name").notNull(),
  previousLeagueId: text("previous_league_id"),
  totalRosters: integer("total_rosters").notNull(),
  status: text("status"),
  settings: jsonb("settings").$type<Record<string, unknown>>(),
});

// A manager's team for one season.
export const rosters = pgTable(
  "rosters",
  {
    id: serial("id").primaryKey(),
    leagueId: text("league_id")
      .notNull()
      .references(() => leagueSeasons.leagueId),
    rosterId: integer("roster_id").notNull(),
    managerId: text("manager_id").references(() => managers.userId),
    teamName: text("team_name"),
    wins: integer("wins").notNull().default(0),
    losses: integer("losses").notNull().default(0),
    ties: integer("ties").notNull().default(0),
    fpts: numeric("fpts", { precision: 8, scale: 2 }).notNull().default("0"),
    fptsAgainst: numeric("fpts_against", { precision: 8, scale: 2 })
      .notNull()
      .default("0"),
    // Final standing for the season, 1 = champion. Derived at ingest time
    // from the playoff bracket; regular-season rank fills in non-playoff
    // teams. See scripts/ingest.ts for the exact logic.
    finalPlacement: integer("final_placement"),
  },
  (t) => ({
    leagueRosterUnique: uniqueIndex("rosters_league_roster_unique").on(
      t.leagueId,
      t.rosterId
    ),
  })
);

// One row per team per week. Two rows sharing (league_id, week, matchup_id)
// are one head-to-head game.
export const matchups = pgTable(
  "matchups",
  {
    id: serial("id").primaryKey(),
    leagueId: text("league_id")
      .notNull()
      .references(() => leagueSeasons.leagueId),
    week: integer("week").notNull(),
    rosterId: integer("roster_id").notNull(),
    matchupId: integer("matchup_id"),
    points: numeric("points", { precision: 8, scale: 2 }).notNull().default("0"),
  },
  (t) => ({
    leagueWeekRosterUnique: uniqueIndex("matchups_league_week_roster_unique").on(
      t.leagueId,
      t.week,
      t.rosterId
    ),
  })
);

// Raw playoff bracket games, kept for rendering the actual bracket. Final
// standings derived from this are stored on `rosters.final_placement`.
export const playoffResults = pgTable("playoff_results", {
  id: serial("id").primaryKey(),
  leagueId: text("league_id")
    .notNull()
    .references(() => leagueSeasons.leagueId),
  round: integer("round").notNull(),
  matchId: integer("match_id").notNull(),
  rosterId1: integer("roster_id_1"),
  rosterId2: integer("roster_id_2"),
  winnerRosterId: integer("winner_roster_id"),
  loserRosterId: integer("loser_roster_id"),
  placement: integer("placement"),
});


// Sleeper's player_id -> name/position/team map, but only for players who
// have actually appeared on a roster in this league's history (not the
// full ~11,000-player universe). Team defenses show up here too, keyed by
// their team abbreviation (e.g. "SF"), same as Sleeper does it.
export const players = pgTable("players", {
  playerId: text("player_id").primaryKey(),
  fullName: text("full_name"),
  position: text("position"),
  team: text("team"),
});

// One row per player per roster per week: were they in the starting
// lineup, and how many fantasy points did they score that week. This is
// what makes "stats as a starter for team X" possible -- Sleeper's
// matchups endpoint returns this per roster per week, alongside the team
// total already captured in `matchups`.
export const playerWeeks = pgTable(
  "player_weeks",
  {
    id: serial("id").primaryKey(),
    leagueId: text("league_id")
      .notNull()
      .references(() => leagueSeasons.leagueId),
    week: integer("week").notNull(),
    rosterId: integer("roster_id").notNull(),
    playerId: text("player_id").notNull(),
    started: boolean("started").notNull().default(false),
    points: numeric("points", { precision: 6, scale: 2 }).notNull().default("0"),
  },
  (t) => ({
    uniq: uniqueIndex("player_weeks_unique").on(t.leagueId, t.week, t.rosterId, t.playerId),
  })
);
