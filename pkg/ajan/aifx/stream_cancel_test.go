package aifx

import (
	"context"
	"encoding/json"
	"strings"
	"testing"
	"testing/synctest"
)

// TestStreamIteratorCloseUnblocksNext pins the StreamIterator mutex fix.
//
// Next used to hold iter.mu across the blocking `<-iter.eventCh` receive, and
// Close takes the same mutex. So the documented way to stop a stalled stream
// deadlocked against the stall itself: Close could not acquire the lock until
// Next returned, and Next could not return until an event arrived.
func TestStreamIteratorCloseUnblocksNext(t *testing.T) {
	t.Parallel()

	synctest.Test(t, func(t *testing.T) {
		// Nothing sends on this channel, so Next blocks.
		eventCh := make(chan StreamEvent)

		_, cancel := context.WithCancel(t.Context())
		iter := NewStreamIterator(eventCh, cancel)

		nextReturned := make(chan bool, 1)

		go func() { nextReturned <- iter.Next() }()

		// Next is parked on its receive. Probing the mutex rather than calling
		// Close fails a regression instead of hanging the bubble on it.
		synctest.Wait()

		if !iter.mu.TryLock() {
			close(eventCh)
			t.Fatal("Next holds iter.mu across its receive, so Close would block")
		}

		iter.mu.Unlock()

		if err := iter.Close(); err != nil {
			t.Errorf("Close: %v", err)
		}

		// Releasing the producer lets the parked Next unwind.
		close(eventCh)

		if <-nextReturned {
			t.Error("Next reported an event from a closed channel")
		}
	})
}

// TestStreamIteratorNextHonoursConcurrentClose ensures a Next whose receive was
// already in flight when Close ran does not publish an event afterwards.
func TestStreamIteratorNextHonoursConcurrentClose(t *testing.T) {
	t.Parallel()

	synctest.Test(t, func(t *testing.T) {
		eventCh := make(chan StreamEvent)

		_, cancel := context.WithCancel(t.Context())
		iter := NewStreamIterator(eventCh, cancel)

		result := make(chan bool, 1)

		go func() { result <- iter.Next() }()

		// Next is parked on its receive when Close runs.
		synctest.Wait()

		_ = iter.Close()

		// The parked Next takes this event after Close and must still report
		// "done".
		eventCh <- newStreamEventContentDelta("late")

		if <-result {
			t.Fatal("Next published an event delivered after Close")
		}
	})
}

// TestParseJsonlStreamStopsOnCancel pins the emitter fix.
//
// The 27 raw `eventCh <- event` sends across six adapters blocked forever once
// the 64-slot buffer filled with nobody draining it -- which is exactly the
// state after a consumer cancels instead of finishing the stream. The producer
// goroutine then leaked for the process lifetime, holding its provider
// connection open. Routing every send through sendStreamEvent makes
// cancellation an exit path.
func TestParseJsonlStreamStopsOnCancel(t *testing.T) {
	t.Parallel()

	// More lines than the channel can hold, and nothing reads from it.
	var input strings.Builder
	for range 500 {
		input.WriteString(`{"text":"chunk"}` + "\n")
	}

	synctest.Test(t, func(t *testing.T) {
		eventCh := make(chan StreamEvent, 4)

		ctx, cancel := context.WithCancel(t.Context())

		done := make(chan struct{})

		go func() {
			defer close(done)

			ParseJsonlStream(
				ctx,
				strings.NewReader(input.String()),
				eventCh,
				func(raw json.RawMessage) *StreamEvent {
					var obj struct {
						Text string `json:"text"`
					}

					if err := json.Unmarshal(raw, &obj); err != nil {
						return nil
					}

					event := newStreamEventContentDelta(obj.Text)

					return &event
				},
			)
		}()

		// The producer has filled the buffer and blocks on the next send.
		synctest.Wait()

		if got := len(eventCh); got != cap(eventCh) {
			t.Fatalf("producer blocked with %d of %d slots filled", got, cap(eventCh))
		}

		cancel()

		// A producer that ignored cancellation would stay blocked here, which
		// synctest reports as a deadlock.
		<-done
	})
}

// TestSendStreamEventReturnsOnCancel covers the helper directly.
func TestSendStreamEventReturnsOnCancel(t *testing.T) {
	t.Parallel()

	synctest.Test(t, func(t *testing.T) {
		// Unbuffered with no reader: the send can only complete via cancellation.
		eventCh := make(chan StreamEvent)

		ctx, cancel := context.WithCancel(t.Context())

		done := make(chan struct{})

		go func() {
			defer close(done)

			sendStreamEvent(ctx, eventCh, newStreamEventContentDelta("x"))
		}()

		// The send is blocked before the context ends.
		synctest.Wait()
		cancel()

		// A send that ignored cancellation would stay blocked here, which
		// synctest reports as a deadlock.
		<-done
	})
}
