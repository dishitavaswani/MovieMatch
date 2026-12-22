# MovieLens 32M group fairness replay

Each group gets equal weight in the summary. The 704 groups of 3-10 include overlapping reviewers across sizes. Membership is disjoint within a size. Two-person results appear separately as a reference.

| Ranking | Members liking the pick | Least satisfied member | Best-to-worst gap | Unanimous likes | Fixed after 30 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 56.11% | 35.89% | 40.89% | 17.19% | 51.51% |
| Nash | 56.09% | 35.80% | 40.84% | 17.09% | 51.55% |
| Tracking | 55.90% | 35.96% | 40.37% | 17.01% | 51.30% |
| Nash + tracking | 55.90% | 36.04% | 40.30% | 17.02% | 51.34% |

Member liking and unanimous likes use nights 2-30. The fixed pool uses rank-weighted expected member likes on ten held-out titles. For each 30-night run we compute each person’s share of choices rated at least four stars. The smallest share is the least satisfied member’s rate. The gap is the largest share minus the smallest. A smaller gap can reflect fewer likes from the most satisfied person.

All differences below are percentage points relative to the original ranking. Brackets show approximate paired 95% intervals, averaging the five trials within each group first. These are exploratory comparisons without a multiple-testing adjustment. Small cohorts make intervals particularly uncertain.

## Nash

| People | Groups | Member likes | Least satisfied | Gap (lower is better) | Fixed after 30 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 1068 | -0.06 [-0.15, 0.04] | -0.03 [-0.16, 0.10] | -0.04 [-0.21, 0.13] | 0.00 [-0.13, 0.14] |
| 3 | 402 | -0.07 [-0.20, 0.07] | -0.05 [-0.27, 0.16] | -0.13 [-0.42, 0.17] | -0.04 [-0.21, 0.14] |
| 4 | 127 | 0.02 [-0.18, 0.23] | -0.09 [-0.47, 0.29] | 0.05 [-0.42, 0.51] | 0.13 [-0.15, 0.40] |
| 5 | 78 | -0.07 [-0.33, 0.19] | -0.03 [-0.47, 0.40] | -0.27 [-0.86, 0.31] | 0.00 [-0.33, 0.33] |
| 6 | 37 | -0.12 [-0.51, 0.26] | -0.68 [-1.35, -0.02] | 1.01 [0.11, 1.91] | 0.47 [-0.19, 1.13] |
| 7 | 24 | 0.15 [-0.21, 0.51] | 0.31 [-0.60, 1.21] | -0.42 [-1.50, 0.66] | -0.16 [-0.52, 0.20] |
| 8 | 16 | 0.67 [0.16, 1.18] | 0.79 [0.02, 1.57] | -0.42 [-1.72, 0.88] | 0.28 [-0.23, 0.79] |
| 9 | 12 | 0.43 [-0.00, 0.86] | -1.06 [-2.23, 0.12] | 1.11 [-0.85, 3.07] | 0.58 [-0.04, 1.20] |
| 10 | 8 | 0.15 [-0.29, 0.58] | -0.75 [-1.59, 0.09] | 0.42 [-0.71, 1.55] | 0.01 [-1.08, 1.10] |

## Tracking

| People | Groups | Member likes | Least satisfied | Gap (lower is better) | Fixed after 30 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 1068 | -0.14 [-0.24, -0.05] | 0.18 [0.06, 0.30] | -0.64 [-0.80, -0.48] | -0.21 [-0.35, -0.07] |
| 3 | 402 | -0.21 [-0.33, -0.08] | 0.10 [-0.10, 0.29] | -0.62 [-0.88, -0.37] | -0.17 [-0.34, -0.01] |
| 4 | 127 | -0.13 [-0.33, 0.06] | 0.09 [-0.23, 0.42] | -0.35 [-0.78, 0.07] | -0.31 [-0.57, -0.05] |
| 5 | 78 | -0.32 [-0.57, -0.07] | -0.11 [-0.53, 0.30] | -0.40 [-0.97, 0.16] | 0.11 [-0.27, 0.50] |
| 6 | 37 | -0.28 [-0.69, 0.13] | 0.09 [-0.66, 0.84] | -0.23 [-1.06, 0.59] | -0.56 [-0.99, -0.13] |
| 7 | 24 | -0.32 [-0.71, 0.06] | -0.17 [-1.17, 0.84] | -0.03 [-1.18, 1.13] | 0.16 [-0.35, 0.68] |
| 8 | 16 | -0.27 [-0.68, 0.13] | 0.88 [0.37, 1.38] | -1.92 [-3.06, -0.77] | -0.48 [-1.20, 0.23] |
| 9 | 12 | 0.04 [-0.42, 0.51] | -0.83 [-2.08, 0.41] | 0.00 [-1.83, 1.83] | -1.66 [-2.97, -0.35] |
| 10 | 8 | -0.19 [-0.91, 0.54] | 0.42 [-0.19, 1.02] | 0.00 [-0.74, 0.74] | -0.50 [-0.95, -0.05] |

## Nash + tracking

| People | Groups | Member likes | Least satisfied | Gap (lower is better) | Fixed after 30 |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 1068 | -0.22 [-0.32, -0.11] | 0.14 [-0.00, 0.28] | -0.69 [-0.88, -0.49] | -0.24 [-0.41, -0.07] |
| 3 | 402 | -0.19 [-0.33, -0.04] | 0.15 [-0.09, 0.39] | -0.65 [-0.96, -0.33] | -0.09 [-0.30, 0.11] |
| 4 | 127 | -0.20 [-0.41, 0.02] | 0.33 [-0.06, 0.71] | -0.57 [-1.05, -0.10] | -0.43 [-0.73, -0.12] |
| 5 | 78 | -0.28 [-0.54, -0.02] | 0.19 [-0.33, 0.70] | -0.82 [-1.53, -0.11] | 0.21 [-0.26, 0.68] |
| 6 | 37 | -0.43 [-0.83, -0.04] | -0.41 [-1.23, 0.41] | 0.11 [-0.91, 1.13] | -0.28 [-0.73, 0.17] |
| 7 | 24 | -0.03 [-0.57, 0.50] | 0.50 [-0.42, 1.42] | -0.42 [-1.69, 0.86] | -0.12 [-0.56, 0.32] |
| 8 | 16 | 0.27 [-0.08, 0.63] | 0.33 [-0.48, 1.15] | -0.87 [-2.50, 0.75] | -0.66 [-1.35, 0.03] |
| 9 | 12 | -0.68 [-0.93, -0.43] | -0.61 [-2.20, 0.98] | -0.56 [-3.17, 2.06] | -1.35 [-3.41, 0.71] |
| 10 | 8 | 0.09 [-0.57, 0.76] | -0.33 [-2.03, 1.36] | 1.25 [-0.69, 3.19] | -0.60 [-1.66, 0.46] |
