"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useAppStore } from "@/lib/app-store";
import { HeroSidePanel } from "./HeroSidePanel";

const HAS_HERO_PHOTO = process.env.NEXT_PUBLIC_HAS_HERO_PHOTO !== "0";

export function HeroPhotoPanel() {
  const { t } = useAppStore();
  const [failed, setFailed] = useState(!HAS_HERO_PHOTO);

  if (failed) {
    return <HeroSidePanel />;
  }

  const alt = t["home.heroPhotoAlt"] || "A football boot resting on a soccer ball on grass";

  return (
    <div
      data-testid="hero-side-panel"
      className="relative w-full h-full min-h-[240px] lg:min-h-0 aspect-square lg:aspect-auto rounded-card border border-border bg-surface overflow-hidden"
    >
      <Image
        data-testid="hero-photo"
        src="/media/home-hero.webp"
        alt={alt}
        width={736}
        height={982}
        priority
        sizes="(max-width: 1024px) 100vw, 50vw"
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
