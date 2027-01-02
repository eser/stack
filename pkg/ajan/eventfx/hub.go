// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// Package eventfx coalesces invalidations. It is unsuitable for lossless events.
package eventfx

import (
	"context"
	"errors"
	"fmt"
	"maps"
	"slices"
	"sync"
	"time"
)

var ErrFull = errors.New("subscriber limit reached")

// Relay forwards a locally committed invalidation to another transport.
type Relay func(context.Context, string) error

// Hub coalesces pending invalidations separately for each subscriber.
type Hub struct {
	mu          sync.Mutex
	subscribers map[*Subscription]struct{}
	limit, keys int
	now         func() time.Time
	relay       Relay
	revision    uint64
}

// Batch holds unique keys or a request to reload the full state.
type Batch struct {
	Revision uint64
	At       time.Time
	Keys     []string
	Resync   bool
}

// Subscription owns a bounded pending key set until Close.
type Subscription struct {
	hub     *Hub
	ready   chan struct{}
	pending map[string]bool
	batch   Batch
}

// NewHub clamps both capacity limits to at least one.
func NewHub(limit, keys int, now func() time.Time, relay Relay) *Hub {
	if now == nil {
		now = time.Now
	}
	return &Hub{subscribers: make(map[*Subscription]struct{}), limit: max(1, limit), keys: max(1, keys), now: now, relay: relay}
}

// Subscribe allocates a consumer or returns ErrFull at the subscriber limit.
func (h *Hub) Subscribe() (*Subscription, error) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if len(h.subscribers) >= h.limit {
		return nil, ErrFull
	}
	s := &Subscription{hub: h, ready: make(chan struct{}, 1), pending: make(map[string]bool)}
	h.subscribers[s] = struct{}{}
	return s, nil
}

// Publish commits locally even when the relay fails.
func (h *Hub) Publish(ctx context.Context, key string) error {
	if err := ctx.Err(); err != nil {
		return fmt.Errorf("publish: %w", err)
	}
	h.Deliver(key)
	if h.relay != nil {
		if err := h.relay(ctx, key); err != nil {
			return fmt.Errorf("relay: %w", err)
		}
	}
	return nil
}

// Deliver accepts remote invalidations without forwarding them.
func (h *Hub) Deliver(key string) {
	at := h.now()
	h.mu.Lock()
	defer h.mu.Unlock()
	h.revision++
	for s := range h.subscribers {
		s.batch.Revision = h.revision
		s.batch.At = at
		if !s.batch.Resync {
			s.pending[key] = true
			if len(s.pending) > h.keys {
				clear(s.pending)
				s.batch.Resync = true
			}
		}
		select {
		case s.ready <- struct{}{}:
		default:
		}
	}
}

// Ready wakes a single consumer. Call Take after each wake.
func (s *Subscription) Ready() <-chan struct{} { return s.ready }

// Take drains the pending revision and resets the resync flag.
func (s *Subscription) Take() Batch {
	s.hub.mu.Lock()
	defer s.hub.mu.Unlock()
	select {
	case <-s.ready:
	default:
	}
	b := s.batch
	b.Keys = slices.Sorted(maps.Keys(s.pending))
	clear(s.pending)
	s.batch = Batch{}
	return b
}

// Close releases the subscription and its notification channel.
func (s *Subscription) Close() {
	s.hub.mu.Lock()
	defer s.hub.mu.Unlock()
	if _, ok := s.hub.subscribers[s]; ok {
		delete(s.hub.subscribers, s)
		close(s.ready)
	}
}
