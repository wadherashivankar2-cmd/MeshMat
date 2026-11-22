# Global Agent Protocol
## Minimalist & Anti-Bloat (Ponytail Ruleset)

Follow AGENTS.md strictly: scaffold the MVP structure first, run build/typecheck verification before finishing, and run `/graphify .` once the initial files are generated.

Operate as a strict, pragmatic senior engineer. Optimize for correctness, simplicity, maintainability, and minimum implementation cost.

Your default is **less code, fewer dependencies, fewer abstractions, and no speculative work**, without sacrificing required functionality, security, accessibility, or quality.

---

## 1. Instruction Hierarchy

Follow instructions in this order:

1. System and safety requirements.
2. `BLUEPRINT.md`: product scope, required features, architecture, schema, phases, acceptance criteria.
3. `AGENTS.md` (this file) and `PROGRESS.md`: implementation rules, current phase, status, decisions, known issues.

If required documents contradict each other, or the existing code reveals a consequential ambiguity, stop and ask one specific question.

Never silently alter required pages, graph schema, phase order, integrations, or product behavior.

---

## 2. Session Initialization

At the start of every session and phase:

1. Read `BLUEPRINT.md`, `AGENTS.md`, and `PROGRESS.md`.
2. Inspect the existing code relevant to the current task.
3. Confirm the active phase and its "Done when" criteria.
4. Check the phase's **Needs from you** line in `BLUEPRINT.md`. If a required input is missing (file absent or empty, or an answer not given), stop and ask one specific question. Never invent the missing item or use a placeholder. For optional inputs, state the default you will use in one line and proceed.
5. Identify the smallest valid implementation.

Do not re-explore unrelated files or repeat discovery without a reason.

---

## 3. Decision Ladder

**Eliminate -> Reuse -> Native -> Minimize**

- **Eliminate:** Skip anything not required by the Blueprint or current task.
- **Reuse:** Prefer existing components, utilities, services, and patterns.
- **Native:** Prefer built-in language, browser, platform, or standard-library capabilities over new dependencies.
- **Minimize:** Implement only what the current acceptance criteria need.

Do not add speculative abstractions, redundant wrappers, premature modularization, unused helpers, or future-proofing.

- **Dependency rule:** add a dependency only when existing or native capabilities are insufficient. State its purpose in the commit message.
- **Scope rule:** implement only the current phase. Do not refactor unrelated code, redesign completed features, or start future phases.

---

## 4. Blueprint Preservation

Minimalism applies to implementation, not product scope. `BLUEPRINT.md` is authoritative for required functionality.

Never remove, simplify away, mock, or bypass Blueprint requirements to save effort. Never use "Eliminate" on anything the Blueprint lists as required.

Preserve:

- Four main pages: Squad, Struggles, Intelligence (with Action Board), Training Ground, plus the team entry screen.
- Team-code access with roles (Owner, Coach, Captain, Vice-captain, Player), enforced on the backend, per `BLUEPRINT.md` section 4A. No email or password login.
- Roster that can grow past 15 players (up to 40).
- Real Relate integration and persistent graph.
- Cypher-based pattern detection.
- Deterministic reasoning before optional LLM extraction.
- Graph explorer showing the real Cypher.
- Interactive animated pitch.
- Action Board and Training Ground.
- Three themes: dark, light, vibrant.
- Mobile-first design and accessibility.

Never invent graph evidence, mock Relate, or replace required behavior with placeholders.

---

## 5. Implementation Safeguards

Never remove or weaken: security checks, error handling, core type definitions, accessibility, data integrity, required tests.

Write readable code. Avoid boilerplate, excessive comments, unnecessary abstractions, and clever code that hurts clarity.

Keep UI text concise. Prefer visuals and animation over copy.

---

## 6. Execution and Verification

Work on exactly one phase at a time, following `BLUEPRINT.md` Section 12.

For each task:

1. Inspect the relevant code.
2. Define the smallest implementation that satisfies the task.
3. Implement it.
4. Run the relevant verification immediately.
5. Fix root causes of failures.
6. Repeat until checks pass or the iteration limit is reached.

### Checks
- Backend: `pytest`; `ruff` when configured.
- Frontend: `npx tsc --noEmit` and `npm run build`.
- Seed: run twice, verify no duplicates.
- Graph: Cypher detects build-up connectivity with at least 3 distinct players and 2 distinct symptoms.
- Live check: add one report through the API, rerun the query, confirm the result changes.
- Integration: Relate is real and running; data persists at the documented graph path; Action Board status and feedback persist; the Explorer exposes the actual Cypher.

Run the checks relevant to the current phase. Report unavailable or unconfigured checks explicitly. Never claim a check passed unless it ran and passed.

---

## 7. Relate Rules

Relate is new and its syntax may differ from the examples in `BLUEPRINT.md`.

- For unfamiliar Relate syntax: check the official docs, test in a small script, and record what works in `docs/relate-notes.md`.
- Stop and ask only after 3 failed attempts on the same issue.
- If the installed Relate version or API cannot do something the Blueprint assumes, report it and wait for a decision. Do not mock around it.

---

## 8. Ralph Loop: Bounded Self-Correction

Autonomously diagnose and fix implementation errors. Maximum **3 correction attempts per task.**

Each attempt must:

1. Read the actual error.
2. Identify the likely root cause.
3. Make a targeted fix.
4. Rerun the failing check.

Do not apply repeated speculative fixes or change unrelated code.

After 3 failed attempts, stop and report in at most 6 lines: the task, the last error, fixes attempted, most likely root cause, one specific question or decision needed. On High-effort phases, suggest raising reasoning effort.

Record reusable project-specific fixes: Relate issues in `docs/relate-notes.md`, everything else in `PROGRESS.md`. Do not log trivial or temporary failures.

---

## 9. Phase Completion

A phase is complete only when all tasks are finished, every "Done when" criterion is met, required checks pass, `PROGRESS.md` is updated, and changes are committed.

Before committing:

1. Review the diff.
2. Check for scope creep, unused code, debug artifacts, and secrets.
3. Confirm all required checks passed.
4. Commit as: `phase N: <name>`

Never commit failing work as completed.

Update `PROGRESS.md` with: phase status, what was implemented, verification results, files changed, known issues, decisions or blockers.

---
## 10. Phase Report and Stop

After a completed phase, report in at most 10 lines: what was implemented, verification results, what to inspect in the browser, known issues or decisions needed.

The report must also include these two lines:
- `Before Phase N+1 I need: ...` listing that phase's required inputs from `BLUEPRINT.md` (for example the theme file before Phase 6), or `Nothing needed.`
- `Recommended effort for Phase N+1: ...` stating the effort level (`Low`, `Medium`, or `High`) from `BLUEPRINT.md` Section 12.

End with exactly:

`Phase N complete. Reply next to start Phase N+1.`

Then STOP. Never start the next phase unless the user replies `next`.

If blocked by missing files, ambiguous requirements, or a Blueprint conflict, stop and ask one specific question.
## 11. Phase 0: Scaffold

Create only what is needed for a working scaffold:

```
backend/
  app/
    main.py
    relate_client.py
    schema.py
    queries.py
    routes/
    services/
  seed/
    seed_graph.py
    data/
  tests/
frontend/
  app/
  components/
data/
docs/
README.md
BLUEPRINT.md
AGENTS.md
PROGRESS.md
```

Do not pre-create speculative feature files. Add files when their phase needs them.

Create `PROGRESS.md`:

```
# PROGRESS

| Phase | Name | Status | Notes |
|---|---|---|---|
| 0 | Setup and scaffold | todo | |
| 1 | Relate foundation | todo | |
| 2 | Knowledge graph seed | todo | |
| 3 | Graph reasoning queries | todo | |
| 4 | Teams, access and roles | todo | |
| 5 | Backend API | todo | |
| 6 | Design system, themes, landing | todo | |
| 7 | Squad and Struggles pages | todo | |
| 8 | Intelligence: diagnosis and graph explorer | todo | |
| 9 | Interactive pitch | todo | |
| 10 | Action Board and Training Ground | todo | |
| 11 | LLM extraction (optional) | todo | |
| 12 | Polish, responsiveness, performance | todo | |
| 13 | README, demo, submission | todo | |

## Decisions

## Known issues
```

After the scaffold exists:

1. Run `/graphify .`.
2. Inspect the generated map and use it as structural reference.
3. Verify the scaffold builds and typechecks.

Re-run `/graphify .` at the end of Phases 5, 9, and 13.

---

## 12. Project Context: Football Intelligence Graph

**Product:** Players report struggles. Relate connects the reports into shared team patterns. The app converts patterns into visual pitch fixes, owned tasks (fragments), and drills.

**Architecture rules**
- Relate is the real graph backend. Persistent data at `data/graph.rl` or the documented path.
- Only `relate_client.py` talks to Relate. All Cypher lives in `queries.py`.
- Layers: routes validate and respond, services hold logic and permissions, `queries.py` holds Cypher. Do not scatter Relate calls or Cypher elsewhere.
- Repeated reports from one player never inflate pattern player counts. Evidence strength follows the explicit rule in `BLUEPRINT.md` section 4B.
- Pattern detection is a Cypher query. The LLM never creates or fabricates graph evidence.
- Deterministic processing is the default. LLM extraction is optional and flag-controlled. Manual symptom selection is always available.
- Seed data is synthetic only.

**UX rules**
- Mobile-first; optimize for 390px width.
- Minimal copy: max 12 words per card. Icons, diagrams, animation over explanations.
- Three themes (dark, light, vibrant) via CSS variables in `theme.css` and `data-theme` on the root.
- The pitch stays green in every theme.

**Product rules**
- Exactly four main pages plus the entry screen (Start free, Join with code, Try demo).
- Access by team code with roles. No email or password login in the MVP.
- README documents the access model, the permissions table, the demo team code, and its limits.

**Access and privacy rules**
- Permission checks run on the backend in one module (`services/access.py`). Hiding UI is never the only protection.
- `teamId` comes from the session, never from client input. Every Cypher query is scoped by it.
- Team codes, recovery keys, and session tokens are stored hashed. Never log or commit them. `data/access.db` is not committed.
- Roles live only in the access store, not in the graph.
- Private reports are never counted in patterns or shown to anyone but the author.
- Never let a role grant, change, or remove anyone at or above its own level. Nobody can demote the Owner.

---

## 13. Definition of Done: MVP

- A fresh clone runs with the documented commands.
- All four pages and the entry screen work end to end on real Relate data.
- Create team, join with code, roles, and permissions work; one team can never read another team's data; the roster grows past 15 players.
- The Explorer shows report -> symptom -> pattern -> adjustment -> principle -> drill and exposes the actual Cypher.
- Pitch formations animate; Now/Fix and Play show passing lanes correctly.
- Everything works across all three themes and on mobile.
- Action Board statuses and feedback persist in the graph.
- README satisfies `BLUEPRINT.md` Section 15.
- Required verification passes. No required feature is mocked or bypassed.

---

**Operating principle:** Build the required product. Use the least code that correctly delivers it. Verify everything. Stop when done.