// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// Package staticfx serves a local development directory with optional browser reload.
package staticfx

import (
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Handler owns a directory handle. Close it after shutting down the server.
type Handler struct {
	root       *os.Root
	files      http.Handler
	mu         sync.Mutex
	watched    map[string]os.FileInfo
	generation int64
}

// Open serves index.html or a directory listing. Reload watches only paths
// opened by the server, so a large source tree never needs a recursive scan.
func Open(dir string, reload bool) (*Handler, error) {
	root, err := os.OpenRoot(dir)
	if err != nil {
		return nil, fmt.Errorf("open static directory %q: %w", dir, err)
	}
	h := &Handler{root: root, generation: time.Now().UnixNano()} //nolint:exhaustruct
	if reload {
		h.watched = make(map[string]os.FileInfo)
	}
	h.files = http.FileServerFS(site{handler: h})
	return h, nil
}

// Close releases the root directory handle.
func (h *Handler) Close() error { return h.root.Close() }

type site struct{ handler *Handler }

func hidden(name string) bool {
	return strings.HasPrefix(name, ".") || strings.EqualFold(name, "node_modules")
}

// Open resolves a visible regular file or directory beneath the root.
func (s site) Open(name string) (fs.File, error) {
	local, err := filepath.Localize(name)
	if err != nil {
		return nil, fs.ErrNotExist
	}
	h := s.handler
	// Reject aliases of hidden files as well as links leaving the root.
	if name != "." {
		path := ""
		for part := range strings.SplitSeq(name, "/") {
			if hidden(part) {
				return nil, fs.ErrNotExist
			}
			path = filepath.Join(path, part)
			info, statErr := h.root.Lstat(path)
			if statErr != nil || (!info.IsDir() && !info.Mode().IsRegular()) {
				return nil, fs.ErrNotExist
			}
		}
	}
	file, err := h.root.Open(local)
	if err != nil {
		return nil, fmt.Errorf("open static file: %w", err)
	}
	if h.watched != nil {
		if info, statErr := file.Stat(); statErr == nil {
			h.mu.Lock()
			if _, exists := h.watched[local]; !exists {
				h.watched[local] = info
			}
			h.mu.Unlock()
		}
	}
	return visibleFile{File: file}, nil
}

type visibleFile struct{ *os.File }

// ReadDir filters directory listings using the same policy as Open.
func (f visibleFile) ReadDir(n int) ([]fs.DirEntry, error) {
	entries, err := f.File.ReadDir(n)
	return slices.DeleteFunc(entries, func(d fs.DirEntry) bool {
		return hidden(d.Name()) || (!d.IsDir() && !d.Type().IsRegular())
	}), err
}

func (h *Handler) revision() string {
	h.mu.Lock()
	defer h.mu.Unlock()
	for path, old := range h.watched {
		current, err := h.root.Lstat(path)
		if err != nil || !current.ModTime().Equal(old.ModTime()) || current.Size() != old.Size() || !os.SameFile(old, current) {
			h.generation++
			delete(h.watched, path)
		}
	}
	return strconv.FormatInt(h.generation, 10)
}

// ServeHTTP handles read-only file requests and browser reload checks.
func (h *Handler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet && r.Method != http.MethodHead {
		w.Header().Set("Allow", "GET, HEAD")
		http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	if h.watched == nil {
		h.files.ServeHTTP(w, r)
		return
	}
	probe := r.Method == http.MethodHead && r.Header.Get("X-Eser-Reload") == "1"
	browser := strings.Contains(r.Header.Get("Accept"), "text/html") && r.Header.Get("Range") == ""
	if !browser && !probe {
		h.files.ServeHTTP(w, r)
		return
	}
	rev := h.revision()
	w.Header().Set("X-Eser-Static", rev)
	if probe {
		w.WriteHeader(http.StatusNoContent)
		return
	}
	out := &htmlWriter{ResponseWriter: w} //nolint:exhaustruct
	h.files.ServeHTTP(out, r)
	if out.html && r.Method == http.MethodGet {
		_, _ = io.WriteString(w, strings.Replace(reloadScript, "REVISION", rev, 1))
	}
}

// Only browser navigations receive the script. Preserve raw downloads,
// partial responses and redirects, including their original lengths.
type htmlWriter struct {
	http.ResponseWriter
	started, html bool
}

// WriteHeader drops the original length when adding a reload script.
func (w *htmlWriter) WriteHeader(status int) {
	if w.started {
		return
	}
	w.started = true
	w.html = status == http.StatusOK && strings.HasPrefix(w.Header().Get("Content-Type"), "text/html")
	if w.html {
		w.Header().Del("Content-Length")
	}
	w.ResponseWriter.WriteHeader(status)
}

// Write handles the implicit status code used by directory listings.
func (w *htmlWriter) Write(data []byte) (int, error) {
	if !w.started {
		w.WriteHeader(http.StatusOK)
	}
	return w.ResponseWriter.Write(data)
}

const reloadScript = `<script>
(async function check() {
  try {
    const res = await fetch("/", { method: "HEAD", cache: "no-store", headers: {"X-Eser-Reload": "1"} });
    if (res.headers.get("X-Eser-Static") !== "REVISION") return location.reload();
  } catch { /* The next server may still be starting. */ }
  setTimeout(check, 750);
})();
</script>`
