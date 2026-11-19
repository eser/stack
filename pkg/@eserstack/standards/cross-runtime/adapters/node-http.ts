// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * `runtime.http` for the Node adapter.
 *
 * Node's HTTP server works with IncomingMessage and ServerResponse and has no
 * WebSocket server. This module turns each request into a fetch `Request`,
 * writes the handler's `Response` back, and runs WebSockets over the raw socket
 * of an HTTP upgrade with the framing in websocket-frames.ts.
 *
 * @module
 */

import type {
  HttpHandler,
  HttpServer,
  ListenAddr,
  RuntimeHttp,
  ServeHandlerInfo,
  ServeOptions,
  WebSocketUpgrade,
} from "../types.ts";
import * as deps from "./deps.ts";
import * as serverWebSocket from "./server-websocket.ts";
import * as shared from "./shared.ts";
import * as trustProxy from "./trust-proxy.ts";
import * as frames from "./websocket-frames.ts";

/** The largest WebSocket message a client may send: 16 MiB. */
const MAX_MESSAGE_BYTES = 16 * 1024 * 1024;

/**
 * How long a closing WebSocket waits for the client's close frame and its end
 * of the connection before it drops the connection, by default.
 */
const DEFAULT_WEBSOCKET_CLOSE_TIMEOUT_MS = 5_000;

/** How long a stopping server waits for in-flight requests by default. */
const DEFAULT_SHUTDOWN_TIMEOUT_MS = 10_000;

/**
 * Node checks the headers and request timeouts on an interval, 30 s by default,
 * so a shorter timeout needs a shorter interval to fire near its value.
 */
const MAX_CHECK_INTERVAL_MS = 30_000;
const MIN_CHECK_INTERVAL_MS = 50;

/** The Host to assume on a unix socket for a request that names none. */
const UNIX_SOCKET_FALLBACK_HOST = "localhost";

/**
 * The loopback address of the other family, for a server that listens on
 * localhost. Node binds a host name to its first address only, and resolves
 * localhost to ::1 first on current systems, so a client of 127.0.0.1 would
 * find nothing there; the server listens on both.
 */
const OTHER_LOOPBACK: Readonly<Record<string, string>> = {
  IPv4: "::1",
  IPv6: "127.0.0.1",
};

/** Listen errors that say the host has no such address family. */
const MISSING_FAMILY_ERRORS: ReadonlySet<string> = new Set([
  "EADDRNOTAVAIL",
  "EAFNOSUPPORT",
]);

/** The GUID RFC 6455 (4.2.2) appends to the client's key before hashing. */
const HANDSHAKE_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";

/** Headers that a raw response sets itself, from the body it sends. */
const FRAMING_HEADERS: ReadonlySet<string> = new Set([
  "connection",
  "content-length",
  "keep-alive",
  "transfer-encoding",
]);

const encoder = new TextEncoder();

/** The raw socket Node hands over with an upgrade request. */
type RawSocket = deps.stream.Duplex;

/** The address fields of a net.Socket, which are gone once it has closed. */
type PeerSocket = {
  readonly remoteAddress?: string;
  readonly remotePort?: number;
};

/**
 * The handler info for a request on `socket`: the client a trusted proxy names,
 * or else the socket's remote address.
 */
const handlerInfo = (
  socket: PeerSocket,
  forwarded: trustProxy.Forwarded | null,
  signal: AbortSignal,
): ServeHandlerInfo => {
  if (forwarded !== null && forwarded.clientAddress !== null) {
    // A proxy reports the client's address but not its port.
    return {
      remoteAddr: { hostname: forwarded.clientAddress, port: 0 },
      signal,
    };
  }

  return {
    remoteAddr:
      socket.remoteAddress !== undefined && socket.remotePort !== undefined
        ? { hostname: socket.remoteAddress, port: socket.remotePort }
        : null,
    signal,
  };
};

const requireTimeout = (name: string, value: number): number => {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(
      `runtime.http.serve: ${name} must be a whole number of milliseconds, 0 or more, got ${value}`,
    );
  }

  return value;
};

/**
 * Turns the timeout options into Node's server options. What the caller leaves
 * out stays at Node's default.
 *
 * @param options - The serve options
 * @returns The options for http.createServer
 * @throws {TypeError} If a timeout is not a whole number, 0 or more
 */
const toServerOptions = (options: ServeOptions): deps.http.ServerOptions => {
  const serverOptions: deps.http.ServerOptions = {};
  const checked: number[] = [];

  if (options.headersTimeoutMs !== undefined) {
    serverOptions.headersTimeout = requireTimeout(
      "headersTimeoutMs",
      options.headersTimeoutMs,
    );
    checked.push(serverOptions.headersTimeout);
  }
  if (options.requestTimeoutMs !== undefined) {
    serverOptions.requestTimeout = requireTimeout(
      "requestTimeoutMs",
      options.requestTimeoutMs,
    );
    checked.push(serverOptions.requestTimeout);
  }
  if (options.keepAliveTimeoutMs !== undefined) {
    serverOptions.keepAliveTimeout = requireTimeout(
      "keepAliveTimeoutMs",
      options.keepAliveTimeoutMs,
    );
  }

  const enabled = checked.filter((timeout) => timeout > 0);
  if (enabled.length > 0) {
    serverOptions.connectionsCheckingInterval = Math.min(
      MAX_CHECK_INTERVAL_MS,
      Math.max(MIN_CHECK_INTERVAL_MS, Math.ceil(Math.min(...enabled) / 2)),
    );
  }

  return serverOptions;
};

/** One WebSocket running over a raw socket. */
type Connection = {
  readonly socket: WebSocket;
  /** Sends the handshake response and starts reading frames. */
  readonly start: (head: Uint8Array) => void;
  /** Reports the socket closed without a handshake. */
  readonly abandon: () => void;
  /** Closes the connection with 1001 because the server is stopping. */
  readonly shutdown: () => void;
  /** Drops the connection because a stopping server ran out of time. */
  readonly destroy: () => void;
};

/** An upgrade request whose handler is still running. */
type UpgradeContext = {
  readonly socket: RawSocket;
  /** The open WebSockets of the server that received the request. */
  readonly connections: Set<Connection>;
  /** The server's webSocketCloseTimeoutMs. */
  readonly closeTimeoutMs: number;
  /** Set by upgradeWebSocket. */
  accepted: {
    readonly response: Response;
    readonly connection: Connection;
  } | null;
};

/**
 * Computes the Sec-WebSocket-Accept value for a client key (RFC 6455, 4.2.2).
 *
 * @param key - The client's Sec-WebSocket-Key
 * @returns The base64 SHA-1 digest of the key and the handshake GUID
 */
export const computeAcceptKey = (key: string): string =>
  deps.crypto
    .createHash("sha1")
    .update(key + HANDSHAKE_GUID)
    .digest("base64");

/**
 * Serializes a response for a raw socket: the status line, the headers, a
 * content-length for `body`, and `connection: close`.
 *
 * @param response - The response whose status and headers to write
 * @param body - The response body, already read
 * @returns The bytes to write to the socket
 */
export const serializeRawResponse = (
  response: Response,
  body: Uint8Array,
): Uint8Array => {
  const statusText =
    response.statusText !== ""
      ? response.statusText
      : (deps.http.STATUS_CODES[response.status] ?? "");
  const lines = [`HTTP/1.1 ${response.status} ${statusText}`];

  for (const [name, value] of response.headers) {
    if (!FRAMING_HEADERS.has(name)) {
      lines.push(`${name}: ${value}`);
    }
  }

  lines.push(`content-length: ${body.byteLength}`, "connection: close", "", "");

  const head = encoder.encode(lines.join("\r\n"));
  const bytes = new Uint8Array(head.byteLength + body.byteLength);
  bytes.set(head, 0);
  bytes.set(body, head.byteLength);

  return bytes;
};

/**
 * The URL of a request, from its target and the host to assume for it.
 *
 * A target in origin form is a path, not a relative reference: resolved against
 * a base URL, `//evil.com/x` would name its own host, and so would `/\evil.com`,
 * since a backslash reads as a slash in an http URL. It is parsed on a host of
 * its own, and only its path and query are taken. An absolute-form target keeps
 * its own host, as RFC 9112 (3.2.2) requires.
 *
 * @param target - The request target as the client sent it
 * @param host - The Host header, or the server's address
 * @returns The URL
 * @throws {TypeError} If the host or the target cannot be parsed
 */
const toRequestUrl = (target: string, host: string): URL => {
  const url = new URL(`http://${host}`);
  if (!target.startsWith("/")) {
    return new URL(target, url);
  }

  const parsed = new URL(`http://target.invalid${target}`);
  url.pathname = parsed.pathname;
  url.search = parsed.search;
  url.hash = parsed.hash;

  return url;
};

/**
 * Builds the fetch `Request` for a Node request.
 *
 * @returns The request, or null when its URL or a header cannot be
 *   represented, which the server answers with 400
 */
const toRequest = (
  incoming: deps.http.IncomingMessage,
  fallbackHost: string,
  signal: AbortSignal,
  forwarded: trustProxy.Forwarded | null,
): Request | null => {
  const method = incoming.method ?? "GET";
  const hasBody = method !== "GET" && method !== "HEAD";

  try {
    const url = toRequestUrl(
      incoming.url ?? "/",
      incoming.headers.host ?? fallbackHost,
    );

    const forwardedProtocol = forwarded?.protocol ?? null;
    if (forwardedProtocol !== null) {
      url.protocol = forwardedProtocol;
    }

    const forwardedHost = forwarded?.host ?? null;
    if (forwardedHost !== null) {
      // Set on the parsed URL, because a request line in absolute form names
      // its own host. The host setter keeps the old port when the value has
      // none, so the name and the port are set apart.
      const target = new URL(`${url.protocol}//${forwardedHost}`);
      url.hostname = target.hostname;
      url.port = target.port;
    }

    const headers = new Headers();
    const raw = incoming.rawHeaders;
    for (let i = 0; i + 1 < raw.length; i += 2) {
      headers.append(raw[i]!, raw[i + 1]!);
    }

    // A streamed body needs duplex "half", which RequestInit does not type.
    const init: RequestInit & { readonly duplex: "half" } = {
      method,
      headers,
      signal,
      body: hasBody
        ? (deps.stream.Readable.toWeb(incoming) as ReadableStream<Uint8Array>)
        : null,
      duplex: "half",
    };

    return new Request(url, init);
  } catch (error) {
    // URL and Headers throw TypeError for a malformed Host or header value.
    if (error instanceof TypeError) {
      return null;
    }
    throw error;
  }
};

/** Resolves once `response` can take more data or has closed. */
const drainOrClose = (response: deps.http.ServerResponse): Promise<void> =>
  new Promise((resolve) => {
    const done = (): void => {
      response.off("drain", done);
      response.off("close", done);
      resolve();
    };

    response.on("drain", done);
    response.on("close", done);
  });

/** Writes a fetch `Response` to a Node response, streaming its body. */
const writeResponse = async (
  outgoing: deps.http.ServerResponse,
  response: Response,
): Promise<void> => {
  // The connection went away while the handler ran, so no write would ever
  // complete. Cancelling the body releases what its source holds.
  if (outgoing.destroyed) {
    await response.body?.cancel();
    return;
  }

  outgoing.statusCode = response.status;
  if (response.statusText !== "") {
    outgoing.statusMessage = response.statusText;
  }

  for (const [name, value] of response.headers) {
    if (name !== "set-cookie") {
      outgoing.setHeader(name, value);
    }
  }

  const cookies = response.headers.getSetCookie();
  if (cookies.length > 0) {
    outgoing.setHeader("set-cookie", cookies);
  }

  if (response.body === null) {
    outgoing.end();
    return;
  }

  const reader = response.body.getReader();

  // A client that disconnects cancels the body, which releases what its
  // source holds (an SSE stream stops its timers there).
  const cancel = (): void => {
    reader.cancel().catch(() => {
      // The source's cancel failed while its client is already gone; there
      // is no one left to tell.
    });
  };
  outgoing.once("close", cancel);

  try {
    while (true) {
      // Chunks go out one at a time, in order, at the pace the client reads.
      // oxlint-disable-next-line no-await-in-loop
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      if (!outgoing.write(value)) {
        // oxlint-disable-next-line no-await-in-loop
        await drainOrClose(outgoing);
      }
    }

    outgoing.end();
  } catch (error) {
    // The body failed after the status line went out. Dropping the connection
    // without the final chunk tells the client the response is incomplete.
    outgoing.destroy();
    shared.reportServeError("a response body failed while streaming.", error);
  } finally {
    outgoing.off("close", cancel);
  }
};

/**
 * Runs a WebSocket over the raw socket of an accepted upgrade.
 *
 * @param raw - The socket Node handed over with the upgrade request
 * @param url - The socket URL
 * @param key - The client's Sec-WebSocket-Key
 * @param closeTimeoutMs - How long a close waits for the client before it drops the connection
 * @param onEnded - Called once the connection has ended
 */
const createConnection = (
  raw: RawSocket,
  url: string,
  key: string,
  closeTimeoutMs: number,
  onEnded: (connection: Connection) => void,
): Connection => {
  const reader = frames.createFrameReader(MAX_MESSAGE_BYTES);
  const assembler = frames.createMessageAssembler(MAX_MESSAGE_BYTES);
  let closeSent = false;
  let closeReceived: frames.CloseInfo | null = null;
  let failed = false;
  let closeTimer: ReturnType<typeof setTimeout> | null = null;

  const sendClose = (code: number | null, reason: string): void => {
    if (closeSent) {
      return;
    }

    closeSent = true;
    raw.write(frames.encodeClose(code, reason));

    // Once both close frames are out, the server ends the TCP connection
    // (RFC 6455, 7.1.1). Otherwise it waits for the client's, but not forever.
    if (closeReceived !== null) {
      raw.end();
    }
    closeTimer = setTimeout(() => raw.destroy(), closeTimeoutMs);
  };

  const { socket, events } = serverWebSocket.ServerWebSocket.create(url, {
    send: (data) => {
      if (!closeSent) {
        raw.write(frames.encodeMessage(data));
      }

      return raw.writableLength;
    },
    close: sendClose,
  });

  const onFrame = (frame: frames.Frame): void => {
    switch (frame.opcode) {
      case frames.OPCODES.ping:
        if (!closeSent) {
          raw.write(frames.encodeFrame(frames.OPCODES.pong, frame.payload));
        }
        return;
      case frames.OPCODES.pong:
        return;
      case frames.OPCODES.close: {
        const info = frames.decodeClose(frame.payload);
        closeReceived = info;

        if (closeSent) {
          raw.end();
        } else {
          // Echo the client's code, as RFC 6455 (5.5.1) suggests.
          sendClose(
            info.code === frames.CLOSE_CODES.noStatus ? null : info.code,
            "",
          );
        }
        return;
      }
      default: {
        // Data after the client's close frame is not part of the connection.
        if (closeReceived !== null) {
          return;
        }

        const message = assembler.push(frame);
        if (message !== null) {
          events.received(message);
        }
      }
    }
  };

  const onData = (chunk: Uint8Array): void => {
    if (failed) {
      return;
    }

    try {
      for (const frame of reader.push(chunk)) {
        onFrame(frame);
      }
    } catch (error) {
      if (!(error instanceof frames.WebSocketProtocolError)) {
        throw error;
      }

      failed = true;
      events.failed();
      sendClose(error.code, "");
      raw.end();
    }
  };

  const connection: Connection = {
    socket,
    start: (head) => {
      raw.write(
        "HTTP/1.1 101 Switching Protocols\r\n" +
          "Upgrade: websocket\r\n" +
          "Connection: Upgrade\r\n" +
          `Sec-WebSocket-Accept: ${computeAcceptKey(key)}\r\n\r\n`,
      );

      raw.on("data", onData);
      raw.on("drain", () => events.drained());
      // Node's HTTP server lets a client half-close, so the server ends its
      // side itself once the client has ended its own.
      raw.on("end", () => raw.end());
      raw.on("close", () => {
        if (closeTimer !== null) {
          clearTimeout(closeTimer);
        }

        if (failed || closeReceived === null) {
          events.closed(frames.CLOSE_CODES.abnormal, "", false);
        } else {
          events.closed(closeReceived.code, closeReceived.reason, closeSent);
        }

        onEnded(connection);
      });

      events.opened();

      // Frames the client sent right behind its handshake arrive with it.
      if (head.byteLength > 0) {
        onData(head);
      }
    },
    abandon: () => {
      events.closed(frames.CLOSE_CODES.abnormal, "", false);
    },
    shutdown: () => {
      sendClose(frames.CLOSE_CODES.goingAway, "");
      raw.end();
    },
    destroy: () => {
      raw.destroy();
    },
  };

  return connection;
};

/**
 * Creates the Node implementation of `runtime.http`.
 *
 * @returns The HTTP adapter; its upgradeWebSocket accepts only requests that
 *   its own serve passed to a handler
 */
export const createNodeHttp = (): RuntimeHttp => {
  // Upgrade requests whose handler is running, so that upgradeWebSocket can
  // find the raw socket behind the Request it is given.
  const upgrades = new WeakMap<Request, UpgradeContext>();

  const serve = (
    options: ServeOptions,
    handler: HttpHandler,
  ): Promise<HttpServer> =>
    new Promise((resolve, reject) => {
      const respond = shared.createSafeHandler(handler);
      const hostname = options.hostname ?? shared.DEFAULT_SERVE_HOSTNAME;
      const unixSocket = options.unixSocket ?? null;
      if (unixSocket === "") {
        throw new TypeError(
          "runtime.http.serve: unixSocket is empty; pass the socket's path, or leave it out to listen on a TCP port",
        );
      }

      const shutdownTimeoutMs = requireTimeout(
        "shutdownTimeoutMs",
        options.shutdownTimeoutMs ?? DEFAULT_SHUTDOWN_TIMEOUT_MS,
      );
      const closeTimeoutMs = requireTimeout(
        "webSocketCloseTimeoutMs",
        options.webSocketCloseTimeoutMs ?? DEFAULT_WEBSOCKET_CLOSE_TIMEOUT_MS,
      );
      const trustPolicy =
        options.trustProxy !== undefined
          ? trustProxy.parseTrustProxy(options.trustProxy)
          : null;
      const server = deps.http.createServer(toServerOptions(options));
      // The listener on the other loopback address of a localhost server. It
      // hands its connections to `server`, which answers and tracks them.
      let companion: deps.net.Server | null = null;
      // Raw sockets of upgrade requests still in their handler, and the
      // WebSockets running over the accepted ones. Both stop with the server.
      const pendingSockets = new Set<RawSocket>();
      const connections = new Set<Connection>();
      // The Host to assume for a request that names none (HTTP/1.0).
      let fallbackHost =
        unixSocket !== null ? UNIX_SOCKET_FALLBACK_HOST : hostname;
      let stopping = false;

      const serverClosed = new Promise<void>((resolveClosed) => {
        server.once("close", () => resolveClosed());
      });
      // Set once the companion listens; the server closes only after stop,
      // which closes the companion too.
      let companionClosed = Promise.resolve();
      const finished = serverClosed.then(() => companionClosed);

      const forceClose = (): void => {
        server.closeAllConnections();

        for (const connection of connections) {
          connection.destroy();
        }
      };

      const stop = (): void => {
        if (stopping) {
          return;
        }
        stopping = true;

        const deadline = setTimeout(forceClose, shutdownTimeoutMs);
        server.once("close", () => clearTimeout(deadline));

        server.close();
        // The companion takes no new connections either; `finished` waits
        // for it.
        if (companion?.listening === true) {
          companion.close();
        }
        server.closeIdleConnections();

        for (const socket of pendingSockets) {
          socket.destroy();
        }
        for (const connection of connections) {
          connection.shutdown();
        }
      };

      /** Reads the forwarded headers, when `trustProxy` is on and allows it. */
      const readForwarded = (
        incoming: deps.http.IncomingMessage,
        socket: PeerSocket,
      ): trustProxy.Forwarded | null => {
        if (trustPolicy === null) {
          return null;
        }

        const peer =
          unixSocket !== null
            ? trustProxy.UNIX_PEER
            : (socket.remoteAddress ?? null);

        return trustProxy.resolveForwarded(trustPolicy, peer, incoming.headers);
      };

      const handleRequest = async (
        incoming: deps.http.IncomingMessage,
        outgoing: deps.http.ServerResponse,
      ): Promise<void> => {
        const disconnected = new AbortController();
        outgoing.once("close", () => {
          if (!outgoing.writableFinished) {
            disconnected.abort();
          }
        });
        // Node keeps a connection open after a response unless told otherwise,
        // and a connection that was busy when the server began to stop is idle
        // only now.
        outgoing.once("finish", () => {
          if (stopping) {
            server.closeIdleConnections();
          }
        });

        const forwarded = readForwarded(incoming, incoming.socket);
        const request = toRequest(
          incoming,
          fallbackHost,
          disconnected.signal,
          forwarded,
        );
        if (request === null) {
          outgoing.writeHead(400, { "content-type": "text/plain" });
          outgoing.end("Bad Request: the URL or a header is malformed");
          return;
        }

        const response = await respond(
          request,
          handlerInfo(incoming.socket, forwarded, disconnected.signal),
        );

        if (stopping && !outgoing.headersSent) {
          outgoing.setHeader("connection", "close");
        }
        await writeResponse(outgoing, response);
      };

      const handleUpgrade = async (
        incoming: deps.http.IncomingMessage,
        raw: RawSocket,
        head: Uint8Array,
      ): Promise<void> => {
        const disconnected = new AbortController();
        raw.once("close", () => disconnected.abort());

        const forwarded = readForwarded(incoming, raw as PeerSocket);
        const request = toRequest(
          incoming,
          fallbackHost,
          disconnected.signal,
          forwarded,
        );
        if (request === null) {
          raw.end(
            serializeRawResponse(
              new Response(null, { status: 400 }),
              new Uint8Array(0),
            ),
          );
          return;
        }

        const context: UpgradeContext = {
          socket: raw,
          connections,
          closeTimeoutMs,
          accepted: null,
        };
        upgrades.set(request, context);
        pendingSockets.add(raw);

        let response: Response;
        try {
          response = await respond(
            request,
            handlerInfo(raw as PeerSocket, forwarded, disconnected.signal),
          );
        } finally {
          upgrades.delete(request);
          pendingSockets.delete(raw);
        }

        const accepted = context.accepted;
        if (accepted !== null && accepted.response === response) {
          if (raw.destroyed) {
            accepted.connection.abandon();
            return;
          }

          connections.add(accepted.connection);
          accepted.connection.start(head);
          return;
        }

        // The handler accepted the handshake but answered with another
        // response, a copy of the handshake response included, so the socket
        // never opens.
        accepted?.connection.abandon();

        const body = new Uint8Array(await response.arrayBuffer());
        raw.end(serializeRawResponse(response, body));
      };

      server.on("request", (incoming, outgoing) => {
        handleRequest(incoming, outgoing).catch((error: unknown) => {
          outgoing.destroy();
          shared.reportServeError("answering a request failed.", error);
        });
      });

      server.on("upgrade", (incoming, raw: RawSocket, head: Uint8Array) => {
        // A reset connection emits error and then close; the close handlers
        // report it, so the error itself needs no handling here.
        raw.on("error", () => {});

        handleUpgrade(incoming, raw, head).catch((error: unknown) => {
          raw.destroy();
          shared.reportServeError(
            "answering an upgrade request failed.",
            error,
          );
        });
      });

      const onListenError = (error: Error): void => {
        reject(error);
      };
      server.once("error", onListenError);

      const onListening = (): void => {
        server.off("error", onListenError);
        // An error after listening (for example running out of file
        // descriptors) stops the server; `finished` then resolves.
        server.on("error", (error) => {
          shared.reportServeError("the server failed and stopped.", error);
          stop();
        });

        let listenAddr: ListenAddr = { hostname: "", port: 0, unixSocket };

        if (unixSocket === null) {
          const address = server.address();
          if (address === null || typeof address === "string") {
            stop();
            reject(
              new Error(
                `runtime.http.serve: ${hostname}:${options.port} did not give a TCP address`,
              ),
            );
            return;
          }

          listenAddr = {
            hostname: address.address,
            port: address.port,
            unixSocket: null,
          };
          fallbackHost =
            address.family === "IPv6"
              ? `[${address.address}]:${address.port}`
              : `${address.address}:${address.port}`;

          const other = OTHER_LOOPBACK[address.family];
          if (hostname === "localhost" && other !== undefined) {
            listenCompanion(other, address.port, listenAddr);
            return;
          }
        }

        ready(listenAddr);
      };

      /**
       * Listens on the other loopback address at the port of the server. A
       * host without that address family keeps the one listener; any other
       * failure, such as a port another process holds there, stops the server.
       */
      const listenCompanion = (
        address: string,
        port: number,
        listenAddr: ListenAddr,
      ): void => {
        const listener = deps.net.createServer((socket) => {
          server.emit("connection", socket);
        });

        listener.once("error", (error: NodeJS.ErrnoException) => {
          if (MISSING_FAMILY_ERRORS.has(error.code ?? "")) {
            ready(listenAddr);
            return;
          }

          stop();
          serverClosed.then(
            () => reject(error),
            () => reject(error),
          );
        });

        listener.listen(port, address, () => {
          companion = listener;
          companionClosed = new Promise<void>((resolveClosed) => {
            listener.once("close", () => resolveClosed());
          });
          listener.on("error", (error) => {
            shared.reportServeError("the server failed and stopped.", error);
            stop();
          });
          ready(listenAddr);
        });
      };

      const ready = (listenAddr: ListenAddr): void => {
        if (options.signal?.aborted === true) {
          stop();
        } else {
          options.signal?.addEventListener("abort", stop, { once: true });
        }

        options.onListen?.(listenAddr);
        resolve({ ...listenAddr, finished });
      };

      if (unixSocket !== null) {
        server.listen(unixSocket, onListening);
      } else {
        server.listen(options.port, hostname, onListening);
      }
    });

  const upgradeWebSocket = (request: Request): WebSocketUpgrade => {
    const key = serverWebSocket.readHandshakeKey(request);
    const context = upgrades.get(request);
    if (context === undefined) {
      throw new TypeError(
        "runtime.http.upgradeWebSocket: the request did not come from runtime.http.serve; pass the Request the serve handler received, not a copy, before the handler returns",
      );
    }

    if (context.accepted !== null) {
      throw new TypeError(
        "runtime.http.upgradeWebSocket: the request was already upgraded; call it once per request",
      );
    }

    const connection = createConnection(
      context.socket,
      serverWebSocket.toSocketUrl(request.url),
      key,
      context.closeTimeoutMs,
      (ended) => context.connections.delete(ended),
    );
    // The fetch Response cannot carry status 101; the server recognizes this
    // object and writes the 101 handshake itself.
    const response = new Response(null);
    context.accepted = { response, connection };

    return { socket: connection.socket, response };
  };

  return { serve, upgradeWebSocket };
};
