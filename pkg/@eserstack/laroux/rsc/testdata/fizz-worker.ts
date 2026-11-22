// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Test support: renders forms with Fizz in a worker thread. Node caches a
 * bare `require("react")` per directory, and react-dom's react-server build
 * and Fizz share `react-dom/cjs`, so one process cannot load both; a worker
 * has its own module cache and plain conditions.
 */

import * as workerThreads from "node:worker_threads";

type Request =
  | { readonly kind: "action-id"; readonly id: string }
  | { readonly kind: "action-state"; readonly id: string };

type ReactModule = {
  createElement(type: unknown, props?: unknown, ...children: unknown[]): unknown;
  useActionState(
    action: unknown,
    initial: unknown,
    permalink?: string,
  ): readonly [unknown, unknown, boolean];
};

const load = async (specifier: string): Promise<Record<string, unknown>> => {
  const module = (await import(specifier)) as Record<string, unknown>;

  return (module["default"] ?? module) as Record<string, unknown>;
};

type Modules = {
  readonly React: ReactModule;
  readonly fizz: {
    renderToReadableStream(
      node: unknown,
    ): Promise<ReadableStream<Uint8Array> & { allReady: Promise<void> }>;
  };
  readonly flightClient: { createServerReference(id: string): unknown };
};

const loadModules = async (): Promise<Modules> => ({
  React: (await load("react")) as unknown as ReactModule,
  fizz: (await load("react-dom/server.edge")) as unknown as Modules["fizz"],
  flightClient: (await load(
    "@vitejs/plugin-rsc/vendor/react-server-dom/client.edge",
  )) as unknown as Modules["flightClient"],
});

let modules: Promise<Modules> | null = null;

const render = async (request: Request): Promise<string> => {
  modules ??= loadModules();

  const { React, fizz, flightClient } = await modules;
  const reference = flightClient.createServerReference(request.id);
  let node: unknown;

  if (request.kind === "action-id") {
    node = React.createElement("form", { action: reference }, "send");
  } else {
    const Counter = () => {
      const [state, action] = React.useActionState(
        reference,
        { count: 0, forged: "initial" },
        "/counter",
      );

      return React.createElement(
        "form",
        { action },
        React.createElement("output", null, JSON.stringify(state)),
      );
    };

    node = React.createElement(Counter);
  }

  const stream = await fizz.renderToReadableStream(node);

  await stream.allReady;

  return await new Response(stream).text();
};

workerThreads.parentPort?.on("message", (request: Request) => {
  render(request).then(
    (html) => workerThreads.parentPort?.postMessage({ html }),
    (error: unknown) =>
      workerThreads.parentPort?.postMessage({ error: String(error) }),
  );
});
