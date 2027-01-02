# Supply your own working calendar

Start with [a local holiday rule](examples/typescript/adapter.ts).
The caller imports `eser/core/calendar` and passes an `AvailabilityAdapter`
as the second argument to `workingTime`. The adapter receives the same
work window as the caller. It can use a local policy, a precomputed table
or a library handle. Resolve asynchronous data before the synchronous call.

The example closes the office for one specific single-day query. It delegates
other windows to `workingTime(input)` without passing itself again.
For a holiday that spans queries, merge exclusions for each date in the window.
Return `{ value: { days, minutes } }` on success. Return
`{ value: null, error: "Invalid window" }` to raise a RangeError.
Validate inputs in your adapter because it replaces the default implementation.

To use Go for the same operation, pass `ajan.availabilityAdapter(lib)`.
Keep the [library lifetime](runtime-support.md) in the caller. Compare
both implementations on overlap, empty shifts, exclusions and invalid
dates. Expose intentional differences, such as local holidays, in tests.
