//go:build integration

package main

import (
	"context"
	"os"
	"strings"
	"testing"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Codelab-ai-dev/zona-app/backend/internal/platform/testdb"
)

func showcaseState(t *testing.T, pool *pgxpool.Pool) (id uuid.UUID, teams, accounts int) {
	t.Helper()
	ctx := context.Background()
	if err := pool.QueryRow(ctx, `SELECT id FROM public.leagues WHERE slug = $1`, showcase.slug).Scan(&id); err != nil {
		t.Fatalf("showcase league: %v", err)
	}
	if err := pool.QueryRow(ctx, `SELECT count(*) FROM public.teams WHERE league_id = $1`, id).Scan(&teams); err != nil {
		t.Fatal(err)
	}
	// Accounts tied to the showcase (league members and team owners) other
	// than its admin, which the test checks is the existing super admin. Counting
	// every auth.users row instead breaks when other packages create users in
	// the shared test database at the same time (go test runs packages in
	// parallel).
	if err := pool.QueryRow(ctx, `
		SELECT count(*) FROM public.users u
		WHERE (u.league_id = $1 OR u.id IN (SELECT owner_id FROM public.teams WHERE league_id = $1))
		  AND u.id <> (SELECT admin_id FROM public.leagues WHERE id = $1)`, id).Scan(&accounts); err != nil {
		t.Fatal(err)
	}
	return id, teams, accounts
}

// -showcase runs in production, creates no account, is idempotent, -refresh
// rebuilds it, and it never deletes a league that is not the showcase.
func TestShowcase_Integration(t *testing.T) {
	pool := testdb.Pool(t)
	testdb.Seed(t, pool)
	ctx := context.Background()
	t.Setenv("DATABASE_URL", os.Getenv("TEST_DATABASE_URL"))
	t.Setenv("APP_ENV", "production")
	t.Setenv("STORAGE_DIR", "") // no crests: nothing written to disk

	// The fixture has no super admin: add one (the trigger creates public.users).
	sa := uuid.New()
	if _, err := pool.Exec(ctx, `INSERT INTO auth.users (id, email) VALUES ($1, $2)`, sa, sa.String()+"@test.local"); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `UPDATE public.users SET role = 'super_admin' WHERE id = $1`, sa); err != nil {
		t.Fatal(err)
	}
	var admin uuid.UUID
	if err := pool.QueryRow(ctx, `SELECT id FROM public.users WHERE role = 'super_admin' AND is_active ORDER BY created_at LIMIT 1`).Scan(&admin); err != nil {
		t.Fatal(err)
	}
	if _, err := pool.Exec(ctx, `DELETE FROM public.leagues WHERE slug = $1`, showcase.slug); err != nil {
		t.Fatal(err)
	}
	const before = 0 // the showcase creates no account (see showcaseState)

	if err := runShowcase(ctx, false); err != nil {
		t.Fatalf("create: %v", err)
	}
	first, teams, accounts := showcaseState(t, pool)
	if teams != len(showcase.teams) || accounts != before {
		t.Fatalf("teams = %d (want %d), new accounts = %d (want 0)", teams, len(showcase.teams), accounts-before)
	}
	var owner uuid.UUID
	if err := pool.QueryRow(ctx, `SELECT admin_id FROM public.leagues WHERE id = $1`, first).Scan(&owner); err != nil || owner != admin {
		t.Fatalf("admin_id = %v (%v), want the super admin %v", owner, err, admin)
	}

	if err := runShowcase(ctx, false); err != nil {
		t.Fatalf("second run: %v", err)
	}
	if again, _, _ := showcaseState(t, pool); again != first {
		t.Fatalf("second run without -refresh replaced the league")
	}

	if err := runShowcase(ctx, true); err != nil {
		t.Fatalf("refresh: %v", err)
	}
	rebuilt, teams, accounts := showcaseState(t, pool)
	if rebuilt == first || teams != len(showcase.teams) || accounts != before {
		t.Fatalf("refresh: same id %v, teams %d, new accounts %d", rebuilt == first, teams, accounts-before)
	}

	// A league that took the slug but is not the showcase is never deleted.
	if _, err := pool.Exec(ctx, `UPDATE public.leagues SET description = 'Liga real' WHERE id = $1`, rebuilt); err != nil {
		t.Fatal(err)
	}
	err := runShowcase(ctx, true)
	if err == nil || !strings.Contains(err.Error(), "not the showcase") {
		t.Fatalf("refresh over a real league: err = %v", err)
	}
	if kept, _, _ := showcaseState(t, pool); kept != rebuilt {
		t.Fatalf("a non-showcase league was replaced")
	}
	if _, err := pool.Exec(ctx, `DELETE FROM public.leagues WHERE id = $1`, rebuilt); err != nil {
		t.Fatal(err)
	}
}
