"use client";

import { useState } from "react";
import NextImage from "next/image";
import { Maximize2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContentFullscreen,
  DialogTitle,
} from "@/components/ui/dialog";

type ImageWithFullscreenProps = {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
  fullWidth?: boolean;
  showBorder?: boolean;
  width?: number;
  height?: number;
  controls?: React.ReactNode;
  children?: React.ReactNode;
};

export function ImageWithFullscreen({
  src,
  alt,
  caption,
  className,
  fullWidth = true,
  showBorder = true,
  width = 500,
  height = 350,
  controls,
  children,
}: ImageWithFullscreenProps) {
  const [isOpen, setIsOpen] = useState(false);

  const inlineImage = children ?? (
    <NextImage
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={cn(
        "w-full h-auto",
        showBorder && "border border-border"
      )}
      unoptimized={src.startsWith("http")}
    />
  );

  const hasMaxWidthOverride =
    fullWidth || (typeof className === "string" && /max-w-/.test(className));

  return (
    <>
      <figure
        className={cn(
          "group flex flex-col gap-2 mx-auto cursor-zoom-in",
          fullWidth ? "w-full" : !hasMaxWidthOverride && "max-w-lg",
          className
        )}
        onClick={() => setIsOpen(true)}
      >
        <div
          className={cn(
            "relative max-w-full mx-auto",
            fullWidth ? "w-full" : "inline-block"
          )}
        >
          {inlineImage}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(true);
            }}
            className="media-toggle absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
            aria-label="Open fullscreen"
          >
            <Maximize2 className="size-3" />
          </button>
        </div>
        {controls}
        {caption && (
          <figcaption className="text-center text-sm text-foreground-muted">
            {caption}
          </figcaption>
        )}
      </figure>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContentFullscreen
          className="cursor-default"
          onClick={(e) => e.target === e.currentTarget && setIsOpen(false)}
        >
          <DialogTitle className="sr-only">{alt}</DialogTitle>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="media-toggle absolute top-4 right-4 z-10"
            aria-label="Close fullscreen"
          >
            <X className="size-4" />
          </button>
          <div
            className="relative max-w-[90vw] max-h-[82dvh] overflow-y-auto flex flex-col items-center gap-2 cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <NextImage
              src={src}
              alt={alt}
              width={1920}
              height={1080}
              className="max-w-full max-h-[70dvh] w-auto h-auto object-contain shrink-0"
              unoptimized={src.startsWith("http")}
            />
            {controls}
            {caption && (
              <p className="text-foreground-muted text-sm text-center max-w-full">
                {caption}
              </p>
            )}
          </div>
        </DialogContentFullscreen>
      </Dialog>
    </>
  );
}
