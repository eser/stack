// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

type releaseTransport func(*http.Request) (*http.Response, error)

func (f releaseTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestReleaseLookup(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct{ name, location, primary, secondary, want string }{
		{"public redirect", "/eser/stack/releases/tag/v6.1.1", "one", "two", ""},
		{"wrong host", "https://example.org/eser/stack/releases/tag/v9.9.9", "one", "two", "Bearer one"},
		{"wrong repository", "/other/stack/releases/tag/v9.9.9", "", "two", "Bearer two"},
		{"malformed tag", "/eser/stack/releases/tag/v1.2.3/other", "", "", ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			t.Parallel()
			e := testEnv(t)
			e.getenv = func(name string) string {
				return map[string]string{"GH_TOKEN": tc.primary, "GITHUB_TOKEN": tc.secondary}[name]
			}
			var calls int
			e.httpClient.Transport = releaseTransport(func(r *http.Request) (*http.Response, error) {
				calls++
				res := &http.Response{Request: r, Header: make(http.Header), Body: io.NopCloser(strings.NewReader(`{"tag_name":"v6.1.1"}`))}
				switch r.URL.String() {
				case defaultReleases().web:
					if r.Header.Get("Authorization") != "" {
						t.Error("credentials sent on public request")
					}
					res.StatusCode = http.StatusFound
					res.Header.Set("Location", tc.location)
				case defaultReleases().latest:
					if r.Header.Get("Authorization") != tc.want {
						t.Error("wrong API authorization")
					}
					res.StatusCode = http.StatusOK
				default:
					t.Fatalf("followed redirect %s", r.URL)
				}
				return res, nil
			})
			v, err := latestVersion(t.Context(), e)
			if err != nil || v != "6.1.1" || calls != map[bool]int{true: 1, false: 2}[tc.name == "public redirect"] {
				t.Fatalf("version %s, %d requests, %v", v, calls, err)
			}
		})
	}
}

func TestUpdateHTTPFailures(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		code        int
		retry, want string
	}{
		{403, "", "Forbidden"}, {404, "", "Not Found"}, {429, "12", "retry in 12 seconds"}, {403, "Wed, 21 Oct 2015 07:28:00 GMT", "retry after"}, {500, "", "Internal Server Error"},
	} {
		r := &http.Response{StatusCode: tc.code, Header: make(http.Header)}
		r.Header.Set("Retry-After", tc.retry)
		err := releaseHTTPError(r, "latest")
		if !strings.Contains(err.Error(), tc.want) || errors.Is(err, errMissingArchive) {
			t.Error(err)
		}
	}
	e := testEnv(t)
	e.httpClient.Transport = releaseTransport(func(*http.Request) (*http.Response, error) { return nil, context.DeadlineExceeded })
	if _, err := latestVersion(t.Context(), e); !errors.Is(err, context.DeadlineExceeded) {
		t.Fatal(err)
	}
}

func TestManagedUpdate(t *testing.T) {
	t.Parallel()
	for _, path := range []string{"node_modules/eser/eser", "Cellar/eser/1/bin/eser", "nix/store/build/bin/eser", strings.Repeat("a", 64) + "/eser-v4.5.2-darwin-arm64-eser", "windows/eser.exe"} {
		t.Run(path, func(t *testing.T) {
			t.Parallel()
			e := testEnv(t)
			home := t.TempDir()
			e.homeDir = func() (string, error) { return home, nil }
			base := filepath.Join(home, filepath.FromSlash(path))
			if strings.HasSuffix(path, ".exe") {
				e.goos = "windows"
			}
			if err := os.MkdirAll(filepath.Dir(base), 0700); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(base, []byte("original"), 0600); err != nil {
				t.Fatal(err)
			}
			e.executable = func() (string, error) { return base, nil }
			for i := 3; i < 5; i++ {
				tag := fmt.Sprintf("4.5.%d", i)
				if _, err := replaceSelf(e, []byte(tag), tag); err != nil {
					t.Fatal(err)
				}
				e.executable = func() (string, error) { return base, nil }
				file, err := activeUpdate(e)
				if err != nil || file == "" {
					t.Fatalf("active file: %s, %v", file, err)
				}
				if got, err := os.ReadFile(base); err != nil || string(got) != "original" { //nolint:gosec // The fixture lives under t.TempDir().
					t.Fatal("managed file changed")
				}
				e.runProcess = func(_ context.Context, _ *env, name string, args []string, _ string) (int, error) {
					if name != file || strings.Join(args, " ") != "system version" {
						t.Fatal("wrong child invocation")
					}
					return 17, nil
				}
				if runInstalled(t.Context(), e, []string{"system", "version"}) != 17 {
					t.Fatal("lost child status")
				}
				e.executable = func() (string, error) { return file, nil }
				if nested, err := activeUpdate(e); err != nil || nested != "" {
					t.Fatal("nested update")
				}
			}
			file, err := e.executable()
			if err != nil {
				t.Fatal(err)
			}
			e.executable = func() (string, error) { return base, nil }
			e.version = "4.5.5"
			if older, err := activeUpdate(e); err != nil || older != "" {
				t.Fatal("downgrade")
			}
			e.version = "4.5.2"
			if err := os.WriteFile(file, []byte("tampered"), 0600); err != nil {
				t.Fatal(err)
			}
			if _, err := activeUpdate(e); !errors.Is(err, errChecksum) {
				t.Fatal(err)
			}
		})
	}
}
