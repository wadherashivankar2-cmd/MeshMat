# MeshMat 3-Minute Demo Script

**Setup URL:** `<DEPLOYED_URL>/simulate?demo=1`  
**Fixed Demo State:** Seed XI (`4-3-3 Attack`), Manager: Pep Guardiola (`Tiki-Taka`), Pass Risk: Balanced, Tempo: Normal, Opponent: Professional (`Strong = 74`, `4-4-2 Mid-Block`), Scenario: Open Play, `playSeed = 16`.

---

## 0:00 – 0:30 | Hook & Squad Overview
- **Click:** Open `/squad` (or show the loaded Seed XI on `/simulate?demo=1`, then click **Squad** in the nav if starting from `/squad`).
- **What to say:**
  > "Coaches and amateur teams talk about tactics in vague words—'press higher' or 'play safer'—without seeing the trade-offs. MeshMat turns player profiles, formations, and manager playstyles into a live, deterministic tactical simulation. Here is our Seed XI in a 4-3-3 Attack."

## 0:30 – 1:15 | Live Tactical Lanes & Engine Transparency
- **Click:** Navigate to `/simulate?demo=1` (if not already there). Point out the **Demo mode** badge and **Reset demo** button, and note that first-visit hints on `/squad`, `/simulate`, and `/training` are dismissible. Hover, focus, or tap the lane from **Angelo Stiller (#6)** to **Edinson Cavani (#9)** (`70%`, `Fair` risk tier). Desktop keyboard shortcuts are also available (`Space` play/pause, `R` replay, `N` new seed, `Z` toggle zones, `?` shortcut help).
- **What to say:**
  > "In `/simulate?demo=1`, we're facing a Professional 4-4-2 mid-block under Pep Guardiola's Tiki-Taka. Every passing lane is evaluated in pure TypeScript—not an LLM guess—showing a 70% completion probability, a Fair risk tier, and the top signed factors behind that number."

## 1:15 – 2:15 | Deterministic Play Execution & Goal
- **Click:**
  1. Click the **Angelo Stiller -> Edinson Cavani** passing lane on the pitch.
  2. Wait for the synchronized movement and pass to complete.
  3. Click **Shoot** (`shoot-option`, `26%` chance) when Cavani receives the ball.
- **What to say:**
  > "Watch the defensive block shift as the pass completes. Now Cavani has a 26% shot window. With `playSeed = 16`, the seeded PRNG resolves this sequence to a Goal—and because it's deterministic, clicking **Reset demo** and running it again produces the exact same result. Across 500 seeds for this setup, 69.0% (345/500) complete the pass and 18.6% (93/500) end in a goal, so this is one illustrative outcome rather than a guaranteed play."

## Optional (If Time Permits) | Dynamic Zones & Formation Lane Counts
- **Click:** Toggle **Show zones** on `/simulate?demo=1` to display dynamic home-zone anchors, then compare **3-5-2** + **Gegenpressing** against **4-3-3** + **Low Block** to show how setup changes visible lane counts.
- **What to say:**
  > "Players also have dynamic home zones that shift with the ball, and switching between 3-5-2 gegenpressing and 4-3-3 low block changes the number of visible passing lanes."

## 2:15 – 3:00 | Training Ground & Calibration Honesty
- **Click:** Click **Reset demo** to show clean state restoration, then click **Training** (`/training`) to show scheduled drills and attendance tracking.
- **What to say:**
  > "Resetting returns to the exact starting state for repeatability. From here, teams schedule targeted drills on the Training Ground. Under the hood, the engine is fitted to 268,113 real passes and 6,603 shots from StatsBomb open data with a 2-fold held-out check—and we explicitly document where it still drifts, like long balls over 35m. Thank you."

---

## If Something Fails (Recovery Lines)
- **If a click misses or the lane doesn't trigger:**  
  *"Let me hit **Reset demo** so we start cleanly from the exact deterministic state."*
- **If the network/backend is slow or offline:**  
  *"The tactical engine runs 100% client-side in TypeScript with zero backend dependency, so the simulation and Seed XI still work offline."*
- **If the screen freezes or browser crashes:**  
  Switch immediately to the pre-recorded backup video and say: *"I have a backup recording of the exact same `?demo=1` run so we don't lose time."*

---

## 60-Second Graph Segment | Relate Knowledge Graph & Offline Fallback
- **Click:**
  1. Start with the backend running and sign in via demo login (`POST /api/auth/demo` / Launch Demo XI).
  2. Open `/intelligence` and point out the **Live graph** badge.
  3. Click a pattern or symptom node in the graph explorer to show its connected edges and player report evidence.
  4. Stop the backend server and reload `/intelligence` to show the **Offline snapshot** badge and fallback graph.
- **What to say:**
  > "Here on `/intelligence`, the **Live graph** badge confirms we're querying the embedded Relate single-file store (`data/runtime/`). Clicking any node reveals the Cypher-backed chain from player struggle reports to symptoms, patterns, tactical adjustments, and drills with real evidence counts. If I stop the backend and reload, `/intelligence` switches cleanly to **Offline snapshot** so the graph explorer still works without a server."
