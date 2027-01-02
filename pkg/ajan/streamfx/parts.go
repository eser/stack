// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package streamfx

import (
	"errors"
)

// Part identifies a one-based part and a half-open byte range.
type Part struct {
	Number     int
	Start, End int64
}

// PlanParts returns one-based parts with exclusive end offsets.
func PlanParts(size, width int64) ([]Part, error) {
	if size <= 0 || width <= 0 || (size-1)/width >= 10000 {
		return nil, errors.New("invalid multipart bounds")
	}
	parts := make([]Part, 1+(size-1)/width)
	for i := range parts {
		start := int64(i) * width
		parts[i] = Part{i + 1, start, start + min(width, size-start)}
	}
	return parts, nil
}
