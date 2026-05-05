import type { StreamLoadProgress } from "@/api/streamClient";
import { cn } from "@/lib/utils";

type CatalogResource = "people" | "planets";

const RESOURCE_UI: Record<
  CatalogResource,
  { listWeight: number; listTitle: string; workLine: (done: number, total: number) => string }
> = {
  people: {
    listWeight: 0.22,
    listTitle: "Indexing SWAPI list",
    workLine: (done, total) => `Loading character records · ${done} / ${total}`,
  },
  planets: {
    listWeight: 0.35,
    listTitle: "Indexing planets",
    workLine: (done, total) => `Resolving resident names · ${done} / ${total}`,
  },
};

function fraction(resource: CatalogResource, p: StreamLoadProgress | null): number | null {
  if (!p) return null;
  const w = RESOURCE_UI[resource].listWeight;
  if (p.phase === "list") {
    if (p.totalPages == null || p.totalPages <= 0) return null;
    return Math.min(1, (p.page / p.totalPages) * w);
  }
  if (p.total <= 0) return 1;
  return w + (p.done / p.total) * (1 - w);
}

function label(resource: CatalogResource, p: StreamLoadProgress | null, active: boolean): string {
  if (!p && active) return "Connecting to API…";
  if (!p) return "";
  const cfg = RESOURCE_UI[resource];
  if (p.phase === "list") {
    const t = p.totalPages != null ? String(p.totalPages) : "…";
    return `${cfg.listTitle} · page ${p.page} / ${t}`;
  }
  return cfg.workLine(p.done, p.total);
}

type Props = { resource: CatalogResource; progress: StreamLoadProgress | null; active: boolean };

export function BackendLoadProgress({ resource, progress, active }: Props) {
  const frac = fraction(resource, progress);
  const pct = frac != null ? Math.min(100, Math.max(0, Math.round(frac * 100))) : null;

  if (!active) return null;

  return (
    <div className="space-y-2 px-4 pt-4" role="status" aria-live="polite" aria-busy={active}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground/90">{label(resource, progress, active)}</span>
        {pct != null ? <span className="font-mono tabular-nums text-muted-foreground">{pct}%</span> : null}
      </div>
      <div
        className="h-2 w-full overflow-hidden rounded-full bg-muted/80"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct ?? undefined}
        aria-label="Backend load progress"
      >
        <div
          className={cn(
            "h-full rounded-full bg-primary transition-[width] duration-300 ease-out",
            pct == null && "w-[40%] animate-pulse",
          )}
          style={pct != null ? { width: `${pct}%` } : undefined}
        />
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground/90">
        Progress reflects server work (SWAPI pagination and detail requests), not just the browser download.
      </p>
    </div>
  );
}
