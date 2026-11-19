package processfx_test

import (
	"context"
	"sync"
	"testing"
	"testing/synctest"
	"time"

	"github.com/eser/stack/pkg/ajan/processfx"
)

// TestStartGoroutineIsConcurrencySafe pins the fix for the unsynchronised
// goroutine registry.
//
// StartGoroutine used to write into an exported
// `WaitGroups map[string]*sync.WaitGroup` with no locking, while Shutdown
// ranged over the same map. Concurrent starts aborted the process with
// "fatal error: concurrent map writes" -- a runtime throw, not a panic, so
// recover() could not contain it -- even though the README documented
// StartGoroutine as safe to call concurrently.
func TestStartGoroutineIsConcurrencySafe(t *testing.T) {
	t.Parallel()

	process := processfx.New(t.Context(), nil)
	process.ShutdownTimeout = 5 * time.Second

	const starters = 64

	var wg sync.WaitGroup

	wg.Add(starters)

	for i := range starters {
		go func() {
			defer wg.Done()

			process.StartGoroutine(
				"worker-"+string(rune('a'+i%26))+string(rune('0'+i/26)),
				func(ctx context.Context) error {
					<-ctx.Done()

					return nil
				},
			)
		}()
	}

	wg.Wait()

	if got := len(process.RunningNames()); got != starters {
		t.Fatalf("registered %d goroutines, want %d", got, starters)
	}

	// Cancel and drain: Shutdown must observe every goroutine started above.
	process.Cancel()
	process.Shutdown()
}

// newBubbleProcess builds a Process without New, whose signal registration
// cannot run inside a synctest bubble. Shutdown and StartGoroutine need none of
// it.
func newBubbleProcess(baseCtx context.Context, shutdownTimeout time.Duration) *processfx.Process {
	ctx, cancel := context.WithCancel(baseCtx)

	return &processfx.Process{ //nolint:exhaustruct
		BaseCtx:         baseCtx,
		Ctx:             ctx,
		Cancel:          cancel,
		ShutdownTimeout: shutdownTimeout,
	}
}

// TestShutdownWaitsForGoroutines guards that Shutdown actually blocks on the
// managed goroutines rather than returning immediately -- the property that
// makes calling it after Wait meaningful.
//
// The goroutine's sleep runs on the bubble's clock, which only moves once
// Shutdown is blocked as well, so a Shutdown that returned early is caught
// every time.
func TestShutdownWaitsForGoroutines(t *testing.T) {
	t.Parallel()

	synctest.Test(t, func(t *testing.T) {
		process := newBubbleProcess(t.Context(), 10*time.Second)

		finished := make(chan struct{})

		process.StartGoroutine("slow", func(ctx context.Context) error {
			<-ctx.Done()
			time.Sleep(150 * time.Millisecond)
			close(finished)

			return nil
		})

		process.Cancel()
		process.Shutdown()

		select {
		case <-finished:
			// Shutdown returned only after the goroutine completed.
		default:
			t.Fatal("Shutdown returned before its managed goroutine finished")
		}
	})
}

// TestShutdownHonoursTimeout ensures a goroutine that ignores cancellation
// cannot wedge shutdown forever. On the bubble's clock Shutdown returns at
// exactly its timeout.
func TestShutdownHonoursTimeout(t *testing.T) {
	t.Parallel()

	synctest.Test(t, func(t *testing.T) {
		const timeout = 200 * time.Millisecond

		process := newBubbleProcess(t.Context(), timeout)

		release := make(chan struct{})
		defer close(release)

		process.StartGoroutine("stuck", func(_ context.Context) error {
			<-release

			return nil
		})

		process.Cancel()

		start := time.Now()
		process.Shutdown()

		if elapsed := time.Since(start); elapsed != timeout {
			t.Errorf("Shutdown returned after %v, want its timeout of %v", elapsed, timeout)
		}
	})
}
