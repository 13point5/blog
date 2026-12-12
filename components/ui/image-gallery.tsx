"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ImageWithFullscreen } from "./image-with-fullscreen";

type GalleryImage = {
  src: string;
  alt: string;
  caption?: string;
  width?: number;
  height?: number;
};

type ImageGalleryProps = {
  images?: GalleryImage[];
  className?: string;
  fullWidth?: boolean;
  showBorder?: boolean;
};

export function ImageGallery({ images = [], ...props }: ImageGalleryProps) {
  const [active, setActive] = useState(0);
  const current = images[active];
  if (!current) return null;

  function step(direction: number) {
    setActive((index) => (index + direction + images.length) % images.length);
  }

  return (
    <ImageWithFullscreen
      {...props}
      {...current}
      controls={images.length > 1 && (
        <div className="gallery-controls">
          <button type="button" aria-label="Previous image" onClick={() => step(-1)}>
            <ChevronLeft size={19} />
          </button>
          <span aria-live="polite">{active + 1} / {images.length}</span>
          <button type="button" aria-label="Next image" onClick={() => step(1)}>
            <ChevronRight size={19} />
          </button>
        </div>
      )}
    />
  );
}
