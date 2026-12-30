"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, ChevronUp } from "lucide-react";

export function CodeCollapsibleWrapper({
  className,
  children,
  defaultOpen = false,
}: {
  className?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [isOpened, setIsOpened] = React.useState(defaultOpen);

  return (
    <Collapsible
      open={isOpened}
      onOpenChange={setIsOpened}
      className={cn("group/collapsible relative", className)}
    >
      <CollapsibleTrigger className="absolute top-1 right-12 z-10 flex items-center gap-1 bg-code-bg px-2 py-1.5 text-sm text-foreground-muted hover:text-[var(--link)]">
        {isOpened ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
        {isOpened ? "Collapse" : "Expand"}
      </CollapsibleTrigger>
      <CollapsibleContent
        forceMount
        className={cn(
          "relative overflow-hidden transition-all",
          !isOpened && "max-h-64"
        )}
      >
        {children}
      </CollapsibleContent>
      {!isOpened && (
        <CollapsibleTrigger className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 border-t bg-code-bg py-2 text-sm text-[var(--link)]">
          <ChevronDown className="size-3" />
          Show more
        </CollapsibleTrigger>
      )}
    </Collapsible>
  );
}
