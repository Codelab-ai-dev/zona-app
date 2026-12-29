package leagues

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/url"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/Codelab-ai-dev/zona-app/backend/internal/auth"
	"github.com/Codelab-ai-dev/zona-app/backend/internal/platform/httpx"
)

// Sponsor tiers, from most to least prominent.
const (
	SponsorTierPrincipal = "principal"
	SponsorTierOro       = "oro"
	SponsorTierPlata     = "plata"
)

// sponsorLimit is how many sponsors a league's plan allows.
func sponsorLimit(productMode string) int {
	if productMode == "web_only" {
		return 3
	}
	return 5
}

// mexicoCity is America/Mexico_City, fixed at UTC-6 (no daylight saving
// since 2022), so a sponsor's starts_on/ends_on follow the leagues' calendar
// without shipping tzdata in the distroless image.
var mexicoCity = time.FixedZone("CST", -6*60*60)

// sponsorToday is the current calendar day in Mexico City.
func sponsorToday(now time.Time) httpx.Date {
	y, m, d := now.In(mexicoCity).Date()
	return httpx.Date{Time: time.Date(y, m, d, 0, 0, 0, 0, time.UTC)}
}

// Sponsor is a league sponsor as its league admin manages it.
type Sponsor struct {
	ID           uuid.UUID   `json:"id"`
	LeagueID     uuid.UUID   `json:"league_id"`
	TournamentID *uuid.UUID  `json:"tournament_id"`
	Name         string      `json:"name"`
	LogoURL      *string     `json:"logo_url"`
	LinkURL      *string     `json:"link_url"`
	Description  *string     `json:"description"`
	Tier         string      `json:"tier"`
	StartsOn     *httpx.Date `json:"starts_on"`
	EndsOn       *httpx.Date `json:"ends_on"`
	SortOrder    int         `json:"sort_order"`
	IsActive     bool        `json:"is_active"`
	CreatedAt    time.Time   `json:"created_at"`
	UpdatedAt    time.Time   `json:"updated_at"`
}

// PublicSponsor is what the public portal receives: no dates, state or audit.
type PublicSponsor struct {
	ID           uuid.UUID  `json:"id"`
	TournamentID *uuid.UUID `json:"tournament_id"`
	Name         string     `json:"name"`
	LogoURL      *string    `json:"logo_url"`
	LinkURL      *string    `json:"link_url"`
	Description  *string    `json:"description"`
	Tier         string     `json:"tier"`
}

// SponsorList is the admin listing with the plan's limit.
type SponsorList struct {
	Data  []Sponsor `json:"data"`
	Limit int       `json:"limit"`
	Used  int       `json:"used"`
}

// SponsorInput creates or replaces a sponsor (PUT semantics: every field is
// written; empty strings and null clear the optional ones).
type SponsorInput struct {
	Name         string      `json:"name"`
	LogoURL      string      `json:"logo_url"`
	LinkURL      string      `json:"link_url"`
	Description  string      `json:"description"`
	Tier         string      `json:"tier"`
	TournamentID *uuid.UUID  `json:"tournament_id"`
	StartsOn     *httpx.Date `json:"starts_on"`
	EndsOn       *httpx.Date `json:"ends_on"`
	SortOrder    int         `json:"sort_order"`
	IsActive     *bool       `json:"is_active"`
}

// SponsorRepository stores league sponsors. PGRepository implements it; the
// service finds it on its repository, so wiring stays unchanged.
type SponsorRepository interface {
	ListSponsors(ctx context.Context, leagueID uuid.UUID) ([]Sponsor, error)
	ListVisibleSponsors(ctx context.Context, leagueID uuid.UUID, tournamentID *uuid.UUID, today httpx.Date, limit int) ([]Sponsor, error)
	GetSponsor(ctx context.Context, id uuid.UUID) (Sponsor, error)
	// CreateSponsor inserts the sponsor unless the league already has its
	// plan's limit, checked while holding a lock on the league row.
	CreateSponsor(ctx context.Context, s *Sponsor, by uuid.UUID) error
	UpdateSponsor(ctx context.Context, s *Sponsor, by uuid.UUID) error
	DeleteSponsor(ctx context.Context, id uuid.UUID) error
}

// errSponsorLimit reports that the plan's limit is reached.
func errSponsorLimit(limit int) *httpx.Error {
	return &httpx.Error{
		Status:  http.StatusConflict,
		Code:    "sponsor_limit_reached",
		Message: fmt.Sprintf("Tu plan permite hasta %d patrocinadores", limit),
	}
}

var errSponsorsUnavailable = httpx.ErrInternal.Wrap(errors.New("sponsor repository not configured"))

// normalize trims the input and fills defaults.
func (in *SponsorInput) normalize() {
	in.Name = strings.TrimSpace(in.Name)
	in.LogoURL = strings.TrimSpace(in.LogoURL)
	in.LinkURL = strings.TrimSpace(in.LinkURL)
	in.Description = strings.TrimSpace(in.Description)
	in.Tier = strings.TrimSpace(in.Tier)
	if in.Tier == "" {
		in.Tier = SponsorTierOro
	}
	if in.TournamentID != nil && *in.TournamentID == uuid.Nil {
		in.TournamentID = nil
	}
}

// validate returns field errors in Spanish, as the forms show them.
func (in *SponsorInput) validate() error {
	fields := map[string]string{}
	if n := utf8.RuneCountInString(in.Name); n < 1 || n > 80 {
		fields["name"] = "El nombre debe tener entre 1 y 80 caracteres"
	}
	if in.LogoURL != "" && !validURL(in.LogoURL, true) {
		fields["logo_url"] = "Sube el logo de nuevo"
	}
	if in.LinkURL != "" && !validURL(in.LinkURL, false) {
		fields["link_url"] = "Usa un enlace que empiece con https://"
	}
	if utf8.RuneCountInString(in.Description) > 160 {
		fields["description"] = "La descripción no puede pasar de 160 caracteres"
	}
	switch in.Tier {
	case SponsorTierPrincipal, SponsorTierOro, SponsorTierPlata:
	default:
		fields["tier"] = "Elige Principal, Oro o Plata"
	}
	if in.StartsOn != nil && in.EndsOn != nil && in.EndsOn.Before(in.StartsOn.Time) {
		fields["ends_on"] = "La fecha de fin no puede ser anterior a la de inicio"
	}
	if in.SortOrder < 0 || in.SortOrder > 999 {
		fields["sort_order"] = "El orden debe estar entre 0 y 999"
	}
	if len(fields) > 0 {
		return httpx.Validation(fields)
	}
	return nil
}

// validURL accepts absolute https URLs (and http for logos, which in local
// development are served from http://localhost) of at most 500 characters.
// Anything else (javascript:, data:, relative paths) is rejected.
func validURL(raw string, allowHTTP bool) bool {
	if len(raw) > 500 {
		return false
	}
	u, err := url.Parse(raw)
	if err != nil || u.Host == "" || u.User != nil {
		return false
	}
	return u.Scheme == "https" || (allowHTTP && u.Scheme == "http")
}

func optional(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

// apply copies the validated input onto the sponsor.
func (in *SponsorInput) apply(s *Sponsor) {
	s.Name = in.Name
	s.LogoURL = optional(in.LogoURL)
	s.LinkURL = optional(in.LinkURL)
	s.Description = optional(in.Description)
	s.Tier = in.Tier
	s.TournamentID = in.TournamentID
	s.StartsOn = in.StartsOn
	s.EndsOn = in.EndsOn
	s.SortOrder = in.SortOrder
	s.IsActive = in.IsActive == nil || *in.IsActive
}

// checkSponsorTournament rejects a tournament of another league.
func (s *Service) checkSponsorTournament(ctx context.Context, leagueID uuid.UUID, tournamentID *uuid.UUID) error {
	if tournamentID == nil {
		return nil
	}
	t, err := s.repo.GetTournamentByID(ctx, *tournamentID)
	if errors.Is(err, httpx.ErrNotFound) || (err == nil && t.LeagueID != leagueID) {
		return httpx.Validation(map[string]string{"tournament_id": "El torneo no pertenece a esta liga"})
	}
	return err
}

// ListPublicSponsors returns the sponsors the public portal shows: active,
// within their dates, league-wide or of the given tournament, ordered by tier
// and position, and no more than the league's plan allows (a league that
// moved to a smaller plan shows only its first ones).
func (s *Service) ListPublicSponsors(ctx context.Context, caller auth.Principal, leagueID uuid.UUID, tournamentID *uuid.UUID) ([]PublicSponsor, error) {
	if s.sponsors == nil {
		return nil, errSponsorsUnavailable
	}
	l, err := s.GetLeagueByID(ctx, caller, leagueID)
	if err != nil {
		return nil, err
	}
	rows, err := s.sponsors.ListVisibleSponsors(ctx, leagueID, tournamentID, sponsorToday(timeNow()), sponsorLimit(l.ProductMode))
	if err != nil {
		return nil, err
	}
	out := make([]PublicSponsor, len(rows))
	for i, r := range rows {
		out[i] = PublicSponsor{ID: r.ID, TournamentID: r.TournamentID, Name: r.Name, LogoURL: r.LogoURL,
			LinkURL: r.LinkURL, Description: r.Description, Tier: r.Tier}
	}
	return out, nil
}

// ListSponsors returns every sponsor of the league for its admin.
func (s *Service) ListSponsors(ctx context.Context, caller auth.Principal, leagueID uuid.UUID) (SponsorList, error) {
	if s.sponsors == nil {
		return SponsorList{}, errSponsorsUnavailable
	}
	if err := s.authz.CanManageLeague(ctx, caller, leagueID); err != nil {
		return SponsorList{}, err
	}
	l, err := s.repo.GetLeagueByID(ctx, leagueID)
	if err != nil {
		return SponsorList{}, err
	}
	rows, err := s.sponsors.ListSponsors(ctx, leagueID)
	if err != nil {
		return SponsorList{}, err
	}
	return SponsorList{Data: rows, Limit: sponsorLimit(l.ProductMode), Used: len(rows)}, nil
}

// CreateSponsor adds a sponsor to a league the caller manages.
func (s *Service) CreateSponsor(ctx context.Context, caller auth.Principal, leagueID uuid.UUID, in SponsorInput) (Sponsor, error) {
	if s.sponsors == nil {
		return Sponsor{}, errSponsorsUnavailable
	}
	if err := s.authz.CanManageLeague(ctx, caller, leagueID); err != nil {
		return Sponsor{}, err
	}
	in.normalize()
	if err := in.validate(); err != nil {
		return Sponsor{}, err
	}
	if err := s.checkSponsorTournament(ctx, leagueID, in.TournamentID); err != nil {
		return Sponsor{}, err
	}
	sp := Sponsor{LeagueID: leagueID}
	in.apply(&sp)
	if err := s.sponsors.CreateSponsor(ctx, &sp, caller.UserID); err != nil {
		return Sponsor{}, err
	}
	return sp, nil
}

// loadManagedSponsor fetches a sponsor and checks the caller manages its
// league. A sponsor of a league the caller cannot manage answers 404.
func (s *Service) loadManagedSponsor(ctx context.Context, caller auth.Principal, id uuid.UUID) (Sponsor, error) {
	if s.sponsors == nil {
		return Sponsor{}, errSponsorsUnavailable
	}
	sp, err := s.sponsors.GetSponsor(ctx, id)
	if err != nil {
		return Sponsor{}, err
	}
	if err := s.authz.CanManageLeague(ctx, caller, sp.LeagueID); err != nil {
		if errors.Is(err, httpx.ErrForbidden) {
			return Sponsor{}, httpx.ErrNotFound
		}
		return Sponsor{}, err
	}
	return sp, nil
}

// UpdateSponsor replaces a sponsor's fields. The league never changes.
func (s *Service) UpdateSponsor(ctx context.Context, caller auth.Principal, id uuid.UUID, in SponsorInput) (Sponsor, error) {
	sp, err := s.loadManagedSponsor(ctx, caller, id)
	if err != nil {
		return Sponsor{}, err
	}
	in.normalize()
	if err := in.validate(); err != nil {
		return Sponsor{}, err
	}
	if err := s.checkSponsorTournament(ctx, sp.LeagueID, in.TournamentID); err != nil {
		return Sponsor{}, err
	}
	in.apply(&sp)
	if err := s.sponsors.UpdateSponsor(ctx, &sp, caller.UserID); err != nil {
		return Sponsor{}, err
	}
	return sp, nil
}

// DeleteSponsor removes a sponsor of a league the caller manages.
func (s *Service) DeleteSponsor(ctx context.Context, caller auth.Principal, id uuid.UUID) error {
	sp, err := s.loadManagedSponsor(ctx, caller, id)
	if err != nil {
		return err
	}
	return s.sponsors.DeleteSponsor(ctx, sp.ID)
}

// HTTP handlers

// listPublicSponsors handles GET /leagues/{leagueID}/sponsors[?tournament_id=].
func (h *Handler) listPublicSponsors(w http.ResponseWriter, r *http.Request) {
	leagueID, err := httpx.UUIDParam(r, "leagueID")
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	var tournamentID *uuid.UUID
	if r.URL.Query().Get("tournament_id") != "" {
		id, err := httpx.UUIDQuery(r, "tournament_id")
		if err != nil {
			httpx.WriteError(w, r, err)
			return
		}
		tournamentID = &id
	}
	caller, _ := auth.FromContext(r.Context())
	rows, err := h.svc.ListPublicSponsors(r.Context(), caller, leagueID, tournamentID)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.List(w, rows, httpx.Page{Limit: len(rows)}.WithTotal(len(rows)))
}

// listSponsors handles GET /leagues/{leagueID}/sponsors/manage.
func (h *Handler) listSponsors(w http.ResponseWriter, r *http.Request) {
	leagueID, err := httpx.UUIDParam(r, "leagueID")
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	caller, _ := auth.FromContext(r.Context())
	list, err := h.svc.ListSponsors(r.Context(), caller, leagueID)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, list)
}

// createSponsor handles POST /leagues/{leagueID}/sponsors.
func (h *Handler) createSponsor(w http.ResponseWriter, r *http.Request) {
	leagueID, err := httpx.UUIDParam(r, "leagueID")
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	var in SponsorInput
	if err := httpx.DecodeJSON(w, r, &in); err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	caller, _ := auth.FromContext(r.Context())
	sp, err := h.svc.CreateSponsor(r.Context(), caller, leagueID, in)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusCreated, sp)
}

// updateSponsor handles PUT /sponsors/{sponsorID}.
func (h *Handler) updateSponsor(w http.ResponseWriter, r *http.Request) {
	id, err := httpx.UUIDParam(r, "sponsorID")
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	var in SponsorInput
	if err := httpx.DecodeJSON(w, r, &in); err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	caller, _ := auth.FromContext(r.Context())
	sp, err := h.svc.UpdateSponsor(r.Context(), caller, id, in)
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.JSON(w, http.StatusOK, sp)
}

// deleteSponsor handles DELETE /sponsors/{sponsorID}.
func (h *Handler) deleteSponsor(w http.ResponseWriter, r *http.Request) {
	id, err := httpx.UUIDParam(r, "sponsorID")
	if err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	caller, _ := auth.FromContext(r.Context())
	if err := h.svc.DeleteSponsor(r.Context(), caller, id); err != nil {
		httpx.WriteError(w, r, err)
		return
	}
	httpx.NoContent(w)
}
