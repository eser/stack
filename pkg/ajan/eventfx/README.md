# 🧱 [ajan/eventfx](./)

> Import `github.com/eser/stack/pkg/ajan/eventfx` from the root Go module.
> It has no separate package release.

## Quick Start

```go
package main

import (
	"fmt"

	"github.com/eser/stack/pkg/ajan/eventfx"
)

func main() {
	hub := eventfx.NewHub(1, 4, nil, nil)
	sub, err := hub.Subscribe()
	if err != nil {
		panic(err)
	}
	defer sub.Close()
	hub.Deliver("orders")
	<-sub.Ready()
	fmt.Println(sub.Take().Keys)
}
```

## Usage

NewHub bounds subscriptions and pending unique keys. Subscribe returns ErrFull
at capacity. Defer Close, wait on Ready and call Take after each wake. If
Resync is true, reload the whole projection. Publish commits locally before
calling the relay. Use Deliver for remote changes to avoid forwarding them
again.

## 🔗 Links

- `go doc github.com/eser/stack/pkg/ajan/eventfx`
- [Go guide and examples](../../../docs/guides/go.md)
