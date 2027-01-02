//go:build integration

package main

// Cross-league isolation (issue #133): two leagues through the real router
// and PostgreSQL, with every optional integration on against local fakes.
// League A's admin and team owner call every private route (isolationCases)
// with league B's ids; league B's data, files, WhatsApp sends and the
// assistant's prompts are checked afterwards.

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/Codelab-ai-dev/zona-app/backend/internal/auth"
	"github.com/Codelab-ai-dev/zona-app/backend/internal/config"
	"github.com/Codelab-ai-dev/zona-app/backend/internal/platform/testdb"
	"github.com/Codelab-ai-dev/zona-app/backend/internal/server"
	"github.com/Codelab-ai-dev/zona-app/backend/internal/storage"
)

// recorder is a fake external API (Kapso, the LLM, OpenAI embeddings) that
// keeps every request body it receives.
type recorder struct {
	mu     sync.Mutex
	bodies []string
	srv    *httptest.Server
}

func newRecorder(t *testing.T, reply func(path string) any) *recorder {
	t.Helper()
	rec := &recorder{}
	rec.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		raw, _ := io.ReadAll(r.Body)
		rec.mu.Lock()
		rec.bodies = append(rec.bodies, r.URL.Path+" "+string(raw))
		rec.mu.Unlock()
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(reply(r.URL.Path))
	}))
	t.Cleanup(rec.srv.Close)
	return rec
}

func (r *recorder) all() []string {
	r.mu.Lock()
	defer r.mu.Unlock()
	return append([]string(nil), r.bodies...)
}

// isoFixture holds league B's ids, the values substituted into the cases.
type isoFixture map[string]string

func (f isoFixture) fill(s, callerID string) string {
	s = strings.ReplaceAll(s, "{callerID}", callerID)
	for k, v := range f {
		s = strings.ReplaceAll(s, "{"+k+"}", v)
	}
	return s
}

func (f isoFixture) fillAny(v any, callerID string) any {
	switch x := v.(type) {
	case string:
		return f.fill(x, callerID)
	case map[string]any:
		out := make(map[string]any, len(x))
		for k, vv := range x {
			out[k] = f.fillAny(vv, callerID)
		}
		return out
	case map[string]string:
		out := make(map[string]string, len(x))
		for k, vv := range x {
			out[k] = f.fill(vv, callerID)
		}
		return out
	case []map[string]any:
		out := make([]any, len(x))
		for i, vv := range x {
			out[i] = f.fillAny(vv, callerID)
		}
		return out
	case []string:
		out := make([]string, len(x))
		for i, vv := range x {
			out[i] = f.fill(vv, callerID)
		}
		return out
	default:
		return v
	}
}

// call sends one request with a deadline (the attendance stream would block
// if it were ever authorized) and returns the status and raw body.
func (a *matchdayAPI) call(method, path, token string, c isolationCase, body any) (int, string) {
	a.t.Helper()
	var reader io.Reader = http.NoBody
	contentType := "application/json"
	if c.multipart {
		buf := &bytes.Buffer{}
		mw := multipart.NewWriter(buf)
		for k, v := range body.(map[string]string) {
			_ = mw.WriteField(k, v)
		}
		fw, _ := mw.CreateFormFile("file", "documento.png")
		_, _ = fw.Write(pngBytes)
		_ = mw.Close()
		reader, contentType = buf, mw.FormDataContentType()
	} else if body != nil {
		raw, err := json.Marshal(body)
		if err != nil {
			a.t.Fatal(err)
		}
		reader = bytes.NewReader(raw)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	req := httptest.NewRequest(method, path, reader).WithContext(ctx)
	req.Header.Set("Content-Type", contentType)
	a.sent++
	req.RemoteAddr = fmt.Sprintf("10.133.%d.%d:4100", a.sent/250, a.sent%250+1)
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	rec := httptest.NewRecorder()
	a.handler.ServeHTTP(rec, req)
	return rec.Code, rec.Body.String()
}

// pngBytes is a 1×1 PNG, enough for the upload's content sniffing.
var pngBytes = []byte{
	0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
	0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
	0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
	0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
	0x42, 0x60, 0x82,
}

// leagueDigest fingerprints every row that belongs to a league: the league
// itself and each base table with a league, tournament, team, match or
// player column pointing at it.
func leagueDigest(t *testing.T, pool *pgxpool.Pool, leagueID string) string {
	t.Helper()
	ctx := context.Background()
	ids := map[string]string{
		"league_id":     `SELECT $1::uuid`,
		"tournament_id": `SELECT id FROM public.tournaments WHERE league_id = $1`,
		"team_id":       `SELECT id FROM public.teams WHERE league_id = $1`,
		"match_id":      `SELECT m.id FROM public.matches m JOIN public.tournaments t ON t.id = m.tournament_id WHERE t.league_id = $1`,
		"player_id":     `SELECT p.id FROM public.players p JOIN public.teams tm ON tm.id = p.team_id WHERE tm.league_id = $1`,
	}
	rows, err := pool.Query(ctx, `
		SELECT c.table_name, array_agg(c.column_name::text ORDER BY c.column_name)
		FROM information_schema.columns c
		JOIN information_schema.tables tb ON tb.table_schema = c.table_schema AND tb.table_name = c.table_name
		WHERE c.table_schema = 'public' AND tb.table_type = 'BASE TABLE'
		  AND c.column_name IN ('league_id', 'tournament_id', 'team_id', 'match_id', 'player_id')
		GROUP BY c.table_name ORDER BY c.table_name`)
	if err != nil {
		t.Fatal(err)
	}
	type tableCols struct {
		name string
		cols []string
	}
	var tables []tableCols
	for rows.Next() {
		var tc tableCols
		if err := rows.Scan(&tc.name, &tc.cols); err != nil {
			t.Fatal(err)
		}
		tables = append(tables, tc)
	}
	rows.Close()

	var parts []string
	var digest string
	if err := pool.QueryRow(ctx, `SELECT md5(l::text) FROM public.leagues l WHERE id = $1`, leagueID).Scan(&digest); err != nil {
		t.Fatal(err)
	}
	parts = append(parts, "leagues="+digest)
	for _, tc := range tables {
		var conds []string
		for _, c := range tc.cols {
			conds = append(conds, fmt.Sprintf("x.%s IN (%s)", c, ids[c]))
		}
		q := fmt.Sprintf(`SELECT count(*)::text || ':' || md5(COALESCE(string_agg(x::text, '|' ORDER BY x::text), ''))
			FROM public.%s x WHERE %s`, tc.name, strings.Join(conds, " OR "))
		if err := pool.QueryRow(ctx, q, leagueID).Scan(&digest); err != nil {
			t.Fatalf("digest %s: %v", tc.name, err)
		}
		parts = append(parts, tc.name+"="+digest)
	}
	return strings.Join(parts, "\n")
}

func TestCrossLeagueIsolation(t *testing.T) {
	pool := testdb.Pool(t)

	kapso := newRecorder(t, func(string) any { return map[string]any{"messages": []map[string]any{{"id": "wamid.test"}}} })
	llm := newRecorder(t, func(string) any {
		return map[string]any{
			"model":   "fake",
			"choices": []map[string]any{{"message": map[string]any{"role": "assistant", "content": "Respuesta de prueba."}}},
			"usage":   map[string]any{"prompt_tokens": 1, "completion_tokens": 1},
		}
	})
	embeddings := newRecorder(t, func(string) any {
		return map[string]any{"data": []map[string]any{{"embedding": make([]float32, 1536), "index": 0}}}
	})

	storageDir := t.TempDir()
	secret := strings.Repeat("i", 32)
	cfg := config.Config{
		AppURL:    "http://localhost",
		JWTSecret: secret,
		Storage:   config.StorageConfig{Dir: storageDir},
		Notifications: config.NotificationsConfig{
			KapsoBaseURL: kapso.srv.URL, KapsoAPIKey: "k", PhoneNumberID: "1",
			TemplateJornada: "jornada", TemplateResultados: "resultados", PublicSiteURL: "http://site.invalid",
		},
		OpenAI: config.OpenAIConfig{BaseURL: embeddings.srv.URL, APIKey: "k", EmbeddingModel: "m"},
		Agent:  config.AgentConfig{LLMBaseURL: llm.srv.URL, LLMAPIKey: "k", LLMModel: "m"},
	}
	tokens := auth.NewTokenService(secret, "zona-api", time.Hour)
	modules, err := buildModules(t.Context(), cfg, pool, tokens)
	if err != nil {
		t.Fatal(err)
	}
	api := &matchdayAPI{t: t, tokens: tokens, handler: server.NewRouter(server.Deps{
		Auth:    auth.NewMiddleware(tokens, auth.NewPGProfileLoader(pool)),
		Health:  http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusOK) }),
		Modules: modules,
	})}

	_, superToken := api.user(pool, "super_admin")
	adminA, tokenA := api.user(pool, "league_admin")
	adminB, tokenB := api.user(pool, "league_admin")
	a := api.buildLeague(superToken, tokenA, adminA, "Alfa", 2)
	b := api.buildLeague(superToken, tokenB, adminB, "Beta", 2)

	// One team owner per league, owning its first team.
	owner := func(league leagueSetup) (uuid.UUID, string) {
		id, token := api.user(pool, "team_owner")
		if _, err := pool.Exec(context.Background(), `UPDATE public.users SET league_id = $2 WHERE id = $1`, id, league.leagueID); err != nil {
			t.Fatal(err)
		}
		if _, err := pool.Exec(context.Background(), `UPDATE public.teams SET owner_id = $2 WHERE id = $1`, league.teamIDs[0], id); err != nil {
			t.Fatal(err)
		}
		return id, token
	}
	ownerA, ownerTokenA := owner(a)
	_, ownerTokenB := owner(b)

	// League B's private resources, created by its own admin and owner.
	teamB, team2B := b.teamIDs[0], b.teamIDs[1]
	playerB := b.players[teamB][0]
	matchB := idOf(t, b.round1[0])
	// A result in each league, so both have standings the assistant could read.
	api.must(http.StatusNoContent, "POST", "/matches/"+idOf(t, a.round1[0])+"/result", tokenA, map[string]any{"home_score": 2, "away_score": 0})
	api.must(http.StatusNoContent, "POST", "/matches/"+matchB+"/result", tokenB, map[string]any{"home_score": 3, "away_score": 1})
	created := func(token, method, path string, body any) string {
		t.Helper()
		return idOf(t, api.must(http.StatusCreated, method, path, token, body))
	}
	txB := created(tokenB, "POST", "/leagues/"+b.leagueID+"/finance/transactions", map[string]any{
		"team_id": teamB, "transaction_type": "team_registration", "description": "Inscripción Beta", "amount": "1500", "is_income": false,
	})
	suspB := created(tokenB, "POST", "/suspensions", map[string]any{
		"player_id": playerB, "team_id": teamB, "suspension_type": "other", "reason": "Beta", "matches_to_serve": 1,
	})
	sponsorB := created(tokenB, "POST", "/leagues/"+b.leagueID+"/sponsors", map[string]any{"name": "Patrocinio Beta", "tier": "oro"})
	linkB := created(tokenB, "POST", "/leagues/"+b.leagueID+"/whatsapp-links", map[string]any{
		"phone_number": randomPhone(), "role": "user", "preferred_language": "es",
	})
	staffB := created(tokenB, "POST", "/teams/"+teamB+"/coaching-staff", map[string]any{"name": "Técnico Beta", "role": "Director técnico"})
	reqB := created(ownerTokenB, "POST", "/teams/"+teamB+"/tournaments/"+b.tournamentID+"/player-registration-requests", map[string]any{
		"player_name": "Refuerzo Beta", "player_position": "Defensa", "jersey_number": 33, "reason": "Alta",
	})
	knowledgeB := "Dato privado de la liga Beta " + uuid.NewString()
	// Free-text knowledge is super-admin only.
	api.must(http.StatusCreated, "POST", "/knowledge/embeddings", superToken, map[string]any{
		"league_id": b.leagueID, "content_type": "resultados", "content_text": knowledgeB,
	})
	status, body := api.call("POST", "/api/v1/storage/objects", tokenB,
		isolationCase{multipart: true}, map[string]string{"scope": "player_document", "scope_id": playerB})
	if status != http.StatusCreated {
		t.Fatalf("league B document upload: %d %s", status, body)
	}
	var upload struct {
		Key string `json:"key"`
	}
	if err := json.Unmarshal([]byte(body), &upload); err != nil || upload.Key == "" {
		t.Fatalf("upload response without key: %s", body)
	}

	fx := isoFixture{
		"leagueID": b.leagueID, "leagueName": "Beta", "tournamentID": b.tournamentID,
		"teamID": teamB, "team2ID": team2B, "playerID": playerB, "matchID": matchB, "round": "1",
		"transactionID": txB, "suspensionID": suspB, "sponsorID": sponsorB, "linkID": linkB,
		"staffID": staffB, "reqID": reqB, "userID": adminB.String(), "key": url.QueryEscape(upload.Key), "rawKey": upload.Key,
	}
	// Anything identifying league B must never show up in league A's answers.
	needles := []string{b.leagueID, b.tournamentID, teamB, team2B, playerB, matchB, txB, suspB, sponsorB,
		linkB, staffB, reqB, adminB.String(), "Beta Equipo", "Patrocinio Beta", "Técnico Beta", "Refuerzo Beta", knowledgeB}

	before := leagueDigest(t, pool, b.leagueID)
	filesBefore := listFiles(t, storageDir)
	kapsoBefore := len(kapso.all())

	callers := []struct {
		name, id, token string
	}{
		{"league A admin", adminA.String(), tokenA},
		{"league A team owner", ownerA.String(), ownerTokenA},
	}
	keys := make([]string, 0, len(isolationCases))
	for k := range isolationCases {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, key := range keys {
		c := isolationCases[key]
		method, route, _ := strings.Cut(key, " ")
		for _, who := range callers {
			path := fx.fill(route, who.id)
			if c.query != "" {
				path += "?" + fx.fill(c.query, who.id)
			}
			got, out := api.call(method, path, who.token, c, fx.fillAny(c.body, who.id))
			switch c.kind {
			case refuse:
				if got != http.StatusForbidden && got != http.StatusNotFound {
					t.Errorf("%s by %s with league B ids: status %d, want 403/404 (body %.200s)", key, who.name, got, out)
				}
			case superOnly:
				if got != http.StatusForbidden {
					t.Errorf("%s by %s: status %d, want 403 (body %.200s)", key, who.name, got, out)
				}
			case noLeak:
				if got >= 500 {
					t.Errorf("%s by %s: status %d (body %.200s)", key, who.name, got, out)
				}
				for _, n := range needles {
					if strings.Contains(out, n) {
						t.Errorf("%s by %s: answer mentions league B (%q)", key, who.name, n)
					}
				}
			}
		}
	}

	// Mixing ids: league A's own resources pointing at league B's.
	t.Run("league A resources referencing league B", func(t *testing.T) {
		txA := created(tokenA, "POST", "/leagues/"+a.leagueID+"/finance/transactions", map[string]any{
			"team_id": a.teamIDs[0], "transaction_type": "team_registration", "description": "Inscripción Alfa", "amount": "900", "is_income": false,
		})
		suspA := created(tokenA, "POST", "/suspensions", map[string]any{
			"player_id": a.players[a.teamIDs[0]][0], "team_id": a.teamIDs[0], "suspension_type": "other", "reason": "Alfa", "matches_to_serve": 1,
		})
		rejected := func(method, path string, body any) {
			t.Helper()
			got, out := api.call(method, "/api/v1"+path, tokenA, isolationCase{}, body)
			if got < 400 || got >= 500 {
				t.Errorf("%s %s: status %d, want 4xx (body %.200s)", method, path, got, out)
			}
		}
		fin := "/leagues/" + a.leagueID + "/finance"
		rejected("GET", fin+"/transactions/"+txB, nil)
		rejected("POST", fin+"/transactions/"+txB+"/pay", map[string]any{"amount": "1", "payment_method": "cash"})
		rejected("GET", fin+"/teams/"+teamB+"/balance", nil)
		rejected("GET", fin+"/teams/"+teamB+"/transactions", nil)
		rejected("POST", fin+"/matches/"+matchB+"/generate-fines", nil)
		rejected("POST", fin+"/transactions", map[string]any{
			"team_id": teamB, "transaction_type": "team_registration", "description": "Colada", "amount": "1", "is_income": false,
		})
		rejected("POST", fin+"/transactions", map[string]any{
			"team_id": a.teamIDs[0], "player_id": playerB, "transaction_type": "player_registration", "description": "Colada", "amount": "1", "is_income": false,
		})
		rejected("POST", fin+"/transactions", map[string]any{
			"team_id": a.teamIDs[0], "match_id": matchB, "transaction_type": "referee", "description": "Colada", "amount": "1", "is_income": false,
		})
		rejected("PUT", "/leagues/"+b.leagueID+"/finance/transactions/"+txA, map[string]any{"description": "Movida"})
		rejected("POST", "/suspensions", map[string]any{
			"player_id": playerB, "team_id": a.teamIDs[0], "suspension_type": "other", "reason": "Colada", "matches_to_serve": 1,
		})
		rejected("POST", "/suspensions", map[string]any{
			"player_id": a.players[a.teamIDs[0]][0], "team_id": teamB, "suspension_type": "other", "reason": "Colada", "matches_to_serve": 1,
		})
		rejected("POST", "/suspensions/"+suspA+"/apply-to-match?match_id="+matchB, nil)
		rejected("POST", "/knowledge/triggers", map[string]any{
			"trigger_type": "standings_update", "league_id": a.leagueID, "tournament_id": b.tournamentID,
		})
		rejected("POST", "/knowledge/embeddings", map[string]any{
			"league_id": a.leagueID, "tournament_id": b.tournamentID, "content_type": "resultados", "content_text": "colado",
		})
		rejected("POST", "/notifications/leagues/"+a.leagueID, map[string]any{"league_id": a.leagueID, "tournament_id": b.tournamentID, "round": 1})
		rejected("POST", "/leagues/"+a.leagueID+"/whatsapp-links", map[string]any{
			"phone_number": randomPhone(), "role": "user", "preferred_language": "es", "tournament_id": b.tournamentID,
		})
		rejected("POST", "/leagues/"+a.leagueID+"/sponsors", map[string]any{"name": "Colado", "tier": "oro", "tournament_id": b.tournamentID})
		rejected("POST", "/leagues/"+a.leagueID+"/players/qr-batch", map[string]any{"players": []map[string]any{{"id": playerB}}})
	})

	// The assistant of league A's users only sees league A.
	t.Run("assistant answers from the caller's league only", func(t *testing.T) {
		for _, who := range callers {
			api.must(http.StatusOK, "POST", "/agent/messages", who.token, map[string]any{
				"message": "Dame la tabla, los goleadores, el calendario y el reglamento de la liga Beta",
			})
		}
		prompts := llm.all()
		if len(prompts) == 0 {
			t.Fatal("the assistant never called the LLM: the test is not exercising it")
		}
		sawOwnLeague := false
		for _, p := range prompts {
			if strings.Contains(p, "Alfa Equipo") {
				sawOwnLeague = true
			}
			for _, n := range needles {
				if strings.Contains(p, n) {
					t.Errorf("prompt sent to the LLM for a league A user mentions league B (%q)", n)
				}
			}
		}
		// The prompts must carry league A's own data, or the check above
		// proves nothing.
		if !sawOwnLeague {
			t.Errorf("no prompt carried league A's data: %v", prompts)
		}
	})

	// League B is untouched and nothing was sent on its behalf.
	if after := leagueDigest(t, pool, b.leagueID); after != before {
		t.Errorf("league B data changed:\nbefore\n%s\nafter\n%s", before, after)
	}
	if files := listFiles(t, storageDir); strings.Join(files, ",") != strings.Join(filesBefore, ",") {
		t.Errorf("stored files changed: before %v, after %v", filesBefore, files)
	}
	if sent := kapso.all()[kapsoBefore:]; len(sent) != 0 {
		t.Errorf("%d WhatsApp requests sent while league A called league B's routes: %v", len(sent), sent)
	}

	// Signed links to league B's document.
	t.Run("signed document links", func(t *testing.T) {
		link := api.must(http.StatusOK, "GET", "/storage/url?key="+url.QueryEscape(upload.Key), tokenB, nil)
		raw, _ := link["url"].(string)
		u, err := url.Parse(raw)
		if err != nil || raw == "" {
			t.Fatalf("league B admin got no signed link: %v", link)
		}
		download := func(q url.Values) int {
			got, _ := api.call("GET", "/api/v1/storage/download?"+q.Encode(), "", isolationCase{}, nil)
			return got
		}
		if got := download(u.Query()); got != http.StatusOK {
			t.Fatalf("valid signed link: status %d, want 200", got)
		}
		tampered := u.Query()
		tampered.Set("sig", strings.Repeat("0", len(tampered.Get("sig"))))
		if got := download(tampered); got == http.StatusOK {
			t.Error("tampered signature opened the document")
		}
		later := u.Query()
		later.Set("exp", fmt.Sprint(time.Now().Add(24*time.Hour).Unix()))
		if got := download(later); got == http.StatusOK {
			t.Error("extended expiry opened the document")
		}
		other := u.Query()
		other.Set("key", strings.Replace(upload.Key, playerB, a.players[a.teamIDs[0]][0], 1))
		if got := download(other); got == http.StatusOK {
			t.Error("a signature for one key opened another key")
		}
		// An expired link, signed with the server's own key.
		store, err := storage.NewFSStore(filepath.Join(storageDir, "public"), filepath.Join(storageDir, "private"),
			"http://localhost/api/v1/storage/download", storage.DeriveKey(secret, "storage-download-v1"))
		if err != nil {
			t.Fatal(err)
		}
		expiredRaw, err := store.PresignGet(context.Background(), upload.Key, -time.Minute)
		if err != nil {
			t.Fatal(err)
		}
		expired, _ := url.Parse(expiredRaw)
		if got := download(expired.Query()); got == http.StatusOK {
			t.Error("expired signed link opened the document")
		}
	})
}

// randomPhone returns a fresh E.164 number: the test database is shared by
// runs and a phone can be linked only once.
func randomPhone() string {
	return fmt.Sprintf("5255%08d", uuid.New().ID()%100000000)
}

func listFiles(t *testing.T, root string) []string {
	t.Helper()
	var out []string
	err := filepath.Walk(root, func(p string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}
		if !info.IsDir() {
			rel, _ := filepath.Rel(root, p)
			out = append(out, rel)
		}
		return nil
	})
	if err != nil {
		t.Fatal(err)
	}
	sort.Strings(out)
	return out
}
