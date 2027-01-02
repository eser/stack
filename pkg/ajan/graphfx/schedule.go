// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// Package graphfx schedules bounded weighted directed acyclic graphs.
package graphfx

import (
	"errors"
	"math"
)

var ErrGraph = errors.New("invalid schedule graph")
var ErrCycle = errors.New("dependency cycle")

// Node represents a task with optional exclusive resource use.
type Node struct {
	ID       string  `json:"id"`
	Duration float64 `json:"duration"`
	Resource string  `json:"resource,omitempty"`
}

// Edge relates two tasks by FS, SS, FF or SF with an optional lag.
type Edge struct {
	From string  `json:"from"`
	To   string  `json:"to"`
	Kind string  `json:"kind,omitempty"`
	Lag  float64 `json:"lag,omitempty"`
}

// Graph supplies nodes and precedence edges to Schedule.
type Graph struct {
	Nodes []Node `json:"nodes"`
	Edges []Edge `json:"edges"`
}

// Timing reports unconstrained offsets, slack and the resource-adjusted start.
type Timing struct {
	ID           string  `json:"id"`
	Start        float64 `json:"start"`
	Finish       float64 `json:"finish"`
	LatestStart  float64 `json:"latestStart"`
	LatestFinish float64 `json:"latestFinish"`
	Slack        float64 `json:"slack"`
	Critical     bool    `json:"critical"`
	LeveledStart float64 `json:"leveledStart"`
}
type link struct {
	to     int
	weight float64
}

func valid(x float64) bool { return !math.IsNaN(x) && math.Abs(x) <= 1e12 }

// Schedule uses stable FIFO topological order. Criticality excludes resource contention.
func Schedule(g Graph) ([]Timing, error) {
	n := len(g.Nodes)
	if n > 10000 || len(g.Edges) > 100000 {
		return nil, ErrGraph
	}
	lookup := make(map[string]int, n)
	result := make([]Timing, n)
	incoming := make([]int, n)
	links := make([][]link, n)
	for i, node := range g.Nodes {
		if _, ok := lookup[node.ID]; ok || node.ID == "" || node.Duration < 0 || !valid(node.Duration) {
			return nil, ErrGraph
		}
		lookup[node.ID] = i
		result[i].ID = node.ID
	}
	for _, edge := range g.Edges {
		a, ok := lookup[edge.From]
		b, found := lookup[edge.To]
		if !ok || !found || !valid(edge.Lag) {
			return nil, ErrGraph
		}
		w := edge.Lag
		switch edge.Kind {
		case "", "FS":
			w += g.Nodes[a].Duration
		case "SS":
		case "FF":
			w += g.Nodes[a].Duration - g.Nodes[b].Duration
		case "SF":
			w -= g.Nodes[b].Duration
		default:
			return nil, ErrGraph
		}
		links[a] = append(links[a], link{b, w})
		incoming[b]++
	}
	order := make([]int, 0, n)
	for i, count := range incoming {
		if count == 0 {
			order = append(order, i)
		}
	}
	free := map[string]float64{}
	end := 0.0
	for k := 0; k < len(order); k++ {
		i := order[k]
		node := g.Nodes[i]
		row := &result[i]
		row.Finish = row.Start + node.Duration
		end = max(end, row.Finish)
		if node.Resource != "" && node.Duration > 0 {
			row.LeveledStart = max(row.LeveledStart, free[node.Resource])
			free[node.Resource] = row.LeveledStart + node.Duration
		}
		for _, l := range links[i] {
			next := &result[l.to]
			next.Start = max(next.Start, row.Start+l.weight)
			next.LeveledStart = max(next.LeveledStart, row.LeveledStart+l.weight)
			incoming[l.to]--
			if incoming[l.to] == 0 {
				order = append(order, l.to)
			}
		}
	}
	if len(order) != n {
		return nil, ErrCycle
	}
	for k := n - 1; k >= 0; k-- {
		i := order[k]
		row := &result[i]
		row.LatestStart = end - g.Nodes[i].Duration
		for _, l := range links[i] {
			row.LatestStart = min(row.LatestStart, result[l.to].LatestStart-l.weight)
		}
		row.LatestFinish = row.LatestStart + g.Nodes[i].Duration
		row.Slack = max(0, row.LatestStart-row.Start)
		row.Critical = row.Slack <= 1e-9
	}
	return result, nil
}
