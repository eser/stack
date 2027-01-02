// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package eventfx_test

import (
	"context"
	"sync"
	"testing"

	"github.com/eser/stack/pkg/ajan/eventfx"
	"github.com/stretchr/testify/require"
)

func TestBurst(t *testing.T) {
	t.Parallel()
	calls := 0
	h := eventfx.NewHub(1, 1, nil, func(context.Context, string) error { calls++; return nil })
	s, err := h.Subscribe()
	require.NoError(t, err)
	_, err = h.Subscribe()
	require.ErrorIs(t, err, eventfx.ErrFull)
	require.NoError(t, h.Publish(t.Context(), "a"))
	var wg sync.WaitGroup
	for range 50 {
		wg.Go(func() { h.Deliver("a") })
	}
	wg.Wait()
	<-s.Ready()
	b := s.Take()
	require.Equal(t, uint64(51), b.Revision)
	require.Equal(t, []string{"a"}, b.Keys)
	require.Equal(t, 1, calls)
	h.Deliver("a")
	h.Deliver("b")
	require.True(t, s.Take().Resync)
	wg.Go(s.Close)
	wg.Go(s.Close)
	wg.Go(func() { h.Deliver("x") })
	wg.Wait()
	for range s.Ready() {
	}
}
