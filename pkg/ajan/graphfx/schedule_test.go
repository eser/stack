// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package graphfx

import (
	"errors"
	"testing"
)

func TestSchedule(t *testing.T) {
	g := Graph{Nodes: []Node{{"a", 5, "x"}, {"b", 2, "x"}, {"c", 1, ""}}, Edges: []Edge{{"a", "c", "FS", 1}}}
	rows, err := Schedule(g)
	if err != nil || rows[1].LeveledStart != 5 || rows[1].Slack != 5 || !rows[0].Critical || rows[2].Finish != 7 {
		t.Fatal(rows, err)
	}
	for k, start := range map[string]float64{"SS": 1, "FS": 6, "FF": 5, "SF": 0} {
		g.Edges[0].Kind = k
		rows, err = Schedule(g)
		if err != nil || rows[2].Start != start {
			t.Fatal(k, rows, err)
		}
	}
	g.Edges = append(g.Edges, Edge{"c", "a", "", 0})
	if _, err = Schedule(g); !errors.Is(err, ErrCycle) {
		t.Fatal(err)
	}
}
