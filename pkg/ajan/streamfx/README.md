# 🧱 [ajan/streamfx](./)

> Import `github.com/eser/stack/pkg/ajan/streamfx` from the root Go module.
> It has no separate package release.

## Quick Start

```go
package main

import (
	"fmt"

	"github.com/eser/stack/pkg/ajan/streamfx"
)

func main() {
	parts, err := streamfx.PlanParts(5, 3)
	if err != nil {
		panic(err)
	}
	fmt.Println(parts[1].Start, parts[1].End)
}
```

## Usage

PlanParts returns one-based parts with exclusive end offsets. Pass a positive
byte count and part width. The last range can be shorter. Plans over 10,000
parts fail. Use the part number as a receipt key within an immutable source
version. Keep the reader and any cancellation policy with the caller.

## 🔗 Links

- `go doc github.com/eser/stack/pkg/ajan/streamfx`
- [Go guide and examples](../../../docs/guides/go.md)
