// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

//go:build !wasip1 || eserajan_wasi

package main

import (
	"encoding/json"
	"testing"
)

func TestScheduleBindings(t *testing.T) {
	t.Parallel()
	for _, tc := range []struct {
		call          func(string) string
		request, want string
	}{
		{bridgeCalendarNext, `{"expression":"0 0 * * *","afterMs":0}`, `{"value":86400000}`},
		{bridgeRetryDelay, `{"initialMs":10,"capMs":20,"index":3,"retries":2}`, `{"value":null}`},
		{bridgeRetryDelay, `{"initialMs":10,"capMs":20,"index":3}`, `{"value":20}`},
		{bridgeValidateJSON, `{"text":"true"}`, `{}`},
	} {
		if got := tc.call(tc.request); got != tc.want {
			t.Errorf("%s returned %s", tc.request, got)
		}
	}
	for _, tc := range []struct {
		call    func(string) string
		request string
	}{
		{bridgeValidateJSON, "!"}, {bridgeValidateJSON, `{"text":"[[]]","maxDepth":1}`},
		{bridgeCalendarNext, `{"expression":"0 0 * * *"}`},
		{bridgeRetryDelay, `{"initialMs":9223372036855,"capMs":50,"index":1}`},
	} {
		var a struct {
			Error string `json:"error"`
		}
		if err := json.Unmarshal([]byte(tc.call(tc.request)), &a); err != nil || a.Error == "" {
			t.Errorf("expected rejected request %s", tc.request)
		}
	}
}
