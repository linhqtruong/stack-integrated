import { Activity, Server } from "lucide-react";
import { PeopleExplorer } from "@/components/PeopleExplorer";
import { PlanetsExplorer } from "@/components/PlanetsExplorer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { getApiOrigin } from "@/api/client";

export default function App() {
  const api = getApiOrigin();

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-16 pt-10 sm:px-6 lg:px-8">
      <header className="mb-10 space-y-6">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="secondary" className="gap-1.5 font-mono text-[0.65rem] uppercase tracking-widest">
            <Server className="size-3" aria-hidden />
            Demo client
          </Badge>
          <Badge variant="outline" className="gap-1.5 text-[0.65rem] uppercase tracking-widest text-muted-foreground">
            <Activity className="size-3" aria-hidden />
            Challenge reference
          </Badge>
        </div>
        <div className="space-y-3">
          <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Galactic directory
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground">
            This UI exercises the Stack Integrated challenge API: merged <code className="rounded bg-muted/50 px-1.5 py-0.5 font-mono text-sm">/people</code> with optional <code className="rounded bg-muted/50 px-1.5 py-0.5 font-mono text-sm">sortBy</code>, and{" "}
            <code className="rounded bg-muted/50 px-1.5 py-0.5 font-mono text-sm">/planets</code> with resident names
            hydrated server-side. Use the <strong className="font-medium text-foreground">Raw JSON</strong> sub-tab under each section to inspect the exact response body.
          </p>
          <p className="text-sm text-muted-foreground/90">
            API base:{" "}
            <span className="font-mono text-primary">{api}</span>
          </p>
        </div>
      </header>

      <Tabs defaultValue="people" className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2">
          <TabsTrigger value="people">People</TabsTrigger>
          <TabsTrigger value="planets">Planets</TabsTrigger>
        </TabsList>
        <TabsContent value="people">
          <PeopleExplorer />
        </TabsContent>
        <TabsContent value="planets">
          <PlanetsExplorer />
        </TabsContent>
      </Tabs>

      <footer className="mt-12 border-t border-border/50 pt-8 text-center text-xs text-muted-foreground">
        Built for the Stack Integrated code challenge · TypeScript · Express · React
      </footer>
    </div>
  );
}
