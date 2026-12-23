// Command seed loads a demo dataset for local development and matchday
// rehearsals: a super admin and two independent leagues, each with its own
// league admin and team owner, a tournament, teams, rosters and a round-robin
// that is half played and has a round scheduled for today (QR attendance).
//
// It refuses to run with APP_ENV=production, is idempotent per league (a
// league whose slug exists is left alone, so re-running adds only what is
// missing) and takes the shared demo password from SEED_PASSWORD so no
// credential lives in the repository.
//
// With -showcase it instead creates one public demo league for prospects,
// production included: /liga/demo with fictitious teams, rosters, results,
// standings and a round today. It creates no account (the league and its
// teams belong to the first active super admin), so it adds no credential.
// -refresh rebuilds it so its dates stay current; it only ever deletes the
// league whose slug and description are the showcase's.
//
// With the default filesystem storage (STORAGE_DIR, no S3 bucket) it also
// publishes the demo crests under crests/ as league and team logos, at the
// same paths and URLs (APP_URL/media/...) an upload through the API uses.
// With S3 the leagues are created without logos.
package main

import (
	"context"
	"embed"
	"errors"
	"flag"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Codelab-ai-dev/zona-app/backend/internal/platform/database"
	"github.com/Codelab-ai-dev/zona-app/backend/internal/session"
)

// leagueSpec describes one demo league.
type leagueSpec struct {
	slug, name, description, tournament string
	admin, owner                        account
	teams, colors                       []string
	// crest and teamCrests name PNGs in crests/ (one per team); empty
	// means no logo.
	crest      string
	teamCrests []string
	// startDaysAgo sets round 1; rounds are weekly, so a multiple of 7 puts
	// one round today.
	startDaysAgo int
}

var superAdmin = account{email: "superadmin@zonagol.local", name: "Super Admin", role: "super_admin"}

var leagues = []leagueSpec{
	{
		slug: "liga-demo", name: "Liga Demo Zona Gol", description: "Liga de demostración para desarrollo local",
		tournament:   "Apertura 2026",
		admin:        account{email: "liga@zonagol.local", name: "Admin de Liga", role: "league_admin"},
		owner:        account{email: "equipo@zonagol.local", name: "Dueño de Equipo", role: "team_owner"},
		teams:        []string{"Águilas FC", "Tigres del Norte", "Real Colonia", "Deportivo Juárez", "Atlético Centro", "Halcones United"},
		colors:       []string{"#1D4ED8", "#F59E0B", "#7C3AED", "#DC2626", "#059669", "#0F172A"},
		crest:        "liga.png",
		teamCrests:   []string{"aguilas.png", "tigres.png", "real.png", "juarez.png", "atletico.png", "halcones.png"},
		startDaysAgo: 21,
	},
	{
		// Second league for isolation rehearsals (issue #41).
		slug: "liga-ensayo-b", name: "Liga Ensayo B", description: "Segunda liga para ensayar el aislamiento entre ligas",
		tournament:   "Apertura 2027",
		admin:        account{email: "liga-b@zonagol.local", name: "Admin Liga B", role: "league_admin"},
		owner:        account{email: "equipo-b@zonagol.local", name: "Dueño Equipo B", role: "team_owner"},
		teams:        []string{"Pumas del Sur", "Lobos FC", "Cometas", "Unión Vecinal"},
		colors:       []string{"#B91C1C", "#334155", "#0EA5E9", "#65A30D"},
		startDaysAgo: 14,
	},
}

// showcase is the public demo league of -showcase. Its description marks it:
// -refresh deletes the league with this slug only when the description matches.
var showcase = leagueSpec{
	slug: "demo", name: "Liga Demo Zona Gol",
	description:  "Liga de demostración con datos ficticios.",
	tournament:   "Torneo Demo",
	teams:        leagues[0].teams,
	colors:       leagues[0].colors,
	crest:        leagues[0].crest,
	teamCrests:   leagues[0].teamCrests,
	startDaysAgo: 21,
}

func main() {
	if err := run(); err != nil {
		slog.Error("seed failed", "err", err)
		os.Exit(1)
	}
}

func run() error {
	showcaseMode := flag.Bool("showcase", false, "create the public demo league /liga/demo (allowed in production, creates no account)")
	refresh := flag.Bool("refresh", false, "with -showcase: rebuild the demo league so its dates are current")
	flag.Parse()
	if *refresh && !*showcaseMode {
		return errors.New("-refresh only applies with -showcase")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	if *showcaseMode {
		return runShowcase(ctx, *refresh)
	}

	if os.Getenv("APP_ENV") == "production" {
		return errors.New("refusing to seed demo data in production (the public demo league is -showcase)")
	}
	password := os.Getenv("SEED_PASSWORD")
	if len(password) < session.MinPasswordLength || len(password) > 72 {
		return errors.New("SEED_PASSWORD must be 10-72 characters")
	}
	pool, err := connect(ctx)
	if err != nil {
		return err
	}
	defer pool.Close()

	crests := newCrestPublisher()
	hash, err := session.HashPassword(password)
	if err != nil {
		return err
	}
	return pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if err := ensureAccount(ctx, tx, &superAdmin, hash); err != nil {
			return err
		}
		for _, spec := range leagues {
			var exists bool
			if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM public.leagues WHERE slug = $1)`, spec.slug).Scan(&exists); err != nil {
				return err
			}
			if exists {
				slog.Info("demo league already present; skipping", "slug", spec.slug)
				continue
			}
			if err := seedAccountsLeague(ctx, tx, spec, hash, crests); err != nil {
				return fmt.Errorf("league %s: %w", spec.slug, err)
			}
			slog.Info("demo league created", "slug", spec.slug, "admin", spec.admin.email, "owner", spec.owner.email)
		}
		return nil
	})
}

// connect opens the pool and applies pending migrations, as the API does.
func connect(ctx context.Context) (*pgxpool.Pool, error) {
	pool, err := database.Connect(ctx, os.Getenv("DATABASE_URL"))
	if err != nil {
		return nil, err
	}
	if err := database.Migrate(ctx, pool); err != nil {
		pool.Close()
		return nil, err
	}
	return pool, nil
}

// runShowcase creates the public demo league, or with refresh rebuilds it.
func runShowcase(ctx context.Context, refresh bool) error {
	pool, err := connect(ctx)
	if err != nil {
		return err
	}
	defer pool.Close()
	crests := newCrestPublisher()

	var oldLeague uuid.UUID
	var oldTeams []uuid.UUID
	err = pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		var ownerID uuid.UUID
		err := tx.QueryRow(ctx, `SELECT id FROM public.users WHERE role = 'super_admin' AND is_active
			ORDER BY created_at LIMIT 1`).Scan(&ownerID)
		if database.IsNoRows(err) {
			return errors.New("no active super admin: create one with /createadmin first")
		} else if err != nil {
			return err
		}

		var id uuid.UUID
		var description string
		err = tx.QueryRow(ctx, `SELECT id, COALESCE(description, '') FROM public.leagues WHERE slug = $1`, showcase.slug).
			Scan(&id, &description)
		switch {
		case database.IsNoRows(err):
		case err != nil:
			return err
		case description != showcase.description:
			return fmt.Errorf("slug %q belongs to a league that is not the showcase; left untouched", showcase.slug)
		case !refresh:
			slog.Info("showcase league already present; -refresh rebuilds it", "slug", showcase.slug)
			return nil
		default:
			rows, err := tx.Query(ctx, `SELECT id FROM public.teams WHERE league_id = $1`, id)
			if err != nil {
				return err
			}
			if oldTeams, err = pgx.CollectRows(rows, pgx.RowTo[uuid.UUID]); err != nil {
				return err
			}
			// Tournaments, teams, players, matches and stats cascade.
			if _, err := tx.Exec(ctx, `DELETE FROM public.leagues WHERE id = $1`, id); err != nil {
				return fmt.Errorf("delete old showcase: %w", err)
			}
			oldLeague = id
		}

		if _, _, err := seedLeague(ctx, tx, showcase, ownerID, ownerID, crests); err != nil {
			return fmt.Errorf("showcase: %w", err)
		}
		slog.Info("showcase league created", "slug", showcase.slug, "path", "/liga/"+showcase.slug)
		return nil
	})
	if err != nil || oldLeague == uuid.Nil {
		return err
	}
	// The old crests are no longer referenced once the delete committed.
	if err := crests.remove("league", oldLeague); err != nil {
		slog.Warn("old showcase crests left on disk", "err", err)
	}
	for _, t := range oldTeams {
		if err := crests.remove("team", t); err != nil {
			slog.Warn("old showcase crests left on disk", "err", err)
		}
	}
	return nil
}

type account struct {
	email, name, role string
	id                uuid.UUID
}

// ensureAccount creates the account, or reuses it (keeping its password) when
// the email already exists.
func ensureAccount(ctx context.Context, tx pgx.Tx, a *account, passwordHash string) error {
	err := tx.QueryRow(ctx, `SELECT id FROM auth.users WHERE email = $1`, a.email).Scan(&a.id)
	if err == nil {
		return nil
	}
	if !database.IsNoRows(err) {
		return fmt.Errorf("account %s: %w", a.email, err)
	}
	if err := tx.QueryRow(ctx, `
		INSERT INTO auth.users (email, encrypted_password, email_confirmed_at, aud, role)
		VALUES ($1, $2, now(), 'authenticated', 'authenticated') RETURNING id`,
		a.email, passwordHash).Scan(&a.id); err != nil {
		return fmt.Errorf("account %s: %w", a.email, err)
	}
	// The handle_new_user trigger created the profile with role 'public'.
	if _, err := tx.Exec(ctx, `UPDATE public.users SET role = $2, name = $3 WHERE id = $1`, a.id, a.role, a.name); err != nil {
		return fmt.Errorf("account %s: %w", a.email, err)
	}
	return nil
}

var positions = []string{"Portero", "Defensa", "Defensa", "Defensa", "Medio", "Medio", "Delantero", "Delantero"}

var firstNames = []string{"Luis", "Carlos", "Jorge", "Miguel", "Andrés", "Diego", "Raúl", "Iván"}

// seedAccountsLeague creates the league's admin and team owner accounts, the
// league, and scopes both accounts to it (the owner to the first team).
func seedAccountsLeague(ctx context.Context, tx pgx.Tx, spec leagueSpec, passwordHash string, crests *crestPublisher) error {
	leagueAdmin, owner := spec.admin, spec.owner
	for _, a := range []*account{&leagueAdmin, &owner} {
		if err := ensureAccount(ctx, tx, a, passwordHash); err != nil {
			return err
		}
	}
	leagueID, firstTeam, err := seedLeague(ctx, tx, spec, leagueAdmin.id, owner.id, crests)
	if err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE public.users SET league_id = $2 WHERE id = ANY($1)`, []uuid.UUID{leagueAdmin.id, owner.id}, leagueID); err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `UPDATE public.users SET team_id = $2 WHERE id = $1`, owner.id, firstTeam)
	return err
}

// seedLeague creates the league, its tournament, teams, rosters and matches.
// ownerID manages the first team and adminID the league and the other teams.
// It returns the league and first team IDs.
func seedLeague(ctx context.Context, tx pgx.Tx, spec leagueSpec, adminID, ownerID uuid.UUID, crests *crestPublisher) (uuid.UUID, uuid.UUID, error) {
	exec := func(q string, args ...any) error {
		if _, err := tx.Exec(ctx, q, args...); err != nil {
			return fmt.Errorf("%.60s…: %w", q, err)
		}
		return nil
	}

	leagueID, tournamentID := uuid.New(), uuid.New()
	// Full plan with finance enabled, so every tab of the panel is visible.
	if err := exec(`INSERT INTO public.leagues (id, name, slug, description, admin_id, product_mode, features)
		VALUES ($1, $2, $3, $4, $5, 'full',
		        '{"ai_agent": true, "qr_codes": true, "mobile_app": true, "statistics": true, "manual_entry": true,
		          "public_portal": true, "realtime_updates": true, "facial_recognition": true,
		          "finance": true, "finance_auto_fines": true, "finance_payments": true}'::jsonb)`,
		leagueID, spec.name, spec.slug, spec.description, adminID); err != nil {
		return uuid.Nil, uuid.Nil, err
	}
	if err := setLogo(ctx, tx, crests, "league", leagueID, spec.crest); err != nil {
		return uuid.Nil, uuid.Nil, err
	}
	start := time.Now().AddDate(0, 0, -spec.startDaysAgo)
	if err := exec(`INSERT INTO public.tournaments (id, name, league_id, start_date, end_date, is_active, max_players)
		VALUES ($1, $2, $3, $4, $5, true, 20)`, tournamentID, spec.tournament, leagueID, start, start.AddDate(0, 3, 0)); err != nil {
		return uuid.Nil, uuid.Nil, err
	}

	teamIDs := make([]uuid.UUID, len(spec.teams))
	for i, name := range spec.teams {
		teamIDs[i] = uuid.New()
		// The owner manages the first team; the rest belong to the league admin.
		teamOwner := adminID
		if i == 0 {
			teamOwner = ownerID
		}
		if err := exec(`INSERT INTO public.teams (id, name, slug, league_id, tournament_id, owner_id, home_primary_color)
			VALUES ($1, $2, $3, $4, $5, $6, $7)`,
			teamIDs[i], name, fmt.Sprintf("equipo-%d", i+1), leagueID, tournamentID, teamOwner, spec.colors[i]); err != nil {
			return uuid.Nil, uuid.Nil, err
		}
		if i < len(spec.teamCrests) {
			if err := setLogo(ctx, tx, crests, "team", teamIDs[i], spec.teamCrests[i]); err != nil {
				return uuid.Nil, uuid.Nil, err
			}
		}
		for j, pos := range positions {
			birth := time.Date(1995+(i+j)%10, time.Month(1+j), 10+i, 0, 0, 0, 0, time.UTC)
			if err := exec(`INSERT INTO public.players (team_id, name, position, jersey_number, birth_date) VALUES ($1, $2, $3, $4, $5)`,
				teamIDs[i], fmt.Sprintf("%s %s", firstNames[j], lastName(i, j)), pos, j+1, birth); err != nil {
				return uuid.Nil, uuid.Nil, err
			}
		}
	}

	return leagueID, teamIDs[0], seedMatches(ctx, tx, tournamentID, teamIDs, start)
}

var lastNames = []string{"García", "Hernández", "López", "Martínez", "Pérez", "Sánchez", "Ramírez", "Torres", "Flores", "Rivera", "Gómez", "Díaz"}

func lastName(team, player int) string { return lastNames[(team*3+player)%len(lastNames)] }

// seedMatches creates a circle-method round robin (n-1 rounds for n teams),
// one round per week. Past rounds are finished with deterministic scores and
// goal stats; future rounds are scheduled.
func seedMatches(ctx context.Context, tx pgx.Tx, tournamentID uuid.UUID, teams []uuid.UUID, start time.Time) error {
	n := len(teams)
	order := append([]uuid.UUID(nil), teams...)
	// Match dates are the local calendar day at 00:00 UTC (what the scanner's
	// today-matches lookup compares against), so "played" means before today.
	now := time.Now()
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	for round := 1; round < n; round++ {
		date := time.Date(start.Year(), start.Month(), start.Day(), 0, 0, 0, 0, time.UTC).AddDate(0, 0, 7*(round-1))
		finished := date.Before(today)
		for k := range n / 2 {
			home, away := order[k], order[n-1-k]
			if round%2 == 0 {
				home, away = away, home
			}
			var matchID uuid.UUID
			if err := tx.QueryRow(ctx, `
				INSERT INTO public.matches (tournament_id, home_team_id, away_team_id, match_date, match_time,
				                            field_number, round, status, is_published)
				VALUES ($1, $2, $3, $4, $5, $6, $7, 'scheduled', true) RETURNING id`,
				tournamentID, home, away, date, fmt.Sprintf("%02d:00", 16+k*2), k+1, round).Scan(&matchID); err != nil {
				return fmt.Errorf("match round %d: %w", round, err)
			}
			if finished {
				// Finish it with an UPDATE, like the API does, so the
				// team_stats trigger computes the standings.
				hs, as := (round+k*2)%4, (round*3+k)%3
				if _, err := tx.Exec(ctx, `UPDATE public.matches SET status = 'finished', home_score = $2, away_score = $3 WHERE id = $1`,
					matchID, hs, as); err != nil {
					return fmt.Errorf("finish match: %w", err)
				}
				if err := scoreGoals(ctx, tx, matchID, home, hs); err != nil {
					return err
				}
				if err := scoreGoals(ctx, tx, matchID, away, as); err != nil {
					return err
				}
			}
		}
		// Rotate every team but the first.
		order = append([]uuid.UUID{order[0], order[n-1]}, order[1:n-1]...)
	}
	return nil
}

// scoreGoals credits the team's goals to its strikers (jerseys 7 and 8).
func scoreGoals(ctx context.Context, tx pgx.Tx, matchID, teamID uuid.UUID, goals int) error {
	for g := range goals {
		jersey := 7 + g%2
		if _, err := tx.Exec(ctx, `
			INSERT INTO public.player_stats (player_id, match_id, goals, minutes_played)
			SELECT id, $1, 1, 90 FROM public.players WHERE team_id = $2 AND jersey_number = $3
			ON CONFLICT (player_id, match_id) DO UPDATE SET goals = player_stats.goals + 1`,
			matchID, teamID, jersey); err != nil {
			return fmt.Errorf("goals: %w", err)
		}
	}
	return nil
}

//go:embed crests/*.png
var crestFiles embed.FS

// crestPublisher copies demo crests into the public storage volume. It is a
// no-op (dir == "") unless the API stores files on local disk.
type crestPublisher struct {
	dir     string // STORAGE_DIR/public
	baseURL string // APP_URL/media
}

func newCrestPublisher() *crestPublisher {
	dir := os.Getenv("STORAGE_DIR")
	s3 := os.Getenv("S3_BUCKET") != "" && os.Getenv("S3_ACCESS_KEY_ID") != "" && os.Getenv("S3_SECRET_ACCESS_KEY") != ""
	if dir == "" || s3 {
		slog.Info("demo crests skipped: storage is not the local filesystem")
		return &crestPublisher{}
	}
	appURL := strings.TrimRight(os.Getenv("APP_URL"), "/")
	if appURL == "" {
		appURL = "http://localhost:5173" // the API's default
	}
	return &crestPublisher{dir: filepath.Join(dir, "public"), baseURL: appURL + "/media"}
}

// publish writes the crest as scope/scopeID/<uuid>.png (the key format the
// storage service generates) and returns its public URL, or "" when crests
// are disabled.
func (p *crestPublisher) publish(scope string, scopeID uuid.UUID, file string) (string, error) {
	if p.dir == "" || file == "" {
		return "", nil
	}
	data, err := crestFiles.ReadFile("crests/" + file)
	if err != nil {
		return "", fmt.Errorf("crest %s: %w", file, err)
	}
	key := fmt.Sprintf("%s/%s/%s.png", scope, scopeID, uuid.New())
	path := filepath.Join(p.dir, filepath.FromSlash(key))
	if err := os.MkdirAll(filepath.Dir(path), 0o750); err != nil {
		return "", fmt.Errorf("crest %s: %w", file, err)
	}
	if err := os.WriteFile(path, data, 0o640); err != nil {
		return "", fmt.Errorf("crest %s: %w", file, err)
	}
	return p.baseURL + "/" + key, nil
}

// remove deletes the crests published for scope/id (no-op without local storage).
func (p *crestPublisher) remove(scope string, id uuid.UUID) error {
	if p.dir == "" {
		return nil
	}
	return os.RemoveAll(filepath.Join(p.dir, scope, id.String()))
}

// setLogo publishes the crest and stores its URL as the league or team logo.
func setLogo(ctx context.Context, tx pgx.Tx, crests *crestPublisher, scope string, id uuid.UUID, file string) error {
	url, err := crests.publish(scope, id, file)
	if err != nil || url == "" {
		return err
	}
	table := map[string]string{"league": "public.leagues", "team": "public.teams"}[scope]
	if _, err := tx.Exec(ctx, "UPDATE "+table+" SET logo = $2 WHERE id = $1", id, url); err != nil {
		return fmt.Errorf("%s logo: %w", scope, err)
	}
	return nil
}
