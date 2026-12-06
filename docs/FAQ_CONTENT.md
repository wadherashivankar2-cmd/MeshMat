# Position FAQ Content Guide

## Structure

- `frontend/lib/faq/types.ts`: Defines the 8 position groups (`GK`, `CB`, `FB`, `DM`, `CM`, `AM`, `WIDE`, `ST`), `FILLED_GROUPS`, `EXPECTED_ENTRY_ORDER`, and `FaqEntry`.
- `frontend/lib/faq/positions.ts`: Maps app position codes (`GK`, `CB`, `LB`, `RB`, `LWB`, `RWB`, `DM`, `CM`, `AM`, `LM`, `RM`, `LW`, `RW`, `SS`, `ST`) to the 8 FAQ groups.
- `frontend/lib/faq/content/<locale>/<group>.ts`: Per-group FAQ entries. English (`content/en/`) is the canonical source for entry order, IDs, and fallback text.
  - `content/en/shared.ts` defines the 2 shared `improve` entries and the `others` entry once, imported by every group.
  - Each group exports 10 entries in fixed order: 5 `position`, 2 `improve`, 2 `roles`, 1 `others`.
- `frontend/lib/faq/loader.ts`: Dynamically imports the requested group and locale so `/improve` initial bundle size stays small. Falls back to English per entry when a locale lacks an entry, preserving English order and IDs.
- `frontend/lib/faq/validator.ts`: Enforces structure, plain-language rules, and content restrictions.
- `frontend/components/faq/PositionFaq.tsx`: Accessible accordion and inline AI coach panel.

## Plain-Language Limits

- **Question:** Maximum 70 characters.
- **Answer (filled groups and shared `improve` entries):**
  - Plain text or an array of at most 4 short steps (no HTML, no markdown).
  - Total length: **30 to 60 words**.
  - Average sentence length: **at most 14 words**.
  - Maximum sentence length: **22 words**.
  - Address the reader as "you", keep one idea per sentence, explain any football term in the same sentence, and include a short concrete example from play.
  - No medical, injury, diet, supplement, or medication advice, and no `%` signs.
- **Unfilled groups:** Ship all 10 entries with final questions and the exact answer `"Coming soon."` for `position` and `roles` entries. (All 8 position groups are now filled; the `"Coming soon."` fallback remains supported in `loader.ts` and `validator.ts`.)

## Adding a Group or Language

- **Fill an existing group:** Edit `frontend/lib/faq/content/en/<group>.ts`, replace `"Coming soon."` with plain-language answers, add the group code to `FILLED_GROUPS` in `frontend/lib/faq/types.ts`, and run `npx vitest run`.
- **Add a new FAQ language:**
  1. Create `frontend/lib/faq/content/<locale>/<group>.ts` exporting a `PartialFaqLocaleMap` keyed by the English entry IDs.
  2. Register its dynamic imports in `LOCALE_GROUP_LOADERS` inside `frontend/lib/faq/loader.ts`.
  3. Ensure all UI keys exist in `frontend/lib/locales/<locale>.ts`.

Non-English FAQ text is machine-translated and not reviewed by native speakers.

## UI Locale Keys

All 26 locale files in `frontend/lib/locales/*.ts` include:

- `faq.heading`
- `faq.group.position`
- `faq.group.improve`
- `faq.group.roles`
- `faq.othersButton`
- `faq.comingSoon`
- `faq.coachTitle`
- `faq.coachNote`
- `faq.coachPlaceholder`
- `faq.coachSend`
- `faq.coachCounter`
- `faq.coachRemaining`
- `faq.coachBusy`
- `faq.coachLimit`

### Topic Browser UI Keys (`faq.topics.*`)

- `faq.topics.intro`
- `faq.topics.searchLabel`
- `faq.topics.searchPlaceholder`
- `faq.topics.resultsCount` (uses `{count}` in a neutral format)
- `faq.topics.emptyTitle`
- `faq.topics.emptyAction`
- `faq.topics.back`
- `faq.topics.backToQuestions`
- `faq.topics.startingPoints`
- `faq.topics.questionCount` (uses `{count}` in a neutral format)
- `faq.topics.notHereLink`
- `faq.topics.loadError`
- `faq.topics.retry`
- `faq.topics.browserError`
- `faq.topics.somethingElse`
- `faq.topics.somethingElseSub`
- `faq.topics.privacyNote`
- `faq.topics.minCharsHint` (uses `{min}`)
- `faq.topics.continue`
- `faq.topics.suggestionsTitle`
- `faq.topics.noAskCoach`
- `faq.topics.localLimitReached`
- `faq.topics.name.aerial`, `faq.topics.name.passing`, `faq.topics.name.defending`, `faq.topics.name.attacking`, `faq.topics.name.ball-winning`, `faq.topics.name.positioning`, `faq.topics.name.first-touch`, `faq.topics.name.dribbling`, `faq.topics.name.shooting`, `faq.topics.name.pressing`, `faq.topics.name.communication`, `faq.topics.name.decision-making`

## Content Governance (Topic Browser)

- Every entry in `frontend/lib/faq/topics/content/en/<topic>.ts` currently ships with `reviewStatus: "unreviewed"` (enforced by `validateTopicEntries`).
- To mark an entry as reviewed in the future, update `TOPIC_REVIEW_STATUS` or the entry schema in `frontend/lib/faq/topics/schema.ts` only after a qualified coaching/editorial review.
- All entries must remain generic, original plain-language coaching principles, free of copied text, statistics/percentages, and any injury, diet, supplement, or medication advice.
