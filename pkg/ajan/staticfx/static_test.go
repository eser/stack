// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package staticfx_test

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/eser/stack/pkg/ajan/staticfx"
)

func TestStatic(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	if err := os.Mkdir(filepath.Join(dir, "docs"), 0750); err != nil {
		t.Fatal(err)
	}
	for name, body := range map[string]string{"docs/index.html": "hello", ".env": "secret", "a&b.txt": "12345"} {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(body), 0600); err != nil {
			t.Fatal(err)
		}
	}
	handler, err := staticfx.Open(dir, true)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = handler.Close() }()
	for _, tc := range []struct {
		path, method, byteRange string
		status                  int
		body                    string
	}{
		{"/", "GET", "", 200, "a&amp;b.txt"},
		{"/docs/", "GET", "", 200, "hello"},
		{"/docs/", "HEAD", "", 200, ""},
		{"/a&b.txt", "GET", "bytes=1-2", 206, "23"},
		{"/.env", "GET", "", 404, ""},
		{"/%2eenv", "GET", "", 404, ""},
		{"/missing", "GET", "", 404, ""},
		{"/", "POST", "", 405, ""},
	} {
		req := httptest.NewRequest(tc.method, tc.path, nil)
		req.Header.Set("Range", tc.byteRange)
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, req)
		body := w.Body.String()
		if w.Code != tc.status || !strings.Contains(body, tc.body) || strings.Contains(body, ".env") || tc.method == "HEAD" && body != "" {
			t.Errorf("%s %s: %d %q", tc.method, tc.path, w.Code, body)
		}
	}
}

func TestReload(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	handler, err := staticfx.Open(dir, true)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = handler.Close() }()
	get := func() *httptest.ResponseRecorder {
		r := httptest.NewRequest(http.MethodGet, "/", nil)
		r.Header.Set("Accept", "text/html")
		w := httptest.NewRecorder()
		handler.ServeHTTP(w, r)
		return w
	}
	before := get()
	if !strings.Contains(before.Body.String(), "location.reload") {
		t.Fatal(before.Body.String())
	}
	file := filepath.Join(dir, "index.html")
	if err = os.WriteFile(file, []byte("new home"), 0600); err != nil {
		t.Fatal(err)
	}
	after := get()
	if !strings.Contains(after.Body.String(), "new home") || after.Header().Get("X-Eser-Static") == before.Header().Get("X-Eser-Static") {
		t.Fatal(after)
	}
	if err = os.Remove(file); err != nil {
		t.Fatal(err)
	}
	if strings.Contains(get().Body.String(), "new home") {
		t.Fatal("stale index")
	}
}

func TestStaticIsolation(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	if err := os.Mkdir(filepath.Join(dir, "node_modules"), 0750); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(t.TempDir(), filepath.Join(dir, "alias")); err != nil {
		t.Skipf("symlinks unavailable: %v", err)
	}
	h, err := staticfx.Open(dir, false)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = h.Close() }()
	for _, path := range []string{"/", "/node_modules/", "/alias/"} {
		r := httptest.NewRequest(http.MethodGet, path, nil)
		r.Header.Set("Accept", "text/html")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if path != "/" && w.Code != http.StatusNotFound {
			t.Errorf("%s: %d", path, w.Code)
		}
		for _, excluded := range []string{"alias", "node_modules", "location.reload"} {
			if strings.Contains(w.Body.String(), excluded) {
				t.Errorf("%s exposed %s", path, excluded)
			}
		}
	}
}
