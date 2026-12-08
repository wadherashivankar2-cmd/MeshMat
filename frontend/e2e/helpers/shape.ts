import type { Page } from "@playwright/test";

export interface ShapeAllowlistEntry {
  selector: string;
  reason: string;
}

/**
 * Elements that remain pill-shaped by design (max 6 entries, 1-line reason each).
 */
export const SHAPE_ALLOWLIST: ShapeAllowlistEntry[] = [];

export interface PillViolation {
  selector: string;
  tag: string;
  text: string;
  width: number;
  height: number;
  borderTopLeftRadius: number;
}

export interface ClippedElement {
  selector: string;
  text: string;
  scrollWidth: number;
  clientWidth: number;
}

export interface ShapeScanResult {
  scannedCount: number;
  pills: PillViolation[];
  allowlistedCount: number;
  clipped: ClippedElement[];
  ellipsisCount: number;
}

export async function scanPageShape(
  page: Page,
  options?: { rootSelector?: string }
): Promise<ShapeScanResult> {
  const allowlist = SHAPE_ALLOWLIST;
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
            if (el.matches(entry.selector)) return true;
          } catch {
            // ignore invalid selector
          }
        }
        return false;
      }

      const root = document.querySelector(rootSelector) || document.body;
      const candidates = new Set<Element>();

      // Explicit interactive controls
      root
        .querySelectorAll('button, [role="button"], [role="tab"], input, select, a')
        .forEach((el) => {
          if (el.tagName.toLowerCase() === "input" && (el as HTMLInputElement).type === "range") {
            return;
          }
          if (el.tagName.toLowerCase() === "a") {
            const cs = getComputedStyle(el);
            const hasBg = cs.backgroundColor !== "rgba(0, 0, 0, 0)" && cs.backgroundColor !== "transparent";
            const hasBorder = parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none";
            if (!hasBg && !hasBorder) return;
          }
          candidates.add(el);
        });

      // Badges, chips, and pill-like spans/divs
      root.querySelectorAll("span, div").forEach((el) => {
        const cls = typeof el.className === "string" ? el.className : "";
        const testId = el.getAttribute("data-testid") || "";
        const cs = getComputedStyle(el);
        const radius = parseFloat(cs.borderTopLeftRadius) || 0;
        const isBadgeLike =
          cls.includes("badge") ||
          cls.includes("chip") ||
          cls.includes("rounded-full") ||
          cls.includes("rounded-badge") ||
          testId.includes("badge") ||
          testId.includes("tier") ||
          testId.includes("pill") ||
          (radius >= 12 && el.tagName.toLowerCase() === "span");
        if (isBadgeLike) candidates.add(el);
      });

      const pills: PillViolation[] = [];
      const clipped: ClippedElement[] = [];
      let scannedCount = 0;
      let allowlistedCount = 0;

      candidates.forEach((el) => {
        if (isHiddenByAncestor(el)) return;
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;

        const tag = el.tagName.toLowerCase();
        const txt = (el.textContent || "").trim();
        // Skip tiny status dots & progress indicator bars (div/span with no text and height <= 10px)
        if ((tag === "div" || tag === "span") && !txt && rect.height <= 10) return;

        scannedCount++;
        const cs = getComputedStyle(el);
        const radius = parseFloat(cs.borderTopLeftRadius) || 0;
        const minDim = Math.min(rect.width, rect.height);
        const isPill = radius >= 0.45 * minDim && rect.width >= 1.3 * rect.height;

        if (isPill) {
          if (isAllowlisted(el)) {
            allowlistedCount++;
          } else {
            pills.push({
              selector: describeEl(el),
              tag: el.tagName.toLowerCase(),
              text: (el.textContent || "").trim().slice(0, 40),
              width: Math.round(rect.width),
              height: Math.round(rect.height),
              borderTopLeftRadius: Math.round(radius * 10) / 10,
            });
          }
        }

        // Check clipped labels on buttons and badges (exclude input/select and icon-only without text)
        if (
          (tag === "button" || tag === "span" || tag === "a" || el.getAttribute("role") === "tab") &&
          el.clientWidth > 0 &&
          el.scrollWidth > el.clientWidth + 1
        ) {
          if (txt.length > 0 && cs.overflowX !== "visible") {
            clipped.push({
              selector: describeEl(el),
              text: txt.slice(0, 40),
              scrollWidth: el.scrollWidth,
              clientWidth: el.clientWidth,
            });
          }
        }
      });

      // Count visible elements with text-overflow: ellipsis
      let ellipsisCount = 0;
      root.querySelectorAll("*").forEach((el) => {
        if (isHiddenByAncestor(el)) return;
        const cs = getComputedStyle(el);
        if (cs.textOverflow === "ellipsis") {
          const rect = el.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0 && (el.textContent || "").trim().length > 0) {
            ellipsisCount++;
          }
        }
      });

      return {
        scannedCount,
        pills,
        allowlistedCount,
        clipped,
        ellipsisCount,
      };
    },
    { allowlist, rootSelector }
  );
}
