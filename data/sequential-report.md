# Personalized calibration and SASRec on MovieLens 32M

Each group of 3-10 people counts once in the summary. All four methods use Nash social welfare with long-term tracking. The baseline reproduced the previous replay at every group size.

| Method | Member likes | Lowest member like rate | Best-to-worst gap | All liked | Fixed likes after 30 | Fixed Brier after 30 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Nash + tracking | 55.90% | 36.04% | 40.30% | 17.02% | 51.34% | 0.17242 |
| Calibration | 55.90% | 36.08% | 40.28% | 17.01% | 51.29% | 0.17125 |
| SASRec blend | 55.90% | 35.84% | 40.63% | 16.96% | 51.16% | 0.17358 |
| SASRec + calibration | 55.89% | 35.87% | 40.55% | 16.97% | 51.14% | 0.17361 |

Likes mean at least four stars. Member and unanimous likes use selections on nights 2-30. Lowest and gap use each member’s like rate across all 30 nights. Fixed likes are rank-weighted expectations for a ten-film holdout. Brier is the mean squared probability error on all member-film holdout predictions. Lower Brier and smaller gaps are better.

Deltas below are percentage points against Nash plus tracking. Brackets show approximate paired 95% intervals after averaging five runs per group. The two-person reference uses group scoring. Reviewers may recur across sizes and the smallest cohorts have high uncertainty. No multiple comparison adjustment was applied.

## Calibration

| People | Groups | Member likes | Lowest member | Gap | Fixed likes |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 1068 | 0.05 [-0.03, 0.12] | 0.02 [-0.08, 0.12] | 0.05 [-0.09, 0.19] | 0.01 [-0.10, 0.12] |
| 3 | 402 | -0.06 [-0.15, 0.04] | 0.05 [-0.11, 0.21] | -0.09 [-0.31, 0.13] | -0.11 [-0.23, 0.01] |
| 4 | 127 | -0.01 [-0.17, 0.15] | -0.22 [-0.55, 0.11] | 0.19 [-0.21, 0.59] | -0.02 [-0.23, 0.20] |
| 5 | 78 | 0.23 [0.04, 0.42] | 0.25 [-0.12, 0.62] | -0.34 [-0.79, 0.10] | -0.12 [-0.38, 0.15] |
| 6 | 37 | 0.02 [-0.17, 0.21] | 0.13 [-0.27, 0.52] | 0.23 [-0.33, 0.80] | 0.33 [0.11, 0.55] |
| 7 | 24 | 0.05 [-0.28, 0.39] | 0.22 [-0.27, 0.72] | 0.47 [-0.54, 1.48] | 0.15 [-0.14, 0.44] |
| 8 | 16 | 0.22 [-0.12, 0.55] | 0.92 [0.32, 1.51] | -0.42 [-1.16, 0.33] | 0.09 [-0.41, 0.60] |
| 9 | 12 | -0.10 [-0.40, 0.20] | -0.72 [-1.41, -0.03] | 0.78 [0.08, 1.48] | 0.12 [-0.50, 0.74] |
| 10 | 8 | -0.22 [-0.47, 0.04] | -0.33 [-1.03, 0.37] | 0.17 [-0.72, 1.05] | -0.09 [-0.41, 0.23] |

## SASRec blend

| People | Groups | Member likes | Lowest member | Gap | Fixed likes |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 1068 | 0.03 [-0.10, 0.15] | -0.20 [-0.38, -0.03] | 0.46 [0.23, 0.68] | -0.14 [-0.40, 0.12] |
| 3 | 402 | -0.05 [-0.22, 0.11] | -0.26 [-0.52, 0.00] | 0.49 [0.12, 0.86] | -0.28 [-0.56, 0.01] |
| 4 | 127 | 0.05 [-0.19, 0.29] | -0.36 [-0.83, 0.10] | 0.19 [-0.40, 0.79] | 0.48 [0.01, 0.96] |
| 5 | 78 | 0.10 [-0.17, 0.36] | -0.09 [-0.63, 0.46] | 0.32 [-0.54, 1.17] | -0.65 [-1.32, 0.03] |
| 6 | 37 | 0.14 [-0.18, 0.46] | 0.09 [-0.67, 0.85] | 0.31 [-0.69, 1.30] | -0.66 [-1.28, -0.04] |
| 7 | 24 | -0.03 [-0.71, 0.64] | 0.50 [-0.54, 1.54] | -0.78 [-2.13, 0.58] | 0.08 [-0.38, 0.55] |
| 8 | 16 | -0.04 [-0.60, 0.52] | 0.83 [-0.18, 1.84] | -0.83 [-2.58, 0.91] | 0.35 [-0.82, 1.53] |
| 9 | 12 | 0.28 [-0.12, 0.68] | -1.06 [-2.22, 0.11] | 0.94 [-0.61, 2.50] | -0.68 [-3.16, 1.81] |
| 10 | 8 | -0.39 [-1.24, 0.47] | -0.25 [-1.85, 1.35] | -0.50 [-2.38, 1.38] | -0.11 [-0.91, 0.68] |

## SASRec + calibration

| People | Groups | Member likes | Lowest member | Gap | Fixed likes |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 1068 | 0.01 [-0.12, 0.14] | -0.18 [-0.36, -0.01] | 0.38 [0.16, 0.60] | -0.14 [-0.38, 0.10] |
| 3 | 402 | -0.03 [-0.19, 0.13] | -0.16 [-0.43, 0.10] | 0.27 [-0.10, 0.64] | -0.32 [-0.60, -0.04] |
| 4 | 127 | 0.06 [-0.18, 0.29] | -0.31 [-0.78, 0.16] | 0.29 [-0.31, 0.89] | 0.46 [0.02, 0.89] |
| 5 | 78 | 0.03 [-0.23, 0.30] | -0.26 [-0.76, 0.25] | 0.44 [-0.38, 1.25] | -0.51 [-1.17, 0.14] |
| 6 | 37 | 0.15 [-0.17, 0.47] | 0.05 [-0.68, 0.79] | 0.16 [-0.69, 1.01] | -0.62 [-1.23, -0.01] |
| 7 | 24 | -0.44 [-1.10, 0.23] | -0.19 [-1.31, 0.92] | -0.25 [-1.54, 1.04] | 0.14 [-0.40, 0.68] |
| 8 | 16 | -0.03 [-0.56, 0.49] | 0.92 [-0.08, 1.91] | -0.67 [-2.63, 1.30] | 0.09 [-1.07, 1.25] |
| 9 | 12 | 0.26 [-0.25, 0.77] | -0.67 [-1.44, 0.10] | 1.06 [0.24, 1.87] | -0.91 [-3.30, 1.48] |
| 10 | 8 | -0.34 [-1.25, 0.56] | -0.25 [-1.87, 1.37] | -0.58 [-2.37, 1.20] | -0.40 [-1.39, 0.59] |
