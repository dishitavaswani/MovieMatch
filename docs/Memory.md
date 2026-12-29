# MovieMatch session memory

Read this first, then [AGENTS.md](../AGENTS.md) and the documents relevant to the task.

## Current handoff

**Catalog poster audit** — [Report](../data/poster-report.md). All 26,190 runtime primaries matched successful image checks after updating 470 URLs. 398 original entries lacked confirmed image responses. 24,794 now have alternate sources. Do Shikaari was visually checked after an untyped response. 97 entries have no unambiguous metadata match. Image availability cannot guarantee correct artwork. All 37 tests passed. Restart existing servers to load the new index.

**Temporary Cloudflare sharing** — README now documents exposing the local server with a Quick Tunnel; invite copy no longer assumes everyone is on the same Wi-Fi. `cloudflared` 2026.12.2 is available locally. No public tunnel was started or tested. Keep both local processes running while sharing, and only share the temporary URL with trusted people.

**Lagaan poster** — TMDB 19666 now uses a visually verified TMDB poster instead of the conflicting IMDb mapping. Movie cards fall back to title and year. Decorative grid remains on setup. Catalogue lookup and 35 tests passed. Restart existing servers to reload the catalogue.

**Personalized feature attention** — [Replay](../data/feature-attention-report.md) against equal metadata weights completed for 12 seed/cohort runs. Likes rose in 11 of 20 pooled settings and all three measures improved in five. At 12 swipes Hindi fairness improved at both horizons but 10-night likes fell 0.18 points. Indian adaptive 30-night likes rose 0.20 points, worst likes rose 0.41 and gap fell 0.22. All 35 tests passed. Remain offline pending independent validation. Seeds and sizes reuse reviewers.

**Metadata reproducibility** — All 12 JSON files reproduced byte for byte. The [consistency table](../data/rich-report.md#consistency-across-three-seeds) shows all three pooled metrics improving in one of 20 comparisons. No setting improved all three on more than one seed. Seven targeted tests passed. Retain offline status.

**Screening room and film metadata** — Redesigned pair setup, room sharing and shared visual styles. Verified setup in Chrome at desktop and 390px, with 34 Node tests passing. Full cross-device pilot pending. Unslop was unavailable locally. [Metadata replay](../data/rich-report.md) completed all 12 runs. At 12 swipes Indian and Hindi likes improved by 0.09 and 0.05 points at 10 nights but fell 0.33 and 0.25 at 30 nights. Keep this experiment offline. Theme/style coverage and independent validation remain open.

**Variable active learning** — [Offline comparison](../data/variable-report.md) of 5, 12, 20, 30 and adaptive opening swipes. All 12 controls reproduced saved metrics exactly and 33 tests passed. Adaptive vs 12 changed likes by +0.02 and -0.39 percentage points for Indian cinema (10 and 30 nights), +0.08 and -0.04 for Hindi. Hindi worst-member likes improved by 0.36 and 0.30 points, but adaptive required over 13 swipes on average there. No consistent benefit across cohorts. Keep live behavior unchanged and validate with independent viewers before rollout.

**Active preference learning** — Offline only. The active policy beat popularity in all 12 pooled comparisons but beat the existing ensemble on member likes in only five. All three key metrics improved together twice. See [active replay](../data/active-report.md). Keep the previous strategy pending fresh validation.

**Personalization follow-up** — [Matched report](../data/taste-report.md). The equal blend beat popularity in 12/12 pooled replays and the previous neural scorer in 10/12. Gains vary by size and Bollywood fairness declined over 30 nights. Offline only.

**Earlier experiment** — Trained Indian and Hindi neural models on matched Letterboxd ratings. See [report](../data/india-report.md). Thirty simulated nights gave +9.54 and +4.04 percentage points against expanded MovieLens across 16 and 6 groups. Local popularity nearly matched the models. The source lacks timestamps. The 10-night sensitivity check covers sizes 3–10. Live weights unchanged. Both downloads matched publisher hashes and all 27 existing tests passed.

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
Expanded training and five evaluation arms ran twice with identical hashes across seven outputs. All 27 tests passed. The default group lift was 0.013 percentage points on matched expanded pools. See data/expanded-report.md. Keep the replay-only checkpoint separate from production.
