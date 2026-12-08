import type { Page } from "@playwright/test";

export interface TypeAllowlistEntry {
  selector: string;
  reason: string;
}

/**
 * Elements allowed below 12px (down to 11px, max 10 entries, 1-line reason each).
 */
export const TYPE_ALLOWLIST: TypeAllowlistEntry[] = [
  {
    selector: '[data-testid^="lane-pill-"] text, [data-testid^="secondary-lane-pill-"] text',
    reason: "SVG lane odds pill text scales with pitch viewBox (allowed down to 11px per T2).",
  },
  {
    selector: '[data-testid^="pitch-slot-"] span',
    reason: "Jersey number (#) and VC badge on 20px circular token (allowed down to 11px per R4/T2).",
  },
  {
    selector: '[data-testid="sim-pitch"] span.rounded-full, [data-testid="sim-pitch"] div.rounded-full span, [data-testid="sim-pitch"] div.hidden.sm\\:block',
    reason: "Simulate pitch 22px VC badge and opponent token number/role label (allowed at 11px per T2).",
  },
];

export interface TypeViolation {
  selector: string;
  tag: string;
  text: string;
  fontSize: number;
  minExpected: number;
}

export interface TypeScanResult {
  measuredNodes: number;
  sub12Failures: TypeViolation[];
  controlTextFailures: TypeViolation[];
  allowlistedCount: number;
  minHeadingSize: number | null;
  bodySize: number;
}

export async function scanPageType(
  page: Page,
  options?: { rootSelector?: string }
): Promise<TypeScanResult> {
  const allowlist = TYPE_ALLOWLIST;
  const rootSelector = options?.rootSelector ?? "body";

  return page.evaluate(
    ({ allowlist, rootSelector }) => {
      function describeEl(el: Element): string {
        const tag = el.tagName.toLowerCase();
        const id = el.id ? `#${el.id}` : "";
        const testId = el.getAttribute("data-testid")
          ? `[data-testid="${el.getAttribute("data-testid")}"]`
          : "";
        const cls =
          typeof el.className === "string" && el.className.trim()
            ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".")
            : "";
        return `${tag}${id}${testId}${cls}`;
      }

      function isHiddenByAncestor(el: Element): boolean {
        let cur: Element | null = el;
        while (cur) {
          if (cur.getAttribute("aria-hidden") === "true") return true;
          const cs = getComputedStyle(cur);
          if (
            cs.display === "none" ||
            cs.visibility === "hidden" ||
            parseFloat(cs.opacity) <= 0.01
          ) {
            return true;
          }
          if (cs.backfaceVisibility === "hidden" && cs.transform.startsWith("matrix3d(")) {
            const vals = cs.transform.slice(9, -1).split(",").map(Number);
            if (vals.length === 16 && vals[10] < 0) return true;
          }
          cur = cur.parentElement;
        }
        return false;
      }

      function isAllowlisted(el: Element): boolean {
        for (const entry of allowlist) {
          try {
            if (el.matches(entry.selector) || el.closest(entry.selector)) return true;
          } catch {
            // ignore invalid selector
          }
        }
        return false;
      }

      const root = document.querySelector(rootSelector) || document.body;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      const seenParents = new Set<Element>();
      const sub12Failures: TypeViolation[] = [];
      const controlTextFailures: TypeViolation[] = [];
      let measuredNodes = 0;
      let allowlistedCount = 0;
      let minHeadingSize: number | null = null;

      let node: Node | null;
      while ((node = walker.nextNode())) {
        if (!node.textContent || !node.textContent.trim()) continue;
        const parent = node.parentElement;
        if (!parent || seenParents.has(parent)) continue;
        seenParents.add(parent);

        if (isHiddenByAncestor(parent)) continue;
        const rect = parent.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;

        const cs = getComputedStyle(parent);
        let fontSize = parseFloat(cs.fontSize) || 0;
        if (parent instanceof SVGElement && "getScreenCTM" in parent) {
          const ctm = (parent as unknown as SVGGraphicsElement).getScreenCTM();
          if (ctm && ctm.a > 0 && fontSize < 6) {
            fontSize = fontSize * ctm.a;
          }
        }
        if (fontSize <= 0) continue;
        measuredNodes++;

        const tag = parent.tagName.toLowerCase();
        const text = node.textContent.trim().slice(0, 40);

        if (tag === "h1" || tag === "h2" || tag === "h3") {
          minHeadingSize = minHeadingSize === null ? fontSize : Math.min(minHeadingSize, fontSize);
        }

        if (fontSize < 12) {
          if (isAllowlisted(parent)) {
            allowlistedCount++;
          } else {
            sub12Failures.push({
              selector: describeEl(parent),
              tag,
              text,
              fontSize: Math.round(fontSize * 10) / 10,
              minExpected: 12,
            });
          }
        }
      }

      // Check buttons, inputs, selects, p, li, label, td >= 14px
      root.querySelectorAll("button, input, select, p, li, label, td").forEach((el) => {
        if (isHiddenByAncestor(el)) return;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const txt = (el.textContent || "").trim();
        const tag = el.tagName.toLowerCase();
        if (!txt && tag !== "input" && tag !== "select") return;

        const fontSize = parseFloat(getComputedStyle(el).fontSize) || 0;
        if (fontSize < 14) {
          if (!isAllowlisted(el)) {
            controlTextFailures.push({
              selector: describeEl(el),
              tag,
              text: (txt || el.getAttribute("placeholder") || "").slice(0, 40),
              fontSize: Math.round(fontSize * 10) / 10,
              minExpected: 14,
            });
          }
        }
      });

      const bodySize = parseFloat(getComputedStyle(document.body).fontSize) || 16;

      return {
        measuredNodes,
        sub12Failures,
        controlTextFailures,
        allowlistedCount,
        minHeadingSize,
        bodySize,
      };
    },
    { allowlist, rootSelector }
  );
}
