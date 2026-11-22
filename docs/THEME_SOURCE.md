# MeshMat Theme & UI Specification (21st.dev Adapted)

## 1. Visual Identity & Three Required Themes (`theme.css`)
- **Product Name:** MeshMat
- **Aesthetic:** Matte obsidian card surfaces (`#0B0D10` / `#14181F`), crisp typography, metallic card sheen (`--gx`), and high-contrast gradient top-bands (`--chart-1` to `--chart-5`: emerald `#10B981`, electric blue `#3B82F6`, amber `#F59E0B`, violet `#8B5CF6`, rose `#F43F5E`).
- **Required Theme Tokens (`dark`, `light`, `vibrant`):**
  - `dark`: `--bg: #0B0D10`, `--surface: #14181F`, `--surface-2: #1E242E`, `--text: #F8FAFC`, `--text-muted: #94A3B8`, `--primary: #10B981`, `--accent: #3B82F6`, `--good: #10B981`, `--warn: #F59E0B`, `--bad: #EF4444`, `--lane-safe: #10B981`, `--lane-through: #3B82F6`, `--lane-switch: #F59E0B`, `--pitch-a: #0E3B25`, `--pitch-b: #12472E`, `--pitch-line: rgba(255,255,255,0.75)`.
  - `light`: `--bg: #F8FAFC`, `--surface: #FFFFFF`, `--surface-2: #F1F5F9`, `--text: #0F172A`, `--text-muted: #475569`, `--primary: #059669`, `--accent: #2563EB`, `--good: #059669`, `--warn: #D97706`, `--bad: #DC2626`, `--lane-safe: #059669`, `--lane-through: #2563EB`, `--lane-switch: #D97706`, `--pitch-a: #15803D`, `--pitch-b: #166534`, `--pitch-line: rgba(255,255,255,0.9)`.
  - `vibrant`: High-saturation demo & social-ready mode — `--bg: #051B14`, `--surface: #0A291F`, `--surface-2: #11382B`, `--text: #ECFDF5`, `--text-muted: #6EE7B7`, `--primary: #00E599`, `--accent: #38BDF8`, `--good: #00E599`, `--warn: #FBBF24`, `--bad: #FB7185`, `--lane-safe: #00E599`, `--lane-through: #38BDF8`, `--lane-switch: #FB923C`, `--pitch-a: #047857`, `--pitch-b: #059669`, `--pitch-line: #FFFFFF`.

## 2. Phase 6 Scope vs. Phase 7 Squad Pitch Scope
- **Phase 6 (Current Phase):** Implement `theme.css`, theme switcher (`dark` / `light` / `vibrant`), shared UI primitives (`Card`, `Badge`, `Button`, `Drawer`), the 3-button entry screen (`Start free`, `Join with code`, `Try demo`), and the landing screen with `"See the demo team's problem"`. Keep Phase 6 clean and focused on entry + landing.
- **Phase 7 (Squad Page — Tactical Formation Pitch + 3D Flip Badges):**
  - **Coastal Outer Backdrop:** Wrap the pitch container in an outer scenic frame displaying `/images/seashore.jpg` (user-supplied seashore/coastal stadium image, with a graceful CSS coastal-horizon gradient fallback when the file is absent) so the outer seashore scenery frames the edges around the pitch perimeter.
  - **Formation Layout (Default `4-4-2`):** Position the Starting XI by `(x%, y%)` coordinates on the SVG pitch matching their positions (`1 GK`, `4 DEF`, `4 MID`, `2 FWD`), with a formation selector (`4-4-2`, `4-3-3`, `3-5-2`) and a **Bench / Reserves** strip below so squads from 15 to 40 players scale cleanly without cluttering the field.
  - **Idle vs. Hover & Click 3D Flip Interaction (Adapted from 21st.dev Reference Below):**
    - *Idle:* Compact tactical pill at each `(x%, y%)` position showing Jersey #, Name, and Position badge so the pitch and formation remain unobstructed.
    - *Hover:* Subtle elevation + highlight ring.
    - *Click / Tap:* Opens/flips a 3D card (`perspective: 900px`, `transform-style: preserve-3d`, `rotateY(180deg)`, `backface-visibility: hidden`) styled after `BadgeFaces` below (gradient top band, metallic sheen, barcode/ID footer) displaying **Position, Preferred Foot, Strengths, Weaknesses, Team Role, and Struggle Count**. Clicking again or pressing `Esc` flips it closed.
  - **Mobile (`390px`) Rule:** Ensure zero horizontal overflow at `390px` width; clamp flipped card positioning inside viewport bounds.

## 3. 21st.dev Reference Styling & Flip Card Primitives
Use the visual styling and 3D flip mechanics from this 21st.dev component (adapting the card faces and metallic finish for positional pitch placement rather than a horizontal physics rail):

```tsx
// Visual & 3D Flip Tokens from 21st.dev TeamLanyardRail:
// - Perspective: 900px
// - Card shell: rounded-[0.85em] border border-border bg-card text-card-foreground [backface-visibility:hidden]
// - Top accent band:
//   background: "repeating-linear-gradient(135deg, transparent 0 0.45em, color-mix(in oklab, white 10%, transparent) 0.45em 0.56em), linear-gradient(180deg, color-mix(in oklab, currentColor 80%, white), currentColor 72%, color-mix(in oklab, currentColor 86%, black))"
// - Metallic sheen overlay:
//   background: "linear-gradient(100deg, transparent 40%, color-mix(in oklab, white 26%, transparent) 48%, color-mix(in oklab, white 8%, transparent) 52%, transparent 58%)"
// - Deterministic SVG barcode & jersey/member ID stamp on card footer
// - Keyboard & accessibility: aria-pressed={isFlipped}, Escape key closes flipped card, prefers-reduced-motion respected.