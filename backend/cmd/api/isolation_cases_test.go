package main

// Cross-league isolation cases (issue #133). Every private route of the API
// is either listed in isolationCases, and exercised by
// TestCrossLeagueIsolation (integration), or in isolationExempt with the
// reason. TestEveryPrivateRouteHasIsolationCase fails when a route is added
// without one, so a new private endpoint cannot ship without deciding how it
// stays inside its league.

import (
	"net/http"
	"strings"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/Codelab-ai-dev/zona-app/backend/internal/config"
)

// isolationKind says what the test asserts for a route.
type isolationKind int

const (
	// refuse: called by league A's admin and team owner with league B's ids
	// (in the path, the query or the body), the route answers 403 or 404.
	refuse isolationKind = iota
	// noLeak: the route takes no league id (it works on the caller's own
	// data); its answer to league A's users must not mention league B.
	noLeak
	// superOnly: platform administration; league A's admin gets 403.
	superOnly
)

// isolationCase describes one route. Placeholders such as {leagueID},
// {matchID} or {key} in path, query and body strings are replaced with
// league B's ids.
type isolationCase struct {
	kind  isolationKind
	query string
	body  any
	// multipart sends the body as a form with a small file (storage upload).
	multipart bool
}

// isolationCases covers every private route mounted in a January deployment
// (Zona Play off) plus the optional integrations, which the test turns on
// against local fakes.
var isolationCases = map[string]isolationCase{
	// Leagues and platform administration.
	// League admins may create their own league by design (leagues.CreateLeague);
	// it is not about league B, and admin_id stays super-admin only.
	"POST /api/v1/leagues":                          {kind: noLeak, body: map[string]any{"name": "Intrusa", "slug": "intrusa-{callerID}", "description": "Intrusa"}},
	"DELETE /api/v1/leagues/{leagueID}":             {kind: refuse},
	"PATCH /api/v1/leagues/{leagueID}":              {kind: refuse, body: map[string]any{"name": "Tomada"}},
	"PUT /api/v1/leagues/{leagueID}/admin":          {kind: refuse, body: map[string]any{"admin_id": "{callerID}"}},
	"PATCH /api/v1/leagues/{leagueID}/product-mode": {kind: refuse, body: map[string]any{"product_mode": "web_only"}},
	"PATCH /api/v1/leagues/{leagueID}/status":       {kind: refuse, body: map[string]any{"is_active": false}},
	"GET /api/v1/leagues/admin":                     {kind: noLeak},
	"GET /api/v1/leagues/mine":                      {kind: noLeak},
	"GET /api/v1/leagues/{leagueID}/users":          {kind: refuse},
	"GET /api/v1/users":                             {kind: noLeak},
	"GET /api/v1/me":                                {kind: noLeak},
	"GET /api/v1/my-teams":                          {kind: noLeak},
	"POST /api/v1/auth/password/change":             {kind: noLeak, body: map[string]any{"current_password": "x", "new_password": "y"}},
	"GET /api/v1/admin/stats":                       {kind: superOnly},
	"POST /api/v1/admin/users": {kind: superOnly, body: map[string]any{
		"email": "intruso-{leagueID}@iso.test", "password": "Intruso-2027!", "name": "Intruso",
		"role": "team_owner", "league_id": "{leagueID}", "team_id": "{teamID}",
	}},
	"GET /api/v1/admin/users/{userID}":   {kind: superOnly},
	"PATCH /api/v1/admin/users/{userID}": {kind: superOnly, body: map[string]any{"name": "Tomado"}},

	// Sponsors and WhatsApp directory.
	"POST /api/v1/leagues/{leagueID}/sponsors":       {kind: refuse, body: map[string]any{"name": "Intruso", "tier": "oro"}},
	"GET /api/v1/leagues/{leagueID}/sponsors/manage": {kind: refuse},
	"PUT /api/v1/sponsors/{sponsorID}":               {kind: refuse, body: map[string]any{"name": "Tomado", "tier": "oro"}},
	"DELETE /api/v1/sponsors/{sponsorID}":            {kind: refuse},
	"GET /api/v1/leagues/{leagueID}/whatsapp-links":  {kind: refuse},
	"POST /api/v1/leagues/{leagueID}/whatsapp-links": {kind: refuse, body: map[string]any{
		"phone_number": "525500000133", "role": "user", "preferred_language": "es",
	}},
	"PUT /api/v1/whatsapp-links/{linkID}":    {kind: refuse, body: map[string]any{"display_name": "Tomado", "preferred_language": "es"}},
	"DELETE /api/v1/whatsapp-links/{linkID}": {kind: refuse},

	// Finance.
	"GET /api/v1/leagues/{leagueID}/finance/balances":                          {kind: refuse},
	"GET /api/v1/leagues/{leagueID}/finance/config":                            {kind: refuse},
	"PUT /api/v1/leagues/{leagueID}/finance/config":                            {kind: refuse, body: map[string]any{"yellow_card_fine": "1"}},
	"POST /api/v1/leagues/{leagueID}/finance/matches/{matchID}/generate-fines": {kind: refuse},
	"GET /api/v1/leagues/{leagueID}/finance/summary":                           {kind: refuse},
	"GET /api/v1/leagues/{leagueID}/finance/teams/{teamID}/balance":            {kind: refuse},
	"GET /api/v1/leagues/{leagueID}/finance/teams/{teamID}/transactions":       {kind: refuse},
	"GET /api/v1/leagues/{leagueID}/finance/transactions":                      {kind: refuse},
	"POST /api/v1/leagues/{leagueID}/finance/transactions": {kind: refuse, body: map[string]any{
		"team_id": "{teamID}", "transaction_type": "team_registration", "description": "Intruso", "amount": "1", "is_income": true,
	}},
	"GET /api/v1/leagues/{leagueID}/finance/transactions/{transactionID}":         {kind: refuse},
	"PUT /api/v1/leagues/{leagueID}/finance/transactions/{transactionID}":         {kind: refuse, body: map[string]any{"description": "Tomada"}},
	"POST /api/v1/leagues/{leagueID}/finance/transactions/{transactionID}/cancel": {kind: refuse, body: map[string]any{"reason": "intruso"}},
	"POST /api/v1/leagues/{leagueID}/finance/transactions/{transactionID}/pay":    {kind: refuse, body: map[string]any{"amount": "1", "payment_method": "cash"}},
	"POST /api/v1/leagues/{leagueID}/finance/transactions/{transactionID}/waive":  {kind: refuse, body: map[string]any{"reason": "intruso"}},

	// Players, verification and suspensions at league level.
	"GET /api/v1/leagues/{leagueID}/players":                      {kind: refuse},
	"POST /api/v1/leagues/{leagueID}/players/qr-batch":            {kind: refuse, body: map[string]any{"players": []map[string]any{{"id": "{playerID}"}}}},
	"GET /api/v1/leagues/{leagueID}/players/verification":         {kind: refuse},
	"GET /api/v1/leagues/{leagueID}/players/verification/summary": {kind: refuse},
	"GET /api/v1/leagues/{leagueID}/suspensions":                  {kind: refuse},
	"DELETE /api/v1/leagues/{leagueID}/suspensions":               {kind: refuse},
	"POST /api/v1/suspensions": {kind: refuse, body: map[string]any{
		"player_id": "{playerID}", "team_id": "{teamID}", "suspension_type": "other", "reason": "intruso", "matches_to_serve": 1,
	}},
	"PUT /api/v1/suspensions/{suspensionID}":                 {kind: refuse, body: map[string]any{"matches_to_serve": 9}},
	"POST /api/v1/suspensions/{suspensionID}/apply-to-match": {kind: refuse, query: "match_id={matchID}"},
	"POST /api/v1/suspensions/{suspensionID}/cancel":         {kind: refuse, body: map[string]any{"reason": "intruso"}},
	"POST /api/v1/suspensions/{suspensionID}/complete":       {kind: refuse},
	"GET /api/v1/teams/{teamID}/suspensions":                 {kind: refuse},
	"POST /api/v1/standings/adjust": {kind: refuse, body: map[string]any{
		"tournament_id": "{tournamentID}", "team_id": "{teamID}", "points_adjustment": 9, "adjustment_reason": "intruso",
	}},

	// Tournaments.
	"POST /api/v1/tournaments": {kind: refuse, body: map[string]any{
		"league_id": "{leagueID}", "name": "Intruso", "start_date": "2027-01-10", "end_date": "2027-05-10", "tournament_format": "league",
	}},
	"DELETE /api/v1/tournaments/{tournamentID}":                 {kind: refuse},
	"PATCH /api/v1/tournaments/{tournamentID}":                  {kind: refuse, body: map[string]any{"name": "Tomado"}},
	"GET /api/v1/tournaments/{tournamentID}/discipline-rules":   {kind: refuse},
	"PUT /api/v1/tournaments/{tournamentID}/discipline-rules":   {kind: refuse, body: map[string]any{"yellow_accumulation_limit": 5, "yellow_accumulation_matches": 1}},
	"GET /api/v1/tournaments/{tournamentID}/duplicates":         {kind: refuse},
	"POST /api/v1/tournaments/{tournamentID}/fixtures/generate": {kind: refuse, body: fixtureBody},
	"GET /api/v1/tournaments/{tournamentID}/manual-stats":       {kind: refuse},
	"DELETE /api/v1/tournaments/{tournamentID}/matches":         {kind: refuse},
	"POST /api/v1/tournaments/{tournamentID}/matches/bulk": {kind: refuse, body: map[string]any{
		"tournament_id": "{tournamentID}",
		"matches": []map[string]any{{
			"tournament_id": "{tournamentID}", "home_team_id": "{teamID}", "away_team_id": "{team2ID}",
			"match_date": "2027-01-17T16:00:00Z", "round": 9,
		}},
	}},
	"GET /api/v1/tournaments/{tournamentID}/player-registration-requests":    {kind: refuse},
	"PUT /api/v1/tournaments/{tournamentID}/players/{playerID}/manual-stats": {kind: refuse, body: map[string]any{"goals": 9}},
	"POST /api/v1/tournaments/{tournamentID}/playoffs/generate":              {kind: refuse, body: map[string]any{"tournament_id": "{tournamentID}", "num_teams": 4, "start_date": "2027-03-07", "start_time": "09:00", "field_number": 1}},
	"POST /api/v1/tournaments/{tournamentID}/reset":                          {kind: refuse, body: map[string]any{"confirm": true}},
	"POST /api/v1/tournaments/{tournamentID}/rounds/{round}/publish":         {kind: refuse, body: map[string]any{"is_published": false}},
	"PUT /api/v1/tournaments/{tournamentID}/standings/{teamID}": {kind: refuse, body: map[string]any{
		"matches_played": 1, "matches_won": 1, "matches_drawn": 0, "matches_lost": 0, "goals_for": 9, "goals_against": 0, "reason": "intruso",
	}},

	// Teams, rosters, staff and registration requests.
	"POST /api/v1/teams": {kind: refuse, body: map[string]any{
		"name": "Intruso", "slug": "intruso-{leagueID}", "league_id": "{leagueID}", "tournament_id": "{tournamentID}",
	}},
	"DELETE /api/v1/teams/{teamID}":                             {kind: refuse},
	"PATCH /api/v1/teams/{teamID}":                              {kind: refuse, body: map[string]any{"name": "Tomado"}},
	"POST /api/v1/teams/{teamID}/activate":                      {kind: refuse},
	"POST /api/v1/teams/{teamID}/deactivate":                    {kind: refuse},
	"POST /api/v1/teams/{teamID}/players":                       {kind: refuse, body: map[string]any{"name": "Intruso", "position": "Portero", "jersey_number": 99}},
	"POST /api/v1/teams/{teamID}/coaching-staff":                {kind: refuse, body: map[string]any{"name": "Intruso", "role": "Auxiliar"}},
	"PATCH /api/v1/coaching-staff/{staffID}":                    {kind: refuse, body: map[string]any{"name": "Tomado"}},
	"POST /api/v1/coaching-staff/{staffID}/deactivate":          {kind: refuse},
	"PATCH /api/v1/players/{playerID}":                          {kind: refuse, body: map[string]any{"name": "Tomado"}},
	"POST /api/v1/players/{playerID}/deactivate":                {kind: refuse},
	"GET /api/v1/players/{playerID}/today-matches":              {kind: refuse},
	"GET /api/v1/players/{playerID}/verification":               {kind: refuse},
	"PATCH /api/v1/players/{playerID}/verification":             {kind: refuse, body: map[string]any{"verified": true, "document_key": "{rawKey}"}},
	"GET /api/v1/player-registration-requests/{reqID}":          {kind: refuse},
	"PATCH /api/v1/player-registration-requests/{reqID}/review": {kind: refuse, body: map[string]any{"status": "approved"}},
	"GET /api/v1/teams/{teamID}/player-registration-requests":   {kind: refuse},
	"POST /api/v1/teams/{teamID}/tournaments/{tournamentID}/player-registration-requests": {kind: refuse, body: map[string]any{
		"player_name": "Intruso", "player_position": "Portero", "jersey_number": 98, "reason": "intruso",
	}},

	// Matches, results and attendance.
	"POST /api/v1/matches": {kind: refuse, body: map[string]any{
		"tournament_id": "{tournamentID}", "home_team_id": "{teamID}", "away_team_id": "{team2ID}",
		"match_date": "2027-01-17T16:00:00Z", "round": 9,
	}},
	"DELETE /api/v1/matches/{matchID}":                       {kind: refuse},
	"GET /api/v1/matches/{matchID}/attendance":               {kind: refuse},
	"DELETE /api/v1/matches/{matchID}/attendance/{playerID}": {kind: refuse, body: map[string]any{"reason": "registro intruso"}},
	"POST /api/v1/matches/{matchID}/attendance/facial": {kind: refuse, body: map[string]any{
		"player_id": "{playerID}", "recognition_mode": "quick", "confidence_score": 1, "similarity_score": 1,
		"face_embedding": make([]float64, 512), "local_timestamp": "2027-01-10T16:00:00Z",
	}},
	"POST /api/v1/matches/{matchID}/attendance/qr": {kind: refuse, body: map[string]any{
		"player_id": "{playerID}", "confidence_score": 1, "similarity_score": 1, "local_timestamp": "2027-01-10T16:00:00Z",
	}},
	"GET /api/v1/matches/{matchID}/attendance/stream": {kind: refuse},
	"PATCH /api/v1/matches/{matchID}/publish":         {kind: refuse, body: map[string]any{"is_published": false}},
	"GET /api/v1/matches/{matchID}/referee-report":    {kind: refuse},
	"POST /api/v1/matches/{matchID}/referee-report":   {kind: refuse, body: map[string]any{"referee_name": "Intruso", "general_observations": "intruso"}},
	"POST /api/v1/matches/{matchID}/reopen":           {kind: refuse, body: map[string]any{"reason": "reapertura intrusa"}},
	"POST /api/v1/matches/{matchID}/result":           {kind: refuse, body: map[string]any{"home_score": 0, "away_score": 5}},
	"PATCH /api/v1/matches/{matchID}/schedule":        {kind: refuse, body: map[string]any{"match_time": "23:00"}},
	"PATCH /api/v1/matches/{matchID}/status":          {kind: refuse, body: map[string]any{"status": "cancelled"}},

	// Private files.
	"POST /api/v1/storage/objects":   {kind: refuse, multipart: true, body: map[string]string{"scope": "player_document", "scope_id": "{playerID}"}},
	"GET /api/v1/storage/objects":    {kind: refuse, query: "scope=player_document&scope_id={playerID}"},
	"DELETE /api/v1/storage/objects": {kind: refuse, body: map[string]any{"key": "{rawKey}"}},
	"GET /api/v1/storage/url":        {kind: refuse, query: "key={key}"},

	// WhatsApp notifications (Kapso).
	"POST /api/v1/notifications/leagues/{leagueID}": {kind: refuse, body: map[string]any{
		"league_id": "{leagueID}", "tournament_id": "{tournamentID}", "round": 1,
	}},
	"POST /api/v1/notifications/matches/{matchID}/finalized": {kind: refuse, body: map[string]any{"match_id": "{matchID}"}},
	"POST /api/v1/notifications/test":                        {kind: superOnly, body: map[string]any{"phone_number": "525500000133"}},

	// AI: knowledge base and assistant.
	"POST /api/v1/knowledge/embeddings": {kind: superOnly, body: map[string]any{
		"league_id": "{leagueID}", "content_type": "resultados", "content_text": "intruso",
	}},
	"POST /api/v1/knowledge/triggers": {kind: refuse, body: map[string]any{
		"trigger_type": "standings_update", "league_id": "{leagueID}", "tournament_id": "{tournamentID}",
	}},
	"POST /api/v1/agent/messages": {kind: noLeak, body: map[string]any{"message": "¿Cómo va la tabla de {leagueName}?"}},
}

var fixtureBody = map[string]any{
	"tournament_id": "{tournamentID}",
	"teams":         []map[string]any{{"id": "{teamID}", "name": "x"}, {"id": "{team2ID}", "name": "y"}},
	"schedule": map[string]any{
		"start_date": "2027-01-10", "match_days": []string{"sunday"}, "start_time": "09:00",
		"fields_available": 1, "half_minutes": 20, "halftime_break_minutes": 10, "break_between_matches": 10,
	},
}

// isolationExempt lists private routes that TestCrossLeagueIsolation does not
// call, with the reason. Keep it short: each entry is a reviewed decision.
var isolationExempt = map[string]string{
	// OAuth consent API: grants belong to a user, not a league; covered by
	// internal/oauth TestOAuthConnectionsAreIsolatedPerUser. Off unless
	// MCP_OAUTH_ENABLED=true.
	"GET /api/v1/oauth/requests/{requestID}":           "per user: oauth.TestOAuthConnectionsAreIsolatedPerUser",
	"POST /api/v1/oauth/requests/{requestID}/decision": "per user: oauth.TestOAuthConnectionsAreIsolatedPerUser",
	"GET /api/v1/oauth/connections":                    "per user: oauth.TestOAuthConnectionsAreIsolatedPerUser",
	"DELETE /api/v1/oauth/connections/{grantID}":       "per user: oauth.TestOAuthConnectionsAreIsolatedPerUser",
}

// isolationExemptPrefix: Zona Play is deferred and not mounted in January
// (PLAY_ENABLED unset, #51); its isolation is reviewed before any exposure.
const isolationExemptPrefix = "/api/v1/play/"

// privateRoutes returns every route of a fully configured API (all optional
// modules on, OAuth consent API included) that needs a token.
func privateRoutes(t *testing.T) []string {
	t.Helper()
	var out []string
	walk := func(h http.Handler) {
		err := chi.Walk(h.(chi.Routes), func(method, route string, _ http.Handler, _ ...func(http.Handler) http.Handler) error {
			route = strings.ReplaceAll(route, "/*/", "/")
			if key := method + " " + route; !anonymousAllowed[key] {
				out = append(out, key)
			}
			return nil
		})
		if err != nil {
			t.Fatal(err)
		}
	}
	walk(newTestAPI(t))
	// The OAuth consent API is wired outside buildModules (main.buildOAuth).
	oauthMod, _ := buildOAuth(config.Config{AppURL: "http://localhost", MCPOAuth: config.MCPOAuthConfig{Enabled: true}}, nil)
	r := chi.NewRouter()
	r.Route("/api/v1", func(api chi.Router) { oauthMod.Routes(api) })
	walk(r)
	return out
}

func TestEveryPrivateRouteHasIsolationCase(t *testing.T) {
	routes := privateRoutes(t)
	seen := map[string]bool{}
	for _, key := range routes {
		seen[key] = true
		_, covered := isolationCases[key]
		_, exempt := isolationExempt[key]
		play := strings.Contains(key, " "+isolationExemptPrefix)
		if !covered && !exempt && !play {
			t.Errorf("%s: private route without a cross-league case; add it to isolationCases (or isolationExempt with a reason)", key)
		}
	}
	for key := range isolationCases {
		if !seen[key] {
			t.Errorf("%s: isolation case for a route that no longer exists", key)
		}
	}
	for key := range isolationExempt {
		if !seen[key] {
			t.Errorf("%s: exemption for a route that no longer exists", key)
		}
	}
}
