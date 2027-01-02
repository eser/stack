// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package workerfx

import "testing"

func TestWorkingTime(t *testing.T) {
	w := WorkWindow{From: "2027-01-04", To: "2027-01-05", Week: [][]Shift{nil, {{540, 720}, {780, 1020}}, {{540, 600}}, nil, nil, nil, nil}, Exclusions: map[string][]Shift{"2027-01-04": {{540, 600}, {580, 620}}}}
	got, err := WorkingTime(&w)
	if err != nil || got.Minutes != 400 || got.Days != 2 {
		t.Fatal(got, err)
	}
	w.To = "2027-02-29"
	if _, err = WorkingTime(&w); err == nil {
		t.Fatal("invalid date")
	}
}
