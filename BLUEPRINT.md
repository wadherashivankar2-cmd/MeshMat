# BLUEPRINT.md: Football Intelligence Graph

Relate by Neo4j Hackathon (Devpost). Deadline per Devpost: Dec 11, 2026, 6 PM Pacific (Dec 12, 7:30 AM IST). Re-check the page. Submit a day early.

This is the single source of truth. If code disagrees with this file, stop and ask.

---

## 1. Pitch

Players on a coachless team each report a different struggle. Relate connects those reports, finds the shared tactical problem with Cypher, and the app turns it into a visual fix on a pitch, small owned tasks (fragments), and drills.

Theme: **Context, Connected**.

```
Disconnected info (separate player complaints)
  -> Extract entities (player, position, situation, symptom)
  -> Build relationships (report -> symptom -> pattern -> adjustment -> drill)
  -> Traverse the graph (multi-hop Cypher)
  -> Discover connections (several players, one cause)
  -> Produce useful insight (what to change, who does what, what to practise)
```

Core loop: `Report -> Detect -> Explain -> Fix -> Assign -> Train -> Feedback`

Build a useful football intelligence tool, not a generic dashboard or AI chatbot.

Core graph path judges must be able to click through:
`Player -> StruggleReport -> Symptom -> TeamPattern -> TacticalAdjustment -> TacticalPrinciple -> Drill`

## 2. Users and UX rules

Users: students and grassroots players. They will not read paragraphs.

1. Result in 10 seconds: landing button "See the demo team's problem" jumps to diagnosis plus animated pitch.
2. Show, don't write. Cards max 12 words. Icons, arrows, animation. Detail behind "Why?".
3. Key results reachable in 3 taps.
4. One primary action per screen.
5. Motion explains (passing, movement, cause and effect). No decoration-only animation.
6. Mobile first (test 390px width first): no horizontal overflow, touch-friendly controls, readable text and graph nodes, and every essential interaction works without hover.
7. Fast feedback: skeletons, instant button response.
8. If a screen does not lead to an action or an explanation, cut it.

## 3. Hackathon theme fit (be honest in README and video)

| Area | Our answer | Strength |
|---|---|---|
| Hallucinations / missing context | Recommendations come only from graph evidence. LLM extracts and phrases, never invents evidence. Missing evidence shown as "insufficient evidence". | Strong |
| Connecting fragmented information | Separate reports from separate players become one team pattern. | Primary |
| Fraud detection | Not a fit. Do not claim it. | Skip |
| Explainable AI | Every recommendation shows its path and the Cypher that produced it. | Strong |
| Real-time intelligence | A new report changes the diagnosis on the next query. | Moderate to strong |

Why a graph: SQL can store reports but the cause structure and inspectable multi-hop path are awkward. Vector search finds similar wording, not shared causes. An LLM alone gives plausible advice with no evidence and can contradict itself. Relate stores the cause structure, aggregates across players by traversal, returns the evidence path, and extends by adding edges. (Be honest in README that SQL could model parts of this.)

## 4. Scope

Four main pages plus a small **entry screen** (Start free, Join with team code, Try demo). Access is by team code with roles (section 4A). No email or password login in the MVP. The README documents this access model and its limits honestly.

| Page | Contents |
|---|---|
| Entry screen | Three big buttons: Start free (create team), Join with code, Try demo. Not counted as a main page. |
| Squad | Player cards for the whole roster, up to 40 (number, position, small attribute bars, report count). Starters and bench are separate rows. Leaders see an Add player button. Roles show as small badges. |
| Struggles | Fast flow: pick player, tap situation icon, tap symptom, optional short text, visibility toggle (Private / Leaders / Team), submit. Then animation of the report joining the graph. |
| Intelligence | Diagnosis card, graph explorer with Cypher drawer, recommendation, interactive pitch, Action Board |
| Training Ground | Graph-selected drills, timed session bar, mini setup diagrams, coaching points |

Out of scope unless explicitly approved: social features, public profiles, chat, payments or subscriptions, external football data integrations, AI-generated tactical evidence, analytics unrelated to the core loop.

Not building: email or password login, OAuth, payments, per-person invite links, real-time collaboration, match video, GPS tracking, social network, drag-and-drop formation simulator (stretch: tap two players to swap).

## 4A. Teams, access and roles

**Goal:** any team can start free, get a private team code, and let its members in. Everything inside a team is private to that team.

### Flows
- **Start free:** enter team name and your display name. You become the **Owner**. The app shows the team code and a one-time **recovery key** (save it).
- **Join with code:** enter the code and your display name. Then either claim an unclaimed player on the roster or create a new player. New members start as **Player**.
- **Try demo:** enter the public demo team code to explore a seeded team. Only the demo team has a role switcher so judges can view each role.
- **Roster size:** up to 40 players. Each player has a status: starter, bench, or reserve. The pitch shows starters. Others appear in a bench strip. A coach who does not play is a staff member (`playing=false`), shown in the member list but not on squad cards or the pitch.

### Roles (highest to lowest)
Owner > Coach > Captain > Vice-captain > Player

Limits (defaults, change in config): 1 Owner, up to 3 Coaches, 1 Captain, up to 2 Vice-captains, unlimited Players.

### Permissions

| Action | Owner | Coach | Captain | Vice-captain | Player |
|---|---|---|---|---|---|
| View team, squad, diagnosis, pitch, training | Yes | Yes | Yes | Yes | Yes |
| Submit own report, edit own profile, update own fragments | Yes | Yes | Yes | Yes | Yes |
| See who sent Leaders-visibility reports | Yes | Yes | Yes | Yes | No |
| Edit lineup, formation, starters and bench | Yes | Yes | Yes | Yes | No |
| Add players to roster | Yes | Yes | Yes | Yes | No |
| Remove players | Yes | Yes | Yes | No | No |
| Create and assign fragments | Yes | Yes | Yes | Yes | No |
| Grant or revoke roles | Coach, Captain, VC, Player | Captain, VC, Player | VC, Player | No | No |
| Rotate or revoke team code, remove members | Yes | Yes | No | No | No |
| Transfer ownership, delete team | Yes | No | No | No | No |

### Granting rules
- You can only grant, change, or revoke roles **strictly below your own**, and only for members strictly below your own role.
- Nobody can demote or remove the Owner. Ownership moves only by explicit transfer by the Owner.
- The highest-priority person (Owner, then Coach, then Captain) decides who holds each role.

### Team code rules
- 8 characters from an unambiguous alphabet. Stored hashed, never in the graph, never in git.
- Shown in full only on creation and rotation. If lost, a leader with permission rotates it.
- Optional expiry. Join attempts are rate-limited per IP and per code. Wrong codes give a generic error.
- Rotating the code stops new joins with the old code but does not remove existing members.

### Sessions
- Opaque random token in an httpOnly cookie, stored hashed in SQLite, with expiry (default 30 days). Sign out ends it.
- A member on a new device joins with the code again and claims their roster player. The Owner can recover Owner access on a new device with the recovery key.

### Report visibility
Each struggle report has a visibility: **Private** (only the author sees it; never counted), **Leaders** (counted in team patterns; names visible to Owner, Coach, Captain, Vice-captain), **Team** (counted; visible to everyone in the team). Pattern counts show players as numbers to non-leaders when visibility is Leaders.

### Where data lives
- **SQLite `data/access.db`:** teams, code hashes, members, roles, sessions, join attempts. Role is stored here only, so there is one source of truth.
- **Relate graph:** football data. Team and Player nodes, reports, patterns, fragments. A Player node holds `memberId` only. The API attaches the role from the access store.

### Enforcement
- All permission checks live in one module (`services/access.py`) and run on the backend. Hiding a button in the UI is never the only protection.
- `teamId` comes from the session. Every Cypher query is scoped by it.

### Honest limits (put these in the README)
This is lightweight access control for a hackathon, not full authentication. A team code is a shared secret: anyone who learns it can join as a Player. There is no email verification, password reset, or account recovery apart from the Owner recovery key. Real email login is future work.

## 4B. Engineering boundaries and evidence rules

### Layers
`Routes -> Services -> Queries / Relate client`
- Routes validate requests and shape responses.
- Services hold application logic and permission checks.
- `queries.py` owns all Cypher. `relate_client.py` owns all Relate communication. `schema.py` holds shared graph definitions.
- Never scatter Relate calls or Cypher across routes, UI, or components.

### Graph integrity
- Relate runs for real, with persistent data at `data/graph.rl` (or the documented path). No in-memory substitute, no fake graph responses, no silent fallback to mock data.
- The explorer must show actual Relate results. A static graph that only looks interactive is not allowed.
- Schema changes require, in order: update this Blueprint, update seed data, update queries, update tests, note compatibility impact. Never add nodes or relationships speculatively.

### Pattern and evidence rules
- A valid shared pattern needs at least 3 distinct players, at least 2 distinct symptoms, and reports with visibility Leaders or Team.
- Repeated reports from one player never inflate the player count (always count distinct players).
- Every pattern result exposes: supporting symptoms, distinct players, supporting reports, linked adjustment, principle and drills, and an **evidence strength** label from this explicit rule: Strong = 5 or more distinct players, Moderate = 3 or 4, below 3 = insufficient evidence (no pattern shown). No hidden scoring.
- Mappings `Pattern -> Adjustment -> Principle -> Drill` come from predefined, documented seed data.
- If evidence is insufficient: show "insufficient evidence", say what is missing, and offer the manual report flow. Never invent a diagnosis.
- Keep evidence (reports, counts, graph paths) visually separate from interpretation (the explanation and advice) in the UI.

### The LLM must never
Invent reports, create graph evidence, decide that a pattern exists, override Cypher results, or state unsupported conclusions. It may only suggest candidate symptoms from the fixed taxonomy, behind a flag, with user confirmation.

### Player switching
There is no impersonation. Members act as themselves. Only the demo team has a role switcher, so judges can view the app as each role. Switching never bypasses permissions.

## 5. Graph model

Put `teamId` on team-scoped nodes. Scope every query by it.

Nodes: Team, Player, StruggleReport, Symptom, TeamPattern, TacticalAdjustment, TacticalPrinciple, Drill, Fragment, FragmentFeedback.

```
(Team)-[:HAS_PLAYER]->(Player)
(Player)-[:SUBMITTED]->(StruggleReport)
(StruggleReport)-[:MAPS_TO {confidence, method}]->(Symptom)
(Symptom)-[:MAY_INDICATE {weight}]->(TeamPattern)
(TeamPattern)-[:SUGGESTS]->(TacticalAdjustment)
(TacticalAdjustment)-[:ADDRESSES]->(TacticalPrinciple)
(TacticalPrinciple)-[:IMPROVED_BY]->(Drill)
(TacticalAdjustment)-[:BROKEN_INTO]->(Fragment)
(Fragment)-[:ASSIGNED_TO]->(Player)
(Fragment)-[:USES]->(Drill)
(Fragment)-[:HAS_FEEDBACK]->(FragmentFeedback)
```

Key properties:
- Team: id, name, format, createdAt
- Player: id, name, position, squadStatus (starter|bench|reserve), playing (true|false), memberId (nullable until claimed)
- StruggleReport: id, text, category, visibility (private|leaders|team), createdAt, source
- TacticalAdjustment: id, name, plus `lanes` list `{from, to, type: safe|through|switch, order, label}` and `moves` list `{slot, dx, dy}` (presentation data the pitch draws)
- Fragment: id, text, kind (player|practice|check), status (todo|doing|done), ownerId
- Drill: id, name, duration, players, setup data, rules, coachingPoints

Roles, team codes, and sessions are not in the graph (see section 4A).

Three layers matter: what a player experiences (report), the football concept (symptom), the broader problem (pattern).

## 6. Pattern detection (core feature)

Illustrative Cypher. Validate syntax against the installed Relate version first.

```cypher
MATCH (t:Team {id: $teamId})-[:HAS_PLAYER]->(p:Player)
      -[:SUBMITTED]->(r:StruggleReport)-[:MAPS_TO]->(s:Symptom)
      -[:MAY_INDICATE]->(pattern:TeamPattern)
WHERE r.visibility IN ['leaders', 'team'] AND r.createdAt >= $since
WITH pattern,
     count(DISTINCT p.id) AS playerCount,
     count(DISTINCT s.id) AS symptomCount,
     collect(DISTINCT r.id) AS reportIds,
     collect(DISTINCT p.id) AS playerIds
WHERE playerCount >= $minPlayers AND symptomCount >= $minSymptoms
RETURN pattern.name, playerCount, symptomCount, reportIds, playerIds
ORDER BY playerCount DESC
```

Thresholds: at least 3 distinct players, at least 2 distinct symptoms. Only reports with visibility Leaders or Team count; Private reports never do. `$teamId` always comes from the session.

Rules:
- The graph computes the pattern. The LLM never decides or invents evidence.
- Below threshold: show "insufficient evidence" and what is missing.
- Live proof for the demo: submit one more report, rerun, count and evidence change.

## 7. Seed data (synthetic only)

- 1 demo team with 15 players (11 starters plus bench), seeded members with roles (Owner, Coach, Captain, Vice-captain, Players), and a public demo code. During the demo, add a 16th player live to show the roster is not capped at 15.
- 8 to 10 reports: 3 build-up connectivity, 2 defensive positioning, 2 finishing, 1 pressing, 1 to 2 spare for the live demo.
- Taxonomy: 12 to 15 symptoms, 4 to 5 patterns, 6 to 8 principles, 6 to 8 adjustments (each with lanes and moves), 10 to 12 drills.
- Build-up connectivity must emerge from real traversal, never hardcoded.

Example: Centre-back "cannot find passing options" (lack of passing outlets), central midfielder "struggles receiving under pressure" (receiving under pressure), right winger "feels isolated" (wide-player isolation).

## 8. Fragments (usability feature)

Every finding is split into small, owned, checkable pieces.

| Level | Example | Owner |
|---|---|---|
| Pattern | Build-up connectivity weakness | Team |
| Adjustment | DM drops between centre-backs | Captain |
| Player fragment | DM: scan before receiving, offer angle to each CB | DM |
| Practice fragment | 4v2 rondo, 10 min | Squad |
| Check fragment | After 2 sessions, do players find passing options? | Captain |

Action Board (inside Intelligence): cards with what, who, status (To do / Doing / Done), tap feedback (clear / unclear, helped / not yet). Feedback writes back to the graph. A struggle report is also split on submission into situation, phase, zone, and pressure fragments, which become entities and edges.

## 9. Design system

Stack: Next.js, TypeScript, Tailwind, shadcn/ui, Framer Motion, SVG pitch, Cytoscape.js or react-force-graph, Lucide icons. Backend: Python, FastAPI. Graph: Relate (persistent store).

The user supplies a 21st.dev theme for the landing page, saved at `/docs/THEME_SOURCE.md` before Phase 6. It is the source of truth for tokens.

Three modes via `data-theme="dark|light|vibrant"` on the root, saved in localStorage, switcher always in the top bar. All colours are CSS variables in `theme.css`:

`--bg --surface --surface-2 --text --text-muted --primary --accent --good --warn --bad --lane-safe --lane-through --lane-switch --pitch-a --pitch-b --pitch-line`

- Dark: charcoal, deep green, high contrast.
- Light: white and soft grey, green accents.
- Vibrant: saturated neon green, electric blue, hot orange, still readable.

The pitch stays green in every mode (different shades). Check text contrast in each mode.

## 10. The pitch (visual centrepiece)

Professional SVG pitch used in Intelligence and on the landing demo.

Look:
- Full markings: halfway line, centre circle, penalty areas, six-yard boxes, spots, arcs, corner arcs.
- Mown stripes in two greens, subtle texture and soft lighting.
- Player tokens: circle with number, position label, role icon, soft shadow.
- Left panel: formation chips (4-3-3, 4-2-3-1, 4-4-2, 3-5-2) with tiny shape previews. Right panel: "What changes", max 3 icon chips. On mobile these become a bottom sheet.
- Top bar: Now / Fix toggle and Play button.
- Bench strip under the pitch lists bench and reserve players (view only in MVP; swapping is the tap-to-swap stretch).

Behaviour (MVP):
- Choosing a formation animates tokens with spring motion.
- Now / Fix shows current vs recommended shape; moved tokens glow briefly.
- Play animates a ball along numbered lanes step by step; each receiving token pulses.
- Lane styles: safe pass = solid with arrowhead; through ball = dotted curve with larger arrowhead; switch of play = long dashed line.
- Tap a token: tiny card with role, one instruction, one icon. Tap a lane: highlight and 3-word label (for example "CB to DM").
- Highlights fade in sequence so the eye follows the story.
- Respect `prefers-reduced-motion`: swap animation for instant state changes with clear highlights.
- The pitch visualizes the detected adjustment only. It must not imply evidence the graph does not support.

Data: formation coordinates in `formations.json` (percent x/y per slot). The graph chooses which adjustment applies; the pitch only draws its lanes and moves.

## 11. Architecture

```
Next.js frontend (Squad, Struggles, Intelligence, Training)
        |
   FastAPI backend
   |        |          |
 Relate    LLM        Rule engine
(persistent) (optional)  (thresholds, drill filtering)
        |
 Cypher results -> recommendation assembly -> UI
```

- Backend owns the Relate instance. Browser never touches the store.
- `relate_client.py` is the only module that talks to Relate. All Cypher lives in `queries.py`.
- Persistent store at `data/graph.rl` (or documented path). Commit a sample store for judges.
- Access layer: SQLite (`data/access.db`, Python standard library) for team codes, members, roles, sessions. All permission checks in `services/access.py`. Football data stays in Relate. Do not commit `access.db`; the seed script recreates the demo team and demo code.
- LLM (optional, flagged): maps free text to up to 3 symptoms from the fixed taxonomy; user confirms by tap; manual picker always available; never writes evidence.

Folder structure:

```
/backend/app/{main.py, relate_client.py, schema.py, queries.py, routes/, services/}
/backend/seed/{seed_graph.py, data/*.json}
/backend/tests
/frontend/{app, components}
/data
/docs
README.md  BLUEPRINT.md  AGENTS.md  PROGRESS.md
```

## 12. Phases (one at a time; the user types `next` between them)

Effort = Gemini reasoning level, if Antigravity exposes one. Model name and settings are unverified; treat as recommendations. If a Low or Medium phase fails twice, raise one level.

| Phase | Name | Effort |
|---|---|---|
| 0 | Setup and scaffold | Low |
| 1 | Relate foundation | High |
| 2 | Knowledge graph seed | Medium |
| 3 | Graph reasoning queries | High |
| 4 | Teams, access and roles | High |
| 5 | Backend API | Medium |
| 6 | Design system, themes, landing | Medium |
| 7 | Squad and Struggles pages | Low to Medium |
| 8 | Intelligence: diagnosis and graph explorer | High |
| 9 | Interactive pitch | High |
| 10 | Action Board and Training Ground | Medium |
| 11 | LLM extraction (optional) | Medium |
| 12 | Polish, responsiveness, performance | Medium |
| 13 | README, demo, submission | Low |

### Pre-phase input check (applies to every phase)

Each phase below has a **Needs from you** line. The protocol:

1. At the end of every phase, the agent's report includes a line `Before Phase N+1 I need: ...` listing that phase's required inputs, or `Nothing needed.` This lets the user supply files before typing `next`.
2. When `next` arrives, the agent first checks that every required input for the new phase exists (file present and not empty, or answer given).
3. If a required input is missing, the agent stops and asks one specific question. It never invents the missing item, never substitutes a placeholder, and never starts the phase.
4. Optional inputs: if absent, the agent states the default it will use in one line and proceeds.


**Phase 0: Setup and scaffold.**

**Needs from you:** nothing. Agent checks that Node, npm and Python are installed and reports what is missing. Confirm the project folder is the football project.

Build: folders, empty FastAPI app, Next.js with Tailwind, shadcn/ui, Framer Motion, PROGRESS.md, README stub, .gitignore. Done when: required scaffold exists, backend starts, frontend builds, typecheck passes, `PROGRESS.md` exists, and `/graphify .` has been run and its map inspected.

**Phase 1: Relate foundation.**

**Needs from you:** (required) the official Relate install and usage docs link or text, and the Relate mode the hackathon requires. Save them in `/docs/RELATE_DOCS.md` or paste in chat. Without these the agent must stop.

Build: `relate_client.py`, persistent store, script that writes, reads, restarts, reads again; syntax notes in `docs/relate-notes.md`; schema for all node and edge types. Done when: Relate runs locally, the client connects, data persists across a restart, basic graph operations and a multi-hop query succeed, and errors are surfaced, not swallowed. If Relate cannot do something assumed here, stop and report. Do not fake it.

**Phase 2: Knowledge graph seed.**

**Needs from you:** nothing required. Optional: preferred demo team name and player names (synthetic only).

Build: seed JSON and edges per section 7, plus the demo team (15 players, 11 starters plus bench), seeded members with roles, the public demo code, and reports with mappings. The roster model must allow more than 15 players. Done when: all required entities and relationships exist, the seed runs twice with no duplicates, counts match the JSON, and the data can be queried and verified.

**Phase 3: Graph reasoning queries.**

**Needs from you:** nothing. Uses Phase 1 syntax notes and Phase 2 data.

Build: pattern detection, evidence retrieval, path query pattern to drill, fragment decomposition. Done when: build-up appears with 3+ distinct players and 2+ symptoms; repeated reports from one player do not inflate the count; Private reports are excluded; adding a spare report changes the count; evidence and query results are inspectable; below threshold returns "insufficient evidence" and no fabricated pattern.

**Phase 4: Teams, access and roles.**

**Needs from you:** nothing required. Optional: preferred team-code format. Default: 8 characters, unambiguous letters and digits, shown like `FC7K-9PQ2`. The public demo team code defaults to `DEMO2026`.

Build: the access layer from section 4A. SQLite access store (Python standard library) in `data/access.db` for teams, members, sessions, and join attempts. Create-team flow (creator becomes Owner, gets the team code and a one-time recovery key). Join-with-code flow (display name, claim an unclaimed roster player or create a new one). httpOnly cookie sessions. One module (`services/access.py`) holding the role hierarchy and permission checks. Role grant and revoke respecting the hierarchy, ownership transfer, code rotation and revoke, rate-limited joins. Add and remove players (roster up to 40, status starter, bench, reserve). Demo team with a public code. Done when tests prove: a wrong code is rejected and rate-limited; a Player cannot read another team's data or leaders-only reports; a Player cannot grant roles; a Coach cannot grant Owner; a Captain cannot change a Coach; ownership transfer works; rotating the code invalidates the old one; every graph query takes `teamId` from the session, never from client input; the roster can grow past 15 players; sessions persist across requests; Private reports are never returned to other users and never counted in patterns; role escalation and Owner removal are blocked.

**Phase 5: Backend API.**

**Needs from you:** nothing.

Build: every route sits behind the access guard from Phase 4 and takes `teamId` from the session. Routes for squad (including add and remove player), create report (symptom mapping plus situation fragments), intelligence (patterns, evidence, path, Cypher text), training, fragments (assign, status, feedback). Compact JSON. Done when: team, roster, report, pattern, fragment and drill endpoints exist and are tested; validation and error responses are consistent; team scoping and permissions are enforced; a new report via API changes the intelligence result.

**Phase 6: Design system, themes, landing.**

**Needs from you:** (required) the 21st.dev theme code saved at `/docs/THEME_SOURCE.md` (component code, colours, fonts, Tailwind config). Optional: logo and team or product name. Before writing any UI code, the agent checks the file exists and has content. If missing or empty, it stops and asks. It never invents a theme.

Build: read THEME_SOURCE.md, `theme.css` with three modes, switcher, shared components (button, card, chip, bottom sheet, skeleton), top bar and nav, landing page and entry screen (Start free, Join with code, Try demo) wired to the Phase 4 endpoints, with the "See the demo team's problem" button. Done when: the entry screen works, four-page navigation works, all three modes work with readable text, 390px layout has no horizontal overflow, controls are accessible, and reduced-motion is respected.

**Phase 7: Squad and Struggles pages.**

**Needs from you:** nothing.

Build per section 4. Done when: the roster shows all players including more than 15; actions respect roles; a report can be submitted in under 30 seconds on a phone with manual symptom selection and visibility controls; it appears in the graph; empty and error states are handled.

**Phase 8: Intelligence diagnosis and graph explorer.**

**Needs from you:** nothing. Optional: preferred look for the explorer.

Build: big diagnosis card with player count and contributor avatars; explorer with colour-coded node types, animated path highlight, node click cards, "Show Cypher" drawer, evidence behind "Why?". Done when: patterns come from real Cypher; evidence is visible and separated from interpretation; a judge can click from a report to a drill and see the real query; the no-evidence state is handled; each pattern links to its adjustment, principle and drill.

**Phase 9: Interactive pitch.**

**Needs from you:** nothing required. Optional: default formation and any reference image of the pitch style you like.

Build everything in section 10, wired to the graph-selected adjustment. Done when: formation switching animates, Now/Fix works, Play runs with correct lane styles and lanes update for each state, tokens are tappable, reduced-motion is respected, and it looks right in all modes and on a phone.

**Phase 10: Action Board and Training Ground.**

**Needs from you:** nothing. Optional: any real drills you want included.

Build: fragment cards with status and feedback; drills from the query; session timeline bar; mini setup diagrams (cones, players, arrows) with 3 to 4 short coaching points. Done when: fragments can be assigned; status and feedback persist in the graph; permissions are enforced (players update only their own fragments, leaders assign); drills come from the query and connect to patterns or principles, not a hardcoded list.

**Phase 11: LLM extraction (optional).**

**Needs from you:** a decision to run or skip this phase. If running: the LLM provider and an API key placed in `.env` (never committed).

Build per section 11. Done when: the feature is off by default; manual symptom selection is always available; extraction returns candidate symptoms only; unsupported symptoms are rejected or reviewed; the LLM cannot create or change graph evidence; errors fall back to manual entry; disabling the key leaves the app fully working. If skipped, say so in the README and do not block the MVP.

**Phase 12: Polish.**

**Needs from you:** a short list of anything that felt wrong when you tried the app on your phone. Optional.

Build: consistent micro-animations, empty and error states, touch checks, speed, contrast and focus, reduced-motion option, remove anything that does not help a user act. Stretch: tap-to-swap on pitch. Done when: the demo flow runs smoothly three times in a row in each mode; four pages work on mobile and desktop with no horizontal overflow; loading, empty and error states are complete; accessibility issues are addressed; no unneeded dependencies or dead code remain; full verification passes.

**Phase 13: README, demo, submission.**

**Needs from you:** (required) the public GitHub repo URL, confirmation it is public with topics `relate` and `relate-neo4j-hackathon`, and the demo video link once recorded. Optional: screenshots you want featured.

Build: README (below), schema diagram, graph-vs-alternatives table, screenshots, committed sample store, clean-clone test, repo topics `relate` and `relate-neo4j-hackathon`, demo video. Done when: a fresh clone runs with the documented commands; the access model, permissions table, demo team code and limitations are documented; architecture and environment variables are documented; the README satisfies section 15; and the final graph map is updated with `/graphify .`.

## 13. Schedule (from Nov 22, 2026)

| Window | Phases |
|---|---|
| Nov 22 to 28 | 0 to 4 (graph, queries, team access) |
| Nov 29 to Dec 3 | 5 to 8 (API, themes, Squad and Struggles, Intelligence) |
| Dec 4 to 7 | 9 to 10 (pitch, Action Board, Training) |
| Dec 8 to 9 | 11 to 12 (optional LLM, polish) |
| Dec 10 | 13, submit |

Grab the official Relate docs while Phase 0 runs and save them to `/docs/RELATE_DOCS.md`, so Phase 1 does not wait on you.

This schedule is tight after adding team access. If behind, cut in this order: Phase 11 (LLM), access extras (Vice-captain and Coach granularity, claim flow, code expiry; keep team code with Owner, Captain, Player), pitch extras, drill diagrams (use icons and text). Never cut Phases 1, 3, 4 core (team code plus per-team scoping), 8, 13.

## 14. Demo video script (1 to 2 minutes)

1. Open with the problem and why a graph is needed.
2. Entry: create a team (or enter the demo code), show the team code, then Squad with the roster and role badges.
3. Struggles: three players submit different problems.
4. Show nodes and edges created in Relate.
5. Run the Cypher: build-up connectivity found from distinct-player evidence.
6. Explorer: click the path from report to drill.
7. Pitch: Now / Fix, then Play the passing lanes.
8. Action Board: mark a fragment done, leave feedback.
9. Training session from graph-selected drills.
10. Close: scattered player complaints became one connected diagnosis, then small tasks each person can do.

## 15. README checklist

1. Product overview and features
2. Problem and audience
3. Relate mode used and why
4. Graph model, schema diagram, relationships
5. Graph vs simpler alternatives (honest)
6. Architecture and tech stack
7. Prerequisites
8. Install steps and environment variables
9. Relate setup and location of the persistent store
10. Seed instructions
11. Run commands
12. Test and verification commands
13. Team access model, roles and permissions table
14. Demo team code and demo limitations
15. Privacy and security notes (including that team-code access is not full authentication)
16. Example Cypher queries
17. Demo walkthrough, screenshots, video
18. Known issues

## 16. Submission checklist

- Public GitHub repo with topics `relate` and `relate-neo4j-hackathon`
- Persistent Relate store inspectable
- Public demo team code in the README so judges can enter without signing up
- Relate genuinely running, not mocked
- Setup works from a clean clone
- 1 to 2 minute video
- Note: Devpost main page lists Creativity 10, Relate 30, Functionality 25, Usefulness 20, Documentation 15, but the Official Rules page reportedly says equal weights. Ask organizers, and do not neglect any category.

## 17. Risks

- Relate is new: syntax may differ from examples here. Prove write, query, persistence in Phase 1.
- Heavy UI plus real graph is a lot: pitch and explorer must be excellent, everything else lean.
- Taxonomy-driven mapping can look hardcoded: show edges are data and results change when data changes.
- Do not present recommendations as proven diagnoses. State confidence.
- Team access adds real scope. Keep it lightweight: team code, a few roles, backend-enforced checks. Do not add email, passwords, or OAuth.
- Data isolation bugs are the worst failure here. Test that one team can never read another's data.
- Unverified tools: Ponytail, Ralph Loop, Omniroute, Graphify commands and the Gemini model name must be confirmed in your own setup.

## 18. MVP definition of done

- A fresh clone runs using documented commands.
- Entry, team creation, joining and access control work.
- Four main pages work end to end; the roster supports up to 40 players.
- Reports persist in real Relate. Cypher identifies evidence-based patterns that are team-scoped and privacy-safe.
- The explorer exposes real Cypher and evidence.
- The pitch animates Now, Fix and Play with correct passing lanes.
- Fragments persist status and feedback. Drills connect to tactical principles.
- Dark, light and vibrant themes work. The mobile experience is usable.
- Required verification passes. Never report a check as passed unless it ran successfully.
- No required feature is mocked or bypassed.

**Operating principle:** build the full required product, keep the implementation minimal, never invent evidence, verify every phase, stop at completion.