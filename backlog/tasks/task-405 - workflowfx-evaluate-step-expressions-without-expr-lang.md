---
id: TASK-405
title: 'workflowfx: evaluate step expressions without expr-lang'
status: Done
assignee: []
created_date: '2026-11-18 07:32'
updated_date: '2026-11-18 08:00'
labels:
  - go
  - performance
  - workflows
dependencies: []
priority: high
ordinal: 408000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The darwin/arm64 bridge library is 14,351,922 bytes on Go 1.27.4, over the 14,000,000 byte budget of make ajan-lib-check (TASK-279), so main is red. Go 1.27 added about 480 KB (encoding/json v2, ML-DSA in crypto/tls, the runtime). expr-lang/expr costs about 2.5 MB: with it stubbed out the library is 11,802,258 bytes, measured on a scratch copy. Its checker looks methods up by name through reflect, which keeps every exported method alive in the link.

Replace it with a small evaluator in workflowfx that covers the expressions the step if, loop.over and ${{ }} options use: literals, arrays and maps, identifiers, member and index access (map keys, slice indexes, struct fields by name), len(), comparisons, arithmetic, string concatenation, in, and, or, not, ?? and the ternary. It looks up struct fields, never methods. Drop expr-lang from both go.mod files.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The evaluator has table-driven tests for every operator, literal and error, and the existing workflowfx tests pass unchanged
- [x] #2 Neither module links github.com/expr-lang/expr (go list -deps)
- [x] #3 make ajan-lib-check passes on darwin/arm64 with the size recorded in the notes
- [x] #4 The supported expression language is documented, with a CHANGELOG migration entry for what expr accepted and this does not
- [x] #5 The gate passes
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-11-18: pkg/ajan/workflowfx/expression.go replaces expr-lang/expr: a lexer, a precedence-climbing parser and an evaluator that reads map keys, slice indexes and struct fields through reflect and never looks a method up.
- Checked against expr v1.17.8 on 90 expressions in two environments (a scratch differential test, not committed): the same values and the same failures, except that expr's other built-ins (upper and so on) are refused, and that expr rejects at compile time a few type mismatches ours rejects when they run, or not at all when short-circuited (fix && 1 with fix false; "x" in nil is false).
- String indexing ("abc"[1]) is refused, as expr does.
- expression_test.go: table tests for every literal, access, operator and error; the existing workflowfx tests pass unchanged.
- go mod tidy dropped only expr-lang/expr from both go.mod files. go list -deps of the bridge (native and wasip1) and cmd/... links no expr-lang.
- make ajan-lib-check on darwin/arm64 with Go 1.27.4: 11,868,386 bytes (was 14,351,922; limit 14,000,000).
- Docs: the expression table and the 5.1.0 upgrade note in the @eserstack/workflows README, the schema descriptions (both copies), code comments, and a CHANGELOG Unreleased Migration entry.
- Size measurements before the change: Go 1.26.11 built HEAD at 13,872,722 bytes; Go 1.27 added encoding/json v2, ML-DSA in crypto/tls and runtime growth.

2026-11-18: pnpm ok passed; go mod tidy changed go.sum, so flake.nix got the new vendorHash from eser codebase dist nix-vendor-hash.
<!-- SECTION:NOTES:END -->
