# 🔐 [eser/core/config](./)

> **eserstack Library** — [eser/stack on GitHub](https://github.com/eser/stack)
> **Install:** `pnpm add eser`

`eser/core/config` helps you load configurations from `.env.*` files and
environment variables, a practice based on **The 12-Factor App** methodology
which recommends separating configuration from code.

[Load configuration files](#load-configuration-files)

## 🚀 Getting Started with Environment Variables (ENV)

Environment variables (often shortened to env vars or env) are variables
available in all command line sessions and affect the behavior of the
applications on your system. They are essential for managing the configuration
of your applications separate from your code.

**The 12-Factor App** methodology recommends storing configurations in
environment variables.

### The 12-Factor App

The 12-Factor App is a set of best practices designed to enable applications to
be built with portability and resilience when deployed to the web.
[Learn more about The 12-Factor App](https://12factor.net/).

## 🤔 What eser/core/config offers?

`eser/core/config` helps you handle these configurations properly. With using
`eser/core/config`, the environment variables are loaded from the following
sources:

- Environment variables passed to the Node.js process.
- Environment variables defined by the system's shell.
- `.env.$(ENV).local` file - Local overrides of environment-specific settings.
- `.env.local` file - Local overrides. This file is loaded for all environments
  **except "test"**.
- `.env.$(ENV)` file - Environment-specific settings.
- `.env` file - The default configuration file.

These files are loaded in the order listed above. The first value set (either
from file or environment variable) takes precedence. That means you can use the
`.env` file to store default values for all environments and
`.env.development.local` to override them for development.

## 🛠 Usage and API Reference

Here you'll find a list of features provided by `eser/core/config` along with
brief descriptions and usage examples.

### Loading environment variables

The `.env` loader lives in the `eser/core/config/dotenv` entry point. `load()`
returns a `Map` of variable names to values.

**Basic usage:**

```typescript
import * as dotenv from "eser/core/config/dotenv";

const vars = await dotenv.load();
console.log(vars.get("PORT"));
```

**Load from different directory:**

```typescript
import * as dotenv from "eser/core/config/dotenv";

const vars = await dotenv.load({ baseDir: "./config" });
console.log(vars.get("PORT"));
```

The `.env` parser and loader (`load()`, `parseEnvFromFile()`,
`parseEnvString()`) and the configuration file loader of
`eser/core/config/file` (`locate()`, `getFileFormat()`, `parse()`, `load()`)
run in Go through the `eser/ajan` bridge (the native library, or its WASM
build). The synchronous `parseEnvString()` and `getFileFormat()` load the
bridge on first use, and its WASM build compiles on the calling thread. When
neither loads, they throw, and the async functions reject, with the bridge's
load error. On the WASM build, files are read only under the working
directory.

### Configuring an options object with environment reader

**Basic usage:**

```typescript
import * as dotenv from "eser/core/config/dotenv";

const options = await dotenv.configure<Record<string, unknown>>(
  (reader, acc) => {
    acc["env"] = reader.getCurrentEnv();
    acc["port"] = reader.readInt("PORT", 8080);

    return acc;
  },
  {},
);
```

**With custom interfaces:**

```typescript
import * as dotenv from "eser/core/config/dotenv";

type Options = {
  env: string;
  port: number;
};

const options = await dotenv.configure<Options>((reader, acc) => {
  acc.env = reader.getCurrentEnv();
  acc.port = reader.readInt("PORT", 8080);

  return acc;
}, {});
```

## Load configuration files

The [file loader](./file/loader.ts) delegates file
discovery and JSON or JSONC parsing to Go. It can call host parsers for richer
YAML and TOML values. A malformed file can raise `ConfigParseError` with the
path, format and cause. Keep these details out of user-facing errors if paths
are sensitive. Test your fallback choices with the same inputs used in production.

## Upgrading from 4.x

- dotenv `load()`, `configure()` and `parseEnvFromFile()` read values as written
  instead of running `decodeURIComponent` over them, and a lone `%` no longer
  throws. Before: `NAME=hello%20world`. After: `NAME="hello world"`.
- dotenv `load()` takes the environment name from the value of the first set,
  non-empty variable in `envVars` (`ENV`, `APP_ENV`, `NODE_ENV` by default) and
  honours `options.envVars`. It used to use the variable's name, so
  `ENV=production` loaded `.env.ENV`. Rename such a file after the value:
  `.env.ENV` becomes `.env.production`.
- `DENO_ENV` no longer names the environment. Set `ENV`, `APP_ENV` or
  `NODE_ENV` instead, or pass `envVars: ["DENO_ENV"]` to `load()`.
- dotenv parsing expands a reference to a name that neither the file nor the
  process sets, with no default, to an empty string. Before: `A=x${UNSET}`
  read `xundefined`. After: it reads `x`.
- file `parse()` and `load()` word JSON and JSONC syntax errors as Go does,
  with the line and byte column. Before:
  `Cannot parse JSONC: CommaExpected at line 3, column 3`. After:
  `syntax error: line 3, column 3: invalid character '"' after object value (expecting ',' or '}')`.
  The error is still a `ConfigParseError` with a `SyntaxError` cause; match on
  the class, not the text.

---

🔗 For further details, visit the
[eserstack repository](https://github.com/eser/stack).
