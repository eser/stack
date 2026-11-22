// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The Flight server port: the part of React's react-server-dom server the
 * runtime calls. laroux takes it from the copy @vitejs/plugin-rsc ships in
 * `vendor/react-server-dom` (`@eserstack/laroux/rsc/flight-node` and `/rsc/flight-edge`), so no
 * webpack package is installed, and the rsc graph is built by rolldown.
 *
 * @module
 */

/** React's mark on a registered server function. */
export const SERVER_REFERENCE_TAG: symbol = Symbol.for(
  "react.server.reference",
);

export type FlightRenderOptions = {
  readonly onError?: (error: unknown) => string | undefined;
  readonly temporaryReferences?: unknown;
  readonly signal?: AbortSignal;
  readonly identifierPrefix?: string;
};

export type FlightDecodeOptions = {
  readonly temporaryReferences?: unknown;
  readonly arraySizeLimit?: number;
};

/** A server function after decodeAction bound its form data. */
export type DecodedAction = (...args: unknown[]) => unknown;

export type FlightServer = {
  renderToReadableStream(
    model: unknown,
    clientManifest: unknown,
    options?: FlightRenderOptions,
  ): ReadableStream<Uint8Array>;
  decodeReply(
    body: string | FormData,
    serverManifest: unknown,
    options?: FlightDecodeOptions,
  ): Promise<unknown>;
  decodeAction(
    body: FormData,
    serverManifest: unknown,
  ): Promise<DecodedAction> | null;
  decodeFormState(
    actionResult: unknown,
    body: FormData,
    serverManifest: unknown,
  ): Promise<unknown>;
  registerServerReference<T>(
    reference: T,
    id: string,
    exportName: string | null,
  ): T;
  registerClientReference<T>(reference: T, id: string, exportName: string): T;
  createTemporaryReferenceSet(): unknown;
};
