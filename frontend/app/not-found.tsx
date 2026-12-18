import React from "react";
import Link from "next/link";
import { NotFoundPitchScene } from "@/components/NotFoundPitchScene";

export default function NotFound() {
  return (
    <NotFoundPitchScene
      links={
        <>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-lg bg-[#1A1B1E] px-4 py-2 text-[13px] font-medium text-white transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#2E3136] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1B1E]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]"
          >
            Back to the pitch
          </Link>
          <Link
            href="/squad"
            className="inline-flex items-center justify-center rounded-lg bg-[#F0F0ED] px-4 py-2 text-[13px] font-medium text-[#1A1B1E] transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#E6E5E0] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1B1E]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]"
          >
            Open squad
          </Link>
        </>
      }
    >
      <p className="nf-enter nf-enter-1 mb-3.5 text-[13px] font-normal tracking-[0.01em] text-[#6E7175]">
        Error 404
      </p>
      <h1 className="nf-enter nf-enter-2 text-[21px] sm:text-[23px] leading-[1.45] tracking-[-0.015em] font-normal text-[#63676C]">
        <span className="font-semibold text-[#1A1B1E]">
          You&apos;ve skied it past the stand.
        </span>{" "}
        The page you were looking for isn&apos;t here, or it left with the
        match ball. The groundskeeper has gone home and VAR isn&apos;t bothering
        to check; these links will walk you back to the pitch.
      </h1>
    </NotFoundPitchScene>
  );
}
