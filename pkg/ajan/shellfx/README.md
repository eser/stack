# 🧱 [ajan/shellfx](./)

> Import `github.com/eser/stack/pkg/ajan/shellfx/pty` from the root Go module.
> It has no separate package release.

## Quick Start

```go
package main

import (
	"fmt"

	"github.com/eser/stack/pkg/ajan/shellfx/pty"
)

func main() {
	encoded := pty.EncodeChunk([]byte("ready"))
	chunk, err := pty.DecodeChunk(encoded)
	if err != nil {
		panic(err)
	}
	fmt.Println(string(chunk))
}
```

## Usage

Use the pty subpackage to Spawn an interactive child. Drain Read until it
reports completion. Resize takes columns and rows. Kill requests a signal and
Close waits for shutdown and returns an exit code. Continue draining output
while the child exits and check platform-specific signal support.

## 🔗 Links

- `go doc github.com/eser/stack/pkg/ajan/shellfx/pty`
- [Go guide and examples](../../../docs/guides/go.md)
