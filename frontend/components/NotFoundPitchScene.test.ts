import React from "react";
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement("a", { href, ...props }, children),
}));

import NotFound from "@/app/not-found";

describe("Editorial 404 page (not-found.tsx & NotFoundPitchScene)", () => {
  it("keeps app/not-found.tsx as a Server Component and isolates client interactivity in NotFoundPitchScene", () => {
    const notFoundSrc = fs.readFileSync(
      path.resolve(process.cwd(), "app/not-found.tsx"),
      "utf8"
    );
    const sceneSrc = fs.readFileSync(
      path.resolve(process.cwd(), "components/NotFoundPitchScene.tsx"),
      "utf8"
    );

    expect(notFoundSrc).not.toMatch(/^["']use client["']/m);
    expect(sceneSrc).toMatch(/^["']use client["']/m);
  });

  it("renders Error 404, headline, Back to the pitch (/), Open squad (/squad), and Replay miss", () => {
    const html = renderToStaticMarkup(React.createElement(NotFound));

    expect(html).toContain("Error 404");
    expect(html).toContain("You&#x27;ve skied it past the stand.");
    expect(html).toContain(
      "The page you were looking for isn&#x27;t here, or it left with the match ball."
    );
    expect(html).toMatch(/<a[^>]*href="\/"[^>]*>Back to the pitch<\/a>/);
    expect(html).toMatch(/<a[^>]*href="\/squad"[^>]*>Open squad<\/a>/);
    expect(html).toMatch(/<button[^>]*>Replay miss<\/button>/);
    expect(html).toContain("0.00 xG");
    expect(html).toContain('data-testid="miss-replay-group"');
  });

  it("disables entrance, sway, trajectory, and ball animations under prefers-reduced-motion", () => {
    const globalsSrc = fs.readFileSync(
      path.resolve(process.cwd(), "app/globals.css"),
      "utf8"
    );

    expect(globalsSrc).toContain(".nf-enter");
    expect(globalsSrc).toContain(".nf-sway-flag");
    expect(globalsSrc).toContain(".nf-trajectory-mask-path");
    expect(globalsSrc).toContain(".nf-ball-settle");
    expect(globalsSrc).toContain(".nf-xg-fade");
    expect(globalsSrc).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*\.nf-trajectory-mask-path[\s\S]*stroke-dashoffset:\s*0\s*!important/
    );
  });
});
