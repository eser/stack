# Validate JSON and bound retries

Use [the bridge example](../examples/typescript/bridge.ts) with a matching
native or WASM build. It checks a duplicate key and the end of a retry budget.
Both APIs require a synchronous adapter. See [backend selection](../runtime-support.md).

## Preserve the original JSON

Pass the original text to `validateJSON` from `eser/formats/json`.
Calling `JSON.parse` first can discard a duplicate key. Set `maxBytes` and
`maxDepth` for your workload. Set `canonical: true` only if the input must
already match the canonical encoding. The function returns void on success
and throws `JSONValidationError` for an adapter-reported error. Decode into
your application schema separately. Go callers can combine validation and
typed decoding with [formatfx.DecodeStrict](../../pkg/ajan/formatfx/strict_json.go).

## Set a retry budget

Call `retryDelay` from `eser/core/resilience` with `index` starting at 1.
With `initialMs: 100`, `capMs: 250` and `retries: 3`, the delays are
100, 200 and 250 milliseconds. Index 4 returns null. Zero or omitted retries
allow unlimited retries. An invalid request can throw `RetryError`.
The caller performs the wait. An optional AbortSignal is checked before
dispatch and cannot interrupt a running synchronous call. For network
responses use [HTTP classification](http.md).
