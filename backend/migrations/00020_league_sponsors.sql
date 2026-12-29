-- +goose Up
-- League sponsors: the league admin lists the businesses that sponsor the
-- league (or one tournament) and the public portal shows the active ones.
-- The plan limit (5 on full, 3 on web_only) is enforced by the API inside a
-- transaction that locks the league row; tournament_id must belong to
-- league_id, which the API also checks.
CREATE TABLE IF NOT EXISTS public.league_sponsors (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    league_id     uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
    tournament_id uuid REFERENCES public.tournaments(id) ON DELETE CASCADE,
    name          text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
    logo_url      text CHECK (logo_url IS NULL OR char_length(logo_url) <= 500),
    link_url      text CHECK (link_url IS NULL OR char_length(link_url) <= 500),
    description   text CHECK (description IS NULL OR char_length(description) <= 160),
    tier          text NOT NULL DEFAULT 'oro' CHECK (tier IN ('principal', 'oro', 'plata')),
    starts_on     date,
    ends_on       date,
    sort_order    integer NOT NULL DEFAULT 0 CHECK (sort_order BETWEEN 0 AND 999),
    is_active     boolean NOT NULL DEFAULT true,
    created_by    uuid,
    updated_by    uuid,
    created_at    timestamptz NOT NULL DEFAULT now(),
    updated_at    timestamptz NOT NULL DEFAULT now(),
    CHECK (starts_on IS NULL OR ends_on IS NULL OR ends_on >= starts_on)
);
CREATE INDEX IF NOT EXISTS idx_league_sponsors_league ON public.league_sponsors (league_id, sort_order);

-- +goose Down
DROP TABLE IF EXISTS public.league_sponsors;
