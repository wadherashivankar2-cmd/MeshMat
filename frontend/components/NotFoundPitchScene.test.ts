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
import {
  NotFoundPitchScene,
  REPLAY_QUIPS,
} from "@/components/NotFoundPitchScene";

function findElements(
  node: React.ReactNode,
  predicate: (el: React.ReactElement<Record<string, unknown>>) => boolean
): React.ReactElement<Record<string, unknown>>[] {
  const matches: React.ReactElement<Record<string, unknown>>[] = [];
  const visit = (cur: React.ReactNode) => {
    if (cur === null || cur === undefined || typeof cur === "boolean") return;
    if (Array.isArray(cur)) {
      cur.forEach(visit);
      return;
    }
    if (React.isValidElement(cur)) {
      const el = cur as React.ReactElement<Record<string, unknown>>;
      if (predicate(el)) matches.push(el);
      if (typeof el.type === "function") {
        const rendered = (el.type as (p: Record<string, unknown>) => React.ReactNode)(
          el.props
        );
        visit(rendered);
      } else if (el.props && "children" in el.props) {
        visit(el.props.children as React.ReactNode);
      }
    }
  };
  visit(node);
  return matches;
}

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
    expect(html).not.toContain('data-testid="replay-miss-message"');
  });

  it("reveals and cycles motivating messages when clicking Replay miss without breaking navigation links", () => {
    const internals = (
      React as unknown as {
        __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: {
          ReactCurrentDispatcher: { current: Record<string, unknown> | null };
        };
      }
    ).__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;

    const states: unknown[] = [];
    let cursor = 0;
    const prevDispatcher = internals.ReactCurrentDispatcher.current;

    const renderWithHarness = () => {
      cursor = 0;
      internals.ReactCurrentDispatcher.current = {
        useState: (initial: unknown) => {
          const idx = cursor++;
          if (!(idx in states)) {
            states[idx] = typeof initial === "function" ? (initial as () => unknown)() : initial;
          }
          const setState = (next: unknown) => {
            states[idx] =
              typeof next === "function"
                ? (next as (prev: unknown) => unknown)(states[idx])
                : next;
          };
          return [states[idx], setState];
        },
        useId: () => ":r0:",
      };
      const pageEl = NotFound() as React.ReactElement<{
        children?: React.ReactNode;
        links?: React.ReactNode;
      }>;
      return NotFoundPitchScene(pageEl.props);
    };

    try {
      // Initial render: no quip message shown yet
      let tree = renderWithHarness();
      expect(
        findElements(tree, (el) => el.props?.["data-testid"] === "replay-miss-message")
      ).toHaveLength(0);

      // Verify / and /squad links are present
      const links = findElements(
        tree,
        (el) => el.type === "a" && typeof el.props?.href === "string"
      );
      expect(links.map((l) => l.props.href)).toEqual(["/", "/squad"]);

      // Click Replay miss 1..4 to verify exact cycling order
      const expectedSequence = [
        REPLAY_QUIPS[0],
        REPLAY_QUIPS[1],
        REPLAY_QUIPS[2],
        REPLAY_QUIPS[0],
      ];

      for (const expectedText of expectedSequence) {
        const [btn] = findElements(
          tree,
          (el) => el.props?.["data-testid"] === "replay-miss-btn"
        );
        expect(btn).toBeDefined();
        (btn.props.onClick as () => void)();

        tree = renderWithHarness();
        const [msg] = findElements(
          tree,
          (el) => el.props?.["data-testid"] === "replay-miss-message"
        );
        expect(msg).toBeDefined();
        expect(msg.props.children).toBe(expectedText);

        // Links remain intact on every state update
        const updatedLinks = findElements(
          tree,
          (el) => el.type === "a" && typeof el.props?.href === "string"
        );
        expect(updatedLinks.map((l) => l.props.href)).toEqual(["/", "/squad"]);
      }
    } finally {
      internals.ReactCurrentDispatcher.current = prevDispatcher;
    }
  });

  it("disables entrance, sway, trajectory, ball, and quip animations under prefers-reduced-motion", () => {
    const globalsSrc = fs.readFileSync(
      path.resolve(process.cwd(), "app/globals.css"),
      "utf8"
    );

    expect(globalsSrc).toContain(".nf-enter");
    expect(globalsSrc).toContain(".nf-sway-flag");
    expect(globalsSrc).toContain(".nf-trajectory-mask-path");
    expect(globalsSrc).toContain(".nf-ball-settle");
    expect(globalsSrc).toContain(".nf-xg-fade");
    expect(globalsSrc).toContain(".nf-quip-in");
    expect(globalsSrc).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*\.nf-trajectory-mask-path[\s\S]*stroke-dashoffset:\s*0\s*!important/
    );
  });
});
