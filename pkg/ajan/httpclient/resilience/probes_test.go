// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package resilience_test

import (
	"sync"
	"testing"
	"time"

	"github.com/eser/stack/pkg/ajan/httpclient/resilience"
	"github.com/stretchr/testify/require"
)

func TestProbeCircuit(t *testing.T) {
	t.Parallel()
	now := time.Unix(0, 0)
	p := resilience.NewProbeCircuit(resilience.CircuitBreakerConfig{
		FailureThreshold: 1, ResetTimeout: time.Second, HalfOpenSuccessNeeded: 1,
	}, 1, func() time.Time { return now })
	late := p.Acquire()
	p.Acquire()(false)
	require.Nil(t, p.Acquire())
	now = now.Add(2 * time.Second)
	var wg sync.WaitGroup
	got := make(chan func(bool), 20)
	for range 20 {
		wg.Go(func() {
			if f := p.Acquire(); f != nil {
				got <- f
			}
		})
	}
	wg.Wait()
	require.Len(t, got, 1)
	late(true)
	f := <-got
	f(false)
	f(true)
	require.Equal(t, resilience.StateOpen, p.State())
	now = now.Add(2 * time.Second)
	p.Acquire()(true)
	require.Equal(t, resilience.StateClosed, p.State())
}

func TestDelay(t *testing.T) {
	t.Parallel()
	s := resilience.DelaySchedule{Initial: 1, Cap: 4, Retries: 3}
	for i, want := range []time.Duration{0, 1, 2, 4, 0} {
		d, ok := s.Delay(uint(i))
		require.Equal(t, want, d)
		require.Equal(t, want != 0, ok)
	}
	s.Retries = 0
	s.Initial = 4
	s.Jitter = func(d time.Duration) time.Duration { return d - 1 }
	d, ok := s.Delay(10000000)
	require.True(t, ok)
	require.Equal(t, time.Duration(3), d)
}
