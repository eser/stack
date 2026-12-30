// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as events from "@eserstack/events";
import * as streams from "@eserstack/streams";
import * as cli from "./dispatch.ts";

nodeTest.test(
  "dispatch exposes command hooks and preserves output, arguments and exit status",
  async () => {
    const registry = new events.Registry();
    const hooks: string[] = [];
    registry.add("command:start", () => {
      hooks.push("start");
    });
    registry.add("command:end", () => {
      hooks.push("end");
    });
    const sink = streams.sinks.buffer();
    const output = streams.output({ sink });
    const custom: cli.Command = (args, out) => {
      out.writeln(args.join(" "));
      return Promise.resolve(7);
    };
    const code = await cli.dispatch(
      ["custom", "--", "-n"],
      new Map([["custom", custom]]),
      () => Promise.resolve(2),
      { registry, output },
    );
    await output.close();
    assert.assertEquals(code, 7);
    assert.assertEquals(hooks, ["start", "end"]);
    assert.assertEquals(sink.items(), ["-- -n\n"]);
  },
);

nodeTest.test(
  "a failed forwarded command reports the original error separately",
  async () => {
    const errors: string[] = [];
    const code = await cli.dispatch(
      ["other", "--port", "0"],
      new Map(),
      (args) => Promise.reject(new Error(args.join(" "))),
      { report: (error) => errors.push(error.message) },
    );
    assert.assertEquals(code, 1);
    assert.assertEquals(errors, ["other --port 0"]);
  },
);
