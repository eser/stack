# 🧱 [ajan/clockfx](./)

> Import `github.com/eser/stack/pkg/ajan/clockfx` from the root Go module.
> It has no separate package release.

## Quick Start

```go
package main

import (
	"context"
	"fmt"
	"time"

	"github.com/eser/stack/pkg/ajan/clockfx"
)

func main() {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	fmt.Println(clockfx.Sleep(ctx, time.Second))
}
```

## Usage

Use Sleep for a delay that ends on context cancellation. WithProgressDeadline
returns a child context, a progress handle and a cancel function. Defer
cancellation and call Progress only after useful work. The parent deadline
still applies. Check context.Cause for ErrIdle and inject Schedule for
deterministic tests.

## 🔗 Links

- `go doc github.com/eser/stack/pkg/ajan/clockfx`
- [Go guide and examples](../../../docs/guides/go.md)
