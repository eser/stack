# Use Ajan from Go

Import packages from `github.com/eser/stack/pkg/ajan` in the root Go module.
Use the checkout's pinned Go toolchain. Run `go test ./docs/examples/go` for
[deterministic examples](../examples/go/planning_test.go). No bridge is
needed for these calls.

## Choose a package

- [graphfx](../../pkg/ajan/graphfx/README.md) · Use Schedule to compute timing for a weighted DAG.
- [workerfx](../../pkg/ajan/workerfx/README.md) · Use CompileSchedule with a five-field expression, an IANA zone and a minimum separation.
- [streamfx](../../pkg/ajan/streamfx/README.md) · PlanParts returns one-based parts with exclusive end offsets.
- [eventfx](../../pkg/ajan/eventfx/README.md) · NewHub bounds subscriptions and pending unique keys.
- [clockfx](../../pkg/ajan/clockfx/README.md) · Use Sleep for a delay that ends on context cancellation.
- [archivefx](../../pkg/ajan/archivefx/README.md) · Call InspectZIP with a stable ReaderAt, its byte size and ZIPLimits.
- [fsfx](../../pkg/ajan/fsfx/README.md) · Use ReadGuarded under trusted parents.
- [shellfx](../../pkg/ajan/shellfx/README.md) · Use the pty subpackage to Spawn an interactive child.
- [httpfx](../../pkg/ajan/httpfx/README.md) · ParseJSONBodyStrict[T] caps input, checks a single JSON value and rejects unknown fields.
- [httpclient](../../pkg/ajan/httpclient/README.md) · ResponsePolicy.DoClassified builds fresh requests and inspects a bounded prefix.
- [formatfx](../../pkg/ajan/formatfx/README.md) · ValidateJSON checks a single document and configurable byte, depth and canonical encoding constraints.
- [clifx](../../pkg/ajan/clifx/README.md) · Set App.Translate to translate help and diagnostic messages.
- [processfx](../../pkg/ajan/processfx/README.md) · Call HardenWithPolicy on an exec.CommandContext command before Start.
- [lib/netlib](../../pkg/ajan/lib/netlib/README.md) · TCPDialer.DialContext requires an Allow predicate and checks every resolved address before dialing.
- [functionsfx](../../pkg/ajan/functionsfx/README.md) · Use triggers/crontrigger.CalendarTrigger with a compiled workerfx.Calendar and a Run callback.

## Test an integration

Start with local fixtures. Use caller-owned contexts, bound inputs before
decoding and release handles even when a step fails. In a separate module,
use a local replace directive for the checkout when testing unreleased code.
Go ignores replace directives in dependencies. Mirror the root module's
local JSON Schema replacement when the selected import graph needs it.
