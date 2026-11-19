// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Cross-runtime abstraction types for @eserstack/standards/cross-runtime.
 * Provides runtime-agnostic interfaces for filesystem, path, exec, environment,
 * process control and the HTTP server.
 *
 * @module
 */

// =============================================================================
// Runtime Identification
// =============================================================================

/**
 * Known JavaScript runtime names.
 */
export type RuntimeName = "node" | "workerd" | "browser" | "unknown";

// =============================================================================
// Platform Types
// =============================================================================

/**
 * Operating system platform.
 * Uses Go-style naming conventions for consistency.
 */
export type Platform = "darwin" | "linux" | "windows";

/**
 * CPU architecture.
 * Uses Go-style naming conventions (amd64 instead of x86_64, arm64 instead of aarch64).
 */
export type Arch = "amd64" | "arm64";

/**
 * Complete platform information.
 * Contains OS, architecture, and common directory paths.
 */
export interface PlatformInfo {
  /** Operating system platform */
  readonly platform: Platform;
  /** CPU architecture */
  readonly arch: Arch;
  /** User's home directory */
  readonly homedir: string;
  /** System temporary directory */
  readonly tmpdir: string;
}

// =============================================================================
// Capability Flags
// =============================================================================

/**
 * Runtime capability flags indicating which features are available.
 * Check these before using optional features like fs or exec.
 *
 * @example
 * ```typescript
 * import { runtime } from "@eserstack/standards/cross-runtime";
 *
 * if (runtime.capabilities.fs) {
 *   await runtime.fs.readTextFile("config.json");
 * }
 * ```
 */
export interface RuntimeCapabilities {
  /** Filesystem access (async) */
  readonly fs: boolean;
  /** Synchronous filesystem access (`runtime.fs.statSync`) */
  readonly fsSync: boolean;
  /** Process execution (spawn/exec) */
  readonly exec: boolean;
  /** Process control (exit, cwd, chdir) */
  readonly process: boolean;
  /** Environment variable access */
  readonly env: boolean;
  /** Standard input stream */
  readonly stdin: boolean;
  /** Standard output stream */
  readonly stdout: boolean;
  /** HTTP server with WebSocket upgrade (`runtime.http`) */
  readonly http: boolean;
}

// =============================================================================
// Filesystem Types
// =============================================================================

/**
 * File or directory information.
 */
export interface FileInfo {
  /** True if this is a regular file */
  readonly isFile: boolean;
  /** True if this is a directory */
  readonly isDirectory: boolean;
  /** True if this is a symbolic link */
  readonly isSymlink: boolean;
  /** File size in bytes */
  readonly size: number;
  /** Last modification time (may be null on some systems) */
  readonly mtime: Date | null;
  /** Last access time (may be null on some systems) */
  readonly atime: Date | null;
  /** Creation time (may be null on some systems) */
  readonly birthtime: Date | null;
  /**
   * POSIX mode bits, or null where the platform does not report them.
   *
   * Needed to answer "could this process execute that file", which is not
   * derivable from isFile. Windows has no execute bit, so callers must treat
   * null as "cannot tell from the mode" rather than as "not executable".
   */
  readonly mode: number | null;
}

/**
 * Directory entry returned by readDir.
 */
export interface DirEntry {
  /** Entry name (not full path) */
  readonly name: string;
  /** True if this is a regular file */
  readonly isFile: boolean;
  /** True if this is a directory */
  readonly isDirectory: boolean;
  /** True if this is a symbolic link */
  readonly isSymlink: boolean;
}

/**
 * Options for mkdir operation.
 */
export interface MkdirOptions {
  /** Create parent directories if they don't exist */
  recursive?: boolean;
  /** File mode (permissions) - Unix only */
  mode?: number;
}

/**
 * Options for remove operation.
 */
export interface RemoveOptions {
  /** Remove directories and their contents recursively */
  recursive?: boolean;
}

/**
 * Options for readFile and writeFile operations.
 */
export interface FileOptions {
  /** AbortSignal to cancel the operation */
  signal?: AbortSignal;
}

/**
 * Options for writeFile operation.
 */
export interface WriteFileOptions extends FileOptions {
  /** File mode (permissions) - Unix only */
  mode?: number;
  /** Create file if it doesn't exist (default: true) */
  create?: boolean;
  /** Append to file instead of overwriting */
  append?: boolean;
}

/**
 * Options for makeTempDir operation.
 */
export interface MakeTempOptions {
  /** Directory to create the temp directory in (defaults to system temp dir) */
  dir?: string;
  /** Prefix for the temp directory name */
  prefix?: string;
  /** Suffix for the temp directory name */
  suffix?: string;
}

/**
 * Options for watch operation.
 */
export interface WatchOptions {
  /** Watch subdirectories recursively (default: true) */
  recursive?: boolean;
}

/**
 * Filesystem event from watcher.
 */
export interface FsEvent {
  /** Type of event */
  kind: "create" | "modify" | "remove" | "access" | "rename" | "any" | "other";
  /** Paths affected by the event */
  paths: string[];
  /** Additional flag (runtime-specific) */
  flag?: unknown;
}

/**
 * Filesystem watcher handle.
 * Implements AsyncIterable for event consumption.
 */
export interface FsWatcher extends AsyncIterable<FsEvent> {
  /** Close the watcher and release resources */
  close(): void;
}

/**
 * Filesystem abstraction interface.
 * Check `runtime.capabilities.fs` before using.
 */
export interface RuntimeFs {
  /**
   * Read a file as binary data.
   * @throws {NotFoundError} If file doesn't exist
   */
  readFile(path: string, options?: FileOptions): Promise<Uint8Array>;

  /**
   * Read a file as UTF-8 text.
   * @throws {NotFoundError} If file doesn't exist
   */
  readTextFile(path: string, options?: FileOptions): Promise<string>;

  /**
   * Write binary data to a file.
   * Creates the file if it doesn't exist.
   */
  writeFile(
    path: string,
    data: Uint8Array,
    options?: WriteFileOptions,
  ): Promise<void>;

  /**
   * Write text to a file (UTF-8 encoded).
   * Creates the file if it doesn't exist.
   */
  writeTextFile(
    path: string,
    data: string,
    options?: WriteFileOptions,
  ): Promise<void>;

  /**
   * Check if a path exists.
   */
  exists(path: string): Promise<boolean>;

  /**
   * Get file or directory information.
   * @throws {NotFoundError} If path doesn't exist
   */
  stat(path: string): Promise<FileInfo>;

  /**
   * Get file or directory information synchronously, for code that cannot
   * await, such as a module that probes for a file while it loads.
   * Check `runtime.capabilities.fsSync` before using.
   * @throws {NotFoundError} If path doesn't exist
   */
  statSync(path: string): FileInfo;

  /**
   * Get file or directory information, following symlinks.
   * @throws {NotFoundError} If path doesn't exist
   */
  lstat(path: string): Promise<FileInfo>;

  /**
   * Create a directory.
   * @throws {AlreadyExistsError} If directory exists and recursive is false
   */
  mkdir(path: string, options?: MkdirOptions): Promise<void>;

  /**
   * Ensure a directory exists, creating it and parent directories if needed.
   * Unlike mkdir, this does not throw if the directory already exists.
   */
  ensureDir(path: string): Promise<void>;

  /**
   * Remove a file or directory.
   * @throws {NotFoundError} If path doesn't exist
   */
  remove(path: string, options?: RemoveOptions): Promise<void>;

  /**
   * Read directory contents.
   */
  readDir(path: string): AsyncIterable<DirEntry>;

  /**
   * Copy a file.
   */
  copyFile(from: string, to: string): Promise<void>;

  /**
   * Rename/move a file or directory.
   */
  rename(from: string, to: string): Promise<void>;

  /**
   * Create a temporary directory.
   * @returns Path to the created directory
   */
  makeTempDir(options?: MakeTempOptions): Promise<string>;

  /**
   * Resolve a path to its real absolute path (resolving symlinks).
   * @throws {NotFoundError} If path doesn't exist
   */
  realPath(path: string): Promise<string>;

  /**
   * Watch for filesystem changes.
   * @param paths - Paths to watch (files or directories)
   * @param options - Watch options
   * @returns Filesystem watcher that yields events
   *
   * @example
   * ```typescript
   * import { runtime } from "@eserstack/standards/cross-runtime";
   *
   * const watcher = runtime.fs.watch(["src"], { recursive: true });
   * for await (const event of watcher) {
   *   console.log(event.kind, event.paths);
   * }
   * ```
   */
  watch(paths: string[], options?: WatchOptions): FsWatcher;

  /**
   * Recursively walk a directory tree, yielding matching entries.
   *
   * @param root - Root directory to walk
   * @param options - Filtering options
   * @returns AsyncIterable of walk entries
   *
   * @example
   * ```typescript
   * import { runtime } from "@eserstack/standards/cross-runtime";
   *
   * for await (const entry of runtime.fs.walk("src", { exts: ["ts"] })) {
   *   console.log(entry.path);
   * }
   * ```
   */
  walk(root: string, options?: WalkOptions): AsyncIterable<WalkEntry>;

  /**
   * Change file permissions.
   * @param path - Path to the file
   * @param mode - Permission mode (e.g., 0o755)
   * @throws {NotFoundError} If path doesn't exist
   */
  chmod(path: string, mode: number): Promise<void>;
}

/**
 * Entry yielded by the walk() filesystem operation.
 */
export interface WalkEntry {
  /** Full path to the entry */
  readonly path: string;
  /** Entry name (basename only) */
  readonly name: string;
  /** True if this is a regular file */
  readonly isFile: boolean;
  /** True if this is a directory */
  readonly isDirectory: boolean;
  /** True if this is a symbolic link */
  readonly isSymlink: boolean;
}

/**
 * Options for the walk() filesystem operation.
 */
export interface WalkOptions {
  /** Include directories in results (default: true) */
  readonly includeDirs?: boolean;
  /** Include files in results (default: true) */
  readonly includeFiles?: boolean;
  /** Only include files with these extensions (e.g., ["ts", "tsx"]) */
  readonly exts?: readonly string[];
  /** RegExp patterns — skip entries whose path matches any pattern */
  readonly skip?: readonly RegExp[];
}

// =============================================================================
// Path Types
// =============================================================================

/**
 * Path utilities interface.
 * Always available - uses polyfill on limited runtimes.
 */
export interface RuntimePath {
  /**
   * Join path segments with the platform separator.
   * @example path.join("src", "lib", "utils.ts") // "src/lib/utils.ts"
   */
  join(...paths: string[]): string;

  /**
   * Resolve a sequence of paths to an absolute path.
   */
  resolve(...paths: string[]): string;

  /**
   * Get the directory name of a path.
   * @example path.dirname("/home/user/file.txt") // "/home/user"
   */
  dirname(path: string): string;

  /**
   * Get the last portion of a path.
   * @example path.basename("/home/user/file.txt") // "file.txt"
   */
  basename(path: string, suffix?: string): string;

  /**
   * Get the extension of a path.
   * @example path.extname("file.txt") // ".txt"
   */
  extname(path: string): string;

  /**
   * Normalize a path, resolving '..' and '.' segments.
   */
  normalize(path: string): string;

  /**
   * Check if a path is absolute.
   */
  isAbsolute(path: string): boolean;

  /**
   * Get the relative path from one path to another.
   */
  relative(from: string, to: string): string;

  /**
   * Parse a path into its components.
   */
  parse(path: string): ParsedPath;

  /**
   * Format path components into a path string.
   */
  format(pathObject: Partial<ParsedPath>): string;

  /** Platform-specific path segment separator ('/' or '\\') */
  readonly sep: string;

  /** Platform-specific path delimiter (':' or ';') */
  readonly delimiter: string;
}

/**
 * Parsed path components.
 */
export interface ParsedPath {
  /** Root of the path (e.g., '/' or 'C:\\') */
  root: string;
  /** Directory portion */
  dir: string;
  /** Full file name including extension */
  base: string;
  /** File extension including the dot */
  ext: string;
  /** File name without extension */
  name: string;
}

// =============================================================================
// Process Execution Types
// =============================================================================

/**
 * Options for spawn operation.
 */
export interface SpawnOptions {
  /** Current working directory for the process */
  cwd?: string;
  /** Environment variables for the process */
  env?: Record<string, string>;
  /** Standard input handling */
  stdin?: "inherit" | "piped" | "null";
  /**
   * Data to write to the process's stdin, which is then closed.
   *
   * Setting it implies `stdin: "piped"`. This exists so a large payload can be
   * handed to a process without going through argv, which every platform bounds
   * (ARG_MAX / E2BIG) at a size real prompts and file contents reach.
   */
  stdinText?: string;
  /** Standard output handling */
  stdout?: "inherit" | "piped" | "null";
  /** Standard error handling */
  stderr?: "inherit" | "piped" | "null";
  /**
   * AbortSignal that stops the process. An abort kills it with SIGTERM, and
   * the call resolves with the failed result instead of rejecting.
   */
  signal?: AbortSignal;
}

/**
 * Result of a spawned process.
 */
export interface ProcessOutput {
  /** True if process exited with code 0 */
  readonly success: boolean;
  /** Exit code */
  readonly code: number;
  /** Standard output as bytes */
  readonly stdout: Uint8Array;
  /** Standard error as bytes */
  readonly stderr: Uint8Array;
}

/**
 * Status of a completed process.
 */
export interface ProcessStatus {
  /** True if process exited with code 0 */
  readonly success: boolean;
  /** Exit code */
  readonly code: number;
  /** Signal that terminated the process (if any) */
  readonly signal?: string;
}

/**
 * Handle to a spawned child process with streaming I/O.
 */
export interface ChildProcess {
  /** Process ID */
  readonly pid: number;

  /** Writable stream for stdin (null if not piped) */
  readonly stdin: WritableStream<Uint8Array> | null;

  /** Readable stream for stdout (null if not piped) */
  readonly stdout: ReadableStream<Uint8Array> | null;

  /** Readable stream for stderr (null if not piped) */
  readonly stderr: ReadableStream<Uint8Array> | null;

  /** Promise that resolves when process exits */
  readonly status: Promise<ProcessStatus>;

  /**
   * Wait for process and get buffered output.
   * Does not close a piped stdin. When the child reads its input to the end,
   * close the stdin writer before calling this, or the call never returns.
   */
  output(): Promise<ProcessOutput>;

  /**
   * Kill the process with optional signal.
   * @param signal - Signal to send (e.g., "SIGTERM", "SIGKILL")
   */
  kill(signal?: string): void;
}

/**
 * Process execution interface.
 * Check `runtime.capabilities.exec` before using.
 */
export interface RuntimeExec {
  /**
   * Spawn a process and wait for it to complete.
   *
   * @param cmd - Command to execute
   * @param args - Command arguments
   * @param options - Spawn options
   * @returns Process output with stdout/stderr
   *
   * @example
   * ```typescript
   * import { runtime } from "@eserstack/standards/cross-runtime";
   *
   * const result = await runtime.exec.spawn("git", ["status"]);
   * if (result.success) {
   *   console.log(new TextDecoder().decode(result.stdout));
   * }
   * ```
   */
  spawn(
    cmd: string,
    args?: string[],
    options?: SpawnOptions,
  ): Promise<ProcessOutput>;

  /**
   * Execute a command and return stdout as text.
   * Throws if the command fails.
   *
   * @param cmd - Command to execute
   * @param args - Command arguments
   * @returns stdout as UTF-8 string
   *
   * @example
   * ```typescript
   * import { runtime } from "@eserstack/standards/cross-runtime";
   *
   * const branch = await runtime.exec.exec("git", ["branch", "--show-current"]);
   * ```
   */
  exec(cmd: string, args?: string[], options?: SpawnOptions): Promise<string>;

  /**
   * Execute a command and parse stdout as JSON.
   * Throws if the command fails or JSON is invalid.
   *
   * @param cmd - Command to execute
   * @param args - Command arguments
   * @returns Parsed JSON from stdout
   *
   * @example
   * ```typescript
   * import { runtime } from "@eserstack/standards/cross-runtime";
   *
   * type PackageJson = { readonly name: string; readonly version: string };
   *
   * const pkg = await runtime.exec.execJson<PackageJson>("cat", ["package.json"]);
   * ```
   */
  execJson<T = unknown>(
    cmd: string,
    args?: string[],
    options?: SpawnOptions,
  ): Promise<T>;

  /**
   * Spawn a child process with streaming I/O.
   * Returns a handle for interacting with the process.
   *
   * @param cmd - Command to execute
   * @param args - Command arguments
   * @param options - Spawn options
   * @returns Child process handle with streaming I/O
   *
   * @example Piped I/O (streaming pattern)
   * ```typescript
   * import { runtime } from "@eserstack/standards/cross-runtime";
   *
   * const input = "banana\napple\n";
   *
   * const child = runtime.exec.spawnChild("sort", [], {
   *   stdin: "piped",
   *   stdout: "piped",
   *   stderr: "null",
   * });
   *
   * // Write to stdin
   * const writer = child.stdin!.getWriter();
   * await writer.write(new TextEncoder().encode(input));
   * await writer.close();
   *
   * // Read output
   * const { stdout } = await child.output();
   * ```
   *
   * @example Interactive (REPL pattern)
   * ```typescript
   * import { runtime } from "@eserstack/standards/cross-runtime";
   *
   * const child = runtime.exec.spawnChild("node", [], {
   *   stdin: "inherit",
   *   stdout: "inherit",
   *   stderr: "inherit",
   * });
   *
   * await child.status; // Wait for user to exit
   * ```
   */
  spawnChild(
    cmd: string,
    args?: string[],
    options?: SpawnOptions,
  ): ChildProcess;
}

// =============================================================================
// Environment Types
// =============================================================================

/**
 * Environment variable access interface.
 */
export interface RuntimeEnv {
  /**
   * Get an environment variable value.
   * @returns The value or undefined if not set
   */
  get(key: string): string | undefined;

  /**
   * Set an environment variable.
   */
  set(key: string, value: string): void;

  /**
   * Delete an environment variable.
   */
  delete(key: string): void;

  /**
   * Check if an environment variable exists.
   */
  has(key: string): boolean;

  /**
   * Get all environment variables as an object.
   */
  toObject(): Record<string, string>;
}

// =============================================================================
// Process Types
// =============================================================================

/**
 * Operating system signals a process can listen for with
 * `runtime.process.addSignalListener`.
 *
 * Not every platform has every signal. Node accepts every name; a listener
 * for a signal the platform never sends never runs.
 */
export type SignalName =
  | "SIGBREAK"
  | "SIGHUP"
  | "SIGINT"
  | "SIGQUIT"
  | "SIGTERM"
  | "SIGUSR1"
  | "SIGUSR2"
  | "SIGWINCH";

/**
 * Process control interface.
 * Check `runtime.capabilities.process` before using.
 */
export interface RuntimeProcess {
  /**
   * Exit the process with the given exit code.
   * @param code - Exit code (default: 0)
   */
  exit(code?: number): never;

  /**
   * Set the exit code for when the process terminates naturally.
   * Unlike exit(), this does not immediately terminate the process.
   * @param code - Exit code to set
   */
  setExitCode(code: number): void;

  /**
   * Get the current working directory.
   */
  cwd(): string;

  /**
   * Change the current working directory.
   */
  chdir(path: string): void;

  /**
   * Get the system hostname.
   */
  hostname(): string;

  /**
   * Get the path to the runtime executable.
   */
  execPath(): string;

  /**
   * True when the program runs as a single executable application, a binary
   * that bundles the runtime with the program. `execPath()` is then the
   * program's own binary, not a runtime.
   */
  readonly isStandalone: boolean;

  /**
   * Get the process launch arguments.
   */
  readonly argv: readonly string[];

  /**
   * Get the first process launch argument.
   */
  readonly argv0: string;

  /**
   * Command-line arguments passed to the script.
   * Does not include the runtime executable or script name.
   */
  readonly args: readonly string[];

  /**
   * The process ID of the current process.
   */
  readonly pid: number;

  /**
   * Reports whether a process id is currently alive.
   *
   * Exists because "is the process that wrote this claim still running" is not
   * answerable from `pid` alone, and the alternative — trusting a recorded pid
   * forever — turns any interrupted run into permanently wrong state. A pid
   * owned by another user counts as alive: only a definite "no such process"
   * is false.
   */
  isAlive(pid: number): boolean;

  /**
   * Calls `listener` each time the process receives `signal`.
   *
   * While a signal has a listener, it no longer stops the process: a SIGINT
   * listener decides itself when to exit. Removing the last listener gives the
   * signal its default behavior back.
   *
   * @param signal - The signal to listen for
   * @param listener - Called once per delivery of the signal
   *
   * @example
   * ```typescript
   * import { runtime } from "@eserstack/standards/cross-runtime";
   *
   * const onInterrupt = (): void => {
   *   runtime.process.removeSignalListener("SIGINT", onInterrupt);
   *   runtime.process.exit(130);
   * };
   *
   * runtime.process.addSignalListener("SIGINT", onInterrupt);
   * ```
   */
  addSignalListener(signal: SignalName, listener: () => void): void;

  /**
   * Removes a listener that addSignalListener registered for `signal`.
   *
   * @param signal - The signal the listener was registered for
   * @param listener - The same function that was passed to addSignalListener
   */
  removeSignalListener(signal: SignalName, listener: () => void): void;

  /**
   * Standard input as a readable stream.
   * It attaches to the process's stdin on the first read, so a
   * program that never reads stdin can exit while an open pipe feeds it.
   */
  readonly stdin: ReadableStream<Uint8Array>;

  /**
   * Standard output as a writable stream.
   */
  readonly stdout: WritableStream<Uint8Array>;

  /**
   * Standard error as a writable stream.
   */
  readonly stderr: WritableStream<Uint8Array>;

  /**
   * Check if a standard stream is attached to a TTY (terminal).
   * @param stream - Which stream to check
   * @returns true if the stream is a terminal
   */
  isTerminal(stream: "stdin" | "stdout" | "stderr"): boolean;

  /**
   * Enable or disable raw mode on stdin.
   * In raw mode, input is available character by character,
   * and special processing (echo, line editing) is disabled.
   * @throws If stdin is not a TTY
   */
  setStdinRaw(raw: boolean): void;

  /**
   * Synchronously write bytes to stdout.
   * Essential for flicker-free TUI rendering where async writes cause tearing.
   * @param data - Bytes to write
   */
  writeToStdout(data: Uint8Array): void;

  /**
   * Get the current terminal dimensions.
   * Returns a sensible fallback (80x24) if the size cannot be determined.
   */
  consoleSize(): { columns: number; rows: number };
}

// =============================================================================
// HTTP Server Types
// =============================================================================

/** The address of a network peer. */
export interface NetAddr {
  /** The IP address, without brackets for IPv6. */
  readonly hostname: string;
  /** The port. */
  readonly port: number;
}

/**
 * The address a server listens on. `hostname` and `port` describe a TCP
 * listener; on a unix socket they are "" and 0 and `unixSocket` holds the path.
 */
export interface ListenAddr extends NetAddr {
  /** The path of the unix socket, or null for a TCP listener. */
  readonly unixSocket: string | null;
}

/**
 * What `runtime.http.serve` knows about the connection a request came on.
 */
export interface ServeHandlerInfo {
  /**
   * The peer that sent the request: the socket's remote address, unless the
   * peer is a proxy listed in `trustProxy`, which makes it the client that
   * X-Forwarded-For names, with port 0 because a proxy does not report one.
   * Null when the runtime cannot tell: a socket that closed before the handler
   * ran, or a unix socket peer without a trusted forwarded address.
   */
  readonly remoteAddr: NetAddr | null;
  /**
   * Aborts when the connection goes away before the response has finished: the
   * client disconnected, or a stopping server closed the connection when
   * `shutdownTimeoutMs` ran out. For a WebSocket handshake, it aborts when the
   * connection closes.
   */
  readonly signal: AbortSignal;
}

/**
 * Answers one HTTP request for `runtime.http.serve`. `info` describes the
 * connection; a handler that does not need it can leave it out.
 */
export type HttpHandler = (
  request: Request,
  info: ServeHandlerInfo,
) => Response | Promise<Response>;

/**
 * Options for `runtime.http.serve`.
 */
export interface ServeOptions {
  /**
   * Port to listen on; 0 lets the system pick a free one. Ignored when
   * `unixSocket` is set.
   */
  readonly port: number;
  /**
   * Address to listen on (default: "127.0.0.1", so only this machine can
   * connect). Pass "0.0.0.0" to accept connections from other machines. Ignored
   * when `unixSocket` is set.
   */
  readonly hostname?: string;
  /**
   * Path of a unix socket to listen on instead of a TCP port. The file's
   * permissions decide who can connect, and the server removes it when it
   * stops. `serve` rejects when the path exists, so a file a crashed process
   * left behind has to be removed first.
   */
  readonly unixSocket?: string;
  /**
   * Stops the server when aborted. The server stops listening, closes idle
   * connections and sends WebSockets a 1001 close frame at once, then waits for
   * in-flight requests for up to `shutdownTimeoutMs`.
   */
  readonly signal?: AbortSignal;
  /**
   * Milliseconds to receive a request's headers before the server answers 408
   * and closes the connection. 0 turns the limit off. It cannot be above
   * `requestTimeoutMs`. Default: Node's 60000.
   */
  readonly headersTimeoutMs?: number;
  /**
   * Milliseconds to receive a whole request, body included, before the server
   * answers 408 and closes the connection. It does not limit the handler. 0
   * turns the limit off. Default: Node's 300000.
   */
  readonly requestTimeoutMs?: number;
  /**
   * Milliseconds an idle connection stays open after a response, plus the one
   * second Node adds so that a client does not reuse a connection it is about
   * to lose. 0 keeps idle connections open. Default: Node's 5000.
   */
  readonly keepAliveTimeoutMs?: number;
  /**
   * Milliseconds a stopping server waits for in-flight requests before it
   * closes every connection that is left, which aborts their `info.signal`. A
   * stream that never ends, such as server-sent events, holds the server until
   * then. 0 closes them at once. Default: 10000.
   */
  readonly shutdownTimeoutMs?: number;
  /**
   * Milliseconds a closing WebSocket waits for the client's close frame and
   * the end of its connection before it drops the connection. 0 drops it right
   * after the server's close frame. Default: 5000.
   */
  readonly webSocketCloseTimeoutMs?: number;
  /**
   * The proxies whose forwarded headers count: IP addresses, CIDRs such as
   * "10.0.0.0/8", and "unix:" for a peer on a unix socket. Off by default, and
   * only a request whose socket peer is listed has these headers read:
   *
   * - X-Forwarded-For sets `info.remoteAddr`. The client is the right-most
   *   address that is not a listed proxy.
   * - X-Forwarded-Proto and X-Forwarded-Host set the scheme and the host of
   *   `request.url`. The last value of a list counts, and an invalid one is
   *   ignored.
   *
   * List only proxies that overwrite or append to these headers. A proxy that
   * passes them through unchanged hands the client control of them.
   */
  readonly trustProxy?: readonly string[];
  /**
   * Called once the server listens, with the address it bound; the port is
   * the chosen one when `port` was 0. It runs before `serve` resolves.
   */
  readonly onListen?: (addr: ListenAddr) => void;
}

/**
 * A server that `runtime.http.serve` started.
 */
export interface HttpServer extends ListenAddr {
  /** Resolves once the server has stopped. */
  readonly finished: Promise<void>;
}

/**
 * A WebSocket handshake that `runtime.http.upgradeWebSocket` accepted.
 */
export interface WebSocketUpgrade {
  /**
   * The server end of the connection. It opens once the handler has returned
   * `response`; add its listeners before that.
   */
  readonly socket: WebSocket;
  /**
   * The response that completes the handshake. The handler returns this same
   * object: the server recognizes it by identity, because a fetch `Response`
   * cannot carry status 101. A wrapper around the handler must pass it through
   * untouched; a copy, even one with the same status and headers, refuses the
   * handshake with the copy's status, and the socket never opens.
   */
  readonly response: Response;
}

/**
 * HTTP server interface.
 * Check `runtime.capabilities.http` before using.
 */
export interface RuntimeHttp {
  /**
   * Listens for HTTP requests and answers each one with `handler`.
   *
   * Resolves once the server listens, and rejects when it cannot bind the
   * address (for example when the port is in use) or an option is not valid.
   * When the handler throws, the client gets a 500 response and the error is
   * printed to stderr.
   *
   * @param options - What to listen on, the limits, the proxies to trust and
   *   the signal that stops the server
   * @param handler - Answers each request
   * @returns The running server
   *
   * @example
   * ```typescript
   * import { runtime } from "@eserstack/standards/cross-runtime";
   *
   * const controller = new AbortController();
   * const server = await runtime.http.serve(
   *   { port: 0, signal: controller.signal },
   *   (request) => new Response(`You asked for ${new URL(request.url).pathname}`),
   * );
   *
   * const response = await fetch(`http://127.0.0.1:${server.port}/hello`);
   * const text = await response.text(); // "You asked for /hello"
   *
   * controller.abort();
   * await server.finished;
   * ```
   */
  serve(options: ServeOptions, handler: HttpHandler): Promise<HttpServer>;

  /**
   * Accepts the WebSocket handshake in `request`.
   *
   * Call it from a `runtime.http.serve` handler with the request the handler
   * received, add the socket's listeners, and return `response` from the
   * handler as the same object, not a copy. The server sends no subprotocol and
   * no extension.
   *
   * @param request - A request with an `Upgrade: websocket` header
   * @returns The socket and the response that completes the handshake
   * @throws {TypeError} If the request is not a WebSocket handshake, or did not
   * come from `runtime.http.serve`
   *
   * @example
   * ```typescript
   * import { runtime } from "@eserstack/standards/cross-runtime";
   *
   * await runtime.http.serve({ port: 8080 }, (request) => {
   *   if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
   *     return new Response("WebSocket upgrade required", { status: 426 });
   *   }
   *
   *   const { socket, response } = runtime.http.upgradeWebSocket(request);
   *   socket.addEventListener("message", (event) => socket.send(event.data));
   *
   *   return response;
   * });
   * ```
   */
  upgradeWebSocket(request: Request): WebSocketUpgrade;
}

// =============================================================================
// Main Runtime Interface
// =============================================================================

/**
 * Main runtime abstraction interface.
 *
 * @example
 * ```typescript
 * import { runtime } from "@eserstack/standards/cross-runtime";
 *
 * // Check capabilities before use
 * if (runtime.capabilities.fs) {
 *   const config = await runtime.fs.readTextFile("config.json");
 * }
 *
 * // Path is always available
 * const fullPath = runtime.path.join("src", "lib", "utils.ts");
 * ```
 */
export interface Runtime {
  /** Runtime name (node, workerd, browser, unknown) */
  readonly name: RuntimeName;

  /** Runtime version string */
  readonly version: string;

  /** Capability flags - check before using optional features */
  readonly capabilities: RuntimeCapabilities;

  /**
   * Path utilities.
   * Always available - uses polyfill on limited runtimes.
   */
  readonly path: RuntimePath;

  /**
   * Environment variable access.
   * Always available but may be read-only on some runtimes.
   */
  readonly env: RuntimeEnv;

  /**
   * Filesystem operations.
   * Check `capabilities.fs` before using.
   * @throws {RuntimeCapabilityError} If fs is not available
   */
  readonly fs: RuntimeFs;

  /**
   * Process execution.
   * Check `capabilities.exec` before using.
   * @throws {RuntimeCapabilityError} If exec is not available
   */
  readonly exec: RuntimeExec;

  /**
   * Process control (exit, cwd, chdir).
   * Check `capabilities.process` before using.
   * @throws {RuntimeCapabilityError} If process is not available
   */
  readonly process: RuntimeProcess;

  /**
   * HTTP server with WebSocket upgrade.
   * Check `capabilities.http` before using.
   * @throws {RuntimeCapabilityError} If http is not available
   */
  readonly http: RuntimeHttp;
}

// =============================================================================
// Factory Types
// =============================================================================

/**
 * Options for creating a runtime instance.
 * Useful for testing with mocked implementations.
 */
export interface CreateRuntimeOptions {
  /** Override filesystem implementation */
  fs?: RuntimeFs;
  /** Override exec implementation */
  exec?: RuntimeExec;
  /** Override env implementation */
  env?: RuntimeEnv;
  /** Override path implementation */
  path?: RuntimePath;
  /** Override process implementation */
  process?: RuntimeProcess;
  /** Override http implementation */
  http?: RuntimeHttp;
  /** Override capabilities */
  capabilities?: Partial<RuntimeCapabilities>;
}

// =============================================================================
// Error Types
// =============================================================================

/**
 * Error thrown when a capability is not available on the current runtime.
 */
export class RuntimeCapabilityError extends Error {
  /** The capability that was requested. */
  public readonly capability: keyof RuntimeCapabilities;
  /** The runtime that lacks the capability. */
  public readonly runtimeName: RuntimeName;

  /**
   * Creates the error for a capability the runtime does not provide.
   *
   * @param capability - The capability that was requested
   * @param runtimeName - The runtime that lacks it
   */
  constructor(capability: keyof RuntimeCapabilities, runtimeName: RuntimeName) {
    super(
      `Capability "${capability}" is not available on runtime "${runtimeName}"`,
    );
    this.name = "RuntimeCapabilityError";
    this.capability = capability;
    this.runtimeName = runtimeName;
  }
}

/**
 * Error thrown when a file or directory is not found.
 */
export class NotFoundError extends Error {
  /** The path that does not exist. */
  public readonly path: string;

  /**
   * Creates the error for a path that does not exist.
   *
   * @param path - The path that does not exist
   */
  constructor(path: string) {
    super(`No such file or directory: ${path}`);
    this.name = "NotFoundError";
    this.path = path;
  }
}

/**
 * Error thrown when a file or directory already exists.
 */
export class AlreadyExistsError extends Error {
  /** The path that already exists. */
  public readonly path: string;

  /**
   * Creates the error for a path that already exists.
   *
   * @param path - The path that already exists
   */
  constructor(path: string) {
    super(`File or directory already exists: ${path}`);
    this.name = "AlreadyExistsError";
    this.path = path;
  }
}

/**
 * Error thrown when the process may not access a file or directory (EACCES or
 * EPERM).
 */
export class PermissionDeniedError extends Error {
  /** The path the process may not access. */
  public readonly path: string;

  /**
   * Creates the error for a path the process may not access.
   *
   * @param path - The path that was refused
   * @param options - The original error as `cause`
   */
  constructor(path: string, options?: ErrorOptions) {
    super(`Permission denied: ${path}`, options);
    this.name = "PermissionDeniedError";
    this.path = path;
  }
}

/**
 * Error thrown when a process execution fails.
 */
export class ProcessError extends Error {
  /** The command that failed. */
  public readonly cmd: string;
  /** The exit code of the command. */
  public readonly code: number;
  /** What the command wrote to stderr, decoded as UTF-8. */
  public readonly stderr: string;

  /**
   * Creates the error for a command that exited with a non-zero code.
   *
   * @param cmd - The command that failed
   * @param code - Its exit code
   * @param stderr - What it wrote to stderr
   */
  constructor(cmd: string, code: number, stderr: string) {
    super(`Command "${cmd}" failed with exit code ${code}: ${stderr}`);
    this.name = "ProcessError";
    this.cmd = cmd;
    this.code = code;
    this.stderr = stderr;
  }
}
