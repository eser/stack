# Make HTTP decisions at the boundary

Run [the HTTP example](../examples/typescript/http.ts) with in-memory
responses to exercise classification, content negotiation and browser reports.

## Retry a replayable request

Use `requestWithPolicy` from `eser/core/httpclient` with a fresh request
factory and an AbortSignal. The classifier sees the status and a preview of
at most 4,096 bytes. Inspecting a streaming response may block until the
prefix fills or the body ends. Choose `return`, `retry` or `default`. Default
retries 429 and server errors. Inspect a provider-specific reason before
retrying 403. Retry-After accepts seconds or a date and is capped by
`maxDelayMs`. Supply an abortable wait and clock. The last attempt returns
its response. Read or cancel that body. Transport failures propagate.

## Serve a representation

Use `assets.assetResponse` from `eser/core/http` with a reader that returns
null for unavailable encodings. Laroux checks .br and .gz variants for
distribution assets. Keep sidecars synchronized with the identity file.
Quality weights determine preference and Brotli wins a tie with gzip.
The response varies by Accept-Encoding, hashes the chosen bytes and supports
conditional GET and HEAD. No acceptable variant yields 406.

## Collect browser reports

Limit the body before reading it into memory. `reports.parseReports` accepts
up to 65,536 bytes and 32 reports in the legacy CSP or Reporting API shape.
`collectReports` calls your admission function before each emission.
Send normalized directives and origins to a structured sink. Avoid logging
the original payload. For Go ingress policies see [httpfx](../../pkg/ajan/httpfx/README.md).
