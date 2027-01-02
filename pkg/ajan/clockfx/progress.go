// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package clockfx

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"
)

// Sleep waits for a delay or returns the cancellation error of ctx.
func Sleep(ctx context.Context, delay time.Duration) error {
	if delay <= 0 {
		return ctx.Err()
	}
	timer := time.NewTimer(delay)
	defer timer.Stop()
	select {
	case <-ctx.Done():
		return ctx.Err()
	case <-timer.C:
		return nil
	}
}

var ErrIdle = errors.New("operation stopped making progress")

// Timer is the subset of time.Timer needed to retire a scheduled callback.
type Timer interface{ Stop() bool }

// AfterFunc schedules a callback asynchronously. A stopped timer may already
// have queued its callback.
type AfterFunc func(time.Duration, func()) Timer

// ProgressConfig supplies the idle budget, operation label and optional timer factory.
type ProgressConfig struct {
	Idle      time.Duration
	Operation string
	Schedule  AfterFunc
}

// ProgressDeadline renews a context's idle budget. A parent deadline still wins.
type ProgressDeadline struct {
	mu         sync.Mutex
	timer      Timer
	generation uint64
	stopped    bool
	config     ProgressConfig
	cancel     context.CancelCauseFunc
}

// WithProgressDeadline starts the idle timer. A nonpositive budget disables
// idle cancellation. Call cancel on every exit path and inspect context.Cause.
func WithProgressDeadline(parent context.Context, config ProgressConfig) (context.Context, *ProgressDeadline, context.CancelFunc) {
	ctx, cancel := context.WithCancelCause(parent)
	if config.Schedule == nil {
		config.Schedule = func(delay time.Duration, f func()) Timer { return time.AfterFunc(delay, f) }
	}
	d := &ProgressDeadline{config: config, cancel: cancel}
	d.Progress()
	stop := context.AfterFunc(ctx, d.stop)
	return ctx, d, func() { stop(); d.stop(); cancel(nil) }
}

func (d *ProgressDeadline) stop() {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.stopped = true
	if d.timer != nil {
		d.timer.Stop()
		d.timer = nil
	}
}

// Progress resets the idle window. A superseded callback cannot cancel a
// later window even when Stop reports that the old timer has fired.
func (d *ProgressDeadline) Progress() {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.stopped || d.config.Idle <= 0 {
		return
	}
	if d.timer != nil {
		d.timer.Stop()
	}
	d.generation++
	generation := d.generation
	d.timer = d.config.Schedule(d.config.Idle, func() {
		d.mu.Lock()
		defer d.mu.Unlock()
		if d.stopped || generation != d.generation {
			return
		}
		d.stopped = true
		d.cancel(fmt.Errorf("%w: %s idle for %s", ErrIdle, d.config.Operation, d.config.Idle))
	})
}
