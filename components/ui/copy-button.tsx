"use client";

import * as React from "react";
import { IconCheck, IconCopy } from "@tabler/icons-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function CopyButton({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const [feedback, setFeedback] = React.useState("");

  React.useEffect(() => {
    if (feedback) {
      const timer = setTimeout(() => setFeedback(""), 2500);
      return () => clearTimeout(timer);
    }
  }, [feedback]);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          data-slot="copy-button"
          size="icon"
          variant="ghost"
          className={cn(
            "absolute top-3 right-3 z-10 size-7 text-code-foreground bg-code-bg opacity-100 transition-opacity hover:bg-code-highlight hover:text-code-foreground",
            className
          )}
          onClick={async (event) => {
            const code = event.currentTarget.closest("pre")?.querySelector("code");
            try {
              await navigator.clipboard.writeText(value);
              setFeedback("Copied");
            } catch {
              if (code) window.getSelection()?.selectAllChildren(code);
              setFeedback("Copy the selected text");
            }
          }}
        >
          <span className="sr-only" aria-live="polite">{feedback || "Copy"}</span>
          {feedback === "Copied" ? (
            <IconCheck className="size-3.5" />
          ) : (
            <IconCopy className="size-3.5" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {feedback || "Copy to clipboard"}
      </TooltipContent>
    </Tooltip>
  );
}

