import { useMemo } from "react";
import { cn } from "@/lib/utils";

type RawJsonBlockProps = {
  value: unknown;
  className?: string;
};

/** Pretty-printed body as returned from the API (after JSON.parse). */
export function RawJsonBlock({ value, className }: RawJsonBlockProps) {
  const formatted = useMemo(() => {
    try {
      return JSON.stringify(value ?? null, null, 2);
    } catch {
      return String(value);
    }
  }, [value]);

  return (
    <pre
      className={cn(
        "whitespace-pre-wrap break-words rounded-lg border border-border bg-background/50 p-4 font-mono text-xs leading-relaxed text-foreground shadow-inner",
        className,
      )}
      tabIndex={0}
    >
      {formatted}
    </pre>
  );
}
