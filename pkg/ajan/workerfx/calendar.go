// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package workerfx

import (
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"
)

// Calendar is a five-field cron expression evaluated in a named time zone.
type Calendar struct {
	fields   [5]uint64
	location *time.Location
	minimum  time.Duration
}

type fieldRange struct {
	low, high int
	names     string
}

func (r fieldRange) parse(s string) (int, error) {
	if len(s) == 3 {
		for i, name := range strings.Fields(r.names) {
			if strings.EqualFold(name, s) {
				return r.low + i, nil
			}
		}
	}
	n, err := strconv.Atoi(s)
	if err != nil || n < r.low || n > r.high || strings.HasPrefix(s, "+") {
		return 0, fmt.Errorf("expected %d through %d, got %q", r.low, r.high, s)
	}
	return n, nil
}

func (r fieldRange) mask(s string) (uint64, error) {
	var bits uint64
	for item := range strings.SplitSeq(s, ",") {
		part, str, stepped := strings.Cut(item, "/")
		step := 1
		if stepped {
			var err error
			step, err = strconv.Atoi(str)
			if err != nil || step < 1 || step > r.high-r.low+1 {
				return 0, fmt.Errorf("invalid step %q", str)
			}
		}
		lo, hi := r.low, r.high
		if part != "*" {
			a, b, span := strings.Cut(part, "-")
			if stepped && !span {
				return 0, errors.New("step requires a range or wildcard")
			}
			var err error
			lo, err = r.parse(a)
			if err != nil {
				return 0, err
			}
			hi = lo
			if span {
				hi, err = r.parse(b)
				if err != nil || lo > hi {
					return 0, fmt.Errorf("invalid range %q", part)
				}
			}
		}
		for i := lo; i <= hi; i += step {
			bits |= 1 << i
		}
	}
	return bits, nil
}

// CompileSchedule accepts minute, hour, day, month and weekday. A minimum
// interval suppresses occurrences too close to the previous scheduled time.
func CompileSchedule(expr, zone string, minimum time.Duration) (*Calendar, error) {
	parts := strings.Fields(expr)
	if len(parts) != 5 || zone == "" || zone == "Local" || minimum < 0 {
		return nil, errors.New("expected five fields, a named zone and a nonnegative interval")
	}
	loc, err := time.LoadLocation(zone)
	if err != nil {
		return nil, fmt.Errorf("load zone: %w", err)
	}
	c := &Calendar{location: loc, minimum: minimum}
	ranges := []fieldRange{{0, 59, ""}, {0, 23, ""}, {1, 31, ""}, {1, 12, "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC"}, {0, 7, "SUN MON TUE WED THU FRI SAT"}}
	for i, r := range ranges {
		mask, e := r.mask(parts[i])
		if e != nil {
			return nil, fmt.Errorf("field %d: %w", i+1, e)
		}
		c.fields[i] = mask
	}
	if c.fields[4]&(1<<7) != 0 {
		c.fields[4] |= 1
	}
	return c, nil
}

func (c *Calendar) matches(t time.Time) bool {
	f := c.fields
	if f[3]&(1<<t.Month()) == 0 || f[1]&(1<<t.Hour()) == 0 || f[0]&(1<<t.Minute()) == 0 {
		return false
	}
	day, week := f[2]&(1<<t.Day()) != 0, f[4]&(1<<t.Weekday()) != 0
	if f[2] == 0xfffffffe || f[4]&127 == 127 {
		return day && week
	}
	return day || week
}

// During a backward transition skip the second copy of the repeated interval.
func repeatedMinute(t time.Time) bool {
	start, _ := t.ZoneBounds()
	if start.IsZero() {
		return false
	}
	_, before := start.Add(-time.Second).Zone()
	_, after := t.Zone()
	return before > after && t.Sub(start) < time.Duration(before-after)*time.Second
}

// Next returns the first eligible minute after the supplied instant. Iterating
// real instants skips missing wall times. Eight years cover leap-day gaps.
func (c *Calendar) Next(after time.Time) (time.Time, bool) {
	return c.next(after, 0)
}

func (c *Calendar) next(after time.Time, minimum time.Duration) (time.Time, bool) {
	cursor := after.In(c.location).Truncate(time.Minute).Add(time.Minute)
	if earliest := after.In(c.location).Add(minimum); cursor.Before(earliest) {
		cursor = earliest.Truncate(time.Minute)
		if cursor.Before(earliest) {
			cursor = cursor.Add(time.Minute)
		}
	}
	end := cursor.AddDate(8, 0, 0)
	for cursor.Before(end) {
		if c.matches(cursor) && !repeatedMinute(cursor) {
			return cursor, true
		}
		step := time.Minute
		if c.fields[3]&(1<<cursor.Month()) == 0 || c.fields[1]&(1<<cursor.Hour()) == 0 || (c.fields[4]&127 == 127 && c.fields[2]&(1<<cursor.Day()) == 0) {
			step = time.Duration(60-cursor.Minute()) * time.Minute
			if _, change := cursor.ZoneBounds(); !change.IsZero() && change.After(cursor) && change.Before(cursor.Add(step)) {
				step = change.Sub(cursor)
			}
		}
		cursor = cursor.Add(step)
	}
	return time.Time{}, false
}

// Following applies the minimum interval to the last scheduled occurrence.
func (c *Calendar) Following(last time.Time) (time.Time, bool) { return c.next(last, c.minimum) }
