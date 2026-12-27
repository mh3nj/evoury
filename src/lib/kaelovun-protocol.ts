import type { KaelovunEvent } from "../types/evoury";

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

/** Serialize interactive naming handoff response written to `kaelovun-cli` stdin */
export function serializeNamingReply(reply: NamingReplyPayload): string {
  const sanitized = reply.value
    ? reply.value.replace(/[<>:"/\\|?*]+/g, "_").trim()
    : undefined;
  return JSON.stringify({
    action: reply.action,
    jobId: reply.jobId,
    ...(reply.action === "name" ? { value: sanitized || "Untitled_Asset" } : {}),
  });
}

/** Format a Kaelovun event as a single NDJSON line */
export function formatNdjsonEvent(ev: KaelovunEvent): string {
  return JSON.stringify(ev);
}

export interface PipelineProgressState {
  running: boolean;
  jobId: string | null;
  stage: string;
  pct: number;
  warnings: string[];
  errors: string[];
  awaitingName: boolean;
  lastSummary: KaelovunEvent["summary"] | null;
}

export const INITIAL_PIPELINE_STATE: PipelineProgressState = {
  running: false,
  jobId: null,
  stage: "Idle",
  pct: 0,
  warnings: [],
  errors: [],
  awaitingName: false,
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
        stage: ev.stage ?? "Starting",
        pct: 4,
      };
    case "stage":
      return {
        ...state,
        running: true,
        jobId: ev.jobId,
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
        stage: "Awaiting name",
        awaitingName: true,
      };
    case "warning":
      return {
        ...state,
        warnings: ev.message ? [...state.warnings, ev.message] : state.warnings,
      };
    case "error":
      return {
        ...state,
        errors: ev.message ? [...state.errors, ev.message] : state.errors,
      };
    case "summary":
      return {
        ...state,
        running: false,
        awaitingName: false,
        stage: "Completed",
        pct: 100,
        lastSummary: ev.summary ?? null,
      };
    default:
      return state;
  }
}
