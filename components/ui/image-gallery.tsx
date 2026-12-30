"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Stepper, useAutoPlay } from "pasito";
import { ImageWithFullscreen } from "./image-with-fullscreen";
import "pasito/styles.css";

type GalleryImage = {
  src: string;
  alt: string;
  caption?: string;
};

type ImageGalleryProps = {
  images?: GalleryImage[];
  className?: string;
  fullWidth?: boolean;
  showBorder?: boolean;
};

export function ImageGallery({ images = [], ...props }: ImageGalleryProps) {
  const [active, setActive] = useState(0);
  const { filling, fillDuration } = useAutoPlay({
    count: images.length,
    active,
    onStepChange: setActive,
    stepDuration: 4000,
    loop: true,
  });

  if (!images.length) return null;

  const controls = images.length > 1 && (
    <div className="gallery-controls" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        onClick={() => setActive((i) => (i + images.length - 1) % images.length)}
        aria-label="Previous"
      >
        <ChevronLeft className="size-4" />
      </button>
      <Stepper
        count={images.length}
        active={active}
        onStepClick={setActive}
        filling={filling}
        fillDuration={fillDuration}
        className="image-gallery-stepper"
      />
      <button
        type="button"
        onClick={() => setActive((i) => (i + 1) % images.length)}
        aria-label="Next"
      >
        <ChevronRight className="size-4" />
      </button>
    </div>
  );

  return <ImageWithFullscreen {...props} {...images[active]} controls={controls} />;
}
