// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/**
 * Turns host plugins into the rolldown plugins of one environment: ordered by
 * `enforce`, filtered by `applyToEnvironment`, without the host-only hooks,
 * and with `this.environment` in every hook context.
 *
 * @module
 */

import type * as rolldown from "rolldown";
import type {
  HostExtraHooks,
  HostPlugin,
  ResolvedEnvironment,
} from "./types.ts";

/** The hooks the host reads itself and never hands to rolldown. */
export const HOST_ONLY_HOOKS: ReadonlySet<keyof HostExtraHooks> = new Set([
  "enforce",
  "applyToEnvironment",
  "config",
  "configEnvironment",
  "configResolved",
  "buildApp",
  "configureDevServer",
  "hotUpdate",
]);

const ENFORCE_ORDER = { pre: 0, normal: 1, post: 2 } as const;

/** The plugins in `enforce` order: pre, then unmarked, then post. */
export const sortPlugins = (
  plugins: readonly HostPlugin[],
): readonly HostPlugin[] =>
  plugins
    .map((plugin, index) => ({ plugin, index }))
    .sort(
      (a, b) =>
        ENFORCE_ORDER[a.plugin.enforce ?? "normal"] -
          ENFORCE_ORDER[b.plugin.enforce ?? "normal"] || a.index - b.index,
    )
    .map(({ plugin }) => plugin);

/** The plugins that take part in an environment's builds, in order. */
export const pluginsFor = (
  plugins: readonly HostPlugin[],
  environment: ResolvedEnvironment,
): readonly HostPlugin[] =>
  sortPlugins(plugins).filter(
    (plugin) => plugin.applyToEnvironment?.(environment) ?? true,
  );

type AnyHook = (this: object, ...args: unknown[]) => unknown;

/**
 * A view of a rolldown hook context with `environment` added. Methods are
 * bound to the real context, which they may need as their receiver.
 */
const withEnvironment = (
  context: object,
  environment: ResolvedEnvironment,
): object =>
  new Proxy(context, {
    get(target, property) {
      if (property === "environment") {
        return environment;
      }

      const value: unknown = Reflect.get(target, property, target);

      return typeof value === "function" ? value.bind(target) : value;
    },
    has(target, property) {
      return property === "environment" || Reflect.has(target, property);
    },
  });

const wrapHook = (hook: AnyHook, environment: ResolvedEnvironment): AnyHook => {
  const views = new WeakMap<object, object>();

  return function (this: object, ...args: unknown[]): unknown {
    if (typeof this !== "object" || this === null) {
      return hook.apply(this, args);
    }

    let view = views.get(this);
    if (view === undefined) {
      view = withEnvironment(this, environment);
      views.set(this, view);
    }

    return hook.apply(view, args);
  };
};

/** The rolldown plugin that runs a host plugin's hooks in one environment. */
export const toRolldownPlugin = (
  plugin: HostPlugin,
  environment: ResolvedEnvironment,
): rolldown.Plugin => {
  const out: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(plugin)) {
    if (HOST_ONLY_HOOKS.has(key as keyof HostExtraHooks)) {
      continue;
    }

    if (typeof value === "function") {
      out[key] = wrapHook(value as AnyHook, environment);
    } else if (
      typeof value === "object" &&
      value !== null &&
      typeof (value as { handler?: unknown }).handler === "function"
    ) {
      const objectHook = value as { readonly handler: AnyHook };
      out[key] = {
        ...objectHook,
        handler: wrapHook(objectHook.handler, environment),
      };
    } else {
      out[key] = value;
    }
  }

  return out as unknown as rolldown.Plugin;
};
