import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(5173),
  /**
   * Default matches the [challenge SWAPI](https://swapi.py4e.com/) (classic schema: full list rows,
   * planet `residents` as URLs). swapi.tech omits `residents` on planets, so it cannot satisfy `/planets`.
   */
  SWAPI_BASE_URL: z.string().url().default("https://swapi.py4e.com/api"),
  SWAPI_TIMEOUT_MS: z.coerce.number().int().positive().default(15_000),
  /** Pause between paginated list requests to reduce 429 rate limits. */
  SWAPI_PAGE_DELAY_MS: z.coerce.number().int().min(0).default(350),
  /** Retries for SWAPI 429/503 after backoff (each attempt is a new HTTP request). */
  SWAPI_RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(25).default(10),
  SWAPI_RATE_LIMIT_BASE_MS: z.coerce.number().int().min(50).default(750),
  /** Lower default reduces 429s when resolving many /people URLs for planets. */
  SWAPI_CONCURRENCY: z.coerce.number().int().positive().default(3),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
});

export type Config = z.infer<typeof envSchema>;

/** swapi.dev TLS is often broken; redirect to the challenge-linked mirror (same schema as classic SWAPI). */
function rewriteBrokenSwapiHost(url: string): string {
  try {
    const u = new URL(url);
    if (u.hostname === "swapi.dev") {
      u.hostname = "swapi.py4e.com";
      return u.href.replace(/\/$/, "");
    }
  } catch {
    /* keep original */
  }
  return url.replace(/\/$/, "");
}

export function loadConfig(overrides?: Record<string, string | undefined>): Config {
  const merged = { ...process.env, ...overrides };
  const parsed = envSchema.safeParse(merged);
  if (!parsed.success) {
    throw new Error(`Invalid configuration: ${parsed.error.message}`);
  }
  const data = parsed.data;
  const original = data.SWAPI_BASE_URL;
  const usedBrokenDevHost = (() => {
    try {
      return new URL(original).hostname === "swapi.dev";
    } catch {
      return false;
    }
  })();
  const SWAPI_BASE_URL = rewriteBrokenSwapiHost(original);
  if (usedBrokenDevHost && data.NODE_ENV !== "test") {
    console.warn(
      "[config] SWAPI_BASE_URL pointed at swapi.dev (TLS issues). Using swapi.py4e.com instead — override SWAPI_BASE_URL if you use a different mirror.",
    );
  }
  return { ...data, SWAPI_BASE_URL };
}
