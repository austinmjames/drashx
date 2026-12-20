"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useId, useState, type ReactNode } from "react";
import { accountSecondaryButtonClass } from "./account-fields";
import styles from "./home-manual-gallery.module.css";

export type HomeGallerySlide = {
  title: string;
  caption: string;
  image: { src: string; alt: string; width: number; height: number };
};

export function HomeManualGallery({
  title,
  introduction,
  slides,
  className,
  children,
}: {
  title: string;
  introduction: string;
  slides: readonly HomeGallerySlide[];
  className?: string;
  children?: ReactNode;
}) {
  const heading = useId();
  const figure = useId();
  const [index, setIndex] = useState(0);
  const total = slides.length;
  if (total === 0) return null;
  const current = index % total;
  const slide = slides[current];

  return (
    <section aria-labelledby={heading} className={className}>
      <h2 id={heading} className="font-display text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h2>
      <p className="mt-2 max-w-prose text-pretty leading-7 text-fg-secondary-elevated">{introduction}</p>
      {children}
      <figure id={figure} className="mt-5 min-w-0 rounded-3xl bg-md-surface-container p-3 sm:p-5">
        <div className={styles.frame}>
          <Image
            src={slide.image.src}
            alt={slide.image.alt}
            fill
            sizes="(max-width: 768px) 90vw, 1050px"
            loading="lazy"
            style={{ objectFit: "contain" }}
          />
        </div>
        <figcaption className="px-1 pb-1 pt-3 sm:px-2">
          <h3 className="font-semibold">{slide.title}</h3>
          <p className="mt-1 max-w-prose text-pretty text-sm leading-6 text-fg-secondary-elevated">{slide.caption}</p>
        </figcaption>
      </figure>
      {total > 1 && (
        <div role="group" aria-label={`${title} controls`} className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button type="button" className={accountSecondaryButtonClass} aria-controls={figure}
            onClick={() => setIndex(previous => (previous + total - 1) % total)}>
            <ChevronLeft aria-hidden="true" className="size-4" /> Previous
          </button>
          <p role="status" className="text-sm tabular-nums text-fg-secondary-elevated">
            {current + 1} / {total} <span className="sr-only">: {slide.title}</span>
          </p>
          <button type="button" className={accountSecondaryButtonClass} aria-controls={figure}
            onClick={() => setIndex(previous => (previous + 1) % total)}>
            Next <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </div>
      )}
    </section>
  );
}
