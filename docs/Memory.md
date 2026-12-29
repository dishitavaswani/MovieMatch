# MovieMatch session memory

Read this first, then [AGENTS.md](../AGENTS.md) and the documents relevant to the task.

## Current handoff

The owner wants to understand the project from first principles and test with friends before expanding it. Pilot feedback has prompted room, catalogue and swipe updates. Lesson 1 traced a room from the frontend through recommendations and feedback. The next suggested lesson is MovieLens 32M data and preprocessing, using actual local examples and beginner-friendly explanations. No pilot results have been supplied.

Startup now upgrades unfinished legacy rooms and preserves existing results. Verified zero remaining unfinished legacy rooms, visible unlimited banner and simultaneous Chrome swipes to cards 15 and 2. All 27 tests passed.

**Latest task completed** — Independent swipe pacing with no shared round barrier. All 27 tests passed. Two isolated Chrome sessions advanced to cards 15 and 2 concurrently. Shared-device play still uses handoff.

**Earlier task** — Expanded the live catalogue from 10,289 to 26,190 unique app IDs including 3,400 Bollywood titles. Removed genre selection from both setup forms and balanced shared opening cards across eligible languages. All 26 tests passed and isolated Chrome sessions confirmed Bollywood setup, posters and automatic results. New titles use fallback scoring. No new accuracy measurement.

**Earlier task** — Recent release snapshot, MetaHub posters and automatic stopping in newly confirmed rooms. Browser checks loaded real 500px posters and opened pair results in both browsers. The 70-point threshold needs pilot validation. Refresh via npm run refresh:movies and restart.

**Prior task** — Split creation from code entry. Explicit creation shows Room created with a code, invitation link and Continue to preferences. Isolated Chrome tests checked the displayed code against the active room and joined from a separate session.

**Earlier room work** — Added a persistent Rooms menu, direct pair setup actions, code or link entry and inline dialog errors. All 25 Node tests passed. Three isolated Chrome sessions verified creation, lowercase code retry, full-room rejection, pasted and opened group invitations and returning to pair mode. The live server served the updated script. Actual cross-device Wi-Fi connectivity and the user's exact original failure remain unverified.

**Earlier documentation validation** — All 25 Node tests passed and 70 relative links were checked.

## Where to resume

| Question | Source |
| --- | --- |
| What does the app promise? | [PRD](PRD.md) |
| How does a request reach a model? | [Architecture](Architecture.md) |
| How should we test or reproduce results? | [Rules](Rules.md) |
| Which experiments worked and what remains? | [Phases](Phases.md) |
| How should screen states and preferences look? | [Design](Design.md) |
| How do I start it? | [README](../README.md), Node 20+, `npm start`, http://localhost:3000 |

## Decisions worth preserving

- Pairs and groups have different recommendation paths. Pairs can show mutual likes and eight predictions. Groups reserve five unseen films and return five picks. The 12/17 setup thresholds reflect this difference.
- Group default remains `combined`. The frequent-viewer blend improved average simulated likes slightly on equal pools but lowered the least satisfied member's rate. Calibration improved probability error without a comparable change in like rate.
- The headline 61.72% requires an expanded replay pool. The same-pool blend scored 56.23% against 55.90%. Use [the audit](../data/audit-report.md) when explaining these numbers. Simulated member likes cannot establish actual group satisfaction.
- Treat room files as sensitive. Local continuity depends on participant tokens and saved room history. Use a trusted network. Recheck the actual server state each session.

## GitHub handoff

The latest update packages the room controls, poster IDs, recent releases, multilingual catalogue, import scripts, continuous swiping, tests and documentation. Keep the raw CSV and room history local.

The update for main bundles the group ranking and UI changes, cohort trainer and model, replay scripts, aggregate results, tests and documentation. All 25 tests passed again before packaging. Keep `data/cohort.json` alongside `group.js` because the module loads it at startup. Raw MovieLens files, local replay caches and private rooms remain excluded.

## Update practice

After each meaningful task, refresh the current handoff with scope, changed behavior, validation actually performed, unresolved issues and the next agreed step. Update [Phases](Phases.md) and the relevant technical or product references. Keep proposals separate from commitments. Avoid storing individual feedback or credentials here.
Poster fix — Replaced cover cropping with contain and separated captions. Isolated Chrome checks passed at 360 and 1100 px with portrait, landscape and tall images on swipe and result cards.
