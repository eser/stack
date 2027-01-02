# 🧱 [ajan/staticfx](./)

> Import `github.com/eser/stack/pkg/ajan/staticfx` from the root Go module.
> It has no separate package release.

## Quick Start

Run this example inside the repository to preview the current directory at
<http://127.0.0.1:8000/> with browser reload enabled.

```go
package main

import (
    "log"
    "net/http"
    "time"

    "github.com/eser/stack/pkg/ajan/staticfx"
)

func main() {
    files, err := staticfx.Open(".", true)
    if err != nil {
        log.Fatal(err)
    }
    defer files.Close()
    server := &http.Server{
        Addr: "127.0.0.1:8000",
        Handler: files,
        ReadHeaderTimeout: 5 * time.Second,
    }
    log.Print(server.ListenAndServe())
}
```

## Usage

`Open` returns an HTTP handler rooted at the directory you choose. Close it
after the server stops. Each directory serves `index.html` or a file listing.
The handler accepts GET and HEAD, supports byte ranges, and excludes dotfiles,
symbolic links and `node_modules`. Keep the listener local. Other files in the
tree, including source code, are visible.

Pass `true` to append a reload script to HTML requested by browsers. The
script checks for changes to served files and directories. Pass `false` to
serve the original bytes without tracking changes.

## 🔗 Links

- `go doc github.com/eser/stack/pkg/ajan/staticfx`
- [Laroux CLI](../../@eserstack/laroux-bin/README.md)
- [ajan/httpfx](../httpfx/README.md)
