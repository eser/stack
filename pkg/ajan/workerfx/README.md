# 🧱 [ajan/workerfx](./)

> Import `github.com/eser/stack/pkg/ajan/workerfx` from the root Go module.
> It has no separate package release.

## Quick Start

```go
package main

import (
	"fmt"

	"github.com/eser/stack/pkg/ajan/workerfx"
)

func main() {
	window := workerfx.WorkWindow{
		From: "2027-01-04", To: "2027-01-04",
		Week: [][]workerfx.Shift{nil, {{Start: 540, End: 600}}, nil, nil, nil, nil, nil},
	}
	available, err := workerfx.WorkingTime(&window)
	if err != nil {
		panic(err)
	}
	fmt.Println(available.Minutes)
}
```

## Usage

Use CompileSchedule with a five-field expression, an IANA zone and a minimum
separation. Next finds a later matching minute. Following also applies the
separation. Check the boolean result before dispatching. For staffing use
WorkingTime with seven Sunday-first shift lists and inclusive dates. It counts
local minutes after exclusions.

## 🔗 Links

- `go doc github.com/eser/stack/pkg/ajan/workerfx`
- [Go guide and examples](../../../docs/guides/go.md)
