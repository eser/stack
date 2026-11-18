// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package workflowfx

import (
	"errors"
	"reflect"
	"testing"
)

func expressionTestEnv() map[string]any {
	var noPrev *WorkflowToolResult

	return map[string]any{
		"root":         "/r",
		"fix":          true,
		"event":        "precommit",
		"changedFiles": []string{"a.go", "b.ts"},
		"vars": map[string]any{
			"env":   "prod",
			"items": []any{1, 2.5, "x"},
			"n":     7,
			"f":     2.0,
			"u":     uint8(3),
		},
		"steps": []map[string]any{
			{"name": "s", "passed": true, "stats": map[string]any{"count": 42}},
		},
		"prev":   &StepResult{WorkflowToolResult: WorkflowToolResult{Name: "a", Passed: true}},
		"noPrev": noPrev,
		"labels": map[string]string{"team": "core"},
	}
}

func TestRunExpressionValues(t *testing.T) {
	t.Parallel()

	tests := []struct {
		expression string
		want       any
	}{
		// literals
		{`42`, 42},
		{`1_000`, 1000},
		{`2.5`, 2.5},
		{`1.5e2`, 150.0},
		{`"a\n\"b\""`, "a\n\"b\""},
		{`'it\'s'`, "it's"},
		{`"A"`, "A"},
		{`true`, true},
		{`nil`, nil},
		{`[1, "a", nil,]`, []any{1, "a", nil}},
		{`{a: 1, "b c": [2],}`, map[string]any{"a": 1, "b c": []any{2}}},
		// names and access
		{`root`, "/r"},
		{`missing`, nil},
		{`vars.env`, "prod"},
		{`vars["env"]`, "prod"},
		{`vars.missing`, nil},
		{`vars.items[0]`, 1},
		{`vars.items[-1]`, "x"},
		{`steps[0]["stats"]["count"]`, 42},
		{`steps[0].passed`, true},
		{`prev.Passed`, true},
		{`prev.Name`, "a"},
		{`noPrev?.Passed`, nil},
		{`labels.team`, "core"},
		{`changedFiles[1]`, "b.ts"},
		// len
		{`len(changedFiles)`, 2},
		{`len(vars)`, 5},
		{`len("üa")`, 2},
		{`len([])`, 0},
		// arithmetic
		{`1 + 2 * 3`, 7},
		{`(1 + 2) * 3`, 9},
		{`1 - 2 - 3`, -4},
		{`7 % 3`, 1},
		{`7 / 2`, 3.5},
		{`2 * 1.5`, 3.0},
		{`-vars.n`, -7},
		{`-(-2.5)`, 2.5},
		{`+3`, 3},
		{`vars.u + 1`, 4},
		{`"a" + "b"`, "ab"},
		// comparison
		{`1 == 1.0`, true},
		{`vars.f == 2`, true},
		{`vars.n != 7`, false},
		{`vars.n > 6.5`, true},
		{`"a" < "b"`, true},
		{`1 <= 1`, true},
		{`2 >= 3`, false},
		{`noPrev == nil`, true},
		{`prev == nil`, false},
		{`vars.items == [1, 2.5, "x"]`, true},
		// membership and strings
		{`"a.go" in changedFiles`, true},
		{`"c" not in changedFiles`, true},
		{`"env" in vars`, true},
		{`2.5 in vars.items`, true},
		{`"team" in labels`, true},
		{`"x" in missing`, false},
		{`"hello" contains "ell"`, true},
		{`"hello" startsWith "he"`, true},
		{`"hello" endsWith "x"`, false},
		// logic
		{`!fix`, false},
		{`not fix`, false},
		{`fix && event == "precommit"`, true},
		{`fix and false`, false},
		{`false || fix`, true},
		{`false or false`, false},
		{`noPrev != nil && noPrev.Passed`, false},
		{`fix || noPrev.Passed`, true},
		{`missing ?? "d"`, "d"},
		{`vars.env ?? "d"`, "prod"},
		{`fix ? "y" : "n"`, "y"},
		{`!fix ? 1 : fix ? 2 : 3`, 2},
	}

	env := expressionTestEnv()

	for _, tt := range tests {
		t.Run(tt.expression, func(t *testing.T) {
			t.Parallel()

			got, err := runExpression(tt.expression, env)
			if err != nil {
				t.Fatalf("runExpression(%q) error: %v", tt.expression, err)
			}

			if !reflect.DeepEqual(got, tt.want) {
				t.Errorf("runExpression(%q) = %#v, want %#v", tt.expression, got, tt.want)
			}
		})
	}
}

func TestRunExpressionErrors(t *testing.T) {
	t.Parallel()

	tests := []struct {
		expression string
		want       error
	}{
		{`((( invalid`, ErrExpressionSyntax},
		{`1 +`, ErrExpressionSyntax},
		{`fix ?`, ErrExpressionSyntax},
		{`fix ? 1`, ErrExpressionSyntax},
		{`"open`, ErrExpressionSyntax},
		{`"\q"`, ErrExpressionSyntax},
		{`1 # 2`, ErrExpressionSyntax},
		{`vars.`, ErrExpressionSyntax},
		{`{1: 2}`, ErrExpressionSyntax},
		{`(1)(2)`, ErrExpressionSyntax},
		{`1 2`, ErrExpressionSyntax},
		{`noPrev.Passed`, ErrExpressionEval},
		{`missing.x`, ErrExpressionEval},
		{`prev.Missing`, ErrExpressionEval},
		{`vars.items[5]`, ErrExpressionEval},
		{`vars.items["a"]`, ErrExpressionEval},
		{`"abc"[1]`, ErrExpressionEval},
		{`vars.n.x`, ErrExpressionEval},
		{`fix && 1`, ErrExpressionEval},
		{`!1`, ErrExpressionEval},
		{`-"a"`, ErrExpressionEval},
		{`1 ? 2 : 3`, ErrExpressionEval},
		{`"a" + 1`, ErrExpressionEval},
		{`1 % 0`, ErrExpressionEval},
		{`1.5 % 1`, ErrExpressionEval},
		{`1 < "a"`, ErrExpressionEval},
		{`"a" < 1`, ErrExpressionEval},
		{`1 in 2`, ErrExpressionEval},
		{`1 contains "a"`, ErrExpressionEval},
		{`len(1)`, ErrExpressionEval},
		{`len(1, 2)`, ErrExpressionEval},
		{`upper("x")`, ErrExpressionEval},
	}

	env := expressionTestEnv()

	for _, tt := range tests {
		t.Run(tt.expression, func(t *testing.T) {
			t.Parallel()

			_, err := runExpression(tt.expression, env)
			if !errors.Is(err, tt.want) {
				t.Errorf("runExpression(%q) error = %v, want %v", tt.expression, err, tt.want)
			}
		})
	}
}
