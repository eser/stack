# Reconcile snapshots and run effects

Use [the projection example](../examples/typescript/events.ts) to compare
a partial snapshot. `projection.reconcile` from `eser/core/events` takes a
unique key function, an equality predicate and a removal policy. When
reading only a time window, permit removals inside that window. Duplicate
keys throw. Apply the returned creates, updates and removals in your own
transaction.

## Verify a projection

Pass ordered create, update, erase and delete events to `projection.replay`.
Check `anomalies` for changes that contradict the previous state, then call
`projection.drift` with a map keyed by ID. An erased field is ignored until
a later write restores it. Erasure covers named top-level fields. Supply a
comparator for nested values because the default is `Object.is`.

## Separate decisions from effects

In [the reactor example](../examples/typescript/reactor.ts), the caller
owns state. `reactor` from `eser/core/functions` reads wall and monotonic
clocks once per event. Return a new state and ordered effect descriptions.
Use wall time for calendar labels and monotonic time for elapsed work.
`runEffects` awaits each effect before starting the next, checks cancellation
between effects and propagates failures. Pass its signal to your I/O.
Feed results back as events when the next transition needs them.
