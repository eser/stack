// Copyright 2023-present Eser Ozvataf and other contributors. All rights reserved. Apache-2.0 license.

/** Unique task ID, nonnegative duration and optional single-capacity resource. */
export type Node = {
  readonly id: string;
  readonly duration: number;
  readonly resource?: string;
};
/** Precedence constraint with lag in duration units. Defaults to finish-to-start. */
export type Edge = {
  readonly from: string;
  readonly to: string;
  readonly kind?: "FS" | "SS" | "FF" | "SF";
  readonly lag?: number;
};
/** Input for scheduling up to 10000 tasks and 100000 constraints. */
export type Graph = {
  readonly nodes: readonly Node[];
  readonly edges: readonly Edge[];
};
/** Dependency timing, slack and separate resource-adjusted start. */
export type Timing = {
  readonly id: string;
  readonly start: number;
  readonly finish: number;
  readonly latestStart: number;
  readonly latestFinish: number;
  readonly slack: number;
  readonly critical: boolean;
  readonly leveledStart: number;
};
/** Compute timings synchronously or return a diagnostic with a null value. */
export type ScheduleAdapter = (g: Graph) => {
  readonly value: readonly Timing[] | null;
  readonly error?: string;
};
type Vertex = {
  node: Node;
  start: number;
  latest: number;
  leveled: number;
  degree: number;
  out: { target: Vertex; weight: number }[];
};
const weightOf = (edge: Edge, source: Node, target: Node) => {
  const lag = edge.lag ?? 0;
  if (!Number.isFinite(lag) || Math.abs(lag) > 1e12)
    throw new RangeError("Invalid dependency lag");
  switch (edge.kind ?? "FS") {
    case "FS":
      return lag + source.duration;
    case "FF":
      return lag + (source.duration - target.duration);
    case "SS":
      return lag;
    case "SF":
      return lag - target.duration;
    default:
      throw new RangeError("Unknown dependency");
  }
};
// Slack uses the unconstrained graph. Resource queues follow FIFO topological order.
/** Schedule a DAG in input order. Slack excludes resource delays. Invalid graphs throw RangeError. */
export const schedule = (
  graph: Graph,
  adapter?: ScheduleAdapter,
): readonly Timing[] => {
  if (adapter !== undefined) {
    const answer = adapter(graph);
    if (answer.value === null)
      throw new RangeError(answer.error ?? "Invalid graph");
    return answer.value;
  }
  if (graph.nodes.length > 10000 || graph.edges.length > 100000)
    throw new RangeError("Graph limit exceeded");
  const index = new Map<string, Vertex>();
  for (const node of graph.nodes) {
    if (
      node.id.length === 0 ||
      index.has(node.id) ||
      !Number.isFinite(node.duration) ||
      node.duration < 0 ||
      node.duration > 1e12
    )
      throw new RangeError("Invalid node");
    index.set(node.id, {
      node,
      start: 0,
      latest: 0,
      leveled: 0,
      degree: 0,
      out: [],
    });
  }
  for (const edge of graph.edges) {
    const source = index.get(edge.from);
    const target = index.get(edge.to);
    if (source === undefined || target === undefined)
      throw new RangeError("Missing node");
    target.degree++;
    source.out.push({
      target,
      weight: weightOf(edge, source.node, target.node),
    });
  }
  const order = Array.from(index.values()).filter((v) => v.degree === 0);
  const free = new Map<string, number>();
  let end = 0;
  for (const v of order) {
    const { duration, resource } = v.node;
    end = Math.max(end, v.start + duration);
    if (resource !== undefined && resource !== "" && duration > 0) {
      v.leveled = Math.max(v.leveled, free.get(resource) ?? 0);
      free.set(resource, v.leveled + duration);
    }
    for (const { target, weight } of v.out) {
      target.start = Math.max(target.start, v.start + weight);
      target.leveled = Math.max(target.leveled, v.leveled + weight);
      target.degree--;
      if (target.degree === 0) order.push(target);
    }
  }
  if (order.length !== index.size) throw new RangeError("Dependency cycle");
  for (const v of order.reverse()) {
    v.latest = end - v.node.duration;
    for (const { target, weight } of v.out)
      v.latest = Math.min(v.latest, target.latest - weight);
  }
  return Array.from(index.values(), (v) => {
    const slack = Math.max(0, v.latest - v.start);
    return {
      id: v.node.id,
      start: v.start,
      finish: v.start + v.node.duration,
      latestStart: v.latest,
      latestFinish: v.latest + v.node.duration,
      slack,
      critical: slack <= 1e-9,
      leveledStart: v.leveled,
    };
  });
};

/** Stable ID and time offsets for one version of a plan. */
export type Baseline = Pick<Timing, "id" | "start" | "finish">;
/** IDs added or removed and signed time deltas for retained tasks. */
export type Variance = {
  readonly added: readonly string[];
  readonly removed: readonly string[];
  readonly shifted: readonly {
    id: string;
    startDelta: number;
    finishDelta: number;
  }[];
};
/** Compare matching IDs. Positive deltas indicate later dates. Duplicate IDs throw. */
export const variance = (
  before: readonly Baseline[],
  after: readonly Baseline[],
): Variance => {
  const remaining = new Map(before.map((row) => [row.id, row]));
  const seen = new Set<string>();
  const added: string[] = [];
  const shifted: { id: string; startDelta: number; finishDelta: number }[] = [];
  if (remaining.size !== before.length) throw new Error("Duplicate baseline");
  for (const row of after) {
    if (seen.has(row.id)) throw new Error("Duplicate schedule entry");
    seen.add(row.id);
    const old = remaining.get(row.id);
    if (old === undefined) added.push(row.id);
    else if (old.start !== row.start || old.finish !== row.finish)
      shifted.push({
        id: row.id,
        startDelta: row.start - old.start,
        finishDelta: row.finish - old.finish,
      });
    remaining.delete(row.id);
  }
  return { added, removed: Array.from(remaining.keys()), shifted };
};
