// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package httpclient

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strconv"
	"time"

	"github.com/eser/stack/pkg/ajan/clockfx"
)

// ResponsePolicy controls bounded response inspection and retry timing.
type ResponsePolicy struct {
	Attempts int
	MaxDelay time.Duration
	Retry    func(int, []byte) bool
	Wait     func(context.Context, time.Duration) error
	Now      func() time.Time
}
type replayBody struct {
	io.Reader
	io.Closer
}

func (p ResponsePolicy) delay(r *http.Response, attempt int) time.Duration {
	hint := r.Header.Get("Retry-After")
	if seconds, err := strconv.ParseUint(hint, 10, 64); err == nil {
		if seconds > uint64(p.MaxDelay/time.Second) {
			return p.MaxDelay
		}
		return time.Duration(seconds) * time.Second
	}
	if date, err := http.ParseTime(hint); err == nil {
		now := p.Now
		if now == nil {
			now = time.Now
		}
		return min(p.MaxDelay, max(0, date.Sub(now())))
	}
	return min(p.MaxDelay, time.Second<<(attempt-1))
}

// DoClassified is opt-in for replayable operations. The caller owns the final body.
func (p ResponsePolicy) DoClassified(ctx context.Context, client *http.Client, build func(context.Context, int) (*http.Request, error)) (*http.Response, error) {
	if p.Attempts < 1 || p.Attempts > 30 || p.MaxDelay < 0 || p.Retry == nil || client == nil || build == nil {
		return nil, errors.New("invalid response policy")
	}
	if p.Wait == nil {
		p.Wait = clockfx.Sleep
	}
	for attempt := 1; ; attempt++ {
		if err := ctx.Err(); err != nil {
			return nil, err
		}
		req, err := build(ctx, attempt)
		if err != nil {
			return nil, fmt.Errorf("build attempt %d: %w", attempt, err)
		}
		res, err := client.Do(req.WithContext(ctx))
		if err != nil {
			return nil, fmt.Errorf("send attempt %d: %w", attempt, err)
		}
		if attempt == p.Attempts {
			return res, nil
		}
		prefix, err := io.ReadAll(io.LimitReader(res.Body, 4096))
		if err != nil {
			_ = res.Body.Close()
			return nil, fmt.Errorf("read prefix: %w", err)
		}
		if !p.Retry(res.StatusCode, bytes.Clone(prefix)) {
			res.Body = replayBody{io.MultiReader(bytes.NewReader(prefix), res.Body), res.Body}
			return res, nil
		}
		if err := res.Body.Close(); err != nil {
			return nil, fmt.Errorf("close attempt %d: %w", attempt, err)
		}
		if err := p.Wait(ctx, p.delay(res, attempt)); err != nil {
			return nil, fmt.Errorf("retry delay: %w", err)
		}
	}
}
