// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

// The Flight server builds @vitejs/plugin-rsc vendors ship no types; the
// runtime reads them through the FlightServer port of flight.ts.

declare module "@vitejs/plugin-rsc/vendor/react-server-dom/server.node" {
  const flight: Readonly<Record<string, unknown>>;
  export = flight;
}

declare module "@vitejs/plugin-rsc/vendor/react-server-dom/server.edge" {
  const flight: Readonly<Record<string, unknown>>;
  export = flight;
}
