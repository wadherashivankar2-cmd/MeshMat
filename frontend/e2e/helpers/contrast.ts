import type { Page } from "@playwright/test";

export interface AllowlistEntry {
  selector: string;
  reason: string;
}

/**
 * Elements that cannot be fixed at the CSS/token level (max 10 entries, 1-line reason each).
 */
export const CONTRAST_ALLOWLIST: AllowlistEntry[] = [];

export interface ContrastFailure {
  selector: string;
  text: string;
  color: string;
  background: string;
  ratio: number;
  threshold: number;
  fontSize: number;
  isBold: boolean;
}

export interface UnmeasuredElement {
  selector: string;
  text: string;
  reason: string;
}

export interface ContrastScanResult {
  measuredCount: number;
  failures: ContrastFailure[];
  unmeasured: UnmeasuredElement[];
  disabledCount: number;
  allowlistedCount: number;
}

export async function scanPageContrast(
  page: Page,
  options?: { rootSelector?: string }
): Promise<ContrastScanResult> {
  const allowlist = CONTRAST_ALLOWLIST;
  const rootSelector = options?.rootSelector ?? "body";

  return page.evaluate(
    ({ allowlist, rootSelector }) => {
      type RGBA = { r: number; g: number; b: number; a: number };

      function parseColor(str: string): RGBA | null {
        if (!str || str === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
        const m = str.match(
          /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?\s*\)/i
        );
        if (!m) return null;
        let a = 1;
        if (m[4] !== undefined) {
          a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
        }
        return {
          r: Math.min(255, Math.max(0, parseFloat(m[1]))),
          g: Math.min(255, Math.max(0, parseFloat(m[2]))),
          b: Math.min(255, Math.max(0, parseFloat(m[3]))),
          a: Math.min(1, Math.max(0, a)),
        };
      }

      function composite(fg: RGBA, bg: RGBA): RGBA {
        const a = fg.a + bg.a * (1 - fg.a);
        if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
        return {
          r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
          g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
          b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
          a,
        };
      }

      function relLuminance(c: RGBA): number {
        const lin = [c.r, c.g, c.b].map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
      }

      function contrastRatio(c1: RGBA, c2: RGBA): number {
        const l1 = relLuminance(c1);
        const l2 = relLuminance(c2);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }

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
            if (vals.length === 16 && vals[10] < 0) {
              return true;
            }
          }
          cur = cur.parentElement;
        }
        return false;
      }

      function isSrOnly(el: Element, cs: CSSStyleDeclaration, rect: DOMRect): boolean {
        return (
          rect.width <= 1 &&
          rect.height <= 1 &&
          cs.overflow === "hidden" &&
          cs.position === "absolute"
        );
      }

      // Collect visible canvases for overlap detection
      const visibleCanvases: DOMRect[] = [];
      for (const canvas of Array.from(document.querySelectorAll("canvas"))) {
        if (isHiddenByAncestor(canvas)) continue;
        const r = canvas.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) visibleCanvases.push(r);
      }

      function rectsOverlap(a: DOMRect, b: DOMRect): boolean {
        return (
          a.left < b.right &&
          a.right > b.left &&
          a.top < b.bottom &&
          a.bottom > b.top
        );
      }

      function getEffectiveBackground(
        el: Element,
        rect: DOMRect
      ): { bg: RGBA } | { unmeasured: string } {
        const layers: RGBA[] = [];
        let cur: Element | null = el;
        let hitOpaque = false;

        while (cur) {
          const cs = getComputedStyle(cur);
          const isRootOrBody =
            cur === document.body || cur === document.documentElement;

          if (!isRootOrBody && cs.backgroundImage && cs.backgroundImage !== "none") {
            return {
              unmeasured: `background-image on ${describeEl(cur)}`,
            };
          }

          const bg = parseColor(cs.backgroundColor);
          if (bg && bg.a > 0) {
            layers.push(bg);
            if (bg.a >= 0.999) {
              hitOpaque = true;
              break;
            }
          }
          cur = cur.parentElement;
        }

        if (!hitOpaque) {
          // Check if element overlaps a visible canvas without an opaque background above it
          for (const cr of visibleCanvases) {
            if (rectsOverlap(rect, cr)) {
              return { unmeasured: "overlaps canvas" };
            }
          }
          // Fallback to theme root base
          const theme = document.documentElement.getAttribute("data-theme");
          layers.push(
            theme === "light"
              ? { r: 248, g: 250, b: 252, a: 1 }
              : theme === "vibrant"
                ? { r: 5, g: 27, b: 20, a: 1 }
                : { r: 11, g: 13, b: 16, a: 1 }
          );
        }

        // Composite from bottom-most layer up to element
        let acc = layers[layers.length - 1];
        for (let i = layers.length - 2; i >= 0; i--) {
          acc = composite(layers[i], acc);
        }
        return { bg: acc };
      }

      const root = document.querySelector(rootSelector) || document.body;
      const allElements = Array.from(root.querySelectorAll("*"));
      const failures: ContrastFailure[] = [];
      const unmeasured: UnmeasuredElement[] = [];
      let measuredCount = 0;
      let disabledCount = 0;
      let allowlistedCount = 0;

      for (const el of allElements) {
        // Check if text-bearing (direct non-empty text node OR input/textarea value)
        let hasDirectText = false;
        let sampleText = "";
        for (const node of Array.from(el.childNodes)) {
          if (node.nodeType === Node.TEXT_NODE && node.nodeValue) {
            const trimmed = node.nodeValue.trim();
            if (trimmed.length > 0) {
              hasDirectText = true;
              sampleText += (sampleText ? " " : "") + trimmed;
            }
          }
        }
        if (
          !hasDirectText &&
          (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) &&
          el.value.trim().length > 0
        ) {
          hasDirectText = true;
          sampleText = el.value.trim();
        }
        if (!hasDirectText) continue;

        if (isHiddenByAncestor(el)) continue;

        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;

        const cs = getComputedStyle(el);
        if (isSrOnly(el, cs, rect)) continue;

        // Disabled controls
        if (
          el.matches(":disabled") ||
          el.getAttribute("aria-disabled") === "true" ||
          el.closest('[disabled], [aria-disabled="true"]')
        ) {
          disabledCount++;
          continue;
        }

        // Allowlist check
        let isAllowlisted = false;
        for (const entry of allowlist) {
          try {
            if (el.matches(entry.selector)) {
              isAllowlisted = true;
              break;
            }
          } catch {
            // ignore invalid selector
          }
        }
        if (isAllowlisted) {
          allowlistedCount++;
          continue;
        }

        // SVG <text>/<tspan> elements use SVG `fill` over SVG shapes, not CSS color/background-color
        if (el.closest("svg")) {
          unmeasured.push({
            selector: describeEl(el),
            text: sampleText.slice(0, 60),
            reason: "SVG graphic",
          });
          continue;
        }

        const bgResult = getEffectiveBackground(el, rect);
        if ("unmeasured" in bgResult) {
          unmeasured.push({
            selector: describeEl(el),
            text: sampleText.slice(0, 60),
            reason: bgResult.unmeasured,
          });
          continue;
        }

        const fgRaw = parseColor(cs.color);
        if (!fgRaw) continue;
        const fg = fgRaw.a < 0.999 ? composite(fgRaw, bgResult.bg) : fgRaw;

        const fontSize = parseFloat(cs.fontSize) || 16;
        const fw = parseInt(cs.fontWeight, 10);
        const isBold = !Number.isNaN(fw)
          ? fw >= 700
          : cs.fontWeight === "bold" || cs.fontWeight === "bolder";
        const isLarge = fontSize >= 24 || (fontSize >= 18.66 && isBold);
        const threshold = isLarge ? 3.0 : 4.5;

        const ratio = contrastRatio(fg, bgResult.bg);
        measuredCount++;

        if (ratio < threshold) {
          failures.push({
            selector: describeEl(el),
            text: sampleText.slice(0, 60),
            color: cs.color,
            background: `rgb(${Math.round(bgResult.bg.r)}, ${Math.round(bgResult.bg.g)}, ${Math.round(bgResult.bg.b)})`,
            ratio: Math.round(ratio * 100) / 100,
            threshold,
            fontSize: Math.round(fontSize * 10) / 10,
            isBold,
          });
        }
      }

      return {
        measuredCount,
        failures,
        unmeasured,
        disabledCount,
        allowlistedCount,
      };
    },
    { allowlist, rootSelector }
  );
}
