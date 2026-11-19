// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package tui_test

import (
	"context"
	"io"
	"os"
	"runtime"
	"sync"
	"testing"
	"time"

	"github.com/eser/stack/pkg/ajan/shellfx/tui"
)

// blockingReader parks in Read until the test releases it, standing in for
// raw-mode stdin: a descriptor with no pending input and no deadline support.
// entered is closed once the first Read has begun.
type blockingReader struct {
	release chan struct{}
	entered chan struct{}
	once    sync.Once
}

func newBlockingReader() *blockingReader {
	return &blockingReader{release: make(chan struct{}), entered: make(chan struct{})}
}

func (b *blockingReader) Read(_ []byte) (int, error) {
	b.once.Do(func() { close(b.entered) })
	<-b.release

	return 0, io.EOF
}

// deadlineReader is an os.Pipe read end that reports when a Read begins and
// when it returns; it keeps the file's SetReadDeadline.
type deadlineReader struct {
	*os.File

	entered  chan struct{}
	returned chan struct{}
	once     sync.Once
}

func (d *deadlineReader) Read(p []byte) (int, error) {
	d.once.Do(func() { close(d.entered) })

	defer func() {
		select {
		case <-d.returned:
		default:
			close(d.returned)
		}
	}()

	return d.File.Read(p)
}

// waitClosed fails the test unless ch closes within 10 seconds.
func waitClosed(t *testing.T, ch <-chan struct{}, what string) {
	t.Helper()

	select {
	case <-ch:
	case <-time.After(10 * time.Second):
		t.Fatalf("timed out waiting for %s", what)
	}
}

// TestCloseWithReaderParkedInRead pins the fix for the uninterruptible Close.
//
// readLoop only checks ctx *between* reads. A goroutine parked inside r.Read
// never observes cancellation, so Close's unconditional kr.wg.Wait() blocked
// until the user happened to press a key. Because
// EserAjanShellTuiKeypressClose is a synchronous FFI symbol, that stalled the
// calling JS runtime's main thread.
func TestCloseWithReaderParkedInRead(t *testing.T) {
	t.Parallel()

	r := newBlockingReader()

	kr := tui.NewKeypressReader(context.Background(), r)

	waitClosed(t, r.entered, "the read goroutine to reach its blocking Read")

	done := make(chan struct{})

	go func() {
		kr.Close()
		close(done)
	}()

	select {
	case <-done:
		// Close returned despite the reader still being parked.
	case <-time.After(10 * time.Second):
		t.Fatal("Close blocked on a reader parked in Read")
	}

	// Read must report the reader as permanently done after Close.
	if _, ok := kr.Read(); ok {
		t.Fatal("Read returned an event after Close")
	}

	close(r.release)
}

// TestCloseIsIdempotent guards the once-guard on the done channel: a double
// Close must not panic on a second close of the same channel.
func TestCloseIsIdempotent(t *testing.T) {
	t.Parallel()

	r := newBlockingReader()
	kr := tui.NewKeypressReader(context.Background(), r)

	done := make(chan struct{})

	go func() {
		kr.Close()
		kr.Close()
		close(done)
	}()

	select {
	case <-done:
	case <-time.After(15 * time.Second):
		t.Fatal("repeated Close blocked")
	}

	close(r.release)
}

// TestCloseUnblocksPollableReader covers the good path: a reader that supports
// deadlines is interrupted immediately rather than waiting out the bound.
func TestCloseUnblocksPollableReader(t *testing.T) {
	t.Parallel()

	if runtime.GOOS == "windows" {
		t.Skip("an os.Pipe has no read deadline on Windows")
	}

	pr, pw, err := os.Pipe()
	if err != nil {
		t.Fatalf("pipe: %v", err)
	}

	defer func() { _ = pw.Close() }()
	defer func() { _ = pr.Close() }()

	r := &deadlineReader{File: pr, entered: make(chan struct{}), returned: make(chan struct{})}
	kr := tui.NewKeypressReader(context.Background(), r)

	waitClosed(t, r.entered, "the read goroutine to reach its Read")

	done := make(chan struct{})

	go func() {
		kr.Close()
		close(done)
	}()

	waitClosed(t, done, "Close to return")

	// Close returns early only once the read goroutine is gone, so the read
	// has returned by now; had the deadline not reached it, Close would have
	// waited out its bound with the read still parked.
	select {
	case <-r.returned:
	default:
		t.Fatal("Close returned while the read was still parked; the deadline did not interrupt it")
	}
}
