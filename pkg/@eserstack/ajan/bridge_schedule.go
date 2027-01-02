// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

//go:build !wasip1 || eserajan_wasi

package main

import (
	"encoding/json"
	"time"

	"github.com/eser/stack/pkg/ajan/graphfx"
	"github.com/eser/stack/pkg/ajan/httpclient/resilience"
	"github.com/eser/stack/pkg/ajan/workerfx"
)

// A nil value with no error means the schedule has no further occurrence.
type scheduleAnswer struct {
	Value *int64 `json:"value"`
	Error string `json:"error,omitempty"`
}

func scheduleError(message string) string {
	return marshalResponse(scheduleAnswer{Value: nil, Error: message})
}

const maxDurationMS = 9223372036854

func bridgeCalendarNext(raw string) string {
	var r struct {
		Expression string `json:"expression"`
		After      *int64 `json:"afterMs"`
		Minimum    int64  `json:"minimumMs"`
	}
	if err := json.Unmarshal([]byte(raw), &r); err != nil {
		return scheduleError("invalid calendar request")
	}
	var answer scheduleAnswer
	if r.After == nil || *r.After < -8640000000000000 || *r.After > 8640000000000000 || r.Minimum < 0 || r.Minimum > maxDurationMS {
		return scheduleError("invalid time")
	}
	c, err := workerfx.CompileSchedule(r.Expression, "UTC", time.Duration(r.Minimum)*time.Millisecond)
	if err != nil {
		return scheduleError(err.Error())
	}
	if next, ok := c.Following(time.UnixMilli(*r.After)); ok {
		v := next.UnixMilli()
		answer.Value = &v
	}

	return marshalResponse(answer)
}

func bridgeRetryDelay(raw string) string {
	var r struct {
		Initial int64  `json:"initialMs"`
		Cap     int64  `json:"capMs"`
		Retries uint32 `json:"retries"`
		Index   uint32 `json:"index"`
	}
	if err := json.Unmarshal([]byte(raw), &r); err != nil {
		return scheduleError("invalid retry request")
	}
	var answer scheduleAnswer
	if r.Initial <= 0 || r.Cap <= 0 || r.Initial > maxDurationMS || r.Cap > maxDurationMS || r.Index == 0 {
		return scheduleError("invalid delay")
	}
	s := resilience.DelaySchedule{Initial: time.Duration(r.Initial) * time.Millisecond, Cap: time.Duration(r.Cap) * time.Millisecond, Retries: uint(r.Retries), Jitter: nil}
	if d, ok := s.Delay(uint(r.Index)); ok {
		v := d.Milliseconds()
		answer.Value = &v
	}

	return marshalResponse(answer)
}

type planningResult[T any] struct {
	Value *T     `json:"value"`
	Error string `json:"error,omitempty"`
}

func planningCall[I, O any](run func(*I) (O, error)) func(string) string {
	return func(raw string) string {
		var input I
		var answer planningResult[O]
		if len(raw) > 4<<20 || json.Unmarshal([]byte(raw), &input) != nil {
			answer.Error = "invalid planning request"
		} else if value, err := run(&input); err != nil {
			answer.Error = err.Error()
		} else {
			answer.Value = &value
		}
		return marshalResponse(answer)
	}
}
func init() {
	register("calendarWork", planningCall(workerfx.WorkingTime))
	register("graphSchedule", planningCall(func(g *graphfx.Graph) ([]graphfx.Timing, error) { return graphfx.Schedule(*g) }))
	register("calendarNext", bridgeCalendarNext)
	register("retryDelay", bridgeRetryDelay)
}
