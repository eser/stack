# 🧱 [ajan/graphfx](./)

> Import `github.com/eser/stack/pkg/ajan/graphfx` from the root Go module.
> It has no separate package release.

## Quick Start

```go
package main

import (
	"fmt"

	"github.com/eser/stack/pkg/ajan/graphfx"
)

func main() {
	jobs, err := graphfx.Schedule(graphfx.Graph{
		Nodes: []graphfx.Node{{ID: "build", Duration: 5}},
	})
	if err != nil {
		panic(err)
	}
	fmt.Println(jobs[0].Finish)
}
```

## Usage

Use Schedule to compute timing for a weighted DAG. Nodes require unique IDs
and nonnegative durations. An empty edge kind means FS. Set Lag in duration
units. Invalid inputs return ErrGraph and cycles return ErrCycle. Critical and
Slack describe the unconstrained graph. LeveledStart accounts for one
concurrent job per named resource in FIFO order.

## 🔗 Links

- `go doc github.com/eser/stack/pkg/ajan/graphfx`
- [Go guide and examples](../../../docs/guides/go.md)
