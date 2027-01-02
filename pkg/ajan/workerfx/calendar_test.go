// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package workerfx_test

import (
	"testing"
	"time"

	"github.com/eser/stack/pkg/ajan/workerfx"
)

func TestCalendar(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct{ expr, after, want string }{
		{"30 2 * * *", "2026-03-08T05:00:00Z", "2026-03-09T06:30:00Z"},
		{"30 1 * * *", "2026-11-01T05:30:00Z", "2026-11-02T06:30:00Z"},
		{"*/15 9 * JAN MON-FRI", "2026-01-02T14:00:00Z", "2026-01-02T14:15:00Z"},
		{"0 9 1,3 * 7", "2026-01-03T14:00:00Z", "2026-01-04T14:00:00Z"},
	} {
		c, err := workerfx.CompileSchedule(tc.expr, "America/New_York", 0)
		if err != nil {
			t.Fatal(err)
		}
		a, err := time.Parse(time.RFC3339, tc.after)
		if err != nil {
			t.Fatal(err)
		}
		next, ok := c.Next(a)
		if !ok || next.UTC().Format(time.RFC3339) != tc.want {
			t.Errorf("%s got %v", tc.expr, next)
		}
	}
	for _, expr := range []string{"* * *", "0 25 * * *", "*/0 * * * *", "0 0 32 * *", "1-0 * * * *"} {
		if _, err := workerfx.CompileSchedule(expr, "UTC", 0); err == nil {
			t.Errorf("accepted %s", expr)
		}
	}
	c, err := workerfx.CompileSchedule("* * * * *", "UTC", 3*time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	if n, ok := c.Following(time.Unix(0, 0)); !ok || n.Unix() != 180 {
		t.Fatal(n)
	}
	zoned, err := workerfx.CompileSchedule("0 9 * * *", "Asia/Kathmandu", 2*time.Hour)
	if err != nil {
		t.Fatal(err)
	}
	start := time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)
	if n, ok := zoned.Following(start); !ok || !n.Equal(start.Add(195*time.Minute)) {
		t.Fatal(n)
	}
	bad, err := workerfx.CompileSchedule("0 0 31 FEB *", "UTC", 0)
	if err != nil {
		t.Fatal(err)
	}
	if _, ok := bad.Next(time.Unix(0, 0)); ok {
		t.Fatal("impossible date")
	}
}
