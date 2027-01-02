// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Read the redirect itself. Neither the public lookup nor the downloads need credentials.
func latestVersion(ctx context.Context, e *env) (string, error) {
	if e.releases.web != "" {
		if v, err := lookupVersion(ctx, e, e.releases.web, false); err == nil {
			return v, nil
		} else if ctx.Err() != nil {
			return "", err
		}
	}
	return lookupVersion(ctx, e, e.releases.latest, true)
}

func lookupVersion(ctx context.Context, e *env, endpoint string, api bool) (string, error) {
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return "", fmt.Errorf("create release lookup: %w", err)
	}
	if api {
		req.Header.Set("Accept", "application/vnd.github+json")
		if endpoint == defaultReleases().latest {
			token := strings.TrimSpace(e.getenv("GH_TOKEN"))
			if token == "" {
				token = strings.TrimSpace(e.getenv("GITHUB_TOKEN"))
			}
			if token != "" {
				req.Header.Set("Authorization", "Bearer "+token)
			}
		}
	}
	client := *e.httpClient
	client.CheckRedirect = func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("connect to %s: %w", endpoint, err)
	}
	defer func() { _ = resp.Body.Close() }()
	if !api {
		if resp.StatusCode >= 300 && resp.StatusCode < 400 {
			location, err := resp.Location()
			if err == nil && location.Scheme == req.URL.Scheme && location.Host == req.URL.Host && location.User == nil {
				prefix := strings.TrimSuffix(req.URL.Path, "/latest") + "/tag/"
				if tag, ok := strings.CutPrefix(location.Path, prefix); ok {
					return stableVersion(tag)
				}
			}
		}
		return "", fmt.Errorf("no release redirect from %s", endpoint)
	}
	if resp.StatusCode != http.StatusOK {
		return "", releaseHTTPError(resp, endpoint)
	}
	var release struct {
		TagName string `json:"tag_name"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 1<<20)).Decode(&release); err != nil {
		return "", fmt.Errorf("read %s: %w", endpoint, err)
	}
	return stableVersion(release.TagName)
}

func stableVersion(tag string) (string, error) {
	v := strings.TrimPrefix(tag, "v")
	parts := strings.Split(v, ".")
	if len(parts) != 3 {
		return "", errors.New("expected a stable release tag")
	}
	for _, part := range parts {
		n, err := strconv.ParseUint(part, 10, 31)
		if err != nil || strconv.FormatUint(n, 10) != part {
			return "", errors.New("invalid release version")
		}
	}
	return v, nil
}

func releaseHTTPError(resp *http.Response, resource string) error {
	status := resp.StatusCode
	retry := resp.Header.Get("Retry-After")
	if status == http.StatusTooManyRequests || status == http.StatusForbidden && (resp.Header.Get("X-RateLimit-Remaining") == "0" || retry != "") {
		hint := "retry later"
		if seconds, err := strconv.ParseUint(retry, 10, 32); err == nil {
			hint = fmt.Sprintf("retry in %d seconds", seconds)
		} else if when, err := http.ParseTime(retry); err == nil {
			hint = "retry after " + when.Local().Format(time.RFC3339)
		} else if reset, err := strconv.ParseInt(resp.Header.Get("X-RateLimit-Reset"), 10, 64); err == nil {
			hint = "retry after " + time.Unix(reset, 0).Local().Format(time.RFC3339)
		}
		return fmt.Errorf("%s: HTTP %d: GitHub rate limit exceeded, %s", resource, status, hint)
	}
	return fmt.Errorf("%s: HTTP %d %s", resource, status, http.StatusText(status))
}
