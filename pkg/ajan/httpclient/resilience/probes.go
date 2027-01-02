// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package resilience

import (
	"sync"
	"time"
)

// ProbeCircuit pairs each admission with a single outcome. Late completions
// from earlier circuit states are ignored.
type ProbeCircuit struct {
	mu            sync.Mutex
	breaker       *CircuitBreaker
	limit, active uint
	epoch         uint64
}

// NewProbeCircuit accepts zero for unlimited probes.
func NewProbeCircuit(config CircuitBreakerConfig, limit uint, now func() time.Time) *ProbeCircuit {
	b := NewCircuitBreaker(&config)
	if now != nil {
		b.now = now
	}
	return &ProbeCircuit{breaker: b, limit: limit}
}

// State reports the current circuit state.
func (p *ProbeCircuit) State() CircuitState { return p.breaker.State() }

// Acquire returns nil when denied. Otherwise call finish(success) once.
func (p *ProbeCircuit) Acquire() (finish func(bool)) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if !p.breaker.IsAllowed() {
		return nil
	}
	if p.State() == StateHalfOpen {
		if p.limit > 0 && p.active >= p.limit {
			return nil
		}
		p.active++
	}
	epoch := p.epoch
	var once sync.Once
	return func(success bool) { once.Do(func() { p.complete(epoch, success) }) }
}

func (p *ProbeCircuit) complete(epoch uint64, success bool) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if epoch != p.epoch {
		return
	}
	before := p.State()
	if before == StateHalfOpen {
		p.active--
	}
	if success {
		p.breaker.OnSuccess()
	} else {
		p.breaker.OnFailure()
	}
	if p.State() != before {
		p.epoch++
		p.active = 0
	}
}

// DelaySchedule doubles Initial until Cap. Equal durations give a fixed
// delay. Zero Retries permits indefinite retries. Jitter is applied last.
type DelaySchedule struct {
	Initial, Cap time.Duration
	Retries      uint
	Jitter       func(time.Duration) time.Duration
}

// Delay uses a one-based retry index. A false result stops the caller.
func (s DelaySchedule) Delay(index uint) (time.Duration, bool) {
	if index == 0 || s.Initial <= 0 || s.Cap <= 0 || s.Retries != 0 && index > s.Retries {
		return 0, false
	}
	d := min(s.Initial, s.Cap)
	for index > 1 && d < s.Cap {
		d += min(d, s.Cap-d)
		index--
	}
	if s.Jitter != nil {
		d = max(0, min(s.Cap, s.Jitter(d)))
	}
	return d, true
}
