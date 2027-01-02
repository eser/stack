// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package examples_test

import (
	"fmt"

	"github.com/eser/stack/pkg/ajan/graphfx"
	"github.com/eser/stack/pkg/ajan/streamfx"
	"github.com/eser/stack/pkg/ajan/workerfx"
)

func Example() {
	window := workerfx.WorkWindow{From: "2027-01-04", To: "2027-01-04", Week: [][]workerfx.Shift{nil, {{Start: 540, End: 600}}, nil, nil, nil, nil, nil}}
	capacity, err := workerfx.WorkingTime(&window)
	if err != nil {
		panic(err)
	}
	schedule, err := graphfx.Schedule(graphfx.Graph{Nodes: []graphfx.Node{{ID: "cut", Duration: 20}, {ID: "pack", Duration: 40}}, Edges: []graphfx.Edge{{From: "cut", To: "pack"}}})
	if err != nil {
		panic(err)
	}
	parts, err := streamfx.PlanParts(5, 3)
	if err != nil {
		panic(err)
	}
	fmt.Println(capacity.Minutes, schedule[1].Finish, parts[1].End)
	// Output: 60 60 5
}
