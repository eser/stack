# Resume uploads and recover queued jobs

Run [the in-memory example](../examples/typescript/transfers.ts) to send only
the missing part and acknowledge a queued job. Use `eser/core/streams`.
You provide storage, transport and persistence.

## Split one immutable source

`multipart.planParts(size, partSize)` returns one-based parts with exclusive
end offsets. Both sizes must be positive safe integers. The limit is 10,000
parts. Choose a part size that fits in memory for each concurrent worker.
`resumeUpload` defaults to two workers and accepts 1 through 32.

Scope `held` receipts to a single immutable source version and upload ID.
Return exactly the requested bytes from `read`. Supply a fresh signed URL
from `sign`, return a nonempty tag from `put` and persist receipts by part
number. Workers can checkpoint concurrently. Use `retry` to wait and decide
whether to retry. Each part allows five attempts. Completion can request two
repair rounds. Progress counts held and acknowledged bytes and may change
when a repair reloads server state. Handle rejection and propagate the signal
to I/O.

## Persist work

Give `workQueue` a single owner and a store with ordered, durable writes.
`run` loads pending jobs and saves the combined list before execution.
`resume` loads pending jobs without adding any. IDs must be unique.
Concurrency ranges from 1 to 64. The pending limit includes in-flight work.
Aborting stops cooperative workers. A failed acknowledgement can replay
an already completed side effect. Use job IDs as idempotency keys and treat
a storage failure as an error.
