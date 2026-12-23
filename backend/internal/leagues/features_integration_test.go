//go:build integration

package leagues

import (
	"context"
	"encoding/json"
	"reflect"
	"testing"

	"github.com/google/uuid"

	"github.com/Codelab-ai-dev/zona-app/backend/internal/platform/testdb"
)

func storedFeatures(t *testing.T, repo *PGRepository, id uuid.UUID) map[string]bool {
	t.Helper()
	l, err := repo.GetLeagueByID(context.Background(), id)
	if err != nil {
		t.Fatalf("get league: %v", err)
	}
	var got map[string]bool
	if err := json.Unmarshal(l.Features, &got); err != nil {
		t.Fatalf("features %s: %v", l.Features, err)
	}
	return got
}

// The features the API writes are stored as sent: no trigger replaces them
// (the baseline one dropped the finance keys and undid the features editor).
func TestLeagueFeaturesStoredAsSent_Integration(t *testing.T) {
	pool := testdb.Pool(t)
	f := testdb.Seed(t, pool)
	repo := NewPGRepository(pool)
	ctx := context.Background()

	t.Run("insert without features gets the full plan", func(t *testing.T) {
		if got := storedFeatures(t, repo, f.LeagueID); !reflect.DeepEqual(got, planFeatures("full")) {
			t.Errorf("column default = %v, want %v", got, planFeatures("full"))
		}
	})

	t.Run("create keeps finance", func(t *testing.T) {
		raw, _ := json.Marshal(planFeatures("full"))
		id, err := repo.CreateLeague(ctx, &League{
			Name: "Liga Planes", Slug: "liga-planes-" + uuid.NewString()[:8], AdminID: f.LeagueAdminID,
			IsActive: true, ProductMode: "full", Features: raw,
		})
		if err != nil {
			t.Fatalf("create: %v", err)
		}
		if got := storedFeatures(t, repo, id); !reflect.DeepEqual(got, planFeatures("full")) {
			t.Errorf("created = %v, want %v", got, planFeatures("full"))
		}
	})

	t.Run("plan change stores the plan defaults", func(t *testing.T) {
		raw, _ := json.Marshal(planFeatures("web_only"))
		if err := repo.UpdateLeagueProductMode(ctx, f.LeagueID, "web_only", raw, f.LeagueAdminID); err != nil {
			t.Fatalf("update: %v", err)
		}
		if got := storedFeatures(t, repo, f.LeagueID); !reflect.DeepEqual(got, planFeatures("web_only")) {
			t.Errorf("web_only = %v, want %v", got, planFeatures("web_only"))
		}
	})

	t.Run("features editor choice survives the same plan", func(t *testing.T) {
		custom := planFeatures("full")
		custom["qr_codes"] = false
		custom["finance_payments"] = false
		raw, _ := json.Marshal(custom)
		if err := repo.UpdateLeagueProductMode(ctx, f.LeagueID, "full", raw, f.LeagueAdminID); err != nil {
			t.Fatalf("update: %v", err)
		}
		if got := storedFeatures(t, repo, f.LeagueID); !reflect.DeepEqual(got, custom) {
			t.Errorf("custom = %v, want %v", got, custom)
		}
	})
}
