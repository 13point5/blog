"use client";

import { useRef, useState } from "react";
import NextImage from "next/image";
import { Maximize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContentFullscreen,
  DialogTitle,
  DialogTrigger,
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
  children?: React.ReactNode;
  controls?: React.ReactNode;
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
  children,
  controls,
}: ImageWithFullscreenProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [zoom, setZoom] = useState(false);
  const viewer = useRef<HTMLDivElement>(null);

  function toggleZoom() {
    setZoom(!zoom);
    if (!zoom) {
      requestAnimationFrame(() => {
        const box = viewer.current;
        if (!box) return;
        box.scrollTo((box.scrollWidth - box.clientWidth) / 2, (box.scrollHeight - box.clientHeight) / 2);
      });
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        if (!open) setZoom(false);
      }}
    >
      <figure className={cn("flex flex-col gap-2 mb-4 mx-auto items-center", fullWidth ? "w-full" : "max-w-lg", className)}>
        <DialogTrigger asChild>
          <button type="button" aria-label="Open fullscreen" className={cn("group relative cursor-zoom-in", fullWidth && "w-full")}>
            {children ?? (
              <NextImage
                src={src}
                alt={alt}
                width={width}
                height={height}
                sizes="(max-width: 730px) calc(100vw - 40px), 690px"
                className={cn("w-full h-auto rounded-md", showBorder && "border border-border")}
                unoptimized={src.startsWith("http")}
              />
            )}
            <span className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity p-2 rounded-md bg-black/65 text-white">
              <Maximize2 size={16} />
            </span>
          </button>
        </DialogTrigger>
        {caption && (
          <figcaption className="text-center text-sm text-foreground-muted">
            {caption}
          </figcaption>
        )}
        {controls}
      </figure>
      <DialogContentFullscreen className="image-viewer">
        <DialogTitle className="sr-only">{alt || "Image"}</DialogTitle>
        <div className="image-tools">
          <button type="button" onClick={toggleZoom} aria-label={zoom ? "Zoom out" : "Zoom in"}>
            {zoom ? <ZoomOut size={20} /> : <ZoomIn size={20} />}
          </button>
          <button type="button" onClick={() => setIsOpen(false)} aria-label="Close fullscreen">
            <X size={20} />
          </button>
        </div>
        <div
          ref={viewer}
          className="image-canvas"
          data-zoom={zoom}
          onClick={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
            else toggleZoom();
          }}
        >
          <NextImage
            src={src}
            alt={alt}
            width={width}
            height={height}
            loading="eager"
            unoptimized
          />
        </div>
        {caption && <div className="image-caption">{caption}</div>}
        {controls}
      </DialogContentFullscreen>
    </Dialog>
  );
}
