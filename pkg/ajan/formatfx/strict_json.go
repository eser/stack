// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package formatfx

import (
	"bytes"
	"encoding/json/jsontext"
	"encoding/json/v2"
	"errors"
	"fmt"
	"io"
)

// StrictJSONOptions bounds original bytes and depth and can require canonical form.
type StrictJSONOptions struct {
	MaxBytes         int
	MaxDepth         int
	RequireCanonical bool
}

var (
	ErrJSONSize     = errors.New("JSON byte limit exceeded")
	ErrNonCanonical = errors.New("expected canonical JSON")
)

// ValidateJSON checks a single UTF-8 document before decoding typed values.
// Depth is bounded even when the caller leaves MaxDepth unset.
func ValidateJSON(data []byte, options StrictJSONOptions) error {
	if options.MaxBytes < 0 || options.MaxDepth < 0 {
		return errors.New("JSON limits must be nonnegative")
	}
	if options.MaxBytes > 0 && len(data) > options.MaxBytes {
		return ErrJSONSize
	}
	limit := options.MaxDepth
	if limit == 0 || limit > MaxNestingDepth {
		limit = MaxNestingDepth
	}
	dec := jsontext.NewDecoder(bytes.NewReader(data))
	for {
		if _, err := dec.ReadToken(); err != nil {
			return fmt.Errorf("read JSON at %s: %w", dec.StackPointer(), err)
		}
		if dec.StackDepth() > limit {
			return fmt.Errorf("%w at %s", ErrNestingTooDeep, dec.StackPointer())
		}
		if dec.StackDepth() == 0 {
			break
		}
	}
	if _, err := dec.ReadToken(); !errors.Is(err, io.EOF) {
		return errors.New("unexpected content after JSON document")
	}
	if options.RequireCanonical {
		canonical := jsontext.Value(bytes.Clone(data))
		if err := canonical.Canonicalize(); err != nil {
			return fmt.Errorf("canonicalize JSON: %w", err)
		}
		if !bytes.Equal(data, canonical) {
			return ErrNonCanonical
		}
	}
	return nil
}

// DecodeStrict uses Go's JSON v2 field matching and rejects unknown members.
// The target may implement Validate on a pointer or value receiver.
func DecodeStrict[T any](data []byte, options StrictJSONOptions) (T, error) {
	var out, zero T
	if err := ValidateJSON(data, options); err != nil {
		return zero, err
	}
	if err := json.Unmarshal(data, &out, json.RejectUnknownMembers(true)); err != nil {
		return zero, fmt.Errorf("decode JSON: %w", err)
	}
	if v, ok := any(&out).(interface{ Validate() error }); ok {
		if err := v.Validate(); err != nil {
			return zero, fmt.Errorf("validate JSON: %w", err)
		}
	}
	return out, nil
}
