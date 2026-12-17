/** Mirrors backend/internal/matches for fixtures & playoffs */

export interface Match {
  id: string
  tournament_id: string
  home_team_id: string
  away_team_id: string
  home_score: number
  away_score: number
  match_date: string
  match_time?: string
  status: MatchStatus
  round?: number
  field_number?: number
  phase: Phase
  playoff_round?: PlayoffRound
  playoff_position?: number
  leg?: Leg
  bye_team_id?: string
  home_penalties?: number
  away_penalties?: number
  is_published: boolean
  created_at: string
  updated_at: string
}

export type MatchStatus = 'scheduled' | 'in_progress' | 'finished' | 'cancelled'
export type Phase = 'regular' | 'playoffs'
export type PlayoffRound = 'quarterfinals' | 'semifinals' | 'final' | 'third_place'
export type Leg = 'first' | 'second'

export interface Team {
  id: string
  name: string
  slug: string
  logo?: string
}

export interface DuplicateMatch {
  id: string
  round?: number
  date: string
  home_team: string
  away_team: string
}

export interface DuplicateMatchGroup {
  pair: string
  matches: DuplicateMatch[]
}

export interface FixtureSchedule {
  start_date: string
  end_date?: string
  match_days: string[]
  start_time: string
  end_time?: string
  fields_available: number
  half_minutes: number
  halftime_break_minutes: number
  break_between_matches: number
}

export interface FixtureGroup {
  name: string
  teams: Array<{ id: string; name: string }>
}

export interface GenerateFixturesRequest {
  tournament_id: string
  /** Ignored by the API (and omitted) when `groups` is set. */
  teams?: Array<{ id: string; name: string }>
  /** Group stage: each group plays its own round robin. */
  groups?: FixtureGroup[]
  is_double_round?: boolean
  schedule: FixtureSchedule
  /** Returns the calendar without saving it (preview). */
  dry_run?: boolean
}

/** A generated match; the dry run returns these (the saved ones are `Match`). */
export interface GeneratedMatch {
  tournament_id: string
  home_team_id: string
  away_team_id: string
  /** RFC 3339 */
  match_date: string
  match_time?: string
  field_number?: number
  round?: number
  bye_team_id?: string
}

export interface GenerateFixturesResponse {
  matches: Array<Match | GeneratedMatch>
  rounds: number
  dry_run?: boolean
}

export interface GeneratePlayoffsRequest {
  tournament_id: string
  num_teams: 4 | 8
  start_date: string
  start_time: string
  field_number: number
  third_place_match: boolean
  home_and_away: boolean
  /** Seeds in order (1st seed first); length = num_teams. Without it the API uses the overall standings. */
  team_ids?: string[]
}

export interface StandingRow {
  position: number
  team_id: string
  team_name: string
  points: number
  goal_difference: number
  goals_for: number
}

export interface Tournament {
  id: string
  name: string
  league_id: string
  is_active: boolean
}
