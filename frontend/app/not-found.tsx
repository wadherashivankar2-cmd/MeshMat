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
            className="inline-flex items-center justify-center rounded-lg bg-[#1D352B] px-4 py-2 text-[13px] font-medium text-[#F7F8F6] transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#254537] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D352B]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#EEF1F1]"
          >
            Back to the pitch
          </Link>
          <Link
            href="/squad"
            className="inline-flex items-center justify-center rounded-lg bg-[#E2E8EC] px-4 py-2 text-[13px] font-medium text-[#16202A] transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#DDE5E2] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16202A]/35 focus-visible:ring-offset-2 focus-visible:ring-offset-[#EEF1F1]"
          >
            Open squad
          </Link>
        </>
      }
    >
      <p className="nf-enter nf-enter-1 mb-3.5 text-[13px] font-normal tracking-[0.01em] text-[#4F5D6B]">
        Error 404
      </p>
      <h1 className="nf-enter nf-enter-2 text-[21px] sm:text-[23px] leading-[1.45] tracking-[-0.015em] font-normal text-[#4F5D6B]">
        <span className="font-semibold text-[#16202A]">
          You&apos;ve skied it past the stand.
        </span>{" "}
        The page you were looking for isn&apos;t here, or it left with the
        match ball. The groundskeeper has gone home and VAR isn&apos;t bothering
        to check; these links will walk you back to the pitch.
      </h1>
    </NotFoundPitchScene>
  );
}
