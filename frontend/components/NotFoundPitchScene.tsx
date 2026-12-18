"use client";

import React, { useId, useState } from "react";

interface NotFoundPitchSceneProps {
  children?: React.ReactNode;
  links?: React.ReactNode;
}

const TRAJECTORY_PATH =
  "M 765 488 C 840 210, 1000 140, 1145 198 C 1245 238, 1312 355, 1340 488";

// Deterministic net mesh columns & rows for architectural goal net
const NET_COLS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const NET_ROWS = [0.16, 0.33, 0.5, 0.67, 0.84];

// Deterministic perimeter railing posts (x, baseY, height)
const RAILING_POSTS: ReadonlyArray<readonly [number, number, number]> = [
  [85, 366, 26],
  [158, 364, 26],
  [231, 363, 25],
  [304, 361, 26],
  [377, 360, 26],
  [450, 359, 25],
  [523, 358, 26],
  [596, 358, 26],
  [669, 359, 25],
  [742, 360, 26],
  [815, 361, 26],
  [888, 363, 26],
  [961, 365, 25],
  [1032, 368, 26],
  // Access gap near dugout (1032..1084)
  [1086, 373, 26],
  [1156, 381, 26],
  [1226, 391, 26],
  [1296, 403, 26],
  [1364, 417, 25],
];

// Deterministic gravel pebbles around the car park patch & stranded ball
const GRAVEL_PEBBLES: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [1284, 476, 3.2, 1.8, -12],
  [1298, 492, 2.2, 1.4, 18],
  [1312, 468, 3.8, 2.1, 8],
  [1326, 505, 2.6, 1.5, -24],
  [1339, 483, 1.8, 1.2, 0],
  [1352, 514, 3.4, 1.9, 14],
  [1366, 474, 2.3, 1.4, -8],
  [1378, 497, 3.9, 2.1, 22],
  [1392, 518, 2.5, 1.6, -15],
  [1404, 482, 2.1, 1.3, 5],
  [1414, 522, 3.6, 2.0, 11],
  [1432, 515, 2.4, 1.5, -20],
  [1448, 494, 3.1, 1.8, 16],
  [1462, 508, 2.0, 1.3, -5],
  [1478, 486, 3.7, 2.0, 9],
  [1492, 519, 2.6, 1.6, -18],
  [1506, 496, 2.9, 1.7, 24],
  [1520, 507, 2.2, 1.3, -9],
  [1345, 530, 2.8, 1.6, 12],
  [1385, 536, 3.5, 1.9, -14],
  [1426, 538, 2.3, 1.4, 7],
  [1468, 531, 3.0, 1.7, -11],
  [1502, 536, 2.4, 1.4, 19],
];

const GRAVEL_DOTS: ReadonlyArray<readonly [number, number]> = [
  [1290, 484],
  [1305, 498],
  [1318, 477],
  [1331, 490],
  [1348, 498],
  [1361, 487],
  [1370, 509],
  [1384, 486],
  [1397, 504],
  [1409, 495],
  [1420, 513],
  [1439, 504],
  [1453, 521],
  [1469, 497],
  [1485, 505],
  [1498, 489],
  [1514, 518],
  [1362, 528],
  [1402, 531],
  [1444, 529],
  [1482, 524],
  [1528, 501],
];

// Grass bank fine ink hatching strokes
const BANK_HATCHES: ReadonlyArray<readonly [number, number, number, number]> = [
  [975, 412, 982, 424],
  [986, 414, 992, 427],
  [1002, 417, 1008, 429],
  [1018, 420, 1024, 432],
  [1035, 424, 1041, 437],
  [1066, 429, 1071, 442],
  [1082, 432, 1088, 445],
  [1104, 436, 1110, 450],
  [1124, 439, 1129, 452],
  [1148, 443, 1154, 456],
  [1172, 446, 1178, 459],
  [1198, 449, 1204, 461],
  [1226, 452, 1232, 465],
  [1252, 455, 1258, 467],
  [1276, 458, 1281, 470],
  [1112, 518, 1119, 534],
  [1128, 524, 1134, 538],
  [1144, 532, 1150, 546],
  [1164, 542, 1170, 557],
  [1184, 550, 1190, 563],
];

function GrassTuft({
  x,
  y,
  scale = 1,
  swayClass,
}: {
  x: number;
  y: number;
  scale?: number;
  swayClass: "nf-sway-tuft-a" | "nf-sway-tuft-b" | "nf-sway-tuft-c";
}) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      <g className={swayClass} style={{ transformOrigin: "0px 0px" }}>
        <path
          d="M -2 0 Q -6 -10 -10 -17 M 0 0 Q -2 -13 0 -22 M 1 0 Q 4 -11 8 -18 M 3 0 Q 8 -8 12 -13"
          fill="none"
          stroke="#2E3136"
          strokeWidth="0.85"
          strokeLinecap="round"
          opacity="0.72"
        />
        <path
          d="M -1 0 Q -3 -8 -5 -13 M 2 0 Q 5 -7 7 -11"
          fill="none"
          stroke="#8B9A7E"
          strokeWidth="1.05"
          strokeLinecap="round"
          opacity="0.55"
        />
      </g>
    </g>
  );
}

export function NotFoundPitchScene({ children, links }: NotFoundPitchSceneProps) {
  const [replayKey, setReplayKey] = useState(0);
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const maskId = `nf-arc-mask-${rawUid}-${replayKey}`;
  const skyGradId = `nf-sky-${rawUid}`;
  const turfLightId = `nf-turf-light-${rawUid}`;
  const turfDeepId = `nf-turf-deep-${rawUid}`;
  const gravelGradId = `nf-gravel-${rawUid}`;

  const handleReplayMiss = () => {
    setReplayKey((prev) => prev + 1);
  };

  return (
    <div
      data-testid="not-found-editorial-page"
      className="fixed inset-0 z-[45] overflow-y-auto overflow-x-hidden bg-[#FAF9F6] text-[#1A1B1E]"
    >
      <div className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-hidden bg-[#FAF9F6]">
        {/* Top-Left Editorial Block */}
        <header className="relative z-10 w-full px-6 pt-12 pb-6 sm:px-12 sm:pt-16 md:px-20 md:pt-20 lg:px-28 lg:pt-24">
          <div className="max-w-[620px]">
            {children ?? (
              <>
                <p className="nf-enter nf-enter-1 mb-3.5 text-[13px] font-normal tracking-[0.01em] text-[#6E7175]">
                  Error 404
                </p>
                <h1 className="nf-enter nf-enter-2 text-[21px] sm:text-[23px] leading-[1.45] tracking-[-0.015em] font-normal text-[#63676C]">
                  <span className="font-semibold text-[#1A1B1E]">
                    You&apos;ve skied it past the stand.
                  </span>{" "}
                  The page you were looking for isn&apos;t here, or it left with the
                  match ball. The groundskeeper has gone home and VAR isn&apos;t
                  bothering to check; these links will walk you back to the pitch.
                </h1>
              </>
            )}

            <div className="nf-enter nf-enter-3 mt-7 flex flex-wrap items-center gap-2.5">
              {links}
              <button
                type="button"
                onClick={handleReplayMiss}
                data-testid="replay-miss-btn"
                className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-[#F0F0ED] px-4 py-2 text-[13px] font-medium text-[#1A1B1E] transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#E6E5E0] active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1B1E]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6]"
              >
                Replay miss
              </button>
            </div>
          </div>
        </header>

        {/* Bottom Full-Width Architectural Ink & Wash Illustration */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative mt-auto h-[46vh] min-h-[300px] max-h-[640px] w-full select-none overflow-hidden sm:h-[52vh] md:h-[55vh]"
        >
          <svg
            viewBox="0 0 1600 620"
            preserveAspectRatio="xMaxYMax slice"
            className="h-full w-full"
            role="img"
            aria-label="Pen and watercolor illustration of an empty football pitch corner with a shanked shot resting in the rough gravel"
          >
            <defs>
              <linearGradient id={skyGradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FAF9F6" stopOpacity="0" />
                <stop offset="32%" stopColor="#E6ECEE" stopOpacity="0.62" />
                <stop offset="72%" stopColor="#E6ECEE" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#FAF9F6" stopOpacity="0" />
              </linearGradient>

              <linearGradient id={turfLightId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#C4CEB8" stopOpacity="0.06" />
                <stop offset="22%" stopColor="#C4CEB8" stopOpacity="0.54" />
                <stop offset="78%" stopColor="#C4CEB8" stopOpacity="0.46" />
                <stop offset="100%" stopColor="#C4CEB8" stopOpacity="0.08" />
              </linearGradient>

              <linearGradient id={turfDeepId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#8B9A7E" stopOpacity="0.44" />
                <stop offset="68%" stopColor="#8B9A7E" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#FAF9F6" stopOpacity="0" />
              </linearGradient>

              <linearGradient id={gravelGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#D7D3C9" stopOpacity="0.68" />
                <stop offset="72%" stopColor="#D7D3C9" stopOpacity="0.44" />
                <stop offset="100%" stopColor="#FAF9F6" stopOpacity="0" />
              </linearGradient>

              <mask id={maskId}>
                <rect x="0" y="0" width="1600" height="620" fill="black" />
                <path
                  d={TRAJECTORY_PATH}
                  fill="none"
                  stroke="white"
                  strokeWidth="14"
                  strokeLinecap="round"
                  pathLength={1}
                  className="nf-trajectory-mask-path"
                />
              </mask>
            </defs>

            {/* Layer 1: Airy Sky Wash & Drifting Clouds */}
            <rect x="0" y="25" width="1600" height="340" fill={`url(#${skyGradId})`} />

            <g className="nf-cloud-drift-1" style={{ transformOrigin: "320px 140px" }}>
              <path
                d="M 160 155 Q 220 124 295 138 Q 360 112 435 136 Q 495 132 535 154 Q 445 170 320 166 Q 225 168 160 155 Z"
                fill="#E6ECEE"
                opacity="0.62"
              />
              <path
                d="M 218 134 Q 268 118 324 128 M 368 124 Q 422 118 468 136"
                fill="none"
                stroke="#7C8085"
                strokeWidth="0.6"
                strokeLinecap="round"
                opacity="0.28"
              />
            </g>

            <g className="nf-cloud-drift-2" style={{ transformOrigin: "1080px 115px" }}>
              <path
                d="M 885 128 Q 950 94 1030 108 Q 1105 82 1192 106 Q 1265 98 1322 126 Q 1210 144 1085 139 Q 960 142 885 128 Z"
                fill="#E6ECEE"
                opacity="0.54"
              />
              <path
                d="M 940 108 Q 1005 92 1072 102 M 1126 96 Q 1190 92 1244 110"
                fill="none"
                stroke="#7C8085"
                strokeWidth="0.55"
                strokeLinecap="round"
                opacity="0.24"
              />
            </g>

            {/* Distant Hedgerow & Tree Silhouette */}
            <path
              d="M 35 354 Q 95 330 165 344 Q 240 338 330 342 Q 410 318 485 336 Q 565 316 648 338 Q 730 326 815 342 Q 910 324 995 344 Q 1085 330 1180 348 Q 1275 335 1365 358 Q 1465 348 1565 376 L 1565 395 L 35 380 Z"
              fill="#C4CEB8"
              opacity="0.34"
            />
            <path
              d="M 62 347 Q 108 326 154 342 M 348 338 Q 395 316 442 332 M 508 331 Q 558 312 612 332 M 665 334 Q 716 322 764 338 M 856 338 Q 912 322 964 340 M 1265 344 Q 1318 332 1372 352"
              fill="none"
              stroke="#2E3136"
              strokeWidth="0.7"
              strokeLinecap="round"
              opacity="0.34"
            />

            {/* Layer 2: Distant Brick Turnstile Hut (left midground) */}
            <g>
              {/* Soft ground shadow */}
              <path
                d="M 188 354 L 318 354 L 328 360 L 182 360 Z"
                fill="#8B9A7E"
                opacity="0.28"
              />
              {/* Brick body */}
              <path
                d="M 196 354 L 196 292 L 252 266 L 308 292 L 308 354 Z"
                fill="#9E6E5E"
                opacity="0.36"
              />
              <path
                d="M 196 354 L 196 292 L 252 266 L 308 292 L 308 354 Z"
                fill="none"
                stroke="#2E3136"
                strokeWidth="0.95"
                strokeLinejoin="round"
              />
              {/* Stone plinth */}
              <rect
                x="196"
                y="343"
                width="112"
                height="11"
                fill="#D7D3C9"
                opacity="0.65"
              />
              <line
                x1="196"
                y1="343"
                x2="308"
                y2="343"
                stroke="#2E3136"
                strokeWidth="0.65"
                opacity="0.6"
              />
              {/* Pitched corrugated roof */}
              <path
                d="M 186 295 L 252 260 L 318 295 L 312 299 L 252 267 L 192 299 Z"
                fill="#D7D3C9"
                stroke="#2E3136"
                strokeWidth="0.95"
                strokeLinejoin="round"
              />
              {/* Roof vent pipe */}
              <path
                d="M 276 273 L 276 256 L 283 256 L 283 277"
                fill="#D7D3C9"
                stroke="#2E3136"
                strokeWidth="0.8"
              />
              {/* Shuttered ticket hatch */}
              <rect
                x="212"
                y="305"
                width="34"
                height="24"
                fill="#F6F5F1"
                stroke="#2E3136"
                strokeWidth="0.85"
              />
              <path
                d="M 218 305 L 218 329 M 225 305 L 225 329 M 232 305 L 232 329 M 239 305 L 239 329 M 209 329 L 249 329"
                stroke="#2E3136"
                strokeWidth="0.65"
                opacity="0.72"
              />
              {/* Timber turnstile door */}
              <rect
                x="262"
                y="303"
                width="27"
                height="51"
                fill="#D7D3C9"
                opacity="0.8"
                stroke="#2E3136"
                strokeWidth="0.85"
              />
              <line
                x1="275.5"
                y1="303"
                x2="275.5"
                y2="354"
                stroke="#2E3136"
                strokeWidth="0.55"
                opacity="0.5"
              />
              {/* Drainpipe & brick course pen ticks */}
              <line
                x1="303"
                y1="296"
                x2="303"
                y2="354"
                stroke="#2E3136"
                strokeWidth="0.75"
                opacity="0.7"
              />
              <path
                d="M 204 298 H 214 M 228 295 H 240 M 266 291 H 279 M 203 318 H 209 M 251 312 H 259 M 292 316 H 300 M 204 335 H 218 M 248 336 H 258 M 292 334 H 300"
                stroke="#2E3136"
                strokeWidth="0.6"
                strokeLinecap="round"
                opacity="0.48"
              />
            </g>

            {/* Distant Steel Lattice Floodlight Pylon */}
            <g>
              {/* Concrete base */}
              <rect
                x="420"
                y="347"
                width="34"
                height="9"
                fill="#D7D3C9"
                stroke="#2E3136"
                strokeWidth="0.85"
              />
              {/* Tapered outer lattice legs */}
              <path
                d="M 425 347 L 434 166 M 449 347 L 440 166"
                fill="none"
                stroke="#2E3136"
                strokeWidth="1.05"
                strokeLinecap="round"
              />
              {/* Cross-bracing X lattice */}
              <path
                d="M 426 326 L 448 326 M 427 302 L 447 302 M 428 278 L 446 278 M 429 254 L 445 254 M 431 230 L 443 230 M 432 206 L 442 206 M 433 184 L 441 184
                   M 425 347 L 448 326 M 449 347 L 426 326
                   M 426 326 L 447 302 M 448 326 L 427 302
                   M 427 302 L 446 278 M 447 302 L 428 278
                   M 428 278 L 445 254 M 446 278 L 429 254
                   M 429 254 L 443 230 M 445 254 L 431 230
                   M 431 230 L 442 206 M 443 230 L 432 206
                   M 432 206 L 441 184 M 442 206 L 433 184"
                fill="none"
                stroke="#2E3136"
                strokeWidth="0.65"
                opacity="0.7"
              />
              {/* Head frame + 2x3 unlit floodlamps */}
              <path
                d="M 420 166 L 454 166 M 423 166 L 423 142 L 451 142 L 451 166"
                fill="none"
                stroke="#2E3136"
                strokeWidth="0.9"
              />
              <rect
                x="425"
                y="145"
                width="7"
                height="6"
                fill="#F6F5F1"
                stroke="#2E3136"
                strokeWidth="0.75"
              />
              <rect
                x="434"
                y="145"
                width="7"
                height="6"
                fill="#F6F5F1"
                stroke="#2E3136"
                strokeWidth="0.75"
              />
              <rect
                x="443"
                y="145"
                width="7"
                height="6"
                fill="#F6F5F1"
                stroke="#2E3136"
                strokeWidth="0.75"
              />
              <rect
                x="425"
                y="154"
                width="7"
                height="6"
                fill="#D7D3C9"
                stroke="#2E3136"
                strokeWidth="0.75"
              />
              <rect
                x="434"
                y="154"
                width="7"
                height="6"
                fill="#D7D3C9"
                stroke="#2E3136"
                strokeWidth="0.75"
              />
              <rect
                x="443"
                y="154"
                width="7"
                height="6"
                fill="#D7D3C9"
                stroke="#2E3136"
                strokeWidth="0.75"
              />
              <line
                x1="437"
                y1="142"
                x2="437"
                y2="133"
                stroke="#9E6E5E"
                strokeWidth="0.8"
                opacity="0.75"
              />
            </g>

            {/* Layer 3: Turf Watercolor Wash & Mowed Bands */}
            <path
              d="M 20 388 L 1052 402 L 1165 616 L 20 616 Z"
              fill={`url(#${turfLightId})`}
            />
            {/* Alternating mowed pitch bands */}
            <path
              d="M 220 404 L 380 401 L 265 614 L 75 614 Z"
              fill="#8B9A7E"
              opacity="0.14"
            />
            <path
              d="M 525 399 L 685 397 L 640 614 L 460 614 Z"
              fill="#8B9A7E"
              opacity="0.16"
            />
            <path
              d="M 815 395 L 965 398 L 1015 614 L 845 614 Z"
              fill="#8B9A7E"
              opacity="0.16"
            />

            {/* Rough grass bank beyond the goal line & touchline */}
            <path
              d="M 60 364 Q 560 356 1052 396 L 1365 426 Q 1290 480 1248 614 L 1160 614 L 1052 402 L 60 388 Z"
              fill={`url(#${turfDeepId})`}
            />

            {/* Gravel car park / rough verge on right */}
            <path
              d="M 1220 448 Q 1345 438 1485 452 Q 1565 466 1580 540 Q 1520 594 1320 590 Q 1218 574 1192 505 Q 1198 468 1220 448 Z"
              fill={`url(#${gravelGradId})`}
            />

            {/* Chalk Pitch Lines */}
            <g>
              {/* Goal line extending to corner flag */}
              <path
                d="M 80 404 L 792 394 L 978 396 L 1052 402"
                fill="none"
                stroke="#F6F5F1"
                strokeWidth="3.2"
                strokeLinecap="round"
                opacity="0.92"
              />
              <path
                d="M 80 404 L 792 394 L 978 396 L 1052 402"
                fill="none"
                stroke="#7C8085"
                strokeWidth="0.65"
                strokeDasharray="12 6 24 8"
                opacity="0.45"
              />
              {/* Right touchline receding forward */}
              <path
                d="M 1052 402 L 1162 612"
                fill="none"
                stroke="#F6F5F1"
                strokeWidth="3.4"
                strokeLinecap="round"
                opacity="0.9"
              />
              <path
                d="M 1052 402 L 1162 612"
                fill="none"
                stroke="#7C8085"
                strokeWidth="0.65"
                strokeDasharray="16 8"
                opacity="0.42"
              />
              {/* Corner quadrant arc */}
              <path
                d="M 1030 400 Q 1044 414 1061 416"
                fill="none"
                stroke="#F6F5F1"
                strokeWidth="2.4"
                strokeLinecap="round"
                opacity="0.9"
              />
              {/* Penalty area outline */}
              <path
                d="M 555 397 L 482 544 L 1068 548 L 1018 399"
                fill="none"
                stroke="#F6F5F1"
                strokeWidth="2.6"
                strokeLinejoin="round"
                opacity="0.82"
              />
              <path
                d="M 555 397 L 482 544 L 1068 548 L 1018 399"
                fill="none"
                stroke="#7C8085"
                strokeWidth="0.55"
                strokeDasharray="18 9"
                opacity="0.35"
              />
              {/* Six-yard box */}
              <path
                d="M 718 395 L 692 444 L 1004 446 L 992 397"
                fill="none"
                stroke="#F6F5F1"
                strokeWidth="2.2"
                strokeLinejoin="round"
                opacity="0.78"
              />
              {/* Penalty arc */}
              <path
                d="M 672 545 Q 778 594 888 547"
                fill="none"
                stroke="#F6F5F1"
                strokeWidth="2.4"
                opacity="0.78"
              />
              {/* Penalty spot */}
              <ellipse
                cx="765"
                cy="488"
                rx="6.5"
                ry="2.6"
                fill="#F6F5F1"
                stroke="#7C8085"
                strokeWidth="0.55"
                opacity="0.9"
              />
            </g>

            {/* Layer 4: Weathered Wooden Perimeter Railing */}
            <g>
              {/* Continuous weathered rails behind goal */}
              <path
                d="M 68 370 Q 560 358 1032 372"
                fill="none"
                stroke="#C5B9A5"
                strokeWidth="3.4"
                opacity="0.65"
              />
              <path
                d="M 68 369 Q 560 357 1032 371 M 68 380 Q 560 368 1032 382"
                fill="none"
                stroke="#2E3136"
                strokeWidth="0.85"
                opacity="0.76"
              />
              {/* Continuation beyond dugout gap */}
              <path
                d="M 1086 377 L 1364 421"
                fill="none"
                stroke="#C5B9A5"
                strokeWidth="3.2"
                opacity="0.6"
              />
              <path
                d="M 1086 376 L 1364 420 M 1086 387 L 1364 431"
                fill="none"
                stroke="#2E3136"
                strokeWidth="0.85"
                opacity="0.74"
              />

              {/* Wooden posts */}
              {RAILING_POSTS.map(([px, py, ph], idx) => (
                <g key={idx}>
                  <rect
                    x={px - 2.2}
                    y={py}
                    width="4.4"
                    height={ph}
                    fill="#D7D3C9"
                    stroke="#2E3136"
                    strokeWidth="0.8"
                  />
                  <line
                    x1={px}
                    y1={py + 4}
                    x2={px}
                    y2={py + ph - 3}
                    stroke="#5A5E63"
                    strokeWidth="0.45"
                    opacity="0.5"
                  />
                </g>
              ))}
            </g>

            {/* Layer 5: Slightly Drooping White Goal Frame & Mesh Net */}
            <g>
              {/* Soft ground net shadow */}
              <path
                d="M 754 376 L 942 378 L 978 396 L 792 394 Z"
                fill="#8B9A7E"
                opacity="0.22"
              />

              {/* Back & side net translucent chalk wash */}
              <path
                d="M 754 266 Q 848 276 942 268 L 942 378 L 754 376 Z"
                fill="#F6F5F1"
                opacity="0.34"
              />
              <path
                d="M 792 272 Q 773 272 754 266 L 754 376 L 792 394 Z"
                fill="#E6ECEE"
                opacity="0.36"
              />
              <path
                d="M 978 274 Q 960 274 942 268 L 942 378 L 978 396 Z"
                fill="#E6ECEE"
                opacity="0.36"
              />

              {/* Net grid mesh (back panel) */}
              {NET_COLS.map((t, i) => {
                const topX = 754 + t * (942 - 754);
                const sag = Math.sin(t * Math.PI) * 6.5;
                const topY = 266 + t * 2 + sag;
                const botX = 754 + t * (942 - 754);
                const botY = 376 + t * 2;
                return (
                  <line
                    key={`vc-${i}`}
                    x1={topX}
                    y1={topY}
                    x2={botX}
                    y2={botY}
                    stroke="#5A5E63"
                    strokeWidth="0.55"
                    opacity="0.52"
                  />
                );
              })}
              {NET_ROWS.map((r, i) => {
                const yLeft = 266 + r * (376 - 266);
                const yRight = 268 + r * (378 - 268);
                const sag = (1 - r) * 5.5;
                return (
                  <path
                    key={`hr-${i}`}
                    d={`M 754 ${yLeft} Q 848 ${(yLeft + yRight) / 2 + sag} 942 ${yRight}`}
                    fill="none"
                    stroke="#5A5E63"
                    strokeWidth="0.55"
                    opacity="0.5"
                  />
                );
              })}

              {/* Roof net mesh & left/right side mesh */}
              {[0.25, 0.5, 0.75].map((r, i) => {
                const lx = 792 + r * (754 - 792);
                const ly = 272 + r * (266 - 272) + Math.sin(r * Math.PI) * 3;
                const rx = 978 + r * (942 - 978);
                const ry = 274 + r * (268 - 274) + Math.sin(r * Math.PI) * 3;
                return (
                  <path
                    key={`roof-${i}`}
                    d={`M ${lx} ${ly} Q ${(lx + rx) / 2} ${(ly + ry) / 2 + 5} ${rx} ${ry}`}
                    fill="none"
                    stroke="#5A5E63"
                    strokeWidth="0.55"
                    opacity="0.48"
                  />
                );
              })}
              {[0.25, 0.5, 0.75].map((r, i) => (
                <React.Fragment key={`side-${i}`}>
                  <line
                    x1={792 + r * (754 - 792)}
                    y1={272 + r * (266 - 272)}
                    x2={792 + r * (754 - 792)}
                    y2={394 + r * (376 - 394)}
                    stroke="#5A5E63"
                    strokeWidth="0.55"
                    opacity="0.46"
                  />
                  <line
                    x1={978 + r * (942 - 978)}
                    y1={274 + r * (268 - 274)}
                    x2={978 + r * (942 - 978)}
                    y2={396 + r * (378 - 396)}
                    stroke="#5A5E63"
                    strokeWidth="0.55"
                    opacity="0.46"
                  />
                </React.Fragment>
              ))}

              {/* Back net frame & loose bottom skirt */}
              <path
                d="M 754 376 L 754 266 Q 848 276 942 268 L 942 378"
                fill="none"
                stroke="#2E3136"
                strokeWidth="0.8"
                opacity="0.72"
              />
              <path
                d="M 754 376 Q 798 380 848 377 Q 896 381 942 378 L 978 396 M 754 376 L 792 394"
                fill="none"
                stroke="#2E3136"
                strokeWidth="0.8"
                opacity="0.65"
              />

              {/* Front chalk-white goalposts & slightly sagging crossbar */}
              <path
                d="M 792 394 L 792 272 Q 885 275.5 978 274 L 978 396"
                fill="none"
                stroke="#F6F5F1"
                strokeWidth="4.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 790 394 L 790 270 Q 885 273.5 980 272 L 980 396 M 794 394 L 794 274 Q 885 277.5 976 276 L 976 396"
                fill="none"
                stroke="#2E3136"
                strokeWidth="0.95"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Side support stays */}
              <path
                d="M 792 273 L 754 266 M 978 275 L 942 268"
                fill="none"
                stroke="#2E3136"
                strokeWidth="0.8"
                opacity="0.75"
              />
            </g>

            {/* Layer 6: Timber / Steel Dugout Shelter (beyond right touchline) */}
            <g>
              {/* Concrete slab pad */}
              <path
                d="M 1094 426 L 1286 436 L 1304 424 L 1112 414 Z"
                fill="#D7D3C9"
                stroke="#2E3136"
                strokeWidth="0.85"
                strokeLinejoin="round"
              />
              <path
                d="M 1168 422 L 1182 429 L 1190 431"
                fill="none"
                stroke="#5A5E63"
                strokeWidth="0.55"
                opacity="0.6"
              />

              {/* Back & side timber boarding */}
              <path
                d="M 1114 415 L 1114 316 L 1290 326 L 1290 424 Z"
                fill="#C5B9A5"
                opacity="0.46"
                stroke="#2E3136"
                strokeWidth="0.95"
                strokeLinejoin="round"
              />
              {/* Timber plank horizontal lines */}
              {[334, 351, 368, 385, 401].map((py, idx) => (
                <line
                  key={`plank-${idx}`}
                  x1="1114"
                  y1={py}
                  x2="1290"
                  y2={py + 9.5}
                  stroke="#2E3136"
                  strokeWidth="0.6"
                  opacity="0.48"
                />
              ))}

              {/* Side steel uprights & return panels */}
              <path
                d="M 1114 316 L 1096 328 L 1096 426 L 1114 415"
                fill="#D7D3C9"
                opacity="0.52"
                stroke="#2E3136"
                strokeWidth="0.9"
                strokeLinejoin="round"
              />
              <path
                d="M 1290 326 L 1272 338 L 1272 435 L 1290 424"
                fill="#D7D3C9"
                opacity="0.38"
                stroke="#2E3136"
                strokeWidth="0.9"
                strokeLinejoin="round"
              />

              {/* Dugout bench slats & legs */}
              <path
                d="M 1116 392 L 1272 400 L 1265 408 L 1108 400 Z"
                fill="#C5B9A5"
                stroke="#2E3136"
                strokeWidth="0.85"
                strokeLinejoin="round"
              />
              <line
                x1="1112"
                y1="396"
                x2="1268"
                y2="404"
                stroke="#2E3136"
                strokeWidth="0.55"
                opacity="0.55"
              />
              <path
                d="M 1126 401 L 1126 421 M 1188 404 L 1188 424 M 1252 407 L 1252 428"
                stroke="#2E3136"
                strokeWidth="1.05"
                strokeLinecap="round"
              />

              {/* Forgotten water bottle & clipboard on the empty bench */}
              <path
                d="M 1158 393 L 1158 383 L 1161 380 L 1163 383 L 1163 393 Z"
                fill="#E6ECEE"
                stroke="#2E3136"
                strokeWidth="0.7"
              />
              <path
                d="M 1216 397 L 1230 397 L 1232 401 L 1214 401 Z"
                fill="#F6F5F1"
                stroke="#2E3136"
                strokeWidth="0.65"
              />

              {/* Corrugated steel roof with overhang & rust edge wash */}
              <path
                d="M 1090 304 L 1284 314 L 1300 328 L 1108 318 Z"
                fill="#D7D3C9"
                stroke="#2E3136"
                strokeWidth="1.0"
                strokeLinejoin="round"
              />
              <path
                d="M 1090 304 L 1284 314 L 1286 318 L 1092 308 Z"
                fill="#9E6E5E"
                opacity="0.34"
              />
              {/* Corrugated ribs */}
              {Array.from({ length: 13 }).map((_, idx) => {
                const t = (idx + 0.5) / 13;
                const x1 = 1096 + t * 184;
                const y1 = 305 + t * 9.5;
                return (
                  <line
                    key={`rib-${idx}`}
                    x1={x1}
                    y1={y1}
                    x2={x1 + 14}
                    y2={y1 + 12.5}
                    stroke="#2E3136"
                    strokeWidth="0.65"
                    opacity="0.52"
                  />
                );
              })}
              {/* Front support posts */}
              <line
                x1="1096"
                y1="306"
                x2="1096"
                y2="426"
                stroke="#2E3136"
                strokeWidth="1.15"
              />
              <line
                x1="1272"
                y1="316"
                x2="1272"
                y2="435"
                stroke="#2E3136"
                strokeWidth="1.15"
              />
            </g>

            {/* Layer 7: Crooked Corner Flag (gentle wind sway) */}
            <g transform="translate(1052, 402)">
              <g className="nf-sway-flag" style={{ transformOrigin: "0px 0px" }}>
                <g transform="rotate(7)">
                  {/* Pole */}
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="-58"
                    stroke="#2E3136"
                    strokeWidth="1.15"
                    strokeLinecap="round"
                  />
                  {/* Finial */}
                  <circle
                    cx="0"
                    cy="-59"
                    r="1.8"
                    fill="#9E6E5E"
                    stroke="#2E3136"
                    strokeWidth="0.7"
                  />
                  {/* Fluttering pennant */}
                  <path
                    d="M 0 -57 Q 13 -54 25 -50 Q 14 -44 0 -41 Z"
                    fill="#F6F5F1"
                    stroke="#2E3136"
                    strokeWidth="0.85"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 1 -53 Q 11 -51 20 -49.5"
                    fill="none"
                    stroke="#9E6E5E"
                    strokeWidth="1.4"
                    opacity="0.72"
                  />
                </g>
              </g>
            </g>

            {/* Layer 8: Grass Bank Ink Hatching, Tall Grass Tufts & Gravel Details */}
            <g>
              {/* Fine ink hatching strokes along verge */}
              {BANK_HATCHES.map(([x1, y1, x2, y2], idx) => (
                <line
                  key={`hatch-${idx}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#2E3136"
                  strokeWidth="0.65"
                  strokeLinecap="round"
                  opacity="0.42"
                />
              ))}

              {/* Weathered timber car-park tyre stop in weeds */}
              <path
                d="M 1316 458 L 1476 467 L 1474 474 L 1314 465 Z"
                fill="#C5B9A5"
                stroke="#2E3136"
                strokeWidth="0.85"
                strokeLinejoin="round"
              />
              <line
                x1="1332"
                y1="461"
                x2="1456"
                y2="468"
                stroke="#5A5E63"
                strokeWidth="0.5"
                opacity="0.5"
              />

              {/* Pebble stippling on gravel car park */}
              {GRAVEL_PEBBLES.map(([cx, cy, rx, ry, rot], idx) => (
                <ellipse
                  key={`peb-${idx}`}
                  cx={cx}
                  cy={cy}
                  rx={rx}
                  ry={ry}
                  transform={`rotate(${rot} ${cx} ${cy})`}
                  fill="#F6F5F1"
                  fillOpacity="0.55"
                  stroke="#2E3136"
                  strokeWidth="0.6"
                  opacity="0.52"
                />
              ))}
              {GRAVEL_DOTS.map(([cx, cy], idx) => (
                <circle
                  key={`dot-${idx}`}
                  cx={cx}
                  cy={cy}
                  r="0.85"
                  fill="#2E3136"
                  opacity="0.45"
                />
              ))}

              {/* Staggered swaying tall grass tufts */}
              <GrassTuft x={968} y={392} scale={0.9} swayClass="nf-sway-tuft-a" />
              <GrassTuft x={1038} y={406} scale={1.0} swayClass="nf-sway-tuft-b" />
              <GrassTuft x={1084} y={422} scale={1.05} swayClass="nf-sway-tuft-c" />
              <GrassTuft x={1256} y={462} scale={1.1} swayClass="nf-sway-tuft-a" />
              <GrassTuft x={1312} y={470} scale={0.95} swayClass="nf-sway-tuft-b" />
              <GrassTuft x={1488} y={476} scale={1.15} swayClass="nf-sway-tuft-c" />
              <GrassTuft x={1175} y={554} scale={1.15} swayClass="nf-sway-tuft-a" />
              <GrassTuft x={1232} y={528} scale={0.95} swayClass="nf-sway-tuft-b" />
            </g>

            {/* Layer 9: The Quiet Miss Replay (Trajectory + Stranded Ball + 0.00 xG) */}
            <g key={replayKey} data-testid="miss-replay-group">
              {/* Faint continuous ghost sketch trace */}
              <path
                d={TRAJECTORY_PATH}
                fill="none"
                stroke="#7C8085"
                strokeWidth="0.65"
                strokeLinecap="round"
                opacity="0.2"
                mask={`url(#${maskId})`}
              />
              {/* Hand-drawn dashed ink arc */}
              <path
                d={TRAJECTORY_PATH}
                fill="none"
                stroke="#2E3136"
                strokeWidth="1.2"
                strokeDasharray="5 5"
                strokeLinecap="round"
                opacity="0.72"
                mask={`url(#${maskId})`}
              />

              {/* Ground shadow under settled ball */}
              <g transform="translate(1390, 508)">
                <ellipse
                  cx="0"
                  cy="0"
                  rx="13"
                  ry="3.6"
                  fill="#2E3136"
                  className="nf-ball-shadow"
                  style={{ transformOrigin: "0px 0px" }}
                />
              </g>

              {/* Classic Stitched Football */}
              <g transform="translate(1390, 496)">
                <g className="nf-ball-settle" style={{ transformOrigin: "0px 0px" }}>
                  {/* Leather body + subtle bottom-right wash */}
                  <circle
                    cx="0"
                    cy="0"
                    r="12.5"
                    fill="#F6F5F1"
                    stroke="#2E3136"
                    strokeWidth="1.15"
                  />
                  <path
                    d="M -9 7 A 12 12 0 0 0 11 -5 A 12.5 12.5 0 0 1 -9 7 Z"
                    fill="#D7D3C9"
                    opacity="0.72"
                  />
                  {/* Center pentagon panel */}
                  <polygon
                    points="0,-5 4.8,-1.5 3,4.2 -3,4.2 -4.8,-1.5"
                    fill="#2E3136"
                    fillOpacity="0.82"
                    stroke="#2E3136"
                    strokeWidth="0.75"
                    strokeLinejoin="round"
                  />
                  {/* Radiating panel seams */}
                  <path
                    d="M 0 -5 L 0 -12.2 M 4.8 -1.5 L 11.4 -4.4 M 3 4.2 L 7.6 9.8 M -3 4.2 L -7.6 9.8 M -4.8 -1.5 L -11.4 -4.4"
                    fill="none"
                    stroke="#2E3136"
                    strokeWidth="0.8"
                    strokeLinecap="round"
                  />
                  {/* Edge pentagon hints */}
                  <path
                    d="M -3.4 -11.8 L 0 -9.6 L 3.4 -11.8 M 10.6 -6.5 L 9.5 -3.6 L 12.1 -1.8 M -10.6 -6.5 L -9.5 -3.6 L -12.1 -1.8 M 5.2 11.2 L 7.6 8.8 L 10.2 7.2 M -5.2 11.2 L -7.6 8.8 L -10.2 7.2"
                    fill="none"
                    stroke="#2E3136"
                    strokeWidth="0.65"
                    strokeLinejoin="round"
                    opacity="0.75"
                  />
                  {/* Tiny stitch ticks along seams */}
                  <path
                    d="M -1.2 -8.2 H 1.2 M 7.4 -3.8 L 8.6 -2 M 4.8 7.2 L 6.3 6 M -6.3 6 L -4.8 7.2 M -8.6 -2 L -7.4 -3.8"
                    fill="none"
                    stroke="#5A5E63"
                    strokeWidth="0.55"
                    strokeLinecap="round"
                  />
                </g>
              </g>

              {/* Faint 0.00 xG pencil annotation */}
              <g transform="translate(1414, 500)">
                <g className="nf-xg-fade" style={{ transformOrigin: "0px 0px" }}>
                  <path
                    d="M -4 3 L 42 3"
                    fill="none"
                    stroke="#7C8085"
                    strokeWidth="0.6"
                    strokeLinecap="round"
                    opacity="0.55"
                  />
                  <text
                    x="0"
                    y="0"
                    fill="#63676C"
                    fontSize="12"
                    fontStyle="italic"
                    letterSpacing="0.02em"
                  >
                    0.00 xG
                  </text>
                </g>
              </g>
            </g>
          </svg>

          {/* Soft Paper Vignettes Blending Top, Left, and Right Edges Into #FAF9F6 */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[22%]"
            style={{
              background:
                "linear-gradient(to bottom, #FAF9F6 0%, rgba(250, 249, 246, 0.58) 32%, rgba(250, 249, 246, 0) 100%)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 left-0 w-[10%]"
            style={{
              background:
                "linear-gradient(to right, #FAF9F6 0%, rgba(250, 249, 246, 0.55) 35%, rgba(250, 249, 246, 0) 100%)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-[5%]"
            style={{
              background:
                "linear-gradient(to left, #FAF9F6 0%, rgba(250, 249, 246, 0.45) 30%, rgba(250, 249, 246, 0) 100%)",
            }}
          />
        </div>
      </div>
    </div>
  );
}
