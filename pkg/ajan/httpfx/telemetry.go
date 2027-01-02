// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package httpfx

import (
	"context"
	"errors"
	"io"
	"net/http"
	"time"
)

// TelemetrySink consumes bounded bytes and must respect context cancellation.
type TelemetrySink func(context.Context, []byte) error

// TelemetryHandler forwards bounded POST bodies to a fixed, caller-owned sink.
// The server owns read timeouts and the sink must honor context cancellation.
func TelemetryHandler(limit int64, concurrency int, timeout time.Duration, send TelemetrySink) (http.Handler, error) {
	if limit < 1 || limit > maxRequestBodyBytes() || concurrency < 1 || concurrency > 1024 || timeout <= 0 || send == nil {
		return nil, errors.New("invalid telemetry limits")
	}
	slots := make(chan struct{}, concurrency)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", http.MethodPost)
			w.WriteHeader(http.StatusMethodNotAllowed)
			return
		}
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			w.WriteHeader(http.StatusTooManyRequests)
			return
		}
		body := http.MaxBytesReader(w, r.Body, limit)
		defer func() { _ = body.Close() }()
		data, err := io.ReadAll(body)
		if err != nil {
			if _, ok := errors.AsType[*http.MaxBytesError](err); ok {
				w.WriteHeader(http.StatusRequestEntityTooLarge)
			} else {
				w.WriteHeader(http.StatusBadRequest)
			}
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), timeout)
		defer cancel()
		if ctx.Err() != nil || send(ctx, data) != nil || ctx.Err() != nil {
			w.WriteHeader(http.StatusBadGateway)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}), nil
}
