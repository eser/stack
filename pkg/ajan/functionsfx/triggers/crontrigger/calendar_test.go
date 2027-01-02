// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package crontrigger_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/eser/stack/pkg/ajan/functionsfx/triggers"
	"github.com/eser/stack/pkg/ajan/functionsfx/triggers/crontrigger"
	"github.com/eser/stack/pkg/ajan/workerfx"
)

func TestCalendarTrigger(t *testing.T) {
	t.Parallel()
	c, err := workerfx.CompileSchedule("* * * * *", "UTC", 0)
	if err != nil {
		t.Fatal(err)
	}
	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()
	now := time.Unix(0, 0)
	var ticks []int64
	trigger := crontrigger.CalendarTrigger{
		Name: "test", Schedule: c,
		Now:   func() time.Time { return now },
		Sleep: func(_ context.Context, d time.Duration) error { now = now.Add(d); return nil },
		Run: func(_ context.Context, ev triggers.CronEvent) error {
			ticks = append(ticks, ev.ScheduledTime.Unix())
			now = now.Add(150 * time.Second)
			if len(ticks) == 2 {
				cancel()
			}
			return nil
		},
	}
	if !errors.Is(trigger.Serve(ctx), context.Canceled) || len(ticks) != 2 || ticks[0] != 60 || ticks[1] != 240 {
		t.Fatal(ticks)
	}
}
