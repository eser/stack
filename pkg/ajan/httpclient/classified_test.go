// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package httpclient

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

func TestResponsePolicy(t *testing.T) {
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Retry-After", "25")
		w.WriteHeader(403)
		if r.URL.Path == "/limit" {
			_, _ = io.WriteString(w, "/limit")
		} else {
			_, _ = io.WriteString(w, "/deny")
		}
	}))
	defer server.Close()
	var waited time.Duration
	p := ResponsePolicy{Attempts: 3, MaxDelay: time.Second, Wait: func(_ context.Context, d time.Duration) error { waited = d; return nil }, Retry: func(_ int, b []byte) bool { return string(b) == "/limit" }}
	res, err := p.DoClassified(t.Context(), server.Client(), func(ctx context.Context, i int) (*http.Request, error) {
		path := "/deny"
		if i == 1 {
			path = "/limit"
		}
		return http.NewRequestWithContext(ctx, "GET", server.URL+path, nil)
	})
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = res.Body.Close() }()
	b, err := io.ReadAll(res.Body)
	if err != nil || string(b) != "/deny" || waited != time.Second {
		t.Fatal(err, string(b), waited)
	}
}
