package auth

import (
	"context"
	"crypto/rand"
	"net/http"
	"net/http/httptest"
	"testing"
)

const preparePath = "/api/v1/auth/refresh?phase=prepare"
const confirmPath = "/api/v1/auth/refresh?phase=confirm"

func stagedFixture(t *testing.T) (*Service, *http.Cookie) {
	t.Helper()
	s := accountFixture(t)
	key := make([]byte, 32)
	rand.Read(key)
	if err := s.ConfigureRefreshKey(key); err != nil {
		t.Fatal(err)
	}
	_, refresh := tokenPair(t, s, "interrupted@example.test")
	return s, refresh
}

func TestStagedRefreshSurvivesLostResponses(t *testing.T) {
	s, original := stagedFixture(t)
	post := func(cookie *http.Cookie, path string, code int) *httptest.ResponseRecorder {
		t.Helper()
		out := request(t, s, s.Refresh, "POST", path, nil, cookie, false)
		expectStatus(t, out, code)
		return out
	}
	// Drop the first response entirely. The old credential still works.
	post(original, preparePath, 202)
	prepared := post(original, preparePath, 202)
	if len(prepared.Result().Cookies()) != 1 || prepared.Body.Len() != 0 {
		t.Fatal("prepare issued access or exposed data")
	}
	next := responseCookie(t, prepared, refreshCookieName)
	if !next.HttpOnly || next.Path != "/api/v1/auth" || !next.Expires.Equal(original.Expires) {
		t.Fatal("prepare changed cookie scope or extended lifetime")
	}
	// Reload before confirmation, then lose the successful commit response.
	post(next, preparePath, 202)
	post(next, confirmPath, 200)
	post(next, confirmPath, 409)
	if _, err := s.db.Exec(context.Background(), `UPDATE auth_refresh_tokens SET consumed_at=now()-interval '2 days' WHERE consumed_at IS NOT NULL`); err != nil {
		t.Fatal(err)
	}
	// Resume outside the replay grace using only the browser's staged cookie.
	retry := post(next, preparePath, 202)
	committed := post(responseCookie(t, retry, refreshCookieName), confirmPath, 200)
	access := responseCookie(t, committed, accessCookieName)
	principal(t, s, access)
	// A genuine replay still revokes the family.
	replayed := post(original, preparePath, 401)
	if len(replayed.Result().Cookies()) != 0 {
		t.Fatal("delayed rejection overwrites a newer login")
	}
	expectStatus(t, request(t, s, s.Me, "GET", "/me", nil, access, true), 401)
}

func TestStageTamperingConcurrentTabsAndLogout(t *testing.T) {
	s, original := stagedFixture(t)
	stage := func() *http.Cookie {
		out := request(t, s, s.Refresh, "POST", preparePath, nil, original, false)
		expectStatus(t, out, 202)
		return responseCookie(t, out, refreshCookieName)
	}
	first, second := stage(), stage()
	invalid := *first
	invalid.Value = first.Value[:64] + second.Value[64:]
	expectStatus(t, request(t, s, s.Refresh, "POST", confirmPath, nil, &invalid, false), 401)
	winner := request(t, s, s.Refresh, "POST", confirmPath, nil, first, false)
	expectStatus(t, winner, 200)
	loser := request(t, s, s.Refresh, "POST", confirmPath, nil, second, false)
	expectStatus(t, loser, 409)
	if len(loser.Result().Cookies()) > 0 {
		t.Fatal("lost race overwrote winning cookie")
	}
	access := responseCookie(t, winner, accessCookieName)
	principal(t, s, access)
	pending := responseCookie(t, request(t, s, s.Refresh, "POST", preparePath, nil, responseCookie(t, winner, refreshCookieName), false), refreshCookieName)
	callback := httptest.NewRequest("GET", "/callback", nil)
	callback.AddCookie(pending)
	if family, err := s.browserSessionDigest(callback); err != nil || len(family) == 0 {
		t.Fatalf("lost pending OAuth binding: %v", err)
	}
	expectStatus(t, request(t, s, s.Logout, "POST", "/api/v1/auth/logout", nil, pending, false), 204)
	expectStatus(t, request(t, s, s.Refresh, "POST", confirmPath, nil, pending, false), 401)
	expectStatus(t, request(t, s, s.Me, "GET", "/me", nil, access, true), 401)
}
