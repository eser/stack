// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package httpfx

import (
	"context"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestBatchDecisions(t *testing.T) {
	calls := 0
	policy := BatchPolicy[int, int]{Limit: 3, Load: func(_ context.Context, keys []int) (map[int]int, error) {
		calls++
		if len(keys) != 2 {
			t.Fatal(keys)
		}
		return map[int]int{1: 1, 4: 1}, nil
	}, Allow: func(_, n int) bool { return n == 1 }}
	got, err := policy.Decide(t.Context(), []int{1, 2, 1})
	if err != nil || calls != 1 || !got[1] || got[2] || len(got) != 2 {
		t.Fatal(got, err)
	}
}
func TestTelemetryBounds(t *testing.T) {
	entered := make(chan struct{})
	release := make(chan struct{})
	h, err := TelemetryHandler(3, 1, time.Second, func(ctx context.Context, _ []byte) error {
		close(entered)
		select {
		case <-release:
			return nil
		case <-ctx.Done():
			return ctx.Err()
		}
	})
	if err != nil {
		t.Fatal(err)
	}
	request := func(data string) int {
		w := httptest.NewRecorder()
		h.ServeHTTP(w, httptest.NewRequest("POST", "/", strings.NewReader(data)))
		return w.Code
	}
	if request("long") != 413 {
		t.Fatal("accepted oversize body")
	}
	done := make(chan int, 1)
	go func() { done <- request("ok") }()
	select {
	case <-entered:
	case <-time.After(time.Second):
		t.Fatal("sink did not start")
	}
	busy := request("two")
	close(release)
	if busy != 429 || <-done != 204 {
		t.Fatal("unexpected admission")
	}
}
