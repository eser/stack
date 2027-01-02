// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package httpfx

import (
	"context"
	"errors"
	"fmt"
)

// BatchPolicy loads caller-scoped facts once. Missing facts deny access.
type BatchPolicy[K comparable, F any] struct {
	Limit int
	Load  func(context.Context, []K) (map[K]F, error)
	Allow func(K, F) bool
}

// Decide loads unique keys once and denies missing facts.
func (p BatchPolicy[K, F]) Decide(ctx context.Context, keys []K) (map[K]bool, error) {
	if p.Limit < 1 || len(keys) > p.Limit || p.Load == nil || p.Allow == nil {
		return nil, errors.New("invalid authorization batch")
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	decisions := make(map[K]bool, len(keys))
	unique := make([]K, 0, len(keys))
	for _, key := range keys {
		if _, ok := decisions[key]; !ok {
			decisions[key] = false
			unique = append(unique, key)
		}
	}
	if len(unique) == 0 {
		return decisions, nil
	}
	facts, err := p.Load(ctx, unique)
	if err != nil {
		return nil, fmt.Errorf("load authorization facts: %w", err)
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	for key := range decisions {
		if f, ok := facts[key]; ok {
			decisions[key] = p.Allow(key, f)
		}
	}
	return decisions, nil
}
