package matches

import (
	"testing"

	"github.com/google/uuid"
)

func fixtureTeams(n int) []TeamFixtureData {
	teams := make([]TeamFixtureData, n)
	for i := range teams {
		teams[i] = TeamFixtureData{ID: uuid.New()}
	}
	return teams
}

// Regression: the old greedy generator left rounds short and dropped
// pairs (6 teams gave 5 rounds of [3 2 2 2 2], 11 of 15 matches).
func TestFixtureGenerator_CompleteRoundRobin(t *testing.T) {
	for n := 2; n <= 12; n++ {
		for _, double := range []bool{false, true} {
			teams := fixtureTeams(n)
			rounds := NewFixtureGenerator(teams, double).Generate()

			perLeg := n - 1
			if n%2 != 0 {
				perLeg = n
			}
			wantRounds := perLeg
			if double {
				wantRounds *= 2
			}
			if len(rounds) != wantRounds {
				t.Fatalf("n=%d double=%v: %d rounds, want %d", n, double, len(rounds), wantRounds)
			}

			ordered := map[[2]uuid.UUID]int{}
			unordered := map[[2]uuid.UUID]int{}
			byes := map[uuid.UUID]int{}
			home := map[uuid.UUID]int{}
			for ri, r := range rounds {
				if r.Round != ri+1 {
					t.Fatalf("n=%d double=%v: round %d numbered %d", n, double, ri+1, r.Round)
				}
				if len(r.Matches) != n/2 {
					t.Fatalf("n=%d double=%v: round %d has %d matches, want %d", n, double, r.Round, len(r.Matches), n/2)
				}
				seen := map[uuid.UUID]bool{}
				for _, m := range r.Matches {
					if m.HomeTeamID == m.AwayTeamID || seen[m.HomeTeamID] || seen[m.AwayTeamID] {
						t.Fatalf("n=%d double=%v: round %d repeats a team", n, double, r.Round)
					}
					seen[m.HomeTeamID], seen[m.AwayTeamID] = true, true
					ordered[[2]uuid.UUID{m.HomeTeamID, m.AwayTeamID}]++
					a, b := m.HomeTeamID, m.AwayTeamID
					if a.String() > b.String() {
						a, b = b, a
					}
					unordered[[2]uuid.UUID{a, b}]++
					home[m.HomeTeamID]++
				}
				if n%2 != 0 {
					if r.ByeTeamID == uuid.Nil || seen[r.ByeTeamID] {
						t.Fatalf("n=%d double=%v: round %d bye %v invalid", n, double, r.Round, r.ByeTeamID)
					}
					byes[r.ByeTeamID]++
				} else if r.ByeTeamID != uuid.Nil {
					t.Fatalf("n=%d double=%v: round %d has a bye with an even count", n, double, r.Round)
				}
			}

			legs := 1
			if double {
				legs = 2
			}
			if want := n * (n - 1) / 2; len(unordered) != want {
				t.Fatalf("n=%d double=%v: %d distinct pairs, want %d", n, double, len(unordered), want)
			}
			for p, c := range unordered {
				if c != legs {
					t.Fatalf("n=%d double=%v: pair %v plays %d times, want %d", n, double, p, c, legs)
				}
			}
			if double {
				for p, c := range ordered {
					if c != 1 {
						t.Fatalf("n=%d: %v at home %d times in two legs, want 1", n, p, c)
					}
				}
			}
			if n%2 != 0 {
				for _, team := range teams {
					if byes[team.ID] != legs {
						t.Fatalf("n=%d double=%v: team rests %d times, want %d", n, double, byes[team.ID], legs)
					}
				}
			}
			// Home games stay balanced: within one of half the games played.
			games := (n - 1) * legs
			for _, team := range teams {
				if d := 2*home[team.ID] - games; d > 2 || d < -2 {
					t.Fatalf("n=%d double=%v: team plays %d of %d at home", n, double, home[team.ID], games)
				}
			}
		}
	}
}

func TestFixtureRounds_GroupsMergeFullRounds(t *testing.T) {
	req := GenerateFixturesRequest{Groups: []FixtureGroup{
		{Teams: fixtureTeams(6)},
		{Teams: fixtureTeams(5)},
	}}
	rounds, byes := fixtureRounds(req, false)
	// Group A: 5 rounds of 3; group B: 5 rounds of 2 with one bye each.
	if len(rounds) != 5 {
		t.Fatalf("rounds: got %d, want 5", len(rounds))
	}
	for ri, r := range rounds {
		if len(r.Matches) != 5 {
			t.Fatalf("round %d: %d matches, want 5", ri+1, len(r.Matches))
		}
		if _, ok := byes[[2]int{ri, 3}]; !ok {
			t.Fatalf("round %d: group B bye not on its first match", ri+1)
		}
	}
}
