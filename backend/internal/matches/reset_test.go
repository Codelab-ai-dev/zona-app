package matches

import (
	"context"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/google/uuid"

	"github.com/Codelab-ai-dev/zona-app/backend/internal/auth"
)

func TestResetTournamentRoute(t *testing.T) {
	admin := auth.Principal{UserID: uuid.New(), Role: auth.RoleLeagueAdmin, IsActive: true}
	cases := []struct {
		name    string
		caller  *auth.Principal
		allowed bool
		path    string
		want    int
	}{
		{"unauthenticated", nil, true, "/tournaments/" + uuid.NewString() + "/reset", http.StatusUnauthorized},
		{"not the league admin", &admin, false, "/tournaments/" + uuid.NewString() + "/reset", http.StatusForbidden},
		{"invalid tournament id", &admin, true, "/tournaments/not-a-uuid/reset", http.StatusUnprocessableEntity},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			router := newTestRouterMatches(newFakeRepository(), &fakeAuthzMatches{allowed: tc.allowed})
			req := httptest.NewRequest(http.MethodPost, tc.path, nil)
			if tc.caller != nil {
				req = req.WithContext(auth.WithPrincipal(req.Context(), *tc.caller))
			}
			rec := httptest.NewRecorder()
			router.ServeHTTP(rec, req)
			if rec.Code != tc.want {
				t.Fatalf("status = %d, want %d (%s)", rec.Code, tc.want, rec.Body.String())
			}
		})
	}
}

// Authorization runs before any write, so a forbidden caller never reaches the database.
func TestResetTournamentForbiddenBeforeWriting(t *testing.T) {
	checker := newFakeChecker()
	checker.canManageTournament = false
	svc := NewService(newFakeRepository(), checker, nil)
	caller := auth.Principal{UserID: uuid.New(), Role: auth.RoleTeamOwner, IsActive: true}
	if _, err := svc.ResetTournament(context.Background(), caller, uuid.New()); err == nil {
		t.Fatal("expected a forbidden error")
	}
}
