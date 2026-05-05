import { ApiRequestError, getApiOrigin } from "./client";
import type { ApiErrorBody, SwapiPerson, SwapiPlanet } from "./types";

/** Progress events emitted by catalog SSE endpoints (`/people`, `/planets`). */
export type StreamLoadProgress =
  | { phase: "list"; page: number; totalPages: number | null }
  | { phase: "hydrate"; done: number; total: number }
  | { phase: "residents"; done: number; total: number };

type SseMessage = { event: string; data: string };

function parseSseBlock(block: string): SseMessage | null {
  const lines = block.split(/\r?\n/).filter((l) => l.length > 0);
  let event = "message";
  const dataLines: string[] = [];
  for (const line of lines) {
    if (line.startsWith("event:")) event = line.slice(6).trim();
    else if (line.startsWith("data:")) dataLines.push(line.slice(5).trimStart());
  }
  if (dataLines.length === 0) return null;
  return { event, data: dataLines.join("\n") };
}

function safeJsonParse(raw: string): { ok: true; value: unknown } | { ok: false; error: Error } {
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Invalid JSON";
    return { ok: false, error: new ApiRequestError(`Malformed SSE payload: ${msg}`, 502, null) };
  }
}

function appendAndDrainSse(
  buffer: string,
  onProgress: (data: unknown) => void,
): { buffer: string; doneValue: unknown | undefined; error: Error | null } {
  const parts = buffer.split(/\r?\n\r?\n/);
  const rest = parts.pop() ?? "";
  let doneValue: unknown | undefined;
  let error: Error | null = null;

  for (const part of parts) {
    const msg = parseSseBlock(part);
    if (!msg) continue;
    if (msg.event === "progress") {
      const parsed = safeJsonParse(msg.data);
      if (!parsed.ok) {
        error = parsed.error;
        break;
      }
      onProgress(parsed.value);
    } else if (msg.event === "done") {
      const parsed = safeJsonParse(msg.data);
      if (!parsed.ok) {
        error = parsed.error;
        break;
      }
      doneValue = parsed.value;
    } else if (msg.event === "error") {
      const parsed = safeJsonParse(msg.data);
      if (!parsed.ok) {
        error = parsed.error;
        break;
      }
      const body = parsed.value as { message?: string; code?: string };
      const text = [body.code, body.message].filter(Boolean).join(": ") || "Request failed";
      error = new ApiRequestError(text, 502, null);
    }
  }

  return { buffer: rest, doneValue, error };
}

async function readSseJson<T>(res: Response, onProgress: (data: unknown) => void): Promise<T> {
  const reader = res.body?.getReader();
  if (!reader) {
    throw new ApiRequestError("No response body", res.status, null);
  }
  const decoder = new TextDecoder();
  let buffer = "";
  let doneValue: unknown | undefined;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const drained = appendAndDrainSse(buffer, onProgress);
    buffer = drained.buffer;
    if (drained.error) throw drained.error;
    if (drained.doneValue !== undefined) doneValue = drained.doneValue;
  }

  buffer += decoder.decode();
  const final = appendAndDrainSse(buffer, onProgress);
  if (final.error) throw final.error;
  if (final.doneValue !== undefined) doneValue = final.doneValue;

  if (doneValue === undefined) {
    throw new ApiRequestError("Stream ended without data", 502, null);
  }
  return doneValue as T;
}

function withStreamQuery(path: string): string {
  if (/(^|[?&])stream=1(?:&|$)/.test(path)) return path;
  const joiner = path.includes("?") ? "&" : "?";
  return `${path}${joiner}stream=1`;
}

async function rejectJsonError(res: Response): Promise<never> {
  let body: ApiErrorBody | null = null;
  try {
    body = (await res.json()) as ApiErrorBody;
  } catch {
    /* ignore */
  }
  const msg = body?.error?.message ?? `Request failed (${res.status})`;
  throw new ApiRequestError(msg, res.status, body);
}

export async function apiGetSseJson<T>(
  path: string,
  signal: AbortSignal | undefined,
  onProgress: (chunk: unknown) => void,
): Promise<{ data: T; elapsedMs: number }> {
  const url = `${getApiOrigin()}${path.startsWith("/") ? path : `/${path}`}`;
  const streamUrl = withStreamQuery(url);
  const started = performance.now();
  const res = await fetch(streamUrl, { signal, cache: "no-store" });
  if (!res.ok) {
    await rejectJsonError(res);
  }
  const data = await readSseJson<T>(res, onProgress);
  return { data, elapsedMs: Math.round(performance.now() - started) };
}

export function apiGetPeopleStream(
  path: string,
  signal: AbortSignal | undefined,
  onProgress: (p: StreamLoadProgress) => void,
): Promise<{ data: SwapiPerson[]; elapsedMs: number }> {
  return apiGetSseJson<SwapiPerson[]>(path, signal, (chunk) => onProgress(chunk as StreamLoadProgress));
}

export function apiGetPlanetsStream(
  path: string,
  signal: AbortSignal | undefined,
  onProgress: (p: StreamLoadProgress) => void,
): Promise<{ data: SwapiPlanet[]; elapsedMs: number }> {
  return apiGetSseJson<SwapiPlanet[]>(path, signal, (chunk) => onProgress(chunk as StreamLoadProgress));
}
