# Select an Ajan backend

Use [the binding table](api/runtime.md) to check the individual operation.
The [consumer example](examples/typescript/bridge.ts) runs against both backends.

| Task                  | JavaScript API                         | Adapter from `eser/ajan` | Without Ajan                |
| --------------------- | -------------------------------------- | ------------------------ | --------------------------- |
| Validate text         | `eser/formats/json` · validateJSON     | jsonAdapter              | Supply a validator          |
| Find next run         | `eser/core/calendar` · next or nextUTC | calendarAdapter          | Supply a schedule evaluator |
| Budget retries        | `eser/core/resilience` · retryDelay    | resilienceAdapter        | Supply a delay calculation  |
| Count working minutes | `eser/core/calendar` · workingTime     | availabilityAdapter      | Built in                    |
| Schedule tasks        | `eser/core/graphs` · schedule          | scheduleAdapter          | Built in                    |

Open `loadEserAjan()` once and pass the returned library to each adapter.
Use `{ wasm: false }` to require native execution and `{ native: false }`
to test the WASM fallback. Native Node calls need `--experimental-ffi`.
Named zones in `next` require host Temporal even when using WASM.
For each WASM entry, `yes` means supported, `fs` requires access to files
under a preopened working directory in Node WASI and `no` requires native
execution. Treat `UNSUPPORTED_IN_WASM` as a capability mismatch.

Prepare [matching assets](agents/native-assets.md) before going offline.
Await operations and finish streams before calling `lib.close()` in a
`finally` block. A borrowed adapter must never close the owner's handle.
See [Ajan](../pkg/@eserstack/ajan/README.md) for ABI and loader details.
