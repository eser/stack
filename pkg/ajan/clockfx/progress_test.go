// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package clockfx_test

import (
	"context"
	"errors"
	"sync"
	"testing"
	"time"

	"github.com/eser/stack/pkg/ajan/clockfx"
)

func TestProgressDeadline(t *testing.T) {
	t.Parallel()
	var callbacks []func()
	ctx, d, cancel := clockfx.WithProgressDeadline(t.Context(), clockfx.ProgressConfig{
		Idle: time.Hour, Operation: "copy",
		Schedule: func(delay time.Duration, f func()) clockfx.Timer {
			callbacks = append(callbacks, f)
			return time.AfterFunc(delay, f)
		},
	})
	defer cancel()
	d.Progress()
	callbacks[0]()
	if ctx.Err() != nil {
		t.Fatal("stale callback cancelled renewed window")
	}
	callbacks[1]()
	if !errors.Is(context.Cause(ctx), clockfx.ErrIdle) {
		t.Fatal(context.Cause(ctx))
	}
	d.Progress()
	if len(callbacks) != 2 {
		t.Fatal("renewed after expiry")
	}
}

func TestProgressParent(t *testing.T) {
	t.Parallel()
	parent, end := context.WithCancel(t.Context())
	defer end()
	ctx, d, cancel := clockfx.WithProgressDeadline(parent, clockfx.ProgressConfig{Idle: time.Hour})
	defer cancel()
	var wg sync.WaitGroup
	for range 12 {
		wg.Go(d.Progress)
	}
	end()
	wg.Wait()
	for _, delay := range []time.Duration{0, time.Hour} {
		if !errors.Is(clockfx.Sleep(ctx, delay), context.Canceled) {
			t.Fatal("lost cancellation")
		}
	}
	if err := clockfx.Sleep(t.Context(), time.Nanosecond); err != nil {
		t.Fatal(err)
	}
}
