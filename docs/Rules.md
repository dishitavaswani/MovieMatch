# Development and evaluation rules

Read [AGENTS.md](../AGENTS.md) and [Memory](Memory.md) first. The following contracts describe the current product. If requirements change, update the contract, tests and affected docs together.

## Room contracts

1. Enforce eligibility on the server. Keep [browser filtering](../public/preferences.js) and [catalogue filtering](../catalog.js) aligned. An empty category is unrestricted, choices within it are alternatives and required categories intersect across people. A preferred language influences ranking. Cinema remains required when selected.
2. Keep draft and confirmation state distinct. Reopening invalidates prior confirmations. A conflict must be resolved before exposing cards. Preserve the first-swipe lock even when all recorded votes have been undone.
3. Validate seat, next movie ID and vote value. Preserve group reservations during adaptive selection. Pass and watched both remove a suggestion. Watched contributes no binary training label. Do not assume that an unchosen suggestion was disliked.
4. Keep individual star submissions hidden until everyone rates. After the first rating, block changes to the pick and undo. Reject changes to submitted ratings. Apply completed feedback once and reconstruct profiles in chronological order. Preserve the original forecast for evaluation.
5. Keep credentials and raw histories local. The browser stores seat tokens. The server stores identifiable room state in `.data/`. Never paste room snapshots, invitations, tokens or individual pilot histories into tracked documentation.

## Checks for future changes

| Change | Verification |
| --- | --- |
| Runtime or API | Run `npm test`. [Setup tests](../setup.test.js) exercise the HTTP lifecycle, preference revisions, group capacity, ratings and ranking. Use an isolated `MOVIEMATCH_DATA_DIR` for manual fixtures. |
| Personalization and retrieval | [Model tests](../model.test.js) cover vetoes, reservations, symmetry, language preferences, decay, refill and fallbacks. Check both pair and group paths. |
| Learned models | [Attention](../attention.test.js) checks gradients and seat permutations. [SASRec](../sasrec.test.js) checks order, cold titles, history limits, gradients and calibration. Compare against the same replay controls. |
| Browser changes | Exercise two independent browser contexts and a shared-device room. Verify draft edits, conflicts, reconnects, swipe gestures, keyboard input, ratings and narrow layouts. Node tests alone do not verify visual behavior. |
| Documentation | Resolve relative links, verify script names against [package.json](../package.json), check saved metrics against their source reports and inspect the diff for unintended changes. |

## Reproduction runbook

Serving and testing use bundled artifacts. Training and replay commands may replace checkpoints or reports. Check existing changes before running them. Preserve original dataset terms and the exclusions in [.gitignore](../.gitignore).

- **Inputs** — The catalogue trainer reads `movies.csv`, `ratings.csv`, `links.csv` and `tags.csv` in `data/ml-latest-small/`. Neural training also reads `data/ml-32m/ratings.csv`. [Content encoding](../scripts/content.py) opens `ml-32m/tags.csv` inside `data/ml-32m.zip` and uses the appropriate exclusion list. Keep the supplied base catalogue available.
- **Pair experiments** — `npm run train:neural` trains the standard checkpoint. `npm run train` builds the catalogue with neural share 0.75. `npm run evaluate` and `npm run evaluate -- --test-pairs` evaluate distinct pair splits. `train:ranking` and `train:content` are separate experiments. See [README](../README.md) for ordering and historical comparisons.
- **Replay** — `npm run simulate:32m` prepares replay-specific artifacts using Node and Python and runs the replay. Cached scripts assume these exist. Pair diagnostics include `choices`, `retrieval`, `diagnose`, `preferences`, `refill` and `fixed`. `simulate` uses the earlier benchmark path.
- **Groups** — Run `npm run groups` or `npm run welfare` for the original or Nash comparison. Use `train:attention` before `attention` and `train:sasrec` before `sequential` when regenerating learned weights. Prefix these script names with `npm run`.
- **Audit** — With cached catalogue and excluded IDs, `npm run train:cohort` streams 32M ratings. `npm run audit` runs both matched trials and generates the report. `node scripts/audit-report.js` alone rewrites the Markdown from saved JSON and checks baseline agreement. `npm run feedback` reads local rooms and computes pair-oriented measures. Avoid applying its two-person star average to groups.

## Reporting discipline

- Keep later ratings out of model inputs. Track exclusions, split, candidate availability, feedback policy, group sizes, random draws and denominators. Hold the evaluation probe out of updates. Use only the simulated choice for learning.
- Distinguish star RMSE, pair Precision@5, member like rate, unanimity and Brier score. A lower Brier score means less squared probability error. A one-point change from 55% to 56% is one percentage point.
- For the [group audit](../scripts/groups.js), use 30 nights, five matched trajectories and choice probabilities 40/25/15/10/10 percent. Report chronological likes on nights 2–30. Worst-member and gap metrics use all 30. Use the fixed ten-title probe at 0, 10, 20 and 30 nights.
- Compare policies on the same pools where possible. Disclose expanded pools. Perfect hindsight is conditional on the pool and choice probabilities. First-position diagnostics reuse existing histories. Paired intervals are approximate within each size. Participants recur across sizes.
- **Known limits** — Simulated choices and inferred filters differ from real group decisions. Do not promote an experimental model solely on an aggregate score. Document trade-offs and unresolved issues in [Phases](Phases.md).
