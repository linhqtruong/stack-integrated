import { AlertCircle } from "lucide-react";
import { ApiRequestError } from "@/api/client";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

export function QueryRefreshErrorBar({
  error,
  onRetry,
  variant,
}: {
  error: unknown;
  onRetry: () => void;
  variant: "flush" | "rounded";
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-3 text-sm text-destructive-foreground",
        variant === "flush"
          ? "border-b border-destructive/25 bg-destructive/10 px-4 py-2"
          : "rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2",
      )}
    >
      <span>Could not refresh: {getErrorMessage(error)}</span>
      <Button size="sm" variant="outline" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

export function ExplorerFatalError({
  title,
  error,
  onRetry,
  hint,
}: {
  title: string;
  error: unknown;
  onRetry: () => void;
  hint?: string;
}) {
  const detail = error instanceof ApiRequestError ? error.body?.error?.code : null;

  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-destructive/15 text-destructive">
        <AlertCircle className="size-6" />
      </div>
      <div className="max-w-md space-y-2">
        <p className="font-display text-lg font-semibold">{title}</p>
        <p className="text-sm text-muted-foreground">{getErrorMessage(error)}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
        {detail ? <p className="font-mono text-xs text-muted-foreground/80">code: {String(detail)}</p> : null}
      </div>
      <Button onClick={onRetry}>Retry</Button>
    </div>
  );
}
