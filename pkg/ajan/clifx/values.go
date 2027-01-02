// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

package clifx

import "strings"

func (a *App) message(source string) string {
	if a.Translate != nil {
		return a.Translate(source)
	}
	return source
}

// Repeated retains each occurrence, including commas, in argument order.
// Register a pointer using flag.FlagSet.Var.
type Repeated []string

// Set appends one occurrence to the flag value.
func (r *Repeated) Set(value string) error { *r = append(*r, value); return nil }

// String renders the current items separated by commas.
func (r *Repeated) String() string { return strings.Join(*r, ",") }

// CommaList splits every occurrence and preserves empty elements.
type CommaList []string

// Set appends one occurrence to the flag value.
func (r *CommaList) Set(value string) error {
	*r = append(*r, strings.Split(value, ",")...)
	return nil
}

// String renders the current items separated by commas.
func (r *CommaList) String() string { return strings.Join(*r, ",") }
