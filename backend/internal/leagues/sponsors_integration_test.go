//go:build integration

package leagues

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/Codelab-ai-dev/zona-app/backend/internal/platform/httpx"
	"github.com/Codelab-ai-dev/zona-app/backend/internal/platform/testdb"
)

func sponsorDate(s string) *httpx.Date {
	d, _ := time.Parse(time.DateOnly, s)
	return &httpx.Date{Time: d}
}

func isLimit(err error) bool {
	var he *httpx.Error
	return errors.As(err, &he) && he.Code == "sponsor_limit_reached"
}

func setMode(t *testing.T, repo *PGRepository, leagueID uuid.UUID, mode string) {
	t.Helper()
	if _, err := repo.db.Exec(context.Background(), `UPDATE public.leagues SET product_mode = $2 WHERE id = $1`, leagueID, mode); err != nil {
		t.Fatal(err)
	}
}

func TestSponsorPlanLimit_Integration(t *testing.T) {
	pool := testdb.Pool(t)
	f := testdb.Seed(t, pool)
	repo := NewPGRepository(pool)
	ctx := context.Background()

	setMode(t, repo, f.LeagueID, "full")
	for i := range 5 {
		if err := repo.CreateSponsor(ctx, &Sponsor{LeagueID: f.LeagueID, Name: "P", Tier: SponsorTierOro, SortOrder: i, IsActive: true}, f.LeagueAdminID); err != nil {
			t.Fatalf("sponsor %d: %v", i+1, err)
		}
	}
	if err := repo.CreateSponsor(ctx, &Sponsor{LeagueID: f.LeagueID, Name: "Sexto", Tier: SponsorTierOro, IsActive: true}, f.LeagueAdminID); !isLimit(err) {
		t.Fatalf("6th sponsor on full: err = %v, want sponsor_limit_reached", err)
	}

	// After moving to web_only the public list shows only the first 3.
	setMode(t, repo, f.LeagueID, "web_only")
	visible, err := repo.ListVisibleSponsors(ctx, f.LeagueID, nil, sponsorToday(time.Now()), sponsorLimit("web_only"))
	if err != nil || len(visible) != 3 {
		t.Fatalf("visible after downgrade = %d, %v; want 3", len(visible), err)
	}
}

// Ten concurrent creates on a web_only league: exactly 3 succeed.
func TestSponsorPlanLimit_Concurrent_Integration(t *testing.T) {
	pool := testdb.Pool(t)
	f := testdb.Seed(t, pool)
	repo := NewPGRepository(pool)
	ctx := context.Background()
	setMode(t, repo, f.LeagueID, "web_only")

	var wg sync.WaitGroup
	var mu sync.Mutex
	ok, limited := 0, 0
	for range 10 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			err := repo.CreateSponsor(ctx, &Sponsor{LeagueID: f.LeagueID, Name: "C", Tier: SponsorTierPlata, IsActive: true}, f.LeagueAdminID)
			mu.Lock()
			defer mu.Unlock()
			switch {
			case err == nil:
				ok++
			case isLimit(err):
				limited++
			default:
				t.Errorf("unexpected error: %v", err)
			}
		}()
	}
	wg.Wait()
	if ok != 3 || limited != 7 {
		t.Fatalf("created %d, limited %d; want 3 and 7", ok, limited)
	}
}

func TestSponsorVisibility_Integration(t *testing.T) {
	pool := testdb.Pool(t)
	f := testdb.Seed(t, pool)
	repo := NewPGRepository(pool)
	ctx := context.Background()
	setMode(t, repo, f.LeagueID, "full")

	otherTournament := uuid.New()
	if _, err := pool.Exec(ctx, `INSERT INTO public.tournaments (id, name, league_id, start_date, end_date) VALUES ($1, 'Otro', $2, now(), now() + interval '30 days')`,
		otherTournament, f.LeagueID); err != nil {
		t.Fatal(err)
	}
	today := sponsorToday(time.Now())
	yesterday := httpx.Date{Time: today.AddDate(0, 0, -1)}
	tomorrow := httpx.Date{Time: today.AddDate(0, 0, 1)}
	mk := func(name, tier string, active bool, tournament *uuid.UUID, starts, ends *httpx.Date) {
		t.Helper()
		if err := repo.CreateSponsor(ctx, &Sponsor{LeagueID: f.LeagueID, Name: name, Tier: tier, IsActive: active,
			TournamentID: tournament, StartsOn: starts, EndsOn: ends}, f.LeagueAdminID); err != nil {
			t.Fatalf("%s: %v", name, err)
		}
	}
	mk("Plata liga", SponsorTierPlata, true, nil, nil, nil)
	mk("Principal hoy", SponsorTierPrincipal, true, &f.TournamentID, &today, &today)
	mk("Pausado", SponsorTierOro, false, nil, nil, nil)
	mk("Vencido", SponsorTierOro, true, nil, nil, &yesterday)
	mk("Futuro", SponsorTierOro, true, &otherTournament, &tomorrow, nil)

	names := func(tournament *uuid.UUID) []string {
		rows, err := repo.ListVisibleSponsors(ctx, f.LeagueID, tournament, today, 5)
		if err != nil {
			t.Fatal(err)
		}
		out := make([]string, len(rows))
		for i, r := range rows {
			out[i] = r.Name
		}
		return out
	}
	if got := names(nil); len(got) != 1 || got[0] != "Plata liga" {
		t.Errorf("league page = %v, want [Plata liga]", got)
	}
	// Tournament page: its own sponsor first (principal), then league-wide.
	if got := names(&f.TournamentID); len(got) != 2 || got[0] != "Principal hoy" || got[1] != "Plata liga" {
		t.Errorf("tournament page = %v, want [Principal hoy Plata liga]", got)
	}

	all, err := repo.ListSponsors(ctx, f.LeagueID)
	if err != nil || len(all) != 5 {
		t.Fatalf("admin list = %d, %v; want 5", len(all), err)
	}

	// Update keeps the league and clears optional fields.
	sp := all[0]
	sp.Name, sp.LogoURL, sp.TournamentID = "Renombrado", nil, nil
	if err := repo.UpdateSponsor(ctx, &sp, f.LeagueAdminID); err != nil || sp.Name != "Renombrado" || sp.LeagueID != f.LeagueID {
		t.Fatalf("update = %+v, %v", sp, err)
	}
	if err := repo.DeleteSponsor(ctx, sp.ID); err != nil {
		t.Fatal(err)
	}
	if _, err := repo.GetSponsor(ctx, sp.ID); !errors.Is(err, httpx.ErrNotFound) {
		t.Fatalf("deleted sponsor: err = %v, want not found", err)
	}

	// The database rejects an end before the start.
	if err := repo.CreateSponsor(ctx, &Sponsor{LeagueID: f.LeagueID, Name: "X", Tier: SponsorTierOro, IsActive: true,
		StartsOn: sponsorDate("2027-02-01"), EndsOn: sponsorDate("2027-01-01")}, f.LeagueAdminID); err == nil {
		t.Fatal("ends_on before starts_on accepted")
	}

	// Deleting the tournament removes its sponsors; deleting the league removes the rest.
	if _, err := pool.Exec(ctx, `DELETE FROM public.tournaments WHERE id = $1`, otherTournament); err != nil {
		t.Fatal(err)
	}
	var left int
	_ = pool.QueryRow(ctx, `SELECT count(*) FROM public.league_sponsors WHERE name = 'Futuro' AND league_id = $1`, f.LeagueID).Scan(&left)
	if left != 0 {
		t.Fatalf("tournament sponsor survived its tournament")
	}
	if _, err := pool.Exec(ctx, `DELETE FROM public.leagues WHERE id = $1`, f.LeagueID); err != nil {
		t.Fatal(err)
	}
	_ = pool.QueryRow(ctx, `SELECT count(*) FROM public.league_sponsors WHERE league_id = $1`, f.LeagueID).Scan(&left)
	if left != 0 {
		t.Fatalf("%d sponsors survived their league", left)
	}
}
