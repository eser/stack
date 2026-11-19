// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

import * as nodeTest from "node:test";
import * as assert from "@eserstack/test-kit/assert";
import * as types from "./types.ts";
import * as spinnerMod from "./spinner.ts";

/**
 * A test context whose `firstWrite` resolves on the first write to its
 * output. The spinner writes only its animation frames with write(), and its
 * final lines with writeln(), so this is the first frame.
 */
const ctxWithFrameSignal = (): ReturnType<typeof types.createTestContext> & {
  readonly firstWrite: Promise<void>;
} => {
  const test = types.createTestContext();
  const firstWrite = Promise.withResolvers<void>();
  const output = test.ctx.output;

  return {
    ...test,
    ctx: {
      ...test.ctx,
      output: {
        ...output,
        write: (...args) => {
          output.write(...args);
          firstWrite.resolve();
        },
      },
    },
    firstWrite: firstWrite.promise,
  };
};

nodeTest.test("createSpinner returns handle with all methods", () => {
  const { ctx } = types.createTestContext();
  const s = spinnerMod.createSpinner(ctx, "Loading...");
  assert.assertEquals(typeof s.start, "function");
  assert.assertEquals(typeof s.stop, "function");
  assert.assertEquals(typeof s.update, "function");
  assert.assertEquals(typeof s.succeed, "function");
  assert.assertEquals(typeof s.fail, "function");
  assert.assertEquals(typeof s.warn, "function");
  assert.assertEquals(typeof s.info, "function");
});

nodeTest.test("spinner.succeed outputs done symbol and message", async () => {
  const { ctx, getOutput } = types.createTestContext();
  const s = spinnerMod.createSpinner(ctx, "Installing...");
  s.succeed("Installed!");
  await ctx.output.flush();
  const out = getOutput();
  assert.assertStringIncludes(out, "Installed!");
  assert.assertStringIncludes(out, "◇");
});

nodeTest.test("spinner.fail outputs cancel symbol and message", async () => {
  const { ctx, getOutput } = types.createTestContext();
  const s = spinnerMod.createSpinner(ctx, "Building...");
  s.fail("Build failed");
  await ctx.output.flush();
  const out = getOutput();
  assert.assertStringIncludes(out, "Build failed");
  assert.assertStringIncludes(out, "■");
});

nodeTest.test("spinner.warn outputs warning symbol and message", async () => {
  const { ctx, getOutput } = types.createTestContext();
  const s = spinnerMod.createSpinner(ctx, "Checking...");
  s.warn("Deprecated API");
  await ctx.output.flush();
  const out = getOutput();
  assert.assertStringIncludes(out, "Deprecated API");
  assert.assertStringIncludes(out, "▲");
});

nodeTest.test("spinner.info outputs info symbol and message", async () => {
  const { ctx, getOutput } = types.createTestContext();
  const s = spinnerMod.createSpinner(ctx, "Processing...");
  s.info("5 files found");
  await ctx.output.flush();
  const out = getOutput();
  assert.assertStringIncludes(out, "5 files found");
  assert.assertStringIncludes(out, "●");
});

nodeTest.test("spinner.succeed uses initial message when no arg", async () => {
  const { ctx, getOutput } = types.createTestContext();
  const s = spinnerMod.createSpinner(ctx, "Loading...");
  s.succeed();
  await ctx.output.flush();
  const out = getOutput();
  assert.assertStringIncludes(out, "Loading...");
});

nodeTest.test(
  "spinner.update changes message for subsequent calls",
  async () => {
    const { ctx, getOutput } = types.createTestContext();
    const s = spinnerMod.createSpinner(ctx, "Step 1");
    s.update("Step 2");
    s.succeed();
    await ctx.output.flush();
    const out = getOutput();
    assert.assertStringIncludes(out, "Step 2");
  },
);

nodeTest.test("spinner.start with message overrides initial", async () => {
  const { ctx, getOutput, firstWrite } = ctxWithFrameSignal();
  const s = spinnerMod.createSpinner(ctx, "Original");
  s.start("Override");
  await firstWrite;
  s.succeed();
  await ctx.output.flush();
  const out = getOutput();
  // The frame and the final line both show the new message.
  assert.assertStringIncludes(out, "⠋ Override");
  assert.assertStringIncludes(out, "◇  Override");
  assert.assertEquals(out.includes("Original"), false);
});

nodeTest.test("spinner.stop clears without output", async () => {
  const { ctx, getOutput, firstWrite } = ctxWithFrameSignal();
  const s = spinnerMod.createSpinner(ctx, "Working...");
  s.start();
  await firstWrite;
  s.stop();
  await ctx.output.flush();
  // After stop, output should just have the clearing \r sequences, no final line
  const out = getOutput();
  assert.assertStringIncludes(out, "⠋ Working...");
  assert.assertEquals(out.endsWith(`\r${" ".repeat(14)}\r`), true);
  assert.assertEquals(out.includes("\n"), false);
});
