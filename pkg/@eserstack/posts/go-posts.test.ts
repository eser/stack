// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as posts from "./go-posts.ts";
nodeTest.test(
  "get and reply preserve platform and never replay errors",
  async () => {
    const calls: unknown[] = [];
    const actions = posts.postActions((id, platform, text) => {
      calls.push([id, platform, text]);
      return Promise.resolve(
        text === undefined
          ? { post: { id, platform, text: "hello" } }
          : { error: "offline" },
      );
    });
    assert.assertEquals((await actions.getPost("1", "twitter")).text, "hello");
    await assert.assertRejects(
      () => actions.reply("1", "hi", "bluesky"),
      Error,
      "offline",
    );
    assert.assertEquals(calls, [
      ["1", "twitter", undefined],
      ["1", "bluesky", "hi"],
    ]);
  },
);
