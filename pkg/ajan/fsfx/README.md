# 🧱 [ajan/fsfx](./)

> Import `github.com/eser/stack/pkg/ajan/fsfx` from the root Go module.
> It has no separate package release.

## Quick Start

```go
package main

import (
	"fmt"

	"github.com/eser/stack/pkg/ajan/fsfx"
)

func main() {
	data, err := fsfx.ReadGuarded("go.mod", fsfx.ReadOptions{MaxBytes: 1 << 20})
	if err != nil {
		panic(err)
	}
	fmt.Println(len(data))
}
```

## Usage

Use ReadGuarded under trusted parents. It rejects final symlinks and checks
the opened identity. Set MaxBytes and Forbidden to bound input and reject
disallowed mode bits. WriteAtomic syncs a temporary file before replacement.
On Unix an error syncing the directory may occur after the new contents become
visible.

## 🔗 Links

- `go doc github.com/eser/stack/pkg/ajan/fsfx`
- [Go guide and examples](../../../docs/guides/go.md)
