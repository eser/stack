// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package streamfx

import "testing"

func TestParts(t *testing.T) {
	parts, err := PlanParts(5, 3)
	if err != nil || len(parts) != 2 || parts[1] != (Part{2, 3, 5}) {
		t.Fatal(parts, err)
	}
	if _, err := PlanParts(10001, 1); err == nil {
		t.Fatal("missing bound")
	}
}
