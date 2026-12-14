package auth

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"errors"
	"net/http"
	"time"
)

// Derive a purpose-specific key shared across API replicas. No signing
// material is sent to clients or stored with the token hashes.
func (s *Service) ConfigureRefreshKey(masterKey []byte) error {
	if len(masterKey) != 32 {
		return errors.New("a 32-byte master key is required for staged refresh")
	}
	k := hmac.New(sha256.New, masterKey)
	k.Write([]byte("lester/auth/refresh-signing/v1"))
	s.refreshSigningKey = k.Sum(nil)
	return nil
}

// A staged cookie carries the next random credential and a signed reference
// to its predecessor, never the predecessor itself. Only commit after the
// browser proves receipt. Losing either response then leaves a usable cookie.
type refreshCredential struct {
	digest, parent, next []byte
}

func (s *Service) stageSignature(parent, next []byte) []byte {
	mac := hmac.New(sha256.New, s.refreshSigningKey)
	mac.Write([]byte("lester/refresh-stage/v1\x00"))
	mac.Write(parent)
	mac.Write(next)
	return mac.Sum(nil)
}

func (s *Service) readRefresh(r *http.Request) refreshCredential {
	cookie, err := r.Cookie(refreshCookieName)
	if err != nil {
		return refreshCredential{}
	}
	raw, err := base64.RawURLEncoding.DecodeString(cookie.Value)
	if err != nil {
		return refreshCredential{}
	}
	switch len(raw) {
	case 32:
		return refreshCredential{digest: tokenDigest(string(raw))}
	case 96:
		parent, next, signature := raw[:32], raw[32:64], raw[64:]
		if len(s.refreshSigningKey) != 32 || !hmac.Equal(signature, s.stageSignature(parent, next)) {
			return refreshCredential{}
		}
		return refreshCredential{digest: tokenDigest(string(next)), parent: parent, next: next}
	default:
		return refreshCredential{}
	}
}

func (s *Service) stageRefresh(w http.ResponseWriter, parent, next []byte, expires time.Time) {
	raw := make([]byte, 0, 96)
	raw = append(raw, parent...)
	raw = append(raw, next...)
	raw = append(raw, s.stageSignature(parent, next)...)
	http.SetCookie(w, &http.Cookie{Name: refreshCookieName, Value: base64.RawURLEncoding.EncodeToString(raw),
		Path: "/api/v1/auth", HttpOnly: true, Secure: s.secure, SameSite: http.SameSiteLaxMode, Expires: expires})
	w.WriteHeader(http.StatusAccepted)
}
