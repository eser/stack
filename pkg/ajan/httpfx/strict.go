// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package httpfx

import (
	"fmt"
	"io"
	"net/http"

	"github.com/eser/stack/pkg/ajan/formatfx"
)

// ParseJSONBodyStrict applies both the server ceiling and the caller's stricter limit.
func ParseJSONBodyStrict[T any](c *Context, options formatfx.StrictJSONOptions) (T, error) {
	var zero T
	if c.Request.Body == nil {
		return zero, ErrRequestBodyNil
	}
	defer func() { _ = c.Request.Body.Close() }()
	limit := maxRequestBodyBytes()
	if options.MaxBytes > 0 {
		limit = min(limit, int64(options.MaxBytes))
	}
	data, err := io.ReadAll(http.MaxBytesReader(c.ResponseWriter, c.Request.Body, limit))
	if err != nil {
		return zero, fmt.Errorf("%w: read body: %w", ErrFailedToParseJSON, err)
	}
	result, err := formatfx.DecodeStrict[T](data, options)
	if err != nil {
		return zero, fmt.Errorf("%w: %w", ErrFailedToParseJSON, err)
	}
	return result, nil
}
