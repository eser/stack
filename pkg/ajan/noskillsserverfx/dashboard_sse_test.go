// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package noskillsserverfx

import (
	"bufio"
	"context"
	"net"
	"net/http"
	"net/http/httptest"
	"sync"
	"testing"
	"time"

	"github.com/eser/stack/pkg/ajan/noskillsfx"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// fakeEventSource hands the stream the events a test pushes, and counts the
// streams that took one, so the stream is driven without an events file.
type fakeEventSource struct {
	mu      sync.Mutex
	pending []*noskillsfx.JSObject
}

func (s *fakeEventSource) push(event *noskillsfx.JSObject) {
	s.mu.Lock()
	defer s.mu.Unlock()

	s.pending = append(s.pending, event)
}

func (s *fakeEventSource) Poll() ([]*noskillsfx.JSObject, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	events := s.pending
	s.pending = nil

	return events, nil
}

// openEvents opens /events on a live dashboard and returns its line reader.
func openEvents(t *testing.T, ctx context.Context, base string) (*http.Response, *bufio.Reader) {
	t.Helper()

	request, err := http.NewRequestWithContext(ctx, http.MethodGet, base+"/events", nil)
	require.NoError(t, err)

	response, err := http.DefaultClient.Do(request)
	require.NoError(t, err)

	t.Cleanup(func() { _ = response.Body.Close() })

	return response, bufio.NewReader(response.Body)
}

// readFrame reads one SSE frame: the lines up to a blank line.
func readFrame(t *testing.T, reader *bufio.Reader) string {
	t.Helper()

	frame := ""

	for {
		line, err := reader.ReadString('\n')
		require.NoError(t, err)

		frame += line
		if line == "\n" {
			return frame
		}
	}
}

func TestEventsStreamSendsHeadersAConnectCommentAndEachEvent(t *testing.T) {
	t.Parallel()

	f := newDashboardFixture(t)
	source := &fakeEventSource{} //nolint:exhaustruct
	f.d.newEventSource = func() dashboardEventSource { return source }
	f.d.eventPoll = 5 * time.Millisecond
	f.d.keepalive = time.Hour
	base := liveDashboard(t, f)

	response, reader := openEvents(t, t.Context(), base)

	assert.Equal(t, "text/event-stream", response.Header.Get("Content-Type"))
	assert.Equal(t, "no-cache", response.Header.Get("Cache-Control"))
	assert.Equal(t, ": connected\n\n", readFrame(t, reader))

	event := noskillsfx.JSObjectOf("ts", "2026-01-01T00:00:00.000Z", "type", "phase-change", "spec", "sse-test", "user", "Tester")
	source.push(event)

	assert.Equal(t, `data: {"ts":"2026-01-01T00:00:00.000Z","type":"phase-change","spec":"sse-test","user":"Tester"}`+"\n\n",
		readFrame(t, reader))
}

func TestEventsStreamSendsKeepalives(t *testing.T) {
	t.Parallel()

	f := newDashboardFixture(t)
	f.d.keepalive = 5 * time.Millisecond
	base := liveDashboard(t, f)

	_, reader := openEvents(t, t.Context(), base)

	assert.Equal(t, ": connected\n\n", readFrame(t, reader))
	assert.Equal(t, ": keepalive\n\n", readFrame(t, reader))
}

// Inject a write at the exact point where the client sees the first frame.
type connectRecorder struct {
	*httptest.ResponseRecorder
	onConnect func()
}

func (w *connectRecorder) Flush() {
	w.ResponseRecorder.Flush()
	if w.onConnect != nil {
		w.onConnect()
		w.onConnect = nil
	}
}

func TestEventsStreamIncludesEventAppendedOnConnect(t *testing.T) {
	t.Parallel()

	f := newDashboardFixture(t)
	require.NoError(t, noskillsfx.AppendDashboardEvent(f.root, noskillsfx.JSObjectOf("ts", "old")))

	ctx, cancel := context.WithCancel(t.Context())
	defer cancel()

	var source dashboardEventSource

	f.d.newEventSource = func() dashboardEventSource {
		source = noskillsfx.NewDashboardEventTail(f.root)

		return source
	}
	writer := &connectRecorder{
		ResponseRecorder: httptest.NewRecorder(),
		onConnect: func() {
			require.NoError(t, noskillsfx.AppendDashboardEvent(f.root, noskillsfx.JSObjectOf("ts", "new")))
			cancel()
		},
	}
	f.d.eventPoll = time.Hour
	f.d.handleEvents(writer, httptest.NewRequestWithContext(ctx, http.MethodGet, "/events", nil))
	require.Equal(t, ": connected\n\n", writer.Body.String())

	events, err := source.Poll()
	require.NoError(t, err)
	require.Len(t, events, 1)
	assert.Equal(t, `{"ts":"new"}`, events[0].String())
}

func TestEventsStreamFollowsTheEventsLog(t *testing.T) {
	t.Parallel()

	f := newDashboardFixture(t)
	f.d.eventPoll = 5 * time.Millisecond
	base := liveDashboard(t, f)

	_, reader := openEvents(t, t.Context(), base)
	require.Equal(t, ": connected\n\n", readFrame(t, reader))

	require.NoError(t, noskillsfx.AppendDashboardEvent(f.root, noskillsfx.JSObjectOf("ts", "t1", "type", "note")))

	assert.Equal(t, `data: {"ts":"t1","type":"note"}`+"\n\n", readFrame(t, reader))
}

// The stream's timer and source belong to it: once the client disconnects,
// the handler returns, and nothing polls for it any more.
func TestEventsStreamStopsPollingWhenTheClientDisconnects(t *testing.T) {
	t.Parallel()

	f := newDashboardFixture(t)
	source := newPolledEventSource()
	f.d.newEventSource = func() dashboardEventSource { return source }
	f.d.eventPoll = 2 * time.Millisecond

	// The test serves the one request itself, so it sees the handler return.
	handlerDone := make(chan struct{})
	server := httptest.NewUnstartedServer(nil)
	handler := f.d.Handler(server.Listener.Addr().(*net.TCPAddr).Port) //nolint:forcetypeassert // httptest listens on TCP
	server.Config.Handler = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer close(handlerDone)

		handler.ServeHTTP(w, r)
	})
	server.Start()
	t.Cleanup(server.Close)

	ctx, cancel := context.WithCancel(t.Context())
	_, reader := openEvents(t, ctx, server.URL)
	require.Equal(t, ": connected\n\n", readFrame(t, reader))

	select {
	case <-source.polled:
	case <-time.After(muxWait):
		t.Fatal("the stream never polled its source")
	}

	cancel()

	select {
	case <-handlerDone:
	case <-time.After(muxWait):
		t.Fatal("the events handler did not return after the client disconnected")
	}
}

// polledEventSource closes polled on its first poll.
type polledEventSource struct {
	once   sync.Once
	polled chan struct{}
}

func newPolledEventSource() *polledEventSource {
	return &polledEventSource{polled: make(chan struct{})} //nolint:exhaustruct
}

func (s *polledEventSource) Poll() ([]*noskillsfx.JSObject, error) {
	s.once.Do(func() { close(s.polled) })

	return nil, nil
}
