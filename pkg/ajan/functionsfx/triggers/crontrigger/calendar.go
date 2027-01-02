// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package crontrigger

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/eser/stack/pkg/ajan/clockfx"
	"github.com/eser/stack/pkg/ajan/functionsfx"
	"github.com/eser/stack/pkg/ajan/functionsfx/triggers"
	"github.com/eser/stack/pkg/ajan/workerfx"
)

// CalendarTrigger runs serially and skips ticks missed during execution.
type CalendarTrigger struct {
	Name     string
	Schedule *workerfx.Calendar
	Run      functionsfx.Trigger[triggers.CronEvent, error]
	Now      func() time.Time
	Sleep    func(context.Context, time.Duration) error
}

// Serve schedules callbacks serially until cancellation or failure.
func (c CalendarTrigger) Serve(ctx context.Context) error {
	if c.Schedule == nil || c.Run == nil {
		return errors.New("calendar trigger requires schedule and handler")
	}
	if c.Now == nil {
		c.Now = time.Now
	}
	if c.Sleep == nil {
		c.Sleep = clockfx.Sleep
	}
	next, ok := c.Schedule.Next(c.Now())
	for ok {
		if err := ctx.Err(); err != nil {
			return err
		}
		if wait := next.Sub(c.Now()); wait > 0 {
			if err := c.Sleep(ctx, wait); err != nil {
				return fmt.Errorf("wait for %s: %w", c.Name, err)
			}
			continue
		}
		if err := c.Run(ctx, triggers.CronEvent{Name: c.Name, ScheduledTime: next}); err != nil {
			return fmt.Errorf("run %s: %w", c.Name, err)
		}
		next, ok = c.Schedule.Following(next)
		if now := c.Now(); ok && !next.After(now) {
			next, ok = c.Schedule.Next(now)
		}
	}
	return errors.New("calendar has no next occurrence")
}
