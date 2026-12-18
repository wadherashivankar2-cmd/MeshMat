"use client";

import React, { useId, useState } from "react";

interface NotFoundPitchSceneProps {
  children?: React.ReactNode;
  links?: React.ReactNode;
}

export const REPLAY_QUIPS: readonly string[] = [
  "Don't replay the miss. Champions don't study row Z—they ask for the ball again.",
  "Stop checking the tape on a bad touch. Next pass is already waiting on the pitch.",
  "Even great strikers sky one. They just don't hang around watching it roll into the car park.",
];

export function nextReplayQuipIndex(current: number | null): number {
  return current === null ? 0 : (current + 1) % REPLAY_QUIPS.length;
}

const TRAJECTORY_PATH =
  "M 765 488 C 840 210, 1000 140, 1145 198 C 1245 238, 1312 355, 1340 488";

// Deterministic net mesh columns & rows for architectural goal net
const NET_COLS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const NET_ROWS = [0.16, 0.33, 0.5, 0.67, 0.84];

// Left perimeter railing (behind turnstile hut to goal) & right railing (from dugout gap to gravel)
const RAILING_LEFT_POSTS: ReadonlyArray<readonly [number, number, number]> = [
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
];

const RAILING_RIGHT_POSTS: ReadonlyArray<readonly [number, number, number]> = [
  [1086, 373, 26],
  [1156, 381, 26],
  [1226, 391, 26],
  [1296, 403, 26],
  [1364, 417, 25],
];

// Deterministic gravel pebbles around the car park patch & stranded ball
const GRAVEL_PEBBLES: ReadonlyArray<readonly [number, number, number, number, number]> = [
  [1264, 478, 3.2, 1.8, -12],
  [1282, 496, 2.4, 1.5, 18],
  [1298, 469, 3.8, 2.1, 8],
  [1312, 505, 2.6, 1.5, -24],
  [1328, 483, 2.1, 1.3, 0],
  [1342, 514, 3.4, 1.9, 14],
  [1354, 474, 2.3, 1.4, -8],
  [1368, 497, 3.9, 2.1, 22],
  [1382, 520, 2.5, 1.6, -15],
  [1396, 481, 2.2, 1.3, 5],
  [1408, 522, 3.6, 2.0, 11],
  [1426, 515, 2.4, 1.5, -20],
  [1442, 493, 3.1, 1.8, 16],
  [1458, 508, 2.1, 1.3, -5],
  [1474, 486, 3.7, 2.0, 9],
  [1488, 519, 2.6, 1.6, -18],
  [1502, 496, 2.9, 1.7, 24],
  [1518, 507, 2.2, 1.3, -9],
  [1336, 532, 2.8, 1.6, 12],
  [1376, 537, 3.5, 1.9, -14],
  [1418, 539, 2.3, 1.4, 7],
  [1462, 531, 3.0, 1.7, -11],
  [1498, 536, 2.4, 1.4, 19],
];

const GRAVEL_DOTS: ReadonlyArray<readonly [number, number]> = [
  [1276, 484],
  [1294, 499],
  [1310, 477],
  [1325, 491],
  [1342, 498],
  [1358, 487],
  [1366, 510],
  [1378, 485],
  [1394, 505],
  [1406, 494],
  [1418, 514],
  [1435, 504],
  [1449, 521],
  [1465, 497],
  [1481, 505],
  [1495, 489],
  [1512, 518],
  [1355, 529],
  [1396, 533],
  [1438, 529],
  [1478, 524],
];

// Fine grass bank ink hatching strokes (0.55px)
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
          d="M -1.5 0 Q -4.5 -9 -7.5 -15 M 0.5 0 Q -1 -12 1 -20 M 2 0 Q 5 -10 8.5 -16 M 3.5 0 Q 7.5 -7 11 -12"
          fill="none"
          stroke="#3D5236"
          strokeWidth="1.3"
          strokeLinecap="round"
          opacity="0.72"
        />
        <path
          d="M -2 0 Q -6 -10 -10 -18 M 0 0 Q -2 -14 0 -23 M 1 0 Q 4 -11 8 -19 M 3 0 Q 8 -8 12 -13"
          fill="none"
          stroke="#222B33"
          strokeWidth="0.95"
          strokeLinecap="round"
          opacity="0.88"
        />
      </g>
    </g>
  );
}

export function NotFoundPitchScene({ children, links }: NotFoundPitchSceneProps) {
  const [quipIndex, setQuipIndex] = useState<number | null>(null);
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const maskId = `nf-arc-mask-${rawUid}`;
  const hillGradId = `nf-hill-${rawUid}`;
  const turfMainId = `nf-turf-main-${rawUid}`;
  const bankGradId = `nf-bank-${rawUid}`;
  const gravelGradId = `nf-gravel-${rawUid}`;
  const cloudWarmId = `nf-cloud-warm-${rawUid}`;

  const handleReplayMiss = () => {
    setQuipIndex((prev) => nextReplayQuipIndex(prev));
  };

  return (
    <div
      data-testid="route-not-found-fallback"
      className="fixed inset-0 z-[45] overflow-y-auto overflow-x-hidden text-[#16202A]"
      style={{
        background:
          "linear-gradient(180deg, #E8EEF2 0%, #F2EFE9 52%, #FAF8F4 100%)",
      }}
    >
      <div
        data-testid="not-found-editorial-page"
        className="relative flex min-h-[100dvh] w-full flex-col justify-between overflow-hidden"
      >
        {/* Top-Left Editorial Block */}
        <header className="relative z-10 w-full px-6 pt-12 pb-6 sm:px-12 sm:pt-16 md:px-20 md:pt-20 lg:px-28 lg:pt-24">
          <div className="max-w-[620px]">
            {children ?? (
              <>
                <p className="nf-enter nf-enter-1 mb-3.5 text-[13px] font-normal tracking-[0.01em] text-[#4F5D6B]">
                  Error 404
                </p>
                <h1 className="nf-enter nf-enter-2 text-[21px] sm:text-[23px] leading-[1.45] tracking-[-0.015em] font-normal text-[#4F5D6B]">
                  <span className="font-semibold text-[#16202A]">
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
                className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-[#E2E8EC] px-4 py-2 text-[13px] font-medium text-[#16202A] transition-all duration-150 hover:-translate-y-[1px] hover:bg-[#DDE5E2] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#16202A]/35 focus-visible:ring-offset-2 focus-visible:ring-offset-[#EEF1F1]"
              >
                Replay miss
              </button>
            </div>

            <div aria-live="polite" className="mt-3 min-h-[24px]">
              {quipIndex !== null && (
                <p
                  key={quipIndex}
                  data-testid="replay-miss-message"
                  className="nf-quip-in text-[13.5px] leading-[1.45] italic text-[#4F5D6B]"
                >
                  {REPLAY_QUIPS[quipIndex]}
                </p>
              )}
            </div>
          </div>
        </header>

        {/* Bottom Full-Width Architectural Ink & Wash Illustration */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative mt-auto h-[46vh] min-h-[300px] max-h-[640px] w-full select-none overflow-hidden sm:h-[52vh] md:h-[55vh]"
          style={{
            maskImage:
              "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.85) 11%, black 22%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.85) 11%, black 22%)",
          }}
        >
          <svg
            viewBox="0 0 1600 620"
            preserveAspectRatio="xMaxYMax slice"
            className="h-full w-full"
            role="img"
            aria-label="Pen and watercolor illustration of an empty dusk football pitch corner with a shanked shot resting in the rough gravel"
          >
            <defs>
              <linearGradient id={cloudWarmId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFF7E6" stopOpacity="0.82" />
                <stop offset="68%" stopColor="#F4E2C6" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#DCE4EA" stopOpacity="0.48" />
              </linearGradient>

              <linearGradient id={hillGradId} x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#B8C7D2" stopOpacity="0.08" />
                <stop offset="15%" stopColor="#B8C7D2" stopOpacity="0.62" />
                <stop offset="85%" stopColor="#B8C7D2" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#B8C7D2" stopOpacity="0.08" />
              </linearGradient>

              <linearGradient id={turfMainId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#93AF83" stopOpacity="0.22" />
                <stop offset="16%" stopColor="#93AF83" stopOpacity="0.82" />
                <stop offset="84%" stopColor="#7C9A6E" stopOpacity="0.86" />
                <stop offset="100%" stopColor="#7C9A6E" stopOpacity="0.55" />
              </linearGradient>

              <linearGradient id={bankGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#B5A87E" stopOpacity="0.18" />
                <stop offset="22%" stopColor="#B5A87E" stopOpacity="0.68" />
                <stop offset="78%" stopColor="#B5A87E" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#B5A87E" stopOpacity="0.18" />
              </linearGradient>

              <linearGradient id={gravelGradId} x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#C8C2B4" stopOpacity="0.88" />
                <stop offset="74%" stopColor="#C8C2B4" stopOpacity="0.72" />
                <stop offset="100%" stopColor="#C8C2B4" stopOpacity="0.12" />
              </linearGradient>

              <mask id={maskId}>
                <rect x="0" y="0" width="1600" height="620" fill="black" />
                <path
                  d={TRAJECTORY_PATH}
                  fill="none"
                  stroke="white"
                  strokeWidth="16"
                  strokeLinecap="round"
                  pathLength={1}
                  className="nf-trajectory-mask-path"
                />
              </mask>
            </defs>

            {/* Layer 1: Golden-Hour Cloud Washes & Layered Distant Slate-Blue Hills */}
            <g className="nf-cloud-drift-1" style={{ transformOrigin: "320px 148px" }}>
              <path
                d="M 150 162 Q 212 128 290 144 Q 358 116 436 140 Q 498 136 540 158 Q 446 176 318 172 Q 220 174 150 162 Z"
                fill={`url(#${cloudWarmId})`}
              />
              <path
                d="M 212 140 Q 266 122 324 134 M 368 129 Q 422 122 470 141"
                fill="none"
                stroke="#5F6E7B"
                strokeWidth="0.7"
                strokeLinecap="round"
                opacity="0.38"
              />
            </g>

            <g className="nf-cloud-drift-2" style={{ transformOrigin: "1090px 128px" }}>
              <path
                d="M 885 138 Q 950 104 1032 118 Q 1108 92 1196 116 Q 1268 108 1326 136 Q 1212 154 1086 149 Q 962 152 885 138 Z"
                fill={`url(#${cloudWarmId})`}
              />
              <path
                d="M 942 118 Q 1006 102 1074 112 M 1128 106 Q 1192 102 1246 120"
                fill="none"
                stroke="#5F6E7B"
                strokeWidth="0.65"
                strokeLinecap="round"
                opacity="0.34"
              />
            </g>

            {/* Far slate-blue hills */}
            <path
              d="M 0 356 Q 180 302 390 326 Q 600 286 835 324 Q 1060 288 1290 330 Q 1440 314 1600 350 L 1600 385 L 0 385 Z"
              fill={`url(#${hillGradId})`}
            />
            <path
              d="M 45 344 Q 195 304 375 325 M 475 314 Q 635 288 815 321 M 935 315 Q 1110 290 1280 328"
              fill="none"
              stroke="#5A6B7A"
              strokeWidth="0.7"
              strokeLinecap="round"
              opacity="0.36"
            />

            {/* Closer muted hedgerow silhouette */}
            <path
              d="M 15 360 Q 95 332 165 346 Q 250 336 335 344 Q 412 320 488 338 Q 568 318 652 340 Q 732 328 818 344 Q 912 326 998 346 Q 1088 332 1184 350 Q 1278 338 1368 360 Q 1470 352 1585 378 L 1585 398 L 15 384 Z"
              fill="#9CB0A6"
              opacity="0.48"
            />
            <path
              d="M 55 348 Q 108 326 156 343 M 348 340 Q 396 318 444 334 M 510 333 Q 560 314 614 334 M 668 336 Q 718 324 766 340 M 858 340 Q 914 324 966 342 M 1315 349 Q 1356 340 1396 356"
              fill="none"
              stroke="#222B33"
              strokeWidth="0.75"
              strokeLinecap="round"
              opacity="0.42"
            />

            {/* Layer 2: Complete Steel Lattice Floodlight Pylon (head fully inside safe frame) */}
            <g>
              {/* Concrete plinth */}
              <rect
                x="418"
                y="347"
                width="38"
                height="10"
                fill="#C8C2B4"
                stroke="#222B33"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Main tapered lattice legs */}
              <path
                d="M 424 347 L 433 206 M 450 347 L 441 206"
                fill="none"
                stroke="#222B33"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              {/* Crisp diagonal X cross-bracing */}
              <path
                d="M 425 327 L 449 327 M 426 307 L 448 307 M 427 287 L 447 287 M 429 267 L 445 267 M 430 247 L 444 247 M 431 227 L 443 227 M 432 212 L 442 212
                   M 424 347 L 449 327 M 450 347 L 425 327
                   M 425 327 L 448 307 M 449 327 L 426 307
                   M 426 307 L 447 287 M 448 307 L 427 287
                   M 427 287 L 445 267 M 447 287 L 429 267
                   M 429 267 L 444 247 M 445 267 L 430 247
                   M 430 247 L 443 227 M 444 247 L 431 227
                   M 431 227 L 442 212 M 443 227 L 432 212"
                fill="none"
                stroke="#222B33"
                strokeWidth="0.75"
                strokeLinecap="round"
                opacity="0.82"
              />
              {/* Service gantry & angled floodlight bank */}
              <line
                x1="421"
                y1="206"
                x2="453"
                y2="206"
                stroke="#222B33"
                strokeWidth="1.2"
                strokeLinecap="round"
              />
              <path
                d="M 417 201 L 457 201 L 454 176 L 420 176 Z"
                fill="#4E5A63"
                stroke="#222B33"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* 2x4 Floodlight lamps */}
              {[422, 430, 438, 446].map((lx, idx) => (
                <React.Fragment key={`lamp-${idx}`}>
                  <rect
                    x={lx}
                    y="179"
                    width="6"
                    height="7"
                    rx="0.8"
                    fill="#FFF7E2"
                    stroke="#222B33"
                    strokeWidth="0.8"
                  />
                  <rect
                    x={lx}
                    y="190"
                    width="6"
                    height="7"
                    rx="0.8"
                    fill="#E5ECEF"
                    stroke="#222B33"
                    strokeWidth="0.8"
                  />
                </React.Fragment>
              ))}
              {/* Lightning rod */}
              <line
                x1="437"
                y1="176"
                x2="437"
                y2="167"
                stroke="#222B33"
                strokeWidth="0.9"
                strokeLinecap="round"
              />
            </g>

            {/* Layer 3: Turf Watercolor Wash, Mowed Bands, Dry-Grass Edge Bank & Gravel Car Park */}
            <path
              d="M 0 388 L 1052 402 L 1165 620 L 0 620 Z"
              fill={`url(#${turfMainId})`}
            />
            {/* Alternating mowed sage / meadow green stripes */}
            <path
              d="M 210 404 L 370 400 L 255 620 L 65 620 Z"
              fill="#7C9A6E"
              opacity="0.34"
            />
            <path
              d="M 520 399 L 680 396 L 635 620 L 455 620 Z"
              fill="#7C9A6E"
              opacity="0.36"
            />
            <path
              d="M 812 395 L 962 398 L 1012 620 L 842 620 Z"
              fill="#7C9A6E"
              opacity="0.38"
            />

            {/* Warm dry-grass edge bank beyond goal line & touchline */}
            <path
              d="M 0 364 Q 560 356 1052 396 L 1385 426 Q 1295 486 1252 620 L 1160 620 L 1052 402 L 0 388 Z"
              fill={`url(#${bankGradId})`}
            />

            {/* Warm gravel / stone earth car park on right */}
            <path
              d="M 1215 448 Q 1345 436 1495 452 Q 1575 468 1595 544 Q 1525 598 1315 594 Q 1214 576 1188 506 Q 1194 468 1215 448 Z"
              fill={`url(#${gravelGradId})`}
            />

            {/* Sharp Warm-White Chalk Pitch Lines */}
            <g>
              {/* Goal line extending to corner flag */}
              <path
                d="M 45 404 L 792 394 L 978 396 L 1052 402"
                fill="none"
                stroke="#FDFCFA"
                strokeWidth="3.6"
                strokeLinecap="round"
                opacity="0.96"
              />
              {/* Right touchline receding forward */}
              <path
                d="M 1052 402 L 1165 618"
                fill="none"
                stroke="#FDFCFA"
                strokeWidth="3.8"
                strokeLinecap="round"
                opacity="0.95"
              />
              {/* Corner quadrant arc */}
              <path
                d="M 1028 400 Q 1044 415 1062 417"
                fill="none"
                stroke="#FDFCFA"
                strokeWidth="2.8"
                strokeLinecap="round"
                opacity="0.95"
              />
              {/* Penalty area outline */}
              <path
                d="M 555 397 L 482 544 L 1068 548 L 1018 399"
                fill="none"
                stroke="#FDFCFA"
                strokeWidth="3.0"
                strokeLinejoin="round"
                opacity="0.92"
              />
              {/* Six-yard box */}
              <path
                d="M 718 395 L 692 444 L 1004 446 L 992 397"
                fill="none"
                stroke="#FDFCFA"
                strokeWidth="2.6"
                strokeLinejoin="round"
                opacity="0.9"
              />
              {/* Penalty D-arc */}
              <path
                d="M 672 545 Q 778 594 888 547"
                fill="none"
                stroke="#FDFCFA"
                strokeWidth="2.8"
                opacity="0.9"
              />
              {/* Penalty spot */}
              <ellipse
                cx="765"
                cy="488"
                rx="7"
                ry="2.8"
                fill="#FDFCFA"
                stroke="#5F6E58"
                strokeWidth="0.6"
                opacity="0.98"
              />
            </g>

            {/* Layer 4: Weathered Wooden Perimeter Railing (interrupted cleanly for dugout) */}
            <g>
              {/* Left continuous rails */}
              <path
                d="M 48 370 Q 540 358 1032 372"
                fill="none"
                stroke="#B69878"
                strokeWidth="3.8"
              />
              <path
                d="M 48 368.5 Q 540 356.5 1032 370.5 M 48 380 Q 540 368 1032 382"
                fill="none"
                stroke="#222B33"
                strokeWidth="0.95"
                strokeLinecap="round"
              />
              {/* Right rails beyond dugout */}
              <path
                d="M 1290 404 L 1364 421"
                fill="none"
                stroke="#B69878"
                strokeWidth="3.4"
              />
              <path
                d="M 1290 402.5 L 1364 419.5 M 1290 413.5 L 1364 430.5"
                fill="none"
                stroke="#222B33"
                strokeWidth="0.95"
                strokeLinecap="round"
              />
              {/* Short connector rails between corner gap and dugout */}
              <path
                d="M 1086 377 L 1106 380"
                fill="none"
                stroke="#B69878"
                strokeWidth="3.4"
              />
              <path
                d="M 1086 375.5 L 1106 378.5 M 1086 386.5 L 1106 389.5"
                fill="none"
                stroke="#222B33"
                strokeWidth="0.95"
              />

              {[...RAILING_LEFT_POSTS, ...RAILING_RIGHT_POSTS].map(([px, py, ph], idx) => (
                <g key={idx}>
                  <rect
                    x={px - 2.4}
                    y={py}
                    width="4.8"
                    height={ph}
                    fill="#C9B399"
                    stroke="#222B33"
                    strokeWidth="0.9"
                    strokeLinejoin="round"
                  />
                  <line
                    x1={px}
                    y1={py + 4}
                    x2={px}
                    y2={py + ph - 3}
                    stroke="#4F5D6B"
                    strokeWidth="0.55"
                    opacity="0.55"
                  />
                </g>
              ))}
            </g>

            {/* Layer 5: Opaque Terracotta Turnstile Hut (drawn over railing so nothing shows through) */}
            <g>
              {/* Ground cast shadow */}
              <path
                d="M 190 356 L 316 356 L 328 363 L 184 363 Z"
                fill="#5A6E52"
                opacity="0.34"
              />
              {/* Chimney */}
              <rect
                x="275"
                y="252"
                width="10"
                height="28"
                fill="#B86F5B"
                stroke="#222B33"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <rect
                x="273"
                y="250"
                width="14"
                height="4"
                fill="#4E5A63"
                stroke="#222B33"
                strokeWidth="1"
              />
              {/* Opaque terracotta brick body */}
              <path
                d="M 196 356 L 196 292 L 252 266 L 308 292 L 308 356 Z"
                fill="#B86F5B"
                stroke="#222B33"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              {/* Subtle right-side wall shading */}
              <path
                d="M 284 281 L 308 292 L 308 356 L 284 356 Z"
                fill="#8E5242"
                opacity="0.28"
              />
              {/* Cream stone plinth */}
              <rect
                x="196"
                y="344"
                width="112"
                height="12"
                fill="#E8E1D3"
                stroke="#222B33"
                strokeWidth="1"
              />
              {/* Darker slate shingle pitched roof */}
              <path
                d="M 185 295 L 252 259 L 319 295 L 312 300 L 252 267 L 192 300 Z"
                fill="#4E5A63"
                stroke="#222B33"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              {/* Cream window frame & shuttered hatch */}
              <rect
                x="210"
                y="303"
                width="38"
                height="27"
                fill="#FDFCFA"
                stroke="#222B33"
                strokeWidth="1"
                strokeLinejoin="round"
              />
              <rect
                x="214"
                y="307"
                width="30"
                height="19"
                fill="#39444D"
                stroke="#222B33"
                strokeWidth="0.8"
              />
              <path
                d="M 221 307 L 221 326 M 229 307 L 229 326 M 237 307 L 237 326 M 208 330 L 250 330"
                stroke="#FDFCFA"
                strokeWidth="0.8"
                opacity="0.8"
              />
              {/* Shaded timber turnstile door */}
              <rect
                x="262"
                y="303"
                width="27"
                height="53"
                fill="#7D5E46"
                stroke="#222B33"
                strokeWidth="1"
              />
              <rect
                x="266"
                y="308"
                width="19"
                height="18"
                fill="#644A37"
                stroke="#222B33"
                strokeWidth="0.7"
              />
              <line
                x1="275.5"
                y1="303"
                x2="275.5"
                y2="356"
                stroke="#222B33"
                strokeWidth="0.75"
                opacity="0.65"
              />
              {/* Drainpipe & brick course ink ticks */}
              <line
                x1="303"
                y1="296"
                x2="303"
                y2="356"
                stroke="#222B33"
                strokeWidth="0.95"
              />
              <path
                d="M 203 297 H 215 M 230 293 H 244 M 266 289 H 280 M 202 318 H 207 M 251 312 H 259 M 292 316 H 300 M 204 336 H 218 M 249 336 H 259 M 292 335 H 300"
                stroke="#222B33"
                strokeWidth="0.75"
                strokeLinecap="round"
                opacity="0.52"
              />
            </g>

            {/* Layer 6: Crisp Warm-White Goal Frame & Deeper Slate-Gray Netting */}
            <g>
              {/* Subtle cast shadow on grass */}
              <path
                d="M 754 376 L 942 378 L 992 406 L 802 404 Z"
                fill="#5A744E"
                opacity="0.34"
              />

              {/* Subtle slate net wash */}
              <path
                d="M 754 266 Q 848 276 942 268 L 942 378 L 754 376 Z"
                fill="#DCE3E8"
                opacity="0.32"
              />
              <path
                d="M 792 272 Q 773 272 754 266 L 754 376 L 792 394 Z"
                fill="#CBD5DD"
                opacity="0.34"
              />
              <path
                d="M 978 274 Q 960 274 942 268 L 942 378 L 978 396 Z"
                fill="#CBD5DD"
                opacity="0.34"
              />

              {/* Net grid mesh (0.55px deeper slate-gray) */}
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
                    stroke="#4A5560"
                    strokeWidth="0.55"
                    opacity="0.62"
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
                    stroke="#4A5560"
                    strokeWidth="0.55"
                    opacity="0.6"
                  />
                );
              })}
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
                    stroke="#4A5560"
                    strokeWidth="0.55"
                    opacity="0.58"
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
                    stroke="#4A5560"
                    strokeWidth="0.55"
                    opacity="0.55"
                  />
                  <line
                    x1={978 + r * (942 - 978)}
                    y1={274 + r * (268 - 274)}
                    x2={978 + r * (942 - 978)}
                    y2={396 + r * (378 - 396)}
                    stroke="#4A5560"
                    strokeWidth="0.55"
                    opacity="0.55"
                  />
                </React.Fragment>
              ))}

              {/* Back net frame */}
              <path
                d="M 754 376 L 754 266 Q 848 276 942 268 L 942 378"
                fill="none"
                stroke="#222B33"
                strokeWidth="0.9"
                opacity="0.78"
              />
              <path
                d="M 754 376 Q 798 380 848 377 Q 896 381 942 378 L 978 396 M 754 376 L 792 394"
                fill="none"
                stroke="#222B33"
                strokeWidth="0.9"
                opacity="0.72"
              />

              {/* Crisp warm-white goalposts & crossbar (1.25px dark ink borders) */}
              <path
                d="M 792 394 L 792 272 Q 885 275.5 978 274 L 978 396"
                fill="none"
                stroke="#FDFCFA"
                strokeWidth="5.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 789.5 394 L 789.5 270 Q 885 273.5 980.5 272 L 980.5 396 M 794.5 394 L 794.5 274 Q 885 277.5 975.5 276 L 975.5 396"
                fill="none"
                stroke="#222B33"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Side support stays */}
              <path
                d="M 792 273 L 754 266 M 978 275 L 942 268"
                fill="none"
                stroke="#222B33"
                strokeWidth="1.0"
              />
            </g>

            {/* Layer 7: Opaque Cedar / Steel Dugout Shelter (zero background bleed-through) */}
            <g>
              {/* Dugout ground shadow */}
              <path
                d="M 1094 426 L 1286 436 L 1312 431 L 1110 420 Z"
                fill="#5A6E52"
                opacity="0.28"
              />
              {/* Concrete slab pad */}
              <path
                d="M 1094 426 L 1286 436 L 1304 424 L 1112 414 Z"
                fill="#C8C2B4"
                stroke="#222B33"
                strokeWidth="1.15"
                strokeLinejoin="round"
              />
              <path
                d="M 1168 422 L 1182 429 L 1190 431"
                fill="none"
                stroke="#4F5D6B"
                strokeWidth="0.65"
                opacity="0.7"
              />

              {/* Opaque warm oiled cedar back siding */}
              <path
                d="M 1114 415 L 1114 316 L 1290 326 L 1290 424 Z"
                fill="#9A7B5C"
                stroke="#222B33"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              {/* Subtle interior shadow under eaves */}
              <path
                d="M 1114 316 L 1290 326 L 1290 342 L 1114 332 Z"
                fill="#222B33"
                opacity="0.18"
              />
              {/* Timber plank horizontal dividers */}
              {[334, 351, 368, 385, 401].map((py, idx) => (
                <line
                  key={`plank-${idx}`}
                  x1="1114"
                  y1={py}
                  x2="1290"
                  y2={py + 9.5}
                  stroke="#222B33"
                  strokeWidth="0.8"
                  opacity="0.58"
                />
              ))}

              {/* Opaque side return panels */}
              <path
                d="M 1114 316 L 1096 328 L 1096 426 L 1114 415 Z"
                fill="#B69878"
                stroke="#222B33"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              <path
                d="M 1290 326 L 1272 338 L 1272 435 L 1290 424 Z"
                fill="#7D6247"
                stroke="#222B33"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />

              {/* Shaded cedar bench slats & steel legs */}
              <path
                d="M 1116 392 L 1272 400 L 1265 408 L 1108 400 Z"
                fill="#B69878"
                stroke="#222B33"
                strokeWidth="1.05"
                strokeLinejoin="round"
              />
              <path
                d="M 1108 400 L 1265 408 L 1265 412 L 1108 404 Z"
                fill="#7D6247"
                stroke="#222B33"
                strokeWidth="0.85"
              />
              <line
                x1="1112"
                y1="396"
                x2="1268"
                y2="404"
                stroke="#222B33"
                strokeWidth="0.65"
                opacity="0.6"
              />
              <path
                d="M 1126 404 L 1126 421 M 1188 407 L 1188 424 M 1252 410 L 1252 428"
                stroke="#222B33"
                strokeWidth="1.35"
                strokeLinecap="round"
              />

              {/* Forgotten water bottle & clipboard */}
              <path
                d="M 1158 393 L 1158 383 L 1161 380 L 1163 383 L 1163 393 Z"
                fill="#DCE5EA"
                stroke="#222B33"
                strokeWidth="0.85"
              />
              <path
                d="M 1216 397 L 1230 397 L 1232 401 L 1214 401 Z"
                fill="#FDFCFA"
                stroke="#222B33"
                strokeWidth="0.8"
              />

              {/* Darker corrugated steel roof (opaque) */}
              <path
                d="M 1090 304 L 1284 314 L 1300 328 L 1108 318 Z"
                fill="#525E66"
                stroke="#222B33"
                strokeWidth="1.3"
                strokeLinejoin="round"
              />
              <path
                d="M 1090 304 L 1284 314 L 1286 318 L 1092 308 Z"
                fill="#6C7982"
                opacity="0.55"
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
                    stroke="#222B33"
                    strokeWidth="0.8"
                    opacity="0.7"
                  />
                );
              })}
              {/* Front steel support posts */}
              <line
                x1="1096"
                y1="316"
                x2="1096"
                y2="426"
                stroke="#222B33"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
              <line
                x1="1272"
                y1="326"
                x2="1272"
                y2="435"
                stroke="#222B33"
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            </g>

            {/* Layer 8: Crooked Corner Flag (crisp white pole + muted crimson pennant) */}
            <g transform="translate(1052, 402)">
              <g className="nf-sway-flag" style={{ transformOrigin: "0px 0px" }}>
                <g transform="rotate(7)">
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="-58"
                    stroke="#222B33"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="-58"
                    stroke="#FDFCFA"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="0"
                    cy="-59"
                    r="2"
                    fill="#B3413A"
                    stroke="#222B33"
                    strokeWidth="0.85"
                  />
                  <path
                    d="M 0 -57 Q 13 -54 26 -50 Q 14 -44 0 -41 Z"
                    fill="#B3413A"
                    stroke="#222B33"
                    strokeWidth="1.05"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 2 -52.5 Q 11 -50.5 19 -49.5"
                    fill="none"
                    stroke="#FDFCFA"
                    strokeWidth="0.8"
                    opacity="0.48"
                  />
                </g>
              </g>
            </g>

            {/* Layer 9: Grass Bank Hatching, Rough Grass Tufts & Car Park Gravel */}
            <g>
              {BANK_HATCHES.map(([x1, y1, x2, y2], idx) => (
                <line
                  key={`hatch-${idx}`}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#222B33"
                  strokeWidth="0.55"
                  strokeLinecap="round"
                  opacity="0.48"
                />
              ))}

              {/* Weathered timber car-park kerb sleeper */}
              <path
                d="M 1316 458 L 1476 467 L 1474 474 L 1314 465 Z"
                fill="#9A7B5C"
                stroke="#222B33"
                strokeWidth="1.05"
                strokeLinejoin="round"
              />
              <line
                x1="1332"
                y1="461"
                x2="1456"
                y2="468"
                stroke="#222B33"
                strokeWidth="0.55"
                opacity="0.5"
              />

              {/* Pebble stippling on warm gravel */}
              {GRAVEL_PEBBLES.map(([cx, cy, rx, ry, rot], idx) => (
                <ellipse
                  key={`peb-${idx}`}
                  cx={cx}
                  cy={cy}
                  rx={rx}
                  ry={ry}
                  transform={`rotate(${rot} ${cx} ${cy})`}
                  fill="#EDE8DC"
                  stroke="#222B33"
                  strokeWidth="0.7"
                  opacity="0.65"
                />
              ))}
              {GRAVEL_DOTS.map(([cx, cy], idx) => (
                <circle
                  key={`dot-${idx}`}
                  cx={cx}
                  cy={cy}
                  r="0.95"
                  fill="#222B33"
                  opacity="0.54"
                />
              ))}

              {/* Crisp dark tufts of rough grass */}
              <GrassTuft x={968} y={392} scale={0.9} swayClass="nf-sway-tuft-a" />
              <GrassTuft x={1038} y={406} scale={1.0} swayClass="nf-sway-tuft-b" />
              <GrassTuft x={1084} y={422} scale={1.05} swayClass="nf-sway-tuft-c" />
              <GrassTuft x={1256} y={462} scale={1.1} swayClass="nf-sway-tuft-a" />
              <GrassTuft x={1312} y={470} scale={0.95} swayClass="nf-sway-tuft-b" />
              <GrassTuft x={1488} y={476} scale={1.15} swayClass="nf-sway-tuft-c" />
              <GrassTuft x={1175} y={554} scale={1.15} swayClass="nf-sway-tuft-a" />
              <GrassTuft x={1232} y={528} scale={0.95} swayClass="nf-sway-tuft-b" />
            </g>

            {/* Layer 10: Confident Shanked Arc, Stranded Football & 0.00 xG (once on mount) */}
            <g data-testid="miss-replay-group">
              {/* Subtle soft shadow arc */}
              <path
                d={TRAJECTORY_PATH}
                fill="none"
                stroke="#222B33"
                strokeWidth="0.9"
                strokeDasharray="6 5"
                strokeLinecap="round"
                opacity="0.22"
                mask={`url(#${maskId})`}
              />
              {/* Clear dashed charcoal-terracotta trajectory arc */}
              <path
                d={TRAJECTORY_PATH}
                fill="none"
                stroke="#8B4338"
                strokeWidth="1.55"
                strokeDasharray="6 5"
                strokeLinecap="round"
                opacity="0.88"
                mask={`url(#${maskId})`}
              />

              {/* Soft contact shadow under settled ball */}
              <g transform="translate(1390, 508)">
                <ellipse
                  cx="0"
                  cy="0"
                  rx="13.5"
                  ry="3.8"
                  fill="#222B33"
                  className="nf-ball-shadow"
                  style={{ transformOrigin: "0px 0px" }}
                />
              </g>

              {/* High-Contrast Classic Stitched Football */}
              <g transform="translate(1390, 496)">
                <g className="nf-ball-settle" style={{ transformOrigin: "0px 0px" }}>
                  <circle
                    cx="0"
                    cy="0"
                    r="12.8"
                    fill="#FDFCFA"
                    stroke="#222B33"
                    strokeWidth="1.35"
                  />
                  <path
                    d="M -9 7.2 A 12 12 0 0 0 11.2 -5 A 12.8 12.8 0 0 1 -9 7.2 Z"
                    fill="#C8C2B4"
                    opacity="0.78"
                  />
                  <polygon
                    points="0,-5 4.8,-1.5 3,4.2 -3,4.2 -4.8,-1.5"
                    fill="#222B33"
                    stroke="#222B33"
                    strokeWidth="0.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M 0 -5 L 0 -12.4 M 4.8 -1.5 L 11.6 -4.4 M 3 4.2 L 7.8 10 M -3 4.2 L -7.8 10 M -4.8 -1.5 L -11.6 -4.4"
                    fill="none"
                    stroke="#222B33"
                    strokeWidth="0.9"
                    strokeLinecap="round"
                  />
                  <path
                    d="M -3.5 -11.9 L 0 -9.6 L 3.5 -11.9 M 10.8 -6.6 L 9.6 -3.6 L 12.3 -1.8 M -10.8 -6.6 L -9.6 -3.6 L -12.3 -1.8 M 5.2 11.3 L 7.8 8.9 L 10.4 7.3 M -5.2 11.3 L -7.8 8.9 L -10.4 7.3"
                    fill="none"
                    stroke="#222B33"
                    strokeWidth="0.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M -1.2 -8.2 H 1.2 M 7.4 -3.8 L 8.6 -2 M 4.8 7.2 L 6.3 6 M -6.3 6 L -4.8 7.2 M -8.6 -2 L -7.4 -3.8"
                    fill="none"
                    stroke="#4F5D6B"
                    strokeWidth="0.6"
                    strokeLinecap="round"
                  />
                </g>
              </g>

              {/* Faint 0.00 xG pencil annotation */}
              <g transform="translate(1414, 500)">
                <g className="nf-xg-fade" style={{ transformOrigin: "0px 0px" }}>
                  <path
                    d="M -4 3 L 43 3"
                    fill="none"
                    stroke="#4F5D6B"
                    strokeWidth="0.7"
                    strokeLinecap="round"
                    opacity="0.62"
                  />
                  <text
                    x="0"
                    y="0"
                    fill="#39444D"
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
        </div>
      </div>
    </div>
  );
}
