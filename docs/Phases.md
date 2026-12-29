# Development phases and evidence

This is a functional history reconstructed from code, reports and development discussions. The phases describe capabilities, without assigning speculative dates or release versions.

| Phase | Status | Delivered evidence and remaining limits |
| --- | --- | --- |
| 1. Shared movie discovery | Implemented | [Browser](../public/app.js) and [server](../server.js) support invitation, local handoff, independent swipes, mutual matches and selection. |
| 2. Historical ratings and personalization | Implemented | [Catalogue training](../scripts/train-movielens.js) fits collaborative features from latest-small. [Personal model](../model.js) learns from genre seeds and responses. The README reports validation RMSE 0.84036 stars against 1.03631 for the global mean. |
| 3. Neural and content experiments | Implemented with offline comparisons | [Neural trainer](../scripts/train-neural.js) uses 32M histories and separate like/pass representations. The live configuration includes content. Pairwise loss remains experimental. On 1,130 comparison pairs, Precision@5 was 60.78% baseline, 60.48% ranking, 61.06% content and 60.69% together. |
| 4. Adaptive discovery and memory | Implemented | Watched feedback, adaptive cards, star ratings, persistent individual and partnership state, incremental updates and decay. [Repeated-night replay](../scripts/simulate-nights.js) evaluates feedback independently of UI. Long-term gains remain uncertain. |
| 5. Candidate quality | Implemented and offline | [Retrieval](../retrieval.js) merges personal candidates, diversifies and explores. [Choices](../scripts/choices.js), [diagnosis](../scripts/diagnose.js), [refill](../scripts/refill.js) and [fixed comparisons](../scripts/fixed.js) separate choice behavior and changing availability. |
| 6. Joint setup | Implemented | Strict and soft languages, film industries, genre seeds, live drafts, overlap, conflict recovery, edit and reconfirmation before swiping. [Setup tests](../setup.test.js) protect these transitions. |
| 7. Groups and repeated fairness | Implemented | 3–10 participants, five results, ratings and repeat rooms. [Welfare comparison](../data/welfare-report.md) covers original, Nash, tracking and combined policies. Tracked Nash remains the default. |
| 8. Learned aggregation | Optional | [Attention comparison](../data/attention-report.md) reports 55.94% member likes for attention and 55.85% for fairness-trained attention. Fairness training narrowed their gap from 41.24 to 40.96 percentage points. |
| 9. Calibration and sequences | Optional | [Sequential report](../data/sequential-report.md) shows calibration reduced fixed Brier from 0.17242 to 0.17125 while chronological likes stayed at 55.90%. SASRec plus calibration scored 55.89%. |
| 10. Plateau audit | Implemented locally and offline | [Frequent-viewer statistics](../scripts/train-cohort.js) cover 692 outside reviewers and 1,011,801 ratings. The blend is selectable. Four-title carryover is replay-only. See below. |
| 11. Documentation and learning | In progress | Six project references and root agent guidance created. Lesson 1 covered architecture and the request-to-feedback path. Lesson 2 on MovieLens preprocessing is next in the proposed learning sequence. |

## Latest matched replay

The [audit report](../data/audit-report.md) summarizes 704 equally weighted groups of sizes 3–10. Pair results are separate. The smallest and largest sizes contributed 402 and 8 groups respectively. Each group needs 310 later commonly rated titles. These participants have unusually extensive histories.

| Strategy | Member likes | Least satisfied member | Unanimous |
| --- | ---: | ---: | ---: |
| Default on ten fresh films | 55.90% | 36.04% | 17.02% |
| Blend on ten fresh films | 56.23% | 35.91% | 17.14% |
| Default plus four random films | 58.85% | 38.89% | 19.17% |
| Default plus four ranked films | 61.18% | 41.32% | 21.21% |
| Blend plus four ranked films | 61.72% | 40.97% | 21.57% |

The last row improves member likes by 5.82 percentage points over the first. The same-ten blend gain is only 0.33 points. Ranked carryover chooses four unselected fresh titles for one extra night. Default ranking with ranked carryover served the least satisfied viewer slightly better than the blend with ranked carryover.

**Known issue** — Even uniform choice fell from 46.64% early to 37.51% late. The default fixed probe moved from 51.36% to 51.34%. The blend with carryover went from 51.55% to 51.49% on the probe. Candidate availability explains much of the apparent change. More feedback has yet to show sustained fixed-pool improvement.

## Windows startup

Implemented locally. The sign-in shortcut starts the server and the desktop shortcut opens or starts it. Both returned the MovieMatch homepage using one listener in a manual shortcut test. A new Windows sign-in remains untested.

## Room access follow-up

Explicit pair and group creation now confirms the new code before preferences. Join with code has a separate form. Implemented the shared Rooms menu and inline errors. Verified pair and group transitions in separate Chrome contexts against one temporary server. Physical device and firewall testing remains open.

Added a Cloudflare Quick Tunnel runbook for temporary public access without deployment and updated invite copy to work across networks. The tunnel was not started; public-device testing remains open.

## Live catalogue and swiping

Added 75 recent titles, poster lookup and adaptive stopping. The threshold is uncalibrated. The fixed historical audit does not measure the new experience.

## Multilingual discovery

Implemented the multilingual supplement, language rotation and simplified confirmation. Bollywood coverage rose from 346 to 3,400 titles. The catalogue is a snapshot. Genre features remain part of the model and historical experiments.

## Concurrent swiping

Implemented independent swipe pacing and shared queue extensions. Two isolated Chrome sessions advanced concurrently beyond the initial batch.

Completed legacy room migration and verified the visible swipe status in Chrome.

## Next decisions

**Active selection tested** — [Twelve matched runs](../data/active-report.md) reproduced all original controls. The initial 30-night improvements were inconsistent across seeds. No rollout.

**Personalization replay completed** — See the [three-seed comparison](../data/taste-report.md). Resolve mixed group-level results and validate fairness with fresh real sessions before rollout.

**Indian cinema experiment completed** — [Matched runs](../data/india-report.md) used separate Letterboxd fits for all Indian titles and Hindi alone. With 310 jointly rated movies required, sizes 3–7 and 3–6 respectively qualified. A separate 10-night sensitivity run covered all sizes. Confirm the small advantage over local popularity in real groups before considering rollout.

**Expanded model experiment completed** — [Matched results](../data/expanded-report.md) show 6,220 extra neural items including 1,065 Bollywood films. The default group policy gained 0.013 percentage points on the same 702 expanded groups. Only 14 additional film slots appeared across 210,600 chronological candidates. No production model change was made.

- **Planned by the user** — Pause feature work, study the code and test with a few people. Capture group size, language constraints, chosen rank, voluntary feedback, decision time and usability problems. Check repeat nights with the same people.
- **Incomplete** — Real-world pilot outcomes, device coverage and measured long-term learning. No acceptance threshold has been agreed.
- **Proposals only** — Compare more informative swipe selection with existing adaptive discovery, stronger online updates with current incremental profiles, and learned choice probabilities with fixed replay draws. Reassess after the pilot. No rollout is scheduled.
Completed full-poster layouts on swipe and results cards, verified at 360 and 1100 px.
Completed the [variable-length active replay](../data/variable-report.md) across three seeds, two cinema filters and two horizons. Adaptive stopping remains experimental.

Completed the offline [film metadata experiment](../data/rich-report.md) and screening-room visual refresh. Setup inspected at 390 and 1250 pixels. Live recommendation changes and device testing remain separate.
Repeated the 12 rich replay runs and added per-seed accuracy and fairness consistency checks to the metadata report.

Completed offline viewer-specific neural weighting for four metadata fields. [All swipe budgets and three seeds](../data/feature-attention-report.md) compared with equal weights. Live rollout remains deferred.
Corrected the Lagaan poster and replaced generic movie artwork with title and year placeholders.
Completed the catalog-wide [poster audit](../data/poster-report.md) and browser retry handling. Manual visual review of every image remains outside the automated checks.
