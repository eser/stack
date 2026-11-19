// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as resources from "./resources.ts";
import * as results from "@eserstack/primitives/results";

// resources.ts sleeps with the global setTimeout and takes no clock. This runs
// the body with a setTimeout that records its delay and fires at once, so the
// delays the retries ask for are checked rather than the time they take.
const withRecordedTimeouts = async <T>(
  body: () => Promise<T>,
): Promise<{ readonly value: T; readonly delays: readonly number[] }> => {
  const delays: number[] = [];
  const original = globalThis.setTimeout;

  globalThis.setTimeout = ((handler: () => void, delay?: number) => {
    delays.push(delay ?? 0);
    handler();

    return 0;
  }) as unknown as typeof setTimeout;

  try {
    return { value: await body(), delays };
  } finally {
    globalThis.setTimeout = original;
  }
};

// === bracket() Tests ===

nodeTest.test(
  "bracket() acquires, uses, and releases resource successfully",
  async () => {
    const log: string[] = [];

    const result = await resources.bracket(
      () => {
        log.push("acquire");
        return results.ok("resource");
      },
      (resource) => {
        log.push(`use:${resource}`);
        return results.ok("result");
      },
      (resource) => {
        log.push(`release:${resource}`);
      },
    );

    assert.assertEquals(results.isOk(result), true);
    if (results.isOk(result)) {
      assert.assertEquals(result.value, "result");
    }
    assert.assertEquals(log, ["acquire", "use:resource", "release:resource"]);
  },
);

nodeTest.test("bracket() releases resource even when use fails", async () => {
  const log: string[] = [];

  const result = await resources.bracket(
    () => {
      log.push("acquire");
      return results.ok("resource");
    },
    (_resource) => {
      log.push("use");
      return results.fail<string>("use-error");
    },
    (resource) => {
      log.push(`release:${resource}`);
    },
  );

  assert.assertEquals(results.isFail(result), true);
  assert.assertEquals(log, ["acquire", "use", "release:resource"]);
});

nodeTest.test(
  "bracket() returns acquire failure without calling use or release",
  async () => {
    const log: string[] = [];

    const result = await resources.bracket(
      () => {
        log.push("acquire");
        return results.fail<string>("acquire-error");
      },
      (_resource: string) => {
        log.push("use");
        return results.ok("result");
      },
      (_resource: string) => {
        log.push("release");
      },
    );

    assert.assertEquals(results.isFail(result), true);
    if (results.isFail(result)) {
      assert.assertEquals(result.error, "acquire-error");
    }
    assert.assertEquals(log, ["acquire"]);
  },
);

nodeTest.test("bracket() works with async acquire", async () => {
  const result = await resources.bracket(
    async () => {
      await Promise.resolve();
      return results.ok("async-resource");
    },
    (resource) => results.ok(`got:${resource}`),
    () => {},
  );

  assert.assertEquals(results.isOk(result), true);
  if (results.isOk(result)) {
    assert.assertEquals(result.value, "got:async-resource");
  }
});

nodeTest.test("bracket() works with async release", async () => {
  let released = false;

  await resources.bracket(
    () => results.ok("resource"),
    () => results.ok("result"),
    async () => {
      await Promise.resolve();
      released = true;
    },
  );

  assert.assertEquals(released, true);
});

// === using() Tests ===

nodeTest.test("using() works like bracket with sync release", async () => {
  const log: string[] = [];

  const result = await resources.using(
    () => results.ok("resource"),
    (resource) => {
      log.push(`use:${resource}`);
      return results.ok("result");
    },
    (resource) => {
      log.push(`release:${resource}`);
    },
  );

  assert.assertEquals(results.isOk(result), true);
  assert.assertEquals(log, ["use:resource", "release:resource"]);
});

// === bracketWithReleaseError() Tests ===

nodeTest.test(
  "bracketWithReleaseError() propagates release error",
  async () => {
    const result = await resources.bracketWithReleaseError(
      () => results.ok("resource"),
      () => results.ok("result"),
      () => results.fail<string>("release-error"),
    );

    assert.assertEquals(results.isFail(result), true);
    if (results.isFail(result)) {
      assert.assertEquals(result.error, "release-error");
    }
  },
);

nodeTest.test(
  "bracketWithReleaseError() returns use result on successful release",
  async () => {
    const result = await resources.bracketWithReleaseError(
      () => results.ok("resource"),
      () => results.ok("result"),
      () => results.ok(undefined),
    );

    assert.assertEquals(results.isOk(result), true);
    if (results.isOk(result)) {
      assert.assertEquals(result.value, "result");
    }
  },
);

// === createScope() Tests ===

nodeTest.test(
  "createScope() executes finalizers in reverse order",
  async () => {
    const log: string[] = [];
    const scope = resources.createScope();

    scope.addFinalizer(() => {
      log.push("first");
    });
    scope.addFinalizer(() => {
      log.push("second");
    });
    scope.addFinalizer(() => {
      log.push("third");
    });

    await scope.close();

    assert.assertEquals(log, ["third", "second", "first"]);
  },
);

nodeTest.test(
  "createScope() use() closes scope after function completes",
  async () => {
    const log: string[] = [];
    const scope = resources.createScope();

    scope.addFinalizer(() => {
      log.push("finalized");
    });

    const result = await scope.use(() => {
      log.push("executed");
      return Promise.resolve(results.ok("result"));
    });

    assert.assertEquals(results.isOk(result), true);
    assert.assertEquals(log, ["executed", "finalized"]);
  },
);

nodeTest.test("createScope() close() is idempotent", async () => {
  const log: string[] = [];
  const scope = resources.createScope();

  scope.addFinalizer(() => {
    log.push("finalized");
  });

  await scope.close();
  await scope.close();
  await scope.close();

  assert.assertEquals(log, ["finalized"]);
});

nodeTest.test(
  "createScope() throws when adding finalizer to closed scope",
  async () => {
    const scope = resources.createScope();
    await scope.close();

    assert.assertThrows(
      () => scope.addFinalizer(() => {}),
      Error,
      "Cannot add finalizer to closed scope",
    );
  },
);

nodeTest.test("createScope() collects errors from finalizers", async () => {
  const scope = resources.createScope();

  scope.addFinalizer(() => {
    throw new Error("first error");
  });
  scope.addFinalizer(() => {
    throw new Error("second error");
  });

  await assert.assertRejects(() => scope.close(), AggregateError);
});

nodeTest.test("createScope() works with async finalizers", async () => {
  const log: string[] = [];
  const scope = resources.createScope();

  scope.addFinalizer(async () => {
    await Promise.resolve();
    log.push("async finalized");
  });

  await scope.close();

  assert.assertEquals(log, ["async finalized"]);
});

// === scoped() Tests ===

nodeTest.test("scoped() provides scope and closes it after", async () => {
  const log: string[] = [];

  const result = await resources.scoped((scope) => {
    scope.addFinalizer(() => {
      log.push("finalized");
    });
    log.push("executed");
    return Promise.resolve(results.ok("result"));
  });

  assert.assertEquals(results.isOk(result), true);
  assert.assertEquals(log, ["executed", "finalized"]);
});

// === acquireRelease() Tests ===

nodeTest.test("acquireRelease() registers release with scope", async () => {
  const log: string[] = [];

  await resources.scoped(async (scope) => {
    const result = await resources.acquireRelease(
      scope,
      () => {
        log.push("acquire");
        return results.ok("resource");
      },
      (resource) => {
        log.push(`release:${resource}`);
      },
    );

    log.push(`use:${results.isOk(result) ? result.value : "error"}`);
    return results.ok(undefined);
  });

  assert.assertEquals(log, ["acquire", "use:resource", "release:resource"]);
});

nodeTest.test(
  "acquireRelease() does not register release on acquire failure",
  async () => {
    const log: string[] = [];

    await resources.scoped(async (scope) => {
      const result = await resources.acquireRelease(
        scope,
        () => {
          log.push("acquire");
          return results.fail<string>("acquire-error");
        },
        (_resource: string) => {
          log.push("release");
        },
      );

      log.push(`result:${results.isFail(result) ? result.error : "ok"}`);
      return results.ok(undefined);
    });

    assert.assertEquals(log, ["acquire", "result:acquire-error"]);
  },
);

// === ensure() Tests ===

nodeTest.test("ensure() runs finalizer on success", async () => {
  const log: string[] = [];

  const result = await resources.ensure(
    () => {
      log.push("execute");
      return results.ok("result");
    },
    () => {
      log.push("finalize");
    },
  );

  assert.assertEquals(results.isOk(result), true);
  assert.assertEquals(log, ["execute", "finalize"]);
});

nodeTest.test("ensure() runs finalizer on failure", async () => {
  const log: string[] = [];

  const result = await resources.ensure(
    () => {
      log.push("execute");
      return results.fail<string>("error");
    },
    () => {
      log.push("finalize");
    },
  );

  assert.assertEquals(results.isFail(result), true);
  assert.assertEquals(log, ["execute", "finalize"]);
});

// === retry() Tests ===

nodeTest.test("retry() succeeds on first attempt", async () => {
  let attempts = 0;

  const result = await resources.retry(() => {
    attempts++;
    return Promise.resolve(results.ok("success"));
  }, 3);

  assert.assertEquals(results.isOk(result), true);
  assert.assertEquals(attempts, 1);
});

nodeTest.test("retry() retries until success", async () => {
  let attempts = 0;

  const result = await resources.retry(() => {
    attempts++;
    if (attempts < 3) {
      return Promise.resolve(results.fail<string>("not yet"));
    }
    return Promise.resolve(results.ok("success"));
  }, 5);

  assert.assertEquals(results.isOk(result), true);
  assert.assertEquals(attempts, 3);
});

nodeTest.test("retry() returns last failure after all attempts", async () => {
  let attempts = 0;

  const result = await resources.retry(() => {
    attempts++;
    return Promise.resolve(results.fail<string>(`attempt-${attempts}`));
  }, 3);

  assert.assertEquals(results.isFail(result), true);
  if (results.isFail(result)) {
    assert.assertEquals(result.error, "attempt-3");
  }
  assert.assertEquals(attempts, 3);
});

nodeTest.test("retry() respects delay between attempts", async () => {
  let attempts = 0;

  const { value: result, delays } = await withRecordedTimeouts(() =>
    resources.retry(
      () => {
        attempts++;
        if (attempts < 3) {
          return Promise.resolve(results.fail<string>("fail"));
        }
        return Promise.resolve(results.ok("success"));
      },
      3,
      50,
    ),
  );

  assert.assertEquals(results.isOk(result), true);
  // One 50 ms delay after each of the 2 failures.
  assert.assertEquals(delays, [50, 50]);
});

// === retryWithBackoff() Tests ===

nodeTest.test("retryWithBackoff() uses exponential delay", async () => {
  let attempts = 0;

  const { delays } = await withRecordedTimeouts(() =>
    resources.retryWithBackoff(
      () => {
        attempts++;
        if (attempts < 4) {
          return Promise.resolve(results.fail<string>("fail"));
        }
        return Promise.resolve(results.ok("success"));
      },
      {
        maxAttempts: 5,
        initialDelay: 20,
        factor: 2,
      },
    ),
  );

  assert.assertEquals(attempts, 4);
  assert.assertEquals(delays, [20, 40, 80]);
});

nodeTest.test("retryWithBackoff() respects maxDelay", async () => {
  let attempts = 0;

  const { delays } = await withRecordedTimeouts(() =>
    resources.retryWithBackoff(
      () => {
        attempts++;
        if (attempts < 5) {
          return Promise.resolve(results.fail<string>("fail"));
        }
        return Promise.resolve(results.ok("success"));
      },
      {
        maxAttempts: 5,
        initialDelay: 20,
        maxDelay: 50,
        factor: 2,
      },
    ),
  );

  assert.assertEquals(attempts, 5);
  assert.assertEquals(delays, [20, 40, 50, 50]);
});

// === withTimeout() Tests ===

nodeTest.test("withTimeout() returns result for fast operation", async () => {
  // Settles before any timer can fire, so the timeout never wins the race.
  const result = await resources.withTimeout(
    () => Promise.resolve(results.ok("fast")),
    100,
    "timeout",
  );

  assert.assertEquals(results.isOk(result), true);
  if (results.isOk(result)) {
    assert.assertEquals(result.value, "fast");
  }
});

nodeTest.test(
  "withTimeout() returns timeout error for slow operation",
  async () => {
    const controller = new AbortController();
    const { signal } = controller;

    const result = await resources.withTimeout(
      async () => {
        try {
          // Settles only on the abort, so only the timeout can end the race.
          await new Promise((_resolve, reject) => {
            signal.addEventListener("abort", () => {
              reject(new Error("Aborted"));
            });
          });
          return results.ok("slow");
        } catch {
          return results.fail("aborted");
        }
      },
      50,
      "operation timed out",
    );

    // Clean up by aborting the slow operation
    controller.abort();

    assert.assertEquals(results.isFail(result), true);
    if (results.isFail(result)) {
      assert.assertEquals(result.error, "operation timed out");
    }
  },
);
