import type { Config } from "../config.js";
import type { SwapiListResponse } from "../types/swapi.js";
import { HttpError } from "../lib/httpError.js";

export type SwapiListPageProgress = { page: number; totalPages: number | null };

export type SwapiClient = {
  fetchAllPages<T>(initialPath: string, onListProgress?: (p: SwapiListPageProgress) => void): Promise<T[]>;
  fetchJson<T>(pathOrUrl: string): Promise<T>;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Parse Retry-After as seconds or HTTP-date. */
function parseRetryAfterMs(header: string | null): number | null {
  if (!header) return null;
  const asInt = Number.parseInt(header.trim(), 10);
  if (Number.isFinite(asInt) && asInt >= 0) return asInt * 1000;
  const when = Date.parse(header);
  if (Number.isFinite(when)) return Math.max(0, when - Date.now());
  return null;
}

const RETRYABLE_STATUS = new Set([429, 503]);

export function createSwapiClient(config: Config): SwapiClient {
  const base = config.SWAPI_BASE_URL.replace(/\/$/, "");

  async function fetchJson<T>(pathOrUrl: string): Promise<T> {
    const url = pathOrUrl.startsWith("http") ? pathOrUrl : `${base}${pathOrUrl.startsWith("/") ? "" : "/"}${pathOrUrl}`;
    let attempt = 0;

    while (true) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), config.SWAPI_TIMEOUT_MS);
      try {
        const res = await fetch(url, { signal: controller.signal });

        if (res.ok) {
          return (await res.json()) as T;
        }

        const status = res.status;
        void res.text().catch(() => {});

        if (RETRYABLE_STATUS.has(status) && attempt < config.SWAPI_RATE_LIMIT_MAX_ATTEMPTS) {
          const fromHeader = parseRetryAfterMs(res.headers.get("retry-after"));
          const backoff =
            fromHeader ??
            Math.min(
              60_000,
              config.SWAPI_RATE_LIMIT_BASE_MS * 2 ** attempt + Math.floor(Math.random() * 400),
            );
          attempt += 1;
          await sleep(backoff);
          continue;
        }

        throw new HttpError(502, "SWAPI_ERROR", `SWAPI returned ${status} for ${url}`);
      } catch (err) {
        if (err instanceof HttpError) throw err;
        if (err instanceof Error && err.name === "AbortError") {
          throw new HttpError(504, "SWAPI_TIMEOUT", `SWAPI request timed out: ${url}`);
        }
        throw new HttpError(502, "SWAPI_UNAVAILABLE", "Failed to reach SWAPI", {
          cause: err instanceof Error ? err.message : err,
        });
      } finally {
        clearTimeout(timeout);
      }
    }
  }

  async function fetchAllPages<T>(
    initialPath: string,
    onListProgress?: (p: SwapiListPageProgress) => void,
  ): Promise<T[]> {
    const all: T[] = [];
    const firstUrl = initialPath.startsWith("http") ? initialPath : `${base}${initialPath.startsWith("/") ? "" : "/"}${initialPath}`;

    const first = await fetchJson<SwapiListResponse<T>>(firstUrl);
    all.push(...first.results);

    const totalPages =
      typeof first.total_pages === "number" && Number.isFinite(first.total_pages) ? Math.trunc(first.total_pages) : null;

    onListProgress?.({ page: 1, totalPages: totalPages ?? (first.next ? null : 1) });

    /**
     * swapi.tech includes `total_pages`. We still load list pages **one at a time** so we do not
     * burst many parallel list GETs (that was triggering 429 + long retry backoffs on both
     * /people/ and /planets/). We skip SWAPI_PAGE_DELAY_MS between those pages, which saves
     * several seconds versus the generic `next`-chain loop below.
     */
    if (totalPages !== null && totalPages > 1 && first.next) {
      let pageUrls: string[] = [];
      try {
        const template = new URL(first.next);
        for (let p = 2; p <= totalPages; p++) {
          template.searchParams.set("page", String(p));
          pageUrls.push(template.href);
        }
      } catch {
        pageUrls = [];
      }

      if (pageUrls.length === totalPages - 1) {
        let page = 1;
        for (const url of pageUrls) {
          const p = await fetchJson<SwapiListResponse<T>>(url);
          all.push(...p.results);
          page += 1;
          onListProgress?.({ page, totalPages });
        }
        return all;
      }
    }

    let next: string | null = first.next;
    let page = 1;
    while (next) {
      if (config.SWAPI_PAGE_DELAY_MS > 0) {
        await sleep(config.SWAPI_PAGE_DELAY_MS);
      }
      const p: SwapiListResponse<T> = await fetchJson<SwapiListResponse<T>>(next);
      all.push(...p.results);
      next = p.next;
      page += 1;
      onListProgress?.({ page, totalPages: next ? null : page });
    }

    return all;
  }

  return { fetchAllPages, fetchJson };
}
