import type { ApiErrorBody } from "./types";

const LOCAL_API_ORIGIN = "http://localhost:5173";

function resolveConfiguredApiBase(): string | null {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (typeof configured !== "string") return null;
  const trimmed = configured.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export function getApiBase(): string {
  /**
   * Priority:
   * 1) explicit env override
   * 2) local dev default -> API on :5173
   * 3) production default -> same-origin (single-host deploy)
   */
  const configured = resolveConfiguredApiBase();
  if (configured) return configured;
  if (import.meta.env.DEV) return LOCAL_API_ORIGIN;
  return window.location.origin;
}

/** Normalized origin (no trailing slash) for building display URLs. */
export function getApiOrigin(): string {
  return getApiBase().replace(/\/$/, "");
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody | null;

  constructor(message: string, status: number, body: ApiErrorBody | null) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.body = body;
  }
}

type TimedResult<T> = { data: T; elapsedMs: number };

export async function apiGetJson<T>(path: string, signal?: AbortSignal): Promise<TimedResult<T>> {
  const url = `${getApiOrigin()}${path.startsWith("/") ? path : `/${path}`}`;
  const started = performance.now();
  const res = await fetch(url, { signal, cache: "no-store" });
  const elapsedMs = Math.round(performance.now() - started);

  if (!res.ok) {
    let body: ApiErrorBody | null = null;
    try {
      body = (await res.json()) as ApiErrorBody;
    } catch {
      /* ignore */
    }
    const msg = body?.error?.message ?? `Request failed (${res.status})`;
    throw new ApiRequestError(msg, res.status, body);
  }

  const data = (await res.json()) as T;
  return { data, elapsedMs };
}
