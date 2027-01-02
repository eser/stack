// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package workerfx

import (
	"errors"
	"time"
)

// Shift spans [start,end) in local wall-clock minutes.
type Shift struct {
	Start int `json:"start"`
	End   int `json:"end"`
}

// WorkWindow describes inclusive local dates with a Sunday-first week.
type WorkWindow struct {
	From       string             `json:"from"`
	To         string             `json:"to"`
	Week       [][]Shift          `json:"week"` // Sunday first
	Exclusions map[string][]Shift `json:"exclusions,omitempty"`
}

// Availability counts working dates and remaining local minutes.
type Availability struct {
	Days    int `json:"days"`
	Minutes int `json:"minutes"`
}

var ErrWorkWindow = errors.New("invalid work window")

func markMinutes(mask *[1440]bool, shifts []Shift, value bool) error {
	if len(shifts) > 1440 {
		return ErrWorkWindow
	}
	for _, s := range shifts {
		if s.Start < 0 || s.End > 1440 || s.Start >= s.End {
			return ErrWorkWindow
		}
		for n := s.Start; n < s.End; n++ {
			mask[n] = value
		}
	}
	return nil
}

// WorkingTime counts inclusive civil dates, never elapsed DST hours.
func WorkingTime(w *WorkWindow) (Availability, error) {
	var result Availability
	if w == nil || len(w.Week) != 7 || len(w.Exclusions) > 3660 {
		return result, ErrWorkWindow
	}
	start, e := time.Parse(time.DateOnly, w.From)
	end, err := time.Parse(time.DateOnly, w.To)
	if e != nil || err != nil || end.Before(start) || end.Sub(start) >= 3660*24*time.Hour {
		return result, ErrWorkWindow
	}
	var week [7][1440]bool
	for i, s := range w.Week {
		if err := markMinutes(&week[i], s, true); err != nil {
			return result, err
		}
	}
	for date, shifts := range w.Exclusions {
		if _, err := time.Parse(time.DateOnly, date); err != nil || markMinutes(&[1440]bool{}, shifts, false) != nil {
			return result, ErrWorkWindow
		}
	}
	for d := start; !d.After(end); d = d.AddDate(0, 0, 1) {
		day := week[d.Weekday()]
		if err := markMinutes(&day, w.Exclusions[d.Format(time.DateOnly)], false); err != nil {
			return Availability{}, err
		}
		before := result.Minutes
		for _, v := range day {
			if v {
				result.Minutes++
			}
		}
		if result.Minutes > before {
			result.Days++
		}
	}
	return result, nil
}
