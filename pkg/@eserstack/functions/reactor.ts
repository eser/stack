// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

export type Clocks = {
  readonly wall: () => number;
  readonly monotonic: () => number;
};
export type Instant = { readonly wall: number; readonly monotonic: number };
export type Transition<S, E> = {
  readonly state: S;
  readonly effects: readonly E[];
};
export type Step<S, A, E> = (
  state: S,
  action: A,
  time: Instant,
) => Transition<S, E>;
// The shell owns the state and feeds any resulting events back to the reactor.
export const reactor =
  <S, A, E>(
    step: Step<S, A, E>,
    clocks: Clocks,
  ): ((state: S, action: A) => Transition<S, E>) =>
  (state, action) =>
    step(state, action, { wall: clocks.wall(), monotonic: clocks.monotonic() });
export const runEffects = async <E, A>(
  effects: readonly E[],
  execute: (effect: E, signal: AbortSignal) => Promise<A>,
  signal: AbortSignal,
): Promise<readonly A[]> => {
  const answers: A[] = [];
  for (const effect of effects) {
    signal.throwIfAborted();
    // Effects are ordered, and an error prevents all later effects.
    // oxlint-disable-next-line no-await-in-loop
    answers.push(await execute(effect, signal));
  }
  return answers;
};
