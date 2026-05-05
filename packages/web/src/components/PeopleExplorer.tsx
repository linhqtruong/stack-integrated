import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpDown, Users } from "lucide-react";
import { getApiOrigin } from "@/api/client";
import { apiGetPeopleStream, type StreamLoadProgress } from "@/api/streamClient";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RawJsonBlock } from "@/components/RawJsonBlock";
import { BackendLoadProgress } from "@/components/BackendLoadProgress";
import { ExplorerFatalError, QueryRefreshErrorBar } from "@/components/QueryFeedback";
import { comparePeople, type PeopleSortKey } from "@/lib/peopleSort";
import { cn } from "@/lib/utils";

export function PeopleExplorer() {
  const [sortBy, setSortBy] = useState<PeopleSortKey>("name");
  const [loadProgress, setLoadProgress] = useState<StreamLoadProgress | null>(null);
  /** One API load (name-sorted); height/mass toggles sort in the browser — avoids ~82 SWAPI detail calls per click. */
  const query = useQuery({
    queryKey: ["people"],
    queryFn: async ({ signal }) => {
      setLoadProgress(null);
      return apiGetPeopleStream(`/people?sortBy=name`, signal, setLoadProgress);
    },
    staleTime: 60_000,
  });

  useEffect(() => {
    if (!query.isPending) setLoadProgress(null);
  }, [query.isPending]);

  const payload = query.data;
  const rowsRaw = payload?.data;
  const rowsFromApi = Array.isArray(rowsRaw) ? rowsRaw : [];
  const rows = useMemo(() => {
    if (rowsFromApi.length === 0) return rowsFromApi;
    const copy = [...rowsFromApi];
    copy.sort((a, b) => comparePeople(a, b, sortBy));
    return copy;
  }, [rowsFromApi, sortBy]);
  const elapsed = payload?.elapsedMs;
  const showSkeleton = query.isPending;
  const showFatalError = query.isError && payload == null;

  const subtitle = useMemo(() => {
    if (rows.length === 0 && !query.isPending && payload != null) {
      return "No people returned.";
    }
    if (rows.length === 0) return null;
    return `${rows.length} characters · merged from all SWAPI pages · name order from API (other sorts in-browser)`;
  }, [rows.length, query.isPending, payload]);

  return (
    <Card className="overflow-hidden">
      <CardHeader className="flex flex-col gap-4 border-b border-border/60 bg-card/50 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 font-display">
            <Users className="size-5 text-primary" aria-hidden />
            People
          </CardTitle>
          <CardDescription>{subtitle ?? "Load the full galactic census from your API."}</CardDescription>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">sortBy</span>
          {(["name", "height", "mass"] satisfies PeopleSortKey[]).map((key) => (
            <Button
              key={key}
              size="sm"
              variant={sortBy === key ? "default" : "outline"}
              onClick={() => setSortBy(key)}
              className="capitalize"
            >
              <ArrowUpDown className="size-3.5 opacity-70" aria-hidden />
              {key}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {showSkeleton ? (
          <div className="space-y-0">
            <BackendLoadProgress resource="people" progress={loadProgress} active />
            <div className="space-y-4 p-4">
              <Skeleton className="h-9 w-56" />
              <TableSkeleton rows={12} cols={6} />
            </div>
          </div>
        ) : showFatalError ? (
          <ExplorerFatalError
            title="Could not load people"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <Tabs defaultValue="table" className="w-full">
            <div className="flex flex-col gap-3 border-b border-border/40 px-4 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <TabsList className="grid h-9 w-full max-w-xs grid-cols-2">
                <TabsTrigger value="table">Table</TabsTrigger>
                <TabsTrigger value="raw">Raw JSON</TabsTrigger>
              </TabsList>
            </div>
            <TabsContent value="table" className="mt-0 focus-visible:outline-none">
              {query.isError ? (
                <QueryRefreshErrorBar
                  error={query.error}
                  variant="flush"
                  onRetry={() => void query.refetch()}
                />
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 px-4 py-2 text-xs text-muted-foreground">
                <span>
                  Response time:{" "}
                  <Badge variant="secondary" className="font-mono">
                    {elapsed != null ? `${elapsed} ms` : "—"}
                  </Badge>
                </span>
                <span className="hidden sm:inline">Tip: unknown height/mass sorts after numeric values.</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead className="sticky top-0 z-10 bg-card/95 backdrop-blur-md">
                    <tr className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">Height</th>
                      <th className="px-4 py-3 font-medium">Mass</th>
                      <th className="px-4 py-3 font-medium">Birth</th>
                      <th className="px-4 py-3 font-medium">Gender</th>
                      <th className="px-4 py-3 font-medium">Films</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((p) => (
                      <tr
                        key={p.url ?? p.name}
                        className="border-b border-border/40 transition-colors hover:bg-muted/20"
                      >
                        <td className="px-4 py-2.5 font-medium text-foreground">{p.name}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{p.height}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">{p.mass}</td>
                        <td className="px-4 py-2.5 text-muted-foreground">{p.birth_year}</td>
                        <td className="px-4 py-2.5">
                          <Badge variant="outline" className="capitalize">
                            {p.gender}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 text-muted-foreground">{p.films?.length ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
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
                {`${getApiOrigin()}/people?sortBy=name`}
                <span className="block text-muted-foreground/90">
                  Table sort ({sortBy}) is applied in the UI; the payload above is name-ordered from the API.
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>
                  Response time:{" "}
                  <Badge variant="secondary" className="font-mono">
                    {elapsed != null ? `${elapsed} ms` : "—"}
                  </Badge>
                </span>
              </div>
              <RawJsonBlock value={rowsRaw} />
            </TabsContent>
          </Tabs>
        )}
      </CardContent>
    </Card>
  );
}

function TableSkeleton({ rows, cols }: { rows: number; cols: number }) {
  return (
    <div className="space-y-0 p-4">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-2 py-2">
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className={cn("h-4 flex-1", c === 0 ? "basis-1/4" : "basis-12")} />
          ))}
        </div>
      ))}
    </div>
  );
}
