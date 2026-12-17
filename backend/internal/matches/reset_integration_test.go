//go:build integration

package matches

import (
	"context"
	"net/http"
	"testing"

	"github.com/google/uuid"

	"github.com/Codelab-ai-dev/zona-app/backend/internal/auth"
	"github.com/Codelab-ai-dev/zona-app/backend/internal/authz"
	"github.com/Codelab-ai-dev/zona-app/backend/internal/platform/testdb"
)

// Resetting a tournament deletes its matches, statistics, suspensions and
// playoff plan and zeroes its standings, but keeps teams, players, finance
// records and every other tournament or league untouched.
func TestResetTournament(t *testing.T) {
	pool := testdb.Pool(t)
	f := testdb.Seed(t, pool)
	other := testdb.Seed(t, pool) // another league
	ctx := context.Background()
	svc := NewService(NewPGRepository(pool), authz.NewPGChecker(pool), pool)
	admin := auth.Principal{UserID: f.LeagueAdminID, Role: auth.RoleLeagueAdmin, IsActive: true}
	exec := func(q string, args ...any) {
		t.Helper()
		if _, err := pool.Exec(ctx, q, args...); err != nil {
			t.Fatalf("%q: %v", q, err)
		}
	}
	count := func(q string, args ...any) int {
		t.Helper()
		var n int
		if err := pool.QueryRow(ctx, q, args...).Scan(&n); err != nil {
			t.Fatalf("%q: %v", q, err)
		}
		return n
	}

	// A finished match with a goal, standings with a manual adjustment, a
	// manual player stat, a suspension, a playoff slot and a fine.
	if err := svc.PostResult(ctx, admin, f.MatchID, PostMatchResultRequest{HomeScore: 1, AwayScore: 0,
		Goals: []PostGoalRequest{{PlayerID: f.HomePlayerID, TeamID: f.HomeTeamID, Minute: 10}}}); err != nil {
		t.Fatal(err)
	}
	exec(`UPDATE public.team_stats SET points_adjustment = 2, adjustment_reason = 'Mesa', goals_for_adjustment = 3
		WHERE team_id = $1 AND tournament_id = $2`, f.HomeTeamID, f.TournamentID)
	exec(`INSERT INTO public.player_stats (player_id, tournament_id, goals) VALUES ($1, $2, 4)`, f.HomePlayerID, f.TournamentID)
	exec(`INSERT INTO public.player_suspensions (player_id, team_id, league_id, tournament_id, suspension_type, reason, matches_to_serve)
		VALUES ($1, $2, $3, $4, 'disciplinary_committee', 'Comité', 2)`, f.HomePlayerID, f.HomeTeamID, f.LeagueID, f.TournamentID)
	exec(`INSERT INTO public.playoff_slots (tournament_id, playoff_round, playoff_position, match_date)
		VALUES ($1, 'final', 1, now())`, f.TournamentID)
	exec(`INSERT INTO public.finance_transactions (league_id, team_id, tournament_id, transaction_type, description, amount, is_income, status)
		VALUES ($1, $2, $3, 'team_registration', 'Inscripción', 500, false, 'pending')`, f.LeagueID, f.HomeTeamID, f.TournamentID)

	// Another tournament of the same league, with its own finished match.
	sibling, siblingMatch := uuid.New(), uuid.New()
	exec(`INSERT INTO public.tournaments (id, name, league_id, start_date, end_date) VALUES ($1, 'Copa', $2, current_date, current_date + 30)`, sibling, f.LeagueID)
	exec(`INSERT INTO public.matches (id, tournament_id, home_team_id, away_team_id, match_date, status, home_score, away_score)
		VALUES ($1, $2, $3, $4, now(), 'scheduled', 0, 0)`, siblingMatch, sibling, f.HomeTeamID, f.AwayTeamID)
	if err := svc.PostResult(ctx, admin, siblingMatch, PostMatchResultRequest{HomeScore: 2, AwayScore: 2}); err != nil {
		t.Fatal(err)
	}
	otherAdmin := auth.Principal{UserID: other.LeagueAdminID, Role: auth.RoleLeagueAdmin, IsActive: true}

	t.Run("only the league admin can reset", func(t *testing.T) {
		owner := auth.Principal{UserID: f.TeamOwnerID, Role: auth.RoleTeamOwner, IsActive: true}
		for name, caller := range map[string]auth.Principal{"team owner": owner, "admin of another league": otherAdmin} {
			if _, err := svc.ResetTournament(ctx, caller, f.TournamentID); apiStatus(err) != http.StatusForbidden {
				t.Fatalf("%s: got %v, want 403", name, err)
			}
		}
		if n := count(`SELECT count(*) FROM public.matches WHERE tournament_id = $1`, f.TournamentID); n != 1 {
			t.Fatalf("a forbidden reset deleted matches: %d left", n)
		}
	})

	t.Run("unknown tournament", func(t *testing.T) {
		if _, err := svc.ResetTournament(ctx, admin, uuid.New()); apiStatus(err) != http.StatusNotFound && apiStatus(err) != http.StatusForbidden {
			t.Fatalf("got %v, want 404 or 403", err)
		}
	})

	res, err := svc.ResetTournament(ctx, admin, f.TournamentID)
	if err != nil {
		t.Fatal(err)
	}
	if res.MatchesDeleted != 1 || res.ManualStatsDeleted != 1 || res.SuspensionsDeleted != 1 {
		t.Fatalf("result = %+v, want 1 match, 1 manual stat, 1 suspension", res)
	}

	for what, q := range map[string]string{
		"matches":       `SELECT count(*) FROM public.matches WHERE tournament_id = $1`,
		"goals":         `SELECT count(*) FROM public.match_goals g JOIN public.matches m ON m.id = g.match_id WHERE m.tournament_id = $1`,
		"player stats":  `SELECT count(*) FROM public.player_stats WHERE tournament_id = $1 OR match_id = '` + f.MatchID.String() + `'`,
		"suspensions":   `SELECT count(*) FROM public.player_suspensions WHERE tournament_id = $1`,
		"playoff slots": `SELECT count(*) FROM public.playoff_slots WHERE tournament_id = $1`,
		"standings with numbers": `SELECT count(*) FROM public.team_stats WHERE tournament_id = $1
			AND (matches_played + matches_won + goals_for + goals_against + points_adjustment + goals_for_adjustment <> 0
			     OR COALESCE(points, 0) <> 0 OR adjustment_reason IS NOT NULL)`,
	} {
		if n := count(q, f.TournamentID); n != 0 {
			t.Errorf("%s left after reset: %d", what, n)
		}
	}

	kept := map[string]int{
		"tournament":     count(`SELECT count(*) FROM public.tournaments WHERE id = $1`, f.TournamentID),
		"teams":          count(`SELECT count(*) FROM public.teams WHERE tournament_id = $1`, f.TournamentID),
		"players":        count(`SELECT count(*) FROM public.players WHERE id = $1`, f.HomePlayerID),
		"fines":          count(`SELECT count(*) FROM public.finance_transactions WHERE tournament_id = $1`, f.TournamentID),
		"sibling match":  count(`SELECT count(*) FROM public.matches WHERE id = $1 AND status = 'finished'`, siblingMatch),
		"sibling points": count(`SELECT count(*) FROM public.team_stats WHERE tournament_id = $1 AND points = 1`, sibling),
		"other league":   count(`SELECT count(*) FROM public.matches WHERE id = $1`, other.MatchID),
	}
	want := map[string]int{"tournament": 1, "teams": 2, "players": 1, "fines": 1, "sibling match": 1, "sibling points": 2, "other league": 1}
	for k, n := range kept {
		if n != want[k] {
			t.Errorf("%s: got %d, want %d", k, n, want[k])
		}
	}

	// Resetting again is harmless.
	if res, err := svc.ResetTournament(ctx, admin, f.TournamentID); err != nil || res.MatchesDeleted != 0 {
		t.Fatalf("second reset: %+v, %v", res, err)
	}
}
