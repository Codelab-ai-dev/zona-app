package leagues

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"github.com/Codelab-ai-dev/zona-app/backend/internal/auth"
	"github.com/Codelab-ai-dev/zona-app/backend/internal/platform/httpx"
)

// fakeSponsorRepo adds in-memory sponsors to fakeRepository.
type fakeSponsorRepo struct {
	*fakeRepository
	sponsors map[uuid.UUID]Sponsor
}

func (f *fakeSponsorRepo) ListSponsors(_ context.Context, leagueID uuid.UUID) ([]Sponsor, error) {
	out := []Sponsor{}
	for _, s := range f.sponsors {
		if s.LeagueID == leagueID {
			out = append(out, s)
		}
	}
	return out, nil
}

func (f *fakeSponsorRepo) ListVisibleSponsors(_ context.Context, leagueID uuid.UUID, _ *uuid.UUID, _ httpx.Date, limit int) ([]Sponsor, error) {
	out := []Sponsor{}
	for _, s := range f.sponsors {
		if s.LeagueID == leagueID && s.IsActive && len(out) < limit {
			out = append(out, s)
		}
	}
	return out, nil
}

func (f *fakeSponsorRepo) GetSponsor(_ context.Context, id uuid.UUID) (Sponsor, error) {
	if s, ok := f.sponsors[id]; ok {
		return s, nil
	}
	return Sponsor{}, httpx.ErrNotFound
}

func (f *fakeSponsorRepo) CreateSponsor(_ context.Context, s *Sponsor, _ uuid.UUID) error {
	s.ID = uuid.New()
	f.sponsors[s.ID] = *s
	return nil
}

func (f *fakeSponsorRepo) UpdateSponsor(_ context.Context, s *Sponsor, _ uuid.UUID) error {
	f.sponsors[s.ID] = *s
	return nil
}

func (f *fakeSponsorRepo) DeleteSponsor(_ context.Context, id uuid.UUID) error {
	delete(f.sponsors, id)
	return nil
}

// sponsorFixture: two leagues; the checker lets the caller manage only `mine`.
type sponsorFixture struct {
	svc                *Service
	repo               *fakeSponsorRepo
	mine, other        uuid.UUID
	otherTournament    uuid.UUID
	myTournament       uuid.UUID
	otherLeagueSponsor uuid.UUID
	admin              auth.Principal
}

type leagueChecker struct{ allowed uuid.UUID }

func (c *leagueChecker) CanManageLeague(_ context.Context, p auth.Principal, leagueID uuid.UUID) error {
	if p.IsSuperAdmin() || leagueID == c.allowed {
		return nil
	}
	return httpx.ErrForbidden
}
func (c *leagueChecker) CanManageTournament(context.Context, auth.Principal, uuid.UUID) error {
	return httpx.ErrForbidden
}
func (c *leagueChecker) CanManageMatch(context.Context, auth.Principal, uuid.UUID) error {
	return httpx.ErrForbidden
}
func (c *leagueChecker) CanManageTeam(context.Context, auth.Principal, uuid.UUID) error {
	return httpx.ErrForbidden
}
func (c *leagueChecker) CanManagePlayer(context.Context, auth.Principal, uuid.UUID) error {
	return httpx.ErrForbidden
}

func newSponsorFixture(t *testing.T) sponsorFixture {
	t.Helper()
	mine, other := uuid.New(), uuid.New()
	myT, otherT := uuid.New(), uuid.New()
	base := &fakeRepository{
		leagues: map[uuid.UUID]League{
			mine:  {ID: mine, IsActive: true, ProductMode: "full"},
			other: {ID: other, IsActive: true, ProductMode: "web_only"},
		},
		tournaments: map[uuid.UUID]Tournament{
			myT:    {ID: myT, LeagueID: mine},
			otherT: {ID: otherT, LeagueID: other},
		},
	}
	repo := &fakeSponsorRepo{fakeRepository: base, sponsors: map[uuid.UUID]Sponsor{}}
	otherSponsor := uuid.New()
	repo.sponsors[otherSponsor] = Sponsor{ID: otherSponsor, LeagueID: other, Name: "Ajeno", Tier: SponsorTierOro, IsActive: true}
	return sponsorFixture{
		svc:  NewService(repo, &leagueChecker{allowed: mine}),
		repo: repo, mine: mine, other: other, myTournament: myT, otherTournament: otherT,
		otherLeagueSponsor: otherSponsor,
		admin:              auth.Principal{UserID: uuid.New(), Role: auth.RoleLeagueAdmin, IsActive: true},
	}
}

func fieldErrors(t *testing.T, err error) map[string]string {
	t.Helper()
	var he *httpx.Error
	if !errors.As(err, &he) || he.Status != 400 && he.Status != 422 {
		t.Fatalf("want a validation error, got %v", err)
	}
	return he.Fields
}

func TestSponsorInputValidation(t *testing.T) {
	day := func(s string) *httpx.Date {
		d, _ := time.Parse(time.DateOnly, s)
		return &httpx.Date{Time: d}
	}
	tests := []struct {
		name  string
		in    SponsorInput
		field string // "" = valid
	}{
		{"valid minimal", SponsorInput{Name: "Tienda"}, ""},
		{"valid full", SponsorInput{Name: "Tienda", LogoURL: "https://zonagolapp.com/media/league/x.png", LinkURL: "https://wa.me/525512345678", Tier: "principal", StartsOn: day("2027-01-01"), EndsOn: day("2027-06-30")}, ""},
		{"dev logo over http", SponsorInput{Name: "Tienda", LogoURL: "http://localhost:8088/media/a.png"}, ""},
		{"blank name", SponsorInput{Name: "   "}, "name"},
		{"long name", SponsorInput{Name: strings.Repeat("a", 81)}, "name"},
		{"javascript link", SponsorInput{Name: "x", LinkURL: "javascript:alert(1)"}, "link_url"},
		{"http link", SponsorInput{Name: "x", LinkURL: "http://tienda.mx"}, "link_url"},
		{"relative link", SponsorInput{Name: "x", LinkURL: "/liga"}, "link_url"},
		{"credentials in link", SponsorInput{Name: "x", LinkURL: "https://user:pw@tienda.mx"}, "link_url"},
		{"data logo", SponsorInput{Name: "x", LogoURL: "data:image/png;base64,AAAA"}, "logo_url"},
		{"long description", SponsorInput{Name: "x", Description: strings.Repeat("á", 161)}, "description"},
		{"bad tier", SponsorInput{Name: "x", Tier: "diamante"}, "tier"},
		{"ends before starts", SponsorInput{Name: "x", StartsOn: day("2027-02-01"), EndsOn: day("2027-01-31")}, "ends_on"},
		{"negative order", SponsorInput{Name: "x", SortOrder: -1}, "sort_order"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			in := tt.in
			in.normalize()
			err := in.validate()
			if tt.field == "" {
				if err != nil {
					t.Fatalf("unexpected error: %v", err)
				}
				return
			}
			if _, ok := fieldErrors(t, err)[tt.field]; !ok {
				t.Fatalf("want error on %s, got %v", tt.field, err)
			}
		})
	}
}

func TestSponsorLimitAndToday(t *testing.T) {
	if sponsorLimit("full") != 5 || sponsorLimit("web_only") != 3 {
		t.Fatalf("limits = full %d, web_only %d", sponsorLimit("full"), sponsorLimit("web_only"))
	}
	// 03:00 UTC on Dec 28 is still Dec 27 in Mexico City.
	got := sponsorToday(time.Date(2026, 12, 28, 3, 0, 0, 0, time.UTC))
	if got.Format(time.DateOnly) != "2026-12-27" {
		t.Fatalf("today = %s, want 2026-12-27", got.Format(time.DateOnly))
	}
}

func TestCreateSponsor_Authorization(t *testing.T) {
	f := newSponsorFixture(t)
	ctx := context.Background()

	if _, err := f.svc.CreateSponsor(ctx, f.admin, f.other, SponsorInput{Name: "x"}); !errors.Is(err, httpx.ErrForbidden) {
		t.Fatalf("other league: err = %v, want forbidden", err)
	}
	if _, err := f.svc.CreateSponsor(ctx, f.admin, f.mine, SponsorInput{Name: "x", TournamentID: &f.otherTournament}); err == nil {
		t.Fatal("tournament of another league accepted")
	} else if _, ok := fieldErrors(t, err)["tournament_id"]; !ok {
		t.Fatalf("want tournament_id error, got %v", err)
	}
	sp, err := f.svc.CreateSponsor(ctx, f.admin, f.mine, SponsorInput{Name: " Tienda ", TournamentID: &f.myTournament})
	if err != nil {
		t.Fatalf("create: %v", err)
	}
	if sp.LeagueID != f.mine || sp.Name != "Tienda" || sp.Tier != SponsorTierOro || !sp.IsActive {
		t.Fatalf("created = %+v", sp)
	}
}

func TestSponsorUpdateDelete_OtherLeagueIsNotFound(t *testing.T) {
	f := newSponsorFixture(t)
	ctx := context.Background()

	if _, err := f.svc.UpdateSponsor(ctx, f.admin, f.otherLeagueSponsor, SponsorInput{Name: "Mío"}); !errors.Is(err, httpx.ErrNotFound) {
		t.Fatalf("update other league's sponsor: err = %v, want not found", err)
	}
	if err := f.svc.DeleteSponsor(ctx, f.admin, f.otherLeagueSponsor); !errors.Is(err, httpx.ErrNotFound) {
		t.Fatalf("delete other league's sponsor: err = %v, want not found", err)
	}
	if f.repo.sponsors[f.otherLeagueSponsor].Name != "Ajeno" {
		t.Fatal("other league's sponsor changed")
	}
	if _, err := f.svc.ListSponsors(ctx, f.admin, f.other); !errors.Is(err, httpx.ErrForbidden) {
		t.Fatalf("list other league: err = %v, want forbidden", err)
	}
	// The super admin manages any league.
	super := auth.Principal{UserID: uuid.New(), Role: auth.RoleSuperAdmin, IsActive: true}
	if err := f.svc.DeleteSponsor(ctx, super, f.otherLeagueSponsor); err != nil {
		t.Fatalf("super admin delete: %v", err)
	}
}

func TestListSponsors_ReportsPlanLimit(t *testing.T) {
	f := newSponsorFixture(t)
	super := auth.Principal{UserID: uuid.New(), Role: auth.RoleSuperAdmin, IsActive: true}
	list, err := f.svc.ListSponsors(context.Background(), super, f.other)
	if err != nil {
		t.Fatal(err)
	}
	if list.Limit != 3 || list.Used != 1 {
		t.Fatalf("web_only list = limit %d used %d, want 3 and 1", list.Limit, list.Used)
	}
}

func TestListPublicSponsors(t *testing.T) {
	f := newSponsorFixture(t)
	ctx := context.Background()
	anon := auth.Principal{}

	rows, err := f.svc.ListPublicSponsors(ctx, anon, f.other, nil)
	if err != nil || len(rows) != 1 {
		t.Fatalf("public = %v, %v", rows, err)
	}
	raw, _ := json.Marshal(rows[0])
	for _, private := range []string{"is_active", "starts_on", "ends_on", "league_id", "created_at", "sort_order"} {
		if strings.Contains(string(raw), private) {
			t.Errorf("public sponsor exposes %s: %s", private, raw)
		}
	}

	// An inactive league's sponsors are hidden like the league itself.
	l := f.repo.leagues[f.other]
	l.IsActive = false
	f.repo.leagues[f.other] = l
	if _, err := f.svc.ListPublicSponsors(ctx, anon, f.other, nil); !errors.Is(err, httpx.ErrNotFound) {
		t.Fatalf("inactive league: err = %v, want not found", err)
	}
}

func TestSponsorsUnavailableWithoutRepository(t *testing.T) {
	svc := NewService(&fakeRepository{leagues: map[uuid.UUID]League{}}, &fakeChecker{allowLeague: true})
	if _, err := svc.ListPublicSponsors(context.Background(), auth.Principal{}, uuid.New(), nil); err == nil {
		t.Fatal("want an error without a sponsor repository")
	}
}
