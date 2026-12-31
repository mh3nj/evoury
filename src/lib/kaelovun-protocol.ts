import type { InboxItem, KaelovunEvent, KaelovunReport } from "../types/evoury";

export interface NamingReplyPayload {
  action: "name" | "skip" | "cancel";
  jobId: string;
  value?: string;
}

/** Parse one NDJSON line emitted by `kaelovun-cli --json` */
export function parseNdjsonLine(line: string): KaelovunEvent | null {
  const trimmed = line.trim();
  if (!trimmed || !trimmed.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(trimmed) as Partial<KaelovunEvent>;
    if (!parsed || typeof parsed.event !== "string" || typeof parsed.jobId !== "string") {
      return null;
    }
    return {
      ...parsed,
      timestamp: parsed.timestamp ?? new Date().toISOString(),
    } as KaelovunEvent;
  } catch {
    return null;
  }
}

/** Parse a multi-line NDJSON chunk, ignoring non-JSON stderr chatter */
export function parseNdjsonChunk(chunk: string): KaelovunEvent[] {
  return chunk
    .split(/\r?\n/)
    .map(parseNdjsonLine)
    .filter((ev): ev is KaelovunEvent => ev !== null);
}

/** Sanitize a package name the same way the sidecar does. */
export function sanitizeNamingValue(value: string, fallback = "Untitled_Asset"): string {
  return (value ?? "").replace(/[<>:"/\\|?*]+/g, "_").trim() || fallback;
}

/** Serialize interactive naming handoff response written to `kaelovun-cli` stdin */
export function serializeNamingReply(reply: NamingReplyPayload): string {
  const sanitized = reply.value ? sanitizeNamingValue(reply.value) : undefined;
  return JSON.stringify({
    action: reply.action,
    jobId: reply.jobId,
    ...(reply.action === "name" ? { value: sanitized } : {}),
  });
}

/** Normalize a sidecar `report` event into a durable archive report record. */
export function toKaelovunReport(ev: KaelovunEvent): KaelovunReport | null {
  if (ev.event !== "report") return null;
  const rec = ev as unknown as Record<string, unknown>;
  const str = (value: unknown): string | undefined =>
    typeof value === "string" && value.length > 0 ? value : undefined;
  const num = (value: unknown): number => {
    const parsed = typeof value === "number" ? value : Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const warnings = Array.isArray(rec.warnings)
    ? rec.warnings.filter((w): w is string => typeof w === "string" && w.length > 0)
    : [];
  const archive = str(rec.archive) ?? str(rec.output) ?? null;
  const name = str(rec.name) ?? str(rec.assetName) ?? (archive ? archive.split(/[\\/]/).pop() ?? "archive" : "archive");
  return {
    jobId: ev.jobId,
    timestamp: ev.timestamp,
    name,
    assetName: str(rec.assetName),
    source: str(rec.source) ?? str(rec.sourceFile) ?? "",
    archive,
    format: str(rec.format) ?? "",
    targetFormat: str(rec.targetFormat),
    sourceBytes: num(rec.sourceBytes ?? rec.source_bytes),
    archiveBytes: num(rec.archiveBytes ?? rec.archive_bytes),
    transformed: num(rec.transformed),
    files: num(rec.files ?? rec.fileCount),
    seconds: num(rec.seconds),
    retries: num(rec.retries),
    warnings,
    ok: rec.ok !== false,
    status: str(rec.status),
    detail: str(rec.detail),
    message: str(rec.message),
  };
}

/** Prepend a report to the newest-first reporting list without duplicates. */
export function appendArchiveReport(
  reports: KaelovunReport[],
  report: KaelovunReport,
  limit = 100,
): KaelovunReport[] {
  const key = `${report.jobId}|${report.archive ?? report.name}|${report.status ?? ""}`;
  const rest = reports.filter(
    (item) => `${item.jobId}|${item.archive ?? item.name}|${item.status ?? ""}` !== key,
  );
  return [report, ...rest].slice(0, Math.max(1, limit));
}

/** Format a Kaelovun event as a single NDJSON line */
export function formatNdjsonEvent(ev: KaelovunEvent): string {
  return JSON.stringify(ev);
}

export interface PipelineProgressState {
  running: boolean;
  jobId: string | null;
  status: PipelineStatus;
  stage: string;
  pct: number;
  warnings: string[];
  errors: string[];
  awaitingName: boolean;
  paused: boolean;
  lastSummary: KaelovunEvent["summary"] | null;
}

export const INITIAL_PIPELINE_STATE: PipelineProgressState = {
  running: false,
  jobId: null,
  status: "idle",
  stage: "Idle",
  pct: 0,
  warnings: [],
  errors: [],
  awaitingName: false,
  paused: false,
  lastSummary: null,
};

export function reducePipelineEvent(
  state: PipelineProgressState,
  ev: KaelovunEvent,
): PipelineProgressState {
  switch (ev.event) {
    case "start":
      return {
        ...INITIAL_PIPELINE_STATE,
        running: true,
        jobId: ev.jobId,
        status: "running",
        stage: ev.stage ?? "Starting",
        pct: 4,
      };
    case "stage":
      return {
        ...state,
        running: true,
        jobId: ev.jobId,
        status: "running",
        stage: ev.stage ?? state.stage,
        pct: ev.pct ?? state.pct,
        awaitingName: false,
      };
    case "progress":
      return {
        ...state,
        pct: Math.max(state.pct, Math.min(100, ev.pct ?? state.pct)),
      };
    case "awaiting_name":
      return {
        ...state,
        running: true,
        status: "awaiting_name",
        stage: "Awaiting name",
        awaitingName: true,
      };
    case "warning":
      return {
        ...state,
        warnings: ev.message ? [...state.warnings, ev.message] : state.warnings,
      };
    case "error": {
      const errors = ev.message ? [...state.errors, ev.message] : state.errors;
      return {
        ...state,
        errors,
        status: "failed",
        stage: "Failed",
      };
    }
    case "queue_paused":
      return { ...state, paused: true };
    case "queue_resumed":
      return { ...state, paused: false };
    case "cancelled":
      return {
        ...state,
        running: false,
        awaitingName: false,
        paused: false,
        status: "cancelled",
        stage: "Cancelled",
      };
    case "summary": {
      const summary = ev.summary ?? null;
      const failed = summary
        ? summary.failed > 0 || (summary.processed === 0 && state.errors.length > 0)
        : state.errors.length > 0;
      return {
        ...state,
        running: false,
        awaitingName: false,
        status: failed ? "failed" : "completed",
        stage: failed ? "Failed" : "Completed",
        pct: failed ? state.pct : 100,
        lastSummary: summary,
      };
    }
    default:
      return state;
  }
}


export type PipelineStatus =
  | "idle"
  | "running"
  | "awaiting_name"
  | "completed"
  | "failed"
  | "cancelled";

function normalizeInboxPath(path?: string): string {
  return (path ?? "").trim().replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
}

/**
 * Normalize persisted _Inbox rows when the workspace loads.
 *
 * Desktop rows must carry a real local file path; legacy rows without one used
 * to fail one-by-one when queued. Transient processing states are reset to
 * queued because no sidecar job survives an app restart. Duplicate rows that
 * point at the same physical file are collapsed (newest first wins).
 */
export function normalizeInbox(items: InboxItem[], desktop: boolean): InboxItem[] {
  const seen = new Set<string>();
  const out: InboxItem[] = [];
  for (const item of items) {
    if (!item || typeof item.fileName !== "string") continue;
    const normPath = normalizeInboxPath(item.path);
    if (desktop && !normPath) continue;
    const key = normPath ? `p:${normPath}` : `n:${item.fileName.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const status =
      item.status === "processing" || item.status === "awaiting_name"
        ? "queued"
        : item.status;
    out.push(status === item.status ? item : { ...item, status });
  }
  return out;
}

/** Add or revive an inbox row without creating duplicates for the same file. */
export function upsertInboxItem(items: InboxItem[], item: InboxItem): InboxItem[] {
  const normPath = normalizeInboxPath(item.path);
  if (!normPath) return [item, ...items];
  const index = items.findIndex((existing) => normalizeInboxPath(existing.path) === normPath);
  if (index < 0) return [item, ...items];
  const existing = items[index];
  if (
    existing.status === "queued" ||
    existing.status === "processing" ||
    existing.status === "awaiting_name"
  ) {
    return items;
  }
  const revived: InboxItem = {
    ...existing,
    ...item,
    id: existing.id,
    status: "queued",
    error: undefined,
    result: undefined,
  };
  return [revived, ...items.filter((_, i) => i !== index)];
}
