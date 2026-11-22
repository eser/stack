// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * The Flight server for Workers and other edge runtimes: the server.edge build of React's
 * react-server-dom that @vitejs/plugin-rsc vendors. It needs the
 * `react-server` condition, which the rsc graph is built with.
 *
 * @module
 */

import * as vendored from "@vitejs/plugin-rsc/vendor/react-server-dom/server.edge";
import * as dispatch from "./dispatch.ts";
import type * as flight from "./flight.ts";

/** The Flight server port. */
export const flightServer: flight.FlightServer =
  vendored as unknown as flight.FlightServer;

/** The `register` runtime of the "use server" transforms. */
export const registerServerFunction: <T>(fn: T, id: string) => T =
  dispatch.createRegister(flightServer);
