# What limits group recommendations?

Each group counts equally across 704 groups of 3–10. Five matched choice trajectories per group, 30 nights each. Like rate is the mean fraction of viewers giving the pick at least four stars on nights 2–30. The baseline matches the previous sequential replay at every size. Two-person results are in the JSON only.

With ten fresh titles, uniform choice averages 41.37%. The original first recommendation averages 62.35% along the simulated histories. Weighting ranks 1–5 by 40/25/15/10/10 gives 55.86%. Perfect hindsight under those same probabilities reaches 67.12%. Only 43.96% of pools contain even one unanimous like. Hindsight uses ratings for evaluation only. First-rank performance does not simulate a different feedback history.

## Results in percent

From nights 2–10 to 21–30, uniform choice falls from 46.64% to 37.51%. Even hindsight ranking falls from 72.47% to 63.15%. Later pools are harder even without any model updates.

Strategy | Nights 2–10 | 11–20 | 21–30 | Overall | Unanimous | Least satisfied | Gap (pp) | Fixed before | Fixed after
---|---:|---:|---:|---:|---:|---:|---:|---:|---:
Nash + tracking | 60.88 | 55.06 | 52.27 | 55.90 | 17.02 | 36.04 | 40.30 | 51.36 | 51.34
Score all ten | 60.87 | 55.05 | 52.25 | 55.89 | 17.01 | 36.02 | 40.35 | 51.38 | 51.32
Frequent viewers only | 60.84 | 55.03 | 52.07 | 55.81 | 16.74 | 35.07 | 41.84 | 51.47 | 51.47
Blend, all ten | 61.25 | 55.38 | 52.56 | 56.23 | 17.14 | 35.91 | 40.94 | 51.55 | 51.56
Nash + four random | 64.02 | 58.00 | 55.04 | 58.85 | 19.17 | 38.89 | 39.97 | 51.36 | 51.32
Nash + four ranked | 66.46 | 60.19 | 57.43 | 61.18 | 21.21 | 41.32 | 39.45 | 51.36 | 51.22
Blend + four ranked | 67.04 | 60.70 | 57.94 | 61.72 | 21.57 | 40.97 | 40.79 | 51.55 | 51.49

Least satisfied and best-to-worst gap use all 30 nights per trajectory. Fixed is the expected top-five like rate on the same ten unseen titles before and after feedback. No carryover enters that probe.

## Matched changes in percentage points

Size | Groups | Baseline % | Blend vs baseline | Blend + ranked vs baseline | Blend + ranked vs random carry | Blend + ranked vs Nash + ranked
---|---:|---:|---:|---:|---:|---:
3 | 402 | 56.90 | 0.22 [0.05, 0.39] | 5.75 [5.45, 6.05] | 2.77 [2.53, 3.01] | 0.47 [0.26, 0.68]
4 | 127 | 56.15 | 0.31 [0.04, 0.58] | 6.10 [5.63, 6.57] | 3.05 [2.68, 3.42] | 0.67 [0.36, 0.99]
5 | 78 | 55.44 | 0.45 [0.15, 0.75] | 5.60 [5.08, 6.11] | 2.84 [2.34, 3.34] | 0.33 [-0.09, 0.75]
6 | 37 | 52.48 | 0.87 [0.48, 1.25] | 6.11 [5.42, 6.80] | 3.08 [2.41, 3.76] | 1.06 [0.49, 1.63]
7 | 24 | 51.43 | 0.46 [-0.13, 1.06] | 5.64 [4.83, 6.46] | 2.84 [2.00, 3.68] | 0.37 [-0.16, 0.90]
8 | 16 | 52.12 | 0.33 [-0.15, 0.81] | 5.63 [4.66, 6.60] | 3.09 [2.14, 4.04] | 0.44 [-0.32, 1.19]
9 | 12 | 52.38 | 0.82 [0.36, 1.28] | 6.12 [4.84, 7.41] | 3.14 [2.24, 4.05] | 0.99 [0.47, 1.51]
10 | 8 | 48.83 | 0.53 [-0.40, 1.45] | 5.44 [3.95, 6.93] | 3.47 [2.82, 4.13] | 0.89 [0.50, 1.28]

Approximate paired 95% intervals use one average per group within size. Users recur across sizes. Large groups have few examples. These are exploratory estimates on prolific reviewers with substantial title overlap. MovieLens records individual ratings, not joint choices or real group satisfaction.

The blend averages each personal estimate with the four-star rate from frequent reviewers outside the replay exclusion list, smoothed toward the neural movie prior with 40 pseudo-ratings. It ranks all eligible titles with Nash, feedback, diversity and exploration. The frequent-viewer-only control simply sorts by that smoothed rate.

Carryover adds four titles from the preceding ten fresh titles, excluding the pick. Selection uses either uniform sampling without replacement or the top four after reranking before feedback. Titles expire after one extra night. No future titles or held-out ratings inform selection. The catalog available in the live app is already much larger, so this gain applies to the restricted replay only.
