// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Test support: loads the Flight builds @vitejs/plugin-rsc vendors into one
 * Node process. The server build needs React under the `react-server`
 * condition, while the client build and Fizz need plain React, so a resolve
 * hook adds the condition only for what the server build imports. Import
 * this module before anything that loads React.
 */

import * as nodeModule from "node:module";
import * as workerThreads from "node:worker_threads";
import type * as flightTypes from "../flight.ts";

const SERVER_BUILD = /react-server-dom-webpack-server\.[a-z]+\.(development|production)\.js$/;

// The modules resolved under the condition; what they import is too, so
// react-dom's react-server build gets React's.
const serverModules = new Set<string>();

nodeModule.registerHooks({
  resolve(specifier, context, nextResolve) {
    const parent = context.parentURL ?? "";

    if (!SERVER_BUILD.test(parent) && !serverModules.has(parent)) {
      return nextResolve(specifier, context);
    }

    const resolved = nextResolve(specifier, {
      ...context,
      conditions: [...context.conditions, "react-server"],
    });

    serverModules.add(resolved.url);

    return resolved;
  },
});

const VENDOR = "@vitejs/plugin-rsc/vendor/react-server-dom";

/** What the tests use of the Flight client. */
export type FlightClient = {
  encodeReply(
    value: unknown,
    options?: { temporaryReferences?: unknown },
  ): Promise<string | FormData>;
  createFromReadableStream(
    stream: ReadableStream<Uint8Array>,
    options: {
      serverConsumerManifest: {
        moduleMap: Record<string, unknown>;
        serverModuleMap: Record<string, unknown> | null;
        moduleLoading: unknown;
      };
      temporaryReferences?: unknown;
    },
  ): Promise<unknown>;
  createServerReference(id: string): (...args: unknown[]) => unknown;
  createTemporaryReferenceSet(): unknown;
};

/** What the tests use of React. */
export type ReactModule = {
  readonly version: string;
};

const load = async (specifier: string): Promise<Record<string, unknown>> => {
  const module: unknown = await import(specifier);

  return module as Record<string, unknown>;
};

/** The vendored Flight server (Node build), under `react-server`. */
export const loadFlightServer = async (): Promise<flightTypes.FlightServer> =>
  (await load(`${VENDOR}/server.node`)) as unknown as flightTypes.FlightServer;

/** The vendored Flight client (edge build), as SSR and tests use it. */
export const loadFlightClient = async (): Promise<FlightClient> => {
  const module = await load(`${VENDOR}/client.edge`);

  return (module["default"] ?? module) as FlightClient;
};

/** What the Fizz worker renders: a form for an action id. */
export type FormRender =
  | { readonly kind: "action-id"; readonly id: string }
  | { readonly kind: "action-state"; readonly id: string };

/**
 * Renders forms with Fizz in a worker thread (see fizz-worker.ts). Close it
 * when the tests are done.
 */
export const createFizzRenderer = (): {
  render(request: FormRender): Promise<string>;
  close(): Promise<void>;
} => {
  const worker = new workerThreads.Worker(
    new URL("./fizz-worker.ts", import.meta.url),
  );
  let queue: Promise<unknown> = Promise.resolve();

  const render = (request: FormRender): Promise<string> => {
    const next = queue.then(
      () =>
        new Promise<string>((resolve, reject) => {
          worker.once("message", (reply: { html?: string; error?: string }) => {
            if (reply.html === undefined) {
              reject(new Error(reply.error ?? "the Fizz worker failed"));
            } else {
              resolve(reply.html);
            }
          });
          worker.postMessage(request);
        }),
    );

    queue = next.catch(() => {});

    return next;
  };

  return {
    render,
    close: async () => {
      await worker.terminate();
    },
  };
};

/** React, without the `react-server` condition. */
export const loadReact = async (): Promise<ReactModule> => {
  const module = await load("react");

  return (module["default"] ?? module) as ReactModule;
};

/** The version react-dom reports. */
export const reactDomVersion = async (): Promise<string> => {
  const module = await load("react-dom");

  return String((module["default"] ?? module)["version" as never]);
};

/**
 * Installs Flight's module hooks, which the bundler supplies through define
 * and inject in a real build. Returns a function that removes them.
 */
export const installRequire = (
  require: (id: unknown) => Promise<unknown>,
  loadChunk: () => Promise<void>,
): (() => void) => {
  const globals = globalThis as Record<string, unknown>;

  globals["__webpack_require__"] = require;
  globals["__webpack_chunk_load__"] = loadChunk;

  return () => {
    delete globals["__webpack_require__"];
    delete globals["__webpack_chunk_load__"];
  };
};
