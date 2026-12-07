"use client";

import React, { useEffect, useRef, useState } from "react";
import { useAppStore } from "@/lib/app-store";
import { HeroSidePanel } from "./HeroSidePanel";

export function HeroPhotoPanel() {
  const { t } = useAppStore();
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setFailed(true);
    }
  }, []);

  if (failed) {
    return <HeroSidePanel />;
  }

  const alt = t["home.heroPhotoAlt"] || "Football boots arranged around a ball on grass";

  return (
    <div
      data-testid="hero-side-panel"
      className="relative w-full h-full min-h-[240px] lg:min-h-0 aspect-square lg:aspect-auto rounded-2xl border border-border bg-surface overflow-hidden"
    >
      <img
        ref={imgRef}
        data-testid="hero-photo"
        src="/media/home-hero.webp"
        alt={alt}
        width={736}
        height={982}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className="absolute inset-0 w-full h-full object-cover object-[50%_40%] block"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-transparent"
      />
    </div>
  );
}
