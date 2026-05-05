import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Globe2, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { getApiOrigin } from "@/api/client";
import { apiGetPlanetsStream, type StreamLoadProgress } from "@/api/streamClient";
import type { SwapiPlanet } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RawJsonBlock } from "@/components/RawJsonBlock";
import { BackendLoadProgress } from "@/components/BackendLoadProgress";
import { ExplorerFatalError, QueryRefreshErrorBar } from "@/components/QueryFeedback";
import { cn } from "@/lib/utils";

export function PlanetsExplorer() {
  const [loadProgress, setLoadProgress] = useState<StreamLoadProgress | null>(null);
  const query = useQuery({
    queryKey: ["planets"],
    queryFn: async ({ signal }) => {
      setLoadProgress(null);
      return apiGetPlanetsStream("/planets", signal, setLoadProgress);
    },
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!query.isPending) setLoadProgress(null);
  }, [query.isPending]);

  const payload = query.data;
  const planetsRaw = payload?.data;
  const planets = Array.isArray(planetsRaw) ? planetsRaw : [];
  const elapsed = payload?.elapsedMs;
  const showSkeleton = query.isPending;
  const showFatalError = query.isError && payload == null;

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-col gap-2 border-b border-border/60 bg-card/50 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 font-display">
            <Globe2 className="size-5 text-accent" aria-hidden />
            Planets
          </CardTitle>
          <CardDescription>
            Residents are resolved to full names via deduped SWAPI person requests (bounded concurrency on the
            server).
          </CardDescription>
        </div>
        {elapsed != null ? (
          <Badge variant="accent" className="h-8 gap-1.5 self-start font-mono text-xs">
            <Sparkles className="size-3.5" aria-hidden />
            {elapsed} ms
          </Badge>
        ) : null}
      </CardHeader>
      <CardContent className="p-0">
        {showSkeleton ? (
          <div className="space-y-0">
            <BackendLoadProgress resource="planets" progress={loadProgress} active />
            <div className="space-y-4 p-4">
              <Skeleton className="h-9 w-56" />
              <PlanetSkeletonList />
            </div>
          </div>
        ) : showFatalError ? (
          <ExplorerFatalError
            title="Could not load planets"
            error={query.error}
            onRetry={() => void query.refetch()}
            hint="SWAPI can be slow; your API aggregates many downstream calls for resident names. Try again in a moment."
          />
        ) : (
          <Tabs defaultValue="browse" className="w-full">
            <div className="flex flex-col gap-3 border-b border-border/40 px-4 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <TabsList className="grid h-9 w-full max-w-xs grid-cols-2">
                <TabsTrigger value="browse">Browse</TabsTrigger>
                <TabsTrigger value="raw">Raw JSON</TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="browse" className="mt-0 focus-visible:outline-none">
              {query.isError ? (
                <QueryRefreshErrorBar
                  error={query.error}
                  variant="flush"
                  onRetry={() => void query.refetch()}
                />
              ) : null}
              <div className="divide-y divide-border/50">
                {planets.map((planet) => (
                  <PlanetRow key={planet.url ?? planet.name} planet={planet} />
                ))}
              </div>
            </TabsContent>
            <TabsContent value="raw" className="mt-0 space-y-3 p-4 focus-visible:outline-none">
              {query.isError ? (
                <QueryRefreshErrorBar
                  error={query.error}
                  variant="rounded"
                  onRetry={() => void query.refetch()}
                />
              ) : null}
              <p className="break-all font-mono text-xs text-muted-foreground">
                <span className="text-foreground">GET</span>{" "}
                {`${getApiOrigin()}/planets`}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>
                  Response time:{" "}
                  <Badge variant="accent" className="font-mono">
                    {elapsed != null ? `${elapsed} ms` : "—"}
                  </Badge>
                </span>
              </div>
              <RawJsonBlock value={planetsRaw} />
            </TabsContent>
          </Tabs>
        )}
      </CardContent>
    </Card>
  );
}

function PlanetRow({ planet }: { planet: SwapiPlanet }) {
  const [open, setOpen] = useState(false);
  const residents = planet.residents ?? [];
  const hasResidents = residents.length > 0;

  return (
    <div className="bg-gradient-to-r from-transparent via-card/30 to-transparent px-4 py-4 transition-colors hover:via-muted/10">
      <button
        type="button"
        onClick={() => hasResidents && setOpen((o) => !o)}
        className={cn(
          "flex w-full items-start justify-between gap-4 text-left",
          hasResidents && "cursor-pointer",
          !hasResidents && "cursor-default",
        )}
        aria-expanded={open}
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-lg font-semibold text-foreground">{planet.name}</span>
            <Badge variant="secondary">{planet.climate}</Badge>
            <Badge variant="outline">pop {planet.population}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{planet.terrain}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge variant="default">{residents.length} residents</Badge>
          {hasResidents ? (
            <ChevronDown
              className={cn("size-5 text-muted-foreground transition-transform", open && "rotate-180")}
              aria-hidden
            />
          ) : null}
        </div>
      </button>
      {open && hasResidents ? (
        <div className="mt-3 flex flex-wrap gap-2 pl-0">
          {residents.map((name, idx) => (
            <Badge
              key={`${planet.url}-r-${idx}`}
              variant="outline"
              className="border-primary/30 bg-primary/5 text-foreground"
            >
              {name}
            </Badge>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function PlanetSkeletonList() {
  return (
    <div className="space-y-6 p-6">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="space-y-3">
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-full max-w-xl" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

