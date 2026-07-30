// Thin, typed-ish wrapper around the Sleeper API (docs.sleeper.com).
// Read-only, unauthenticated, no API key needed.

const BASE = "https://api.sleeper.app/v1";

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Sleeper API ${path} failed: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export interface SleeperUser {
  user_id: string;
  username: string;
  display_name: string;
}

export interface SleeperLeagueUser {
  user_id: string;
  username: string;
  display_name: string;
  is_owner: boolean | null;
  metadata: { team_name?: string } | null;
}

export interface SleeperLeague {
  league_id: string;
  name: string;
  season: string;
  status: string;
  total_rosters: number;
  previous_league_id: string | null;
  settings: Record<string, unknown>;
}

export interface SleeperRoster {
  roster_id: number;
  owner_id: string | null;
  league_id: string;
  settings: {
    wins: number;
    losses: number;
    ties: number;
    fpts: number;
    fpts_decimal: number;
    fpts_against: number;
    fpts_against_decimal: number;
  };
}

export interface SleeperMatchup {
  roster_id: number;
  matchup_id: number | null;
  points: number;
  starters?: string[];
  players?: string[];
  players_points?: Record<string, number>;
}

export interface SleeperPlayer {
  player_id: string;
  full_name?: string;
  first_name?: string;
  last_name?: string;
  position?: string | null;
  team?: string | null;
}

export interface SleeperBracketGame {
  r: number; // round
  m: number; // match id
  t1: number | { w: number } | { l: number } | null;
  t2: number | { w: number } | { l: number } | null;
  w: number | null;
  l: number | null;
  p?: number; // if present, this game decides places p and p+1
}

export function getUser(usernameOrId: string) {
  return get<SleeperUser>(`/user/${usernameOrId}`);
}

export function getUserLeagues(userId: string, season: string) {
  return get<SleeperLeague[]>(`/user/${userId}/leagues/nfl/${season}`);
}

export function getLeague(leagueId: string) {
  return get<SleeperLeague>(`/league/${leagueId}`);
}

export function getLeagueUsers(leagueId: string) {
  return get<SleeperLeagueUser[]>(`/league/${leagueId}/users`);
}

export function getLeagueRosters(leagueId: string) {
  return get<SleeperRoster[]>(`/league/${leagueId}/rosters`);
}

export function getMatchups(leagueId: string, week: number) {
  return get<SleeperMatchup[]>(`/league/${leagueId}/matchups/${week}`);
}

export function getWinnersBracket(leagueId: string) {
  return get<SleeperBracketGame[]>(`/league/${leagueId}/winners_bracket`);
}

// The full NFL player map is ~5MB. Sleeper asks that this be fetched at
// most once a day and cached, not called on every request -- fine for us,
// since it's only ever called from the ingestion path, not page requests.
export function getAllPlayers() {
  return get<Record<string, SleeperPlayer>>(`/players/nfl`);
}
