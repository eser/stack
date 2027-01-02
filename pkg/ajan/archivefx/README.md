# 🧱 [ajan/archivefx](./)

> Import `github.com/eser/stack/pkg/ajan/archivefx` from the root Go module.
> It has no separate package release.

## Quick Start

```go
package main

import (
	"archive/zip"
	"bytes"
	"fmt"

	"github.com/eser/stack/pkg/ajan/archivefx"
)

func main() {
	var buf bytes.Buffer
	writer := zip.NewWriter(&buf)
	if err := writer.Close(); err != nil {
		panic(err)
	}
	entries, err := archivefx.InspectZIP(bytes.NewReader(buf.Bytes()), int64(buf.Len()), archivefx.ZIPLimits{})
	if err != nil {
		panic(err)
	}
	fmt.Println(len(entries))
}
```

## Usage

Call InspectZIP with a stable ReaderAt, its byte size and ZIPLimits. Zero
limits select bounded defaults. Reject unwanted names with Accept. Keep the
source open and immutable until every Entry.Copy completes. Choose output
paths independently and handle copy errors before committing a destination.

## 🔗 Links

- `go doc github.com/eser/stack/pkg/ajan/archivefx`
- [Go guide and examples](../../../docs/guides/go.md)
