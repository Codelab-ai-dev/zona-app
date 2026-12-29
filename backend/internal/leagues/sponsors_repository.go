package leagues

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/Codelab-ai-dev/zona-app/backend/internal/platform/database"
	"github.com/Codelab-ai-dev/zona-app/backend/internal/platform/httpx"
)

const sponsorColumns = `id, league_id, tournament_id, name, logo_url, link_url, description, tier,
	starts_on, ends_on, sort_order, is_active, created_at, updated_at`

// tierRank orders principal, oro, plata.
const sponsorOrder = `CASE tier WHEN 'principal' THEN 0 WHEN 'oro' THEN 1 ELSE 2 END, sort_order, created_at`

func scanSponsor(row pgx.Row) (Sponsor, error) {
	var s Sponsor
	err := row.Scan(&s.ID, &s.LeagueID, &s.TournamentID, &s.Name, &s.LogoURL, &s.LinkURL, &s.Description, &s.Tier,
		&s.StartsOn, &s.EndsOn, &s.SortOrder, &s.IsActive, &s.CreatedAt, &s.UpdatedAt)
	return s, err
}

func (r *PGRepository) querySponsors(ctx context.Context, q string, args ...any) ([]Sponsor, error) {
	rows, err := r.db.Query(ctx, q, args...)
	if err != nil {
		return nil, fmt.Errorf("query sponsors: %w", err)
	}
	defer rows.Close()
	out := []Sponsor{}
	for rows.Next() {
		s, err := scanSponsor(rows)
		if err != nil {
			return nil, fmt.Errorf("scan sponsor: %w", err)
		}
		out = append(out, s)
	}
	return out, rows.Err()
}

// ListSponsors returns every sponsor of the league, in display order.
func (r *PGRepository) ListSponsors(ctx context.Context, leagueID uuid.UUID) ([]Sponsor, error) {
	return r.querySponsors(ctx, `SELECT `+sponsorColumns+` FROM public.league_sponsors
		WHERE league_id = $1 ORDER BY `+sponsorOrder, leagueID)
}

// ListVisibleSponsors returns the active sponsors within their dates on
// today, league-wide or of tournamentID, at most limit.
func (r *PGRepository) ListVisibleSponsors(ctx context.Context, leagueID uuid.UUID, tournamentID *uuid.UUID, today httpx.Date, limit int) ([]Sponsor, error) {
	return r.querySponsors(ctx, `SELECT `+sponsorColumns+` FROM public.league_sponsors
		WHERE league_id = $1 AND is_active
		  AND (tournament_id IS NULL OR tournament_id = $2)
		  AND (starts_on IS NULL OR starts_on <= $3)
		  AND (ends_on IS NULL OR ends_on >= $3)
		ORDER BY `+sponsorOrder+` LIMIT $4`, leagueID, tournamentID, today, limit)
}

// GetSponsor fetches one sponsor.
func (r *PGRepository) GetSponsor(ctx context.Context, id uuid.UUID) (Sponsor, error) {
	s, err := scanSponsor(r.db.QueryRow(ctx, `SELECT `+sponsorColumns+` FROM public.league_sponsors WHERE id = $1`, id))
	if database.IsNoRows(err) {
		return Sponsor{}, httpx.ErrNotFound.Wrap(errors.New("sponsor not found"))
	}
	if err != nil {
		return Sponsor{}, fmt.Errorf("query sponsor: %w", err)
	}
	return s, nil
}

// beginner is satisfied by *pgxpool.Pool and pgx.Tx.
type beginner interface {
	Begin(ctx context.Context) (pgx.Tx, error)
}

// CreateSponsor locks the league row, counts its sponsors against the plan's
// limit and inserts, all in one transaction, so two concurrent requests
// cannot both take the last slot.
func (r *PGRepository) CreateSponsor(ctx context.Context, s *Sponsor, by uuid.UUID) error {
	db, ok := r.db.(beginner)
	if !ok {
		return errors.New("create sponsor: database handle cannot begin a transaction")
	}
	return pgx.BeginFunc(ctx, db, func(tx pgx.Tx) error {
		var mode string
		err := tx.QueryRow(ctx, `SELECT product_mode FROM public.leagues WHERE id = $1 FOR UPDATE`, s.LeagueID).Scan(&mode)
		if database.IsNoRows(err) {
			return httpx.ErrNotFound.Wrap(errors.New("league not found"))
		}
		if err != nil {
			return fmt.Errorf("lock league: %w", err)
		}
		var used int
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM public.league_sponsors WHERE league_id = $1`, s.LeagueID).Scan(&used); err != nil {
			return fmt.Errorf("count sponsors: %w", err)
		}
		if limit := sponsorLimit(mode); used >= limit {
			return errSponsorLimit(limit)
		}
		created, err := scanSponsor(tx.QueryRow(ctx, `
			INSERT INTO public.league_sponsors (league_id, tournament_id, name, logo_url, link_url, description, tier,
			                                    starts_on, ends_on, sort_order, is_active, created_by, updated_by)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $12)
			RETURNING `+sponsorColumns,
			s.LeagueID, s.TournamentID, s.Name, s.LogoURL, s.LinkURL, s.Description, s.Tier,
			s.StartsOn, s.EndsOn, s.SortOrder, s.IsActive, nullableUser(by)))
		if err != nil {
			return fmt.Errorf("insert sponsor: %w", err)
		}
		*s = created
		return nil
	})
}

// UpdateSponsor writes every editable field; league_id never changes.
func (r *PGRepository) UpdateSponsor(ctx context.Context, s *Sponsor, by uuid.UUID) error {
	updated, err := scanSponsor(r.db.QueryRow(ctx, `
		UPDATE public.league_sponsors
		SET tournament_id = $2, name = $3, logo_url = $4, link_url = $5, description = $6, tier = $7,
		    starts_on = $8, ends_on = $9, sort_order = $10, is_active = $11, updated_by = $12, updated_at = now()
		WHERE id = $1
		RETURNING `+sponsorColumns,
		s.ID, s.TournamentID, s.Name, s.LogoURL, s.LinkURL, s.Description, s.Tier,
		s.StartsOn, s.EndsOn, s.SortOrder, s.IsActive, nullableUser(by)))
	if database.IsNoRows(err) {
		return httpx.ErrNotFound.Wrap(errors.New("sponsor not found"))
	}
	if err != nil {
		return fmt.Errorf("update sponsor: %w", err)
	}
	*s = updated
	return nil
}

// DeleteSponsor removes a sponsor.
func (r *PGRepository) DeleteSponsor(ctx context.Context, id uuid.UUID) error {
	tag, err := r.db.Exec(ctx, `DELETE FROM public.league_sponsors WHERE id = $1`, id)
	if err != nil {
		return fmt.Errorf("delete sponsor: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return httpx.ErrNotFound.Wrap(errors.New("sponsor not found"))
	}
	return nil
}

func nullableUser(id uuid.UUID) *uuid.UUID {
	if id == uuid.Nil {
		return nil
	}
	return &id
}
