// 公开记录只含比较和复现需要的字段。保留原始时间单位，展示时再换算。
export type Environment = {
  machineId: string;
  cpuId?: string;
  cpu?: string;
  logicalProcessors?: number;
  physicalCores?: number;
  clusters?: { name: string; cores: number; threads?: number; cacheKiB?: number; mhz?: number }[];
  memoryBytes?: number;
  memoryType?: string;
  memoryRateMTs?: number;
  memoryChannels?: number;
  os: string;
  osVersion?: string;
  collectorArch: string;
  hostArch?: string;
  guestArch?: string;
  guestOS?: string;
  vcpus?: number;
  execution?: string;
  power?: string;
  cpuQuota?: number;
  cpuSet?: string;
  memoryLimitBytes?: number;
  java?: string;
  javaArch?: string;
  processors?: number;
  gc?: string;
  xmsMiB?: number;
  xmxMiB?: number;
  gpuId?: string;
  gpu?: string;
  gpuMemory?: string;
  driver?: string;
  backend?: string;
  storage?: string;
  note?: string;
  manualFields?: string[];
};
export type Stage = {
  count: number;
  p50Ns: number;
  p95Ns: number;
  maxNs: number;
  sumNs: number;
  coveredNs?: number;
  peak?: number;
};
export type Run = {
  environmentId: string;
  pair: number;
  started?: string;
  power?: string;
  toolRevision?: string;
  dirty?: boolean;
  generationWorkers?: number;
  readyNs?: number[];
  batchNs?: number[];
  stages?: Record<string, Stage>;
  areaCoveredNs?: Record<string, number[]>;
  structurePlacements?: { count: number; coveredNs: number }[];
  structureQueries?: {
    heights: number;
    columns: number;
    distinctColumns: number;
    columnCells?: number;
  }[];
  samples?: Record<string, { operations: number; ns: number[] }>;
  idle?: { mspt: number; p99: number; interval: number; over50: number };
};
export type Side = { artifact?: string; settings: string[]; runs: Run[] };
export type Series = {
  order: string[];
  baseline?: Side;
  candidate: Side;
};
export type Row = Series & {
  id: string;
  label: string;
  optimizers: string[];
  mods: Record<string, string>;
  verification: string[];
  notes?: string;
  singleRunReason?: string;
  recording?: Series & { method: string };
};
export type Area = { x: number; z: number; label?: string };
export type Dataset = {
  version: 1;
  id: string;
  module: string;
  scenario: string;
  kind: "generation" | "queries" | "idle";
  title: string;
  date: string;
  game: string;
  loader: string;
  loaderVersion: string;
  pack?: { id: string; title: string; version: string };
  artifactType: "mod" | "experiment";
  implementation?: "Java" | "Rust";
  component?: string;
  comparison: [string, string];
  method: string;
  selection?: string;
  input: {
    seed?: string;
    world?: string;
    view?: number;
    simulation?: number;
    mode?: string;
    measurement: string;
    warmup: string;
    areas?: Area[];
    side?: number;
    border?: number;
  };
  source: string;
  failures?: {
    id: string;
    label: string;
    optimizers: string[];
    environmentId: string;
    trigger: string;
    resolution: string;
  }[];
  environments: Record<string, Environment>;
  rows: Row[];
};
export type Metric = { id: string; label: string; unit: string; higherIsBetter?: boolean };
export type Reading = Metric & {
  before?: number;
  after: number;
  percent?: number;
  difference?: number;
  lowerCount?: number;
};
export type Reference = {
  id: string;
  title: string;
  sources: {
    id: string;
    type: "spec" | "report";
    source: string;
    url: string;
    date: string;
    accessed: string;
    target: string;
    usage: string;
    label: string;
    facts?: Record<string, string>;
    cores?: { name: string; count: number }[];
    scores?: {
      suite: string;
      version: string;
      metric: string;
      unit: string;
      method: string;
      count: number;
      median: number;
      range?: [number, number];
    }[];
  }[];
};
export type SummaryRow = Pick<
  Row,
  "id" | "label" | "optimizers" | "verification" | "notes" | "singleRunReason"
> & {
  count: number;
  baselineCount: number;
  artifact?: string;
  environmentId: string;
  readings: Reading[];
  detailUrl: string;
  csvUrl: string;
  runsUrl: string;
};
export type Summary = Omit<Dataset, "rows" | "environments"> & {
  rows: SummaryRow[];
  environments: Record<
    string,
    { cpu?: string; os: string; arch: string; memoryBytes?: number; url: string }
  >;
  jsonUrl: string;
  csvUrl: string;
};
export type Detail = {
  row: Row;
  modsUrl?: string;
  areas: Reading[][];
  stages: { id: string; count: Reading; metrics: Reading[] }[];
};
export type Hardware = { environment: Environment; references: { label: string; url: string }[] };
