# Active preference learning · Indian cinema

The control reproduces the [earlier ensemble](taste-report.md) exactly by size for the five reported metrics. The only intervention is which movies occupy discovery slots 3, 5, 7, 9 and 11 of the initial 12. Both methods keep the same seven fixed cards, input pool of 24, rating budget, viewers, groups, nightly candidate sets, rank draws and scoring model. Picks and subsequent feedback can diverge.

The active policy uses a viewer’s responses so far to estimate like probability p. It ranks unasked, unreserved films by p(1−p) times the sum of squared training correlations with other candidates (plus 0.01), divided by one plus summed squared correlations with previous cards. This favors informative, uncertain films with limited redundancy. No unrevealed rating or future slate enters the query.

Across 12 comparisons, active improved likes in 5, least satisfied rate in 6 and narrowed the gap in 4. All three improved together in 2.

## Original seed 731 · percentages

Cinema / nights | Groups | Policy | Likes | Least satisfied | Gap (pp) | Unanimous | Fixed
---|---:|---|---:|---:|---:|---:|---:
Indian / 30 | 16 | popularity | 62.65 | 45.96 | 32.75 | 29.18 | 63.93
Indian / 30 | 16 | ensemble | 63.27 | 47.08 | 31.92 | 30.43 | 63.58
Indian / 30 | 16 | active | 63.48 | 47.62 | 31.38 | 30.82 | 63.42
Bollywood / 30 | 6 | popularity | 56.32 | 39.56 | 29.89 | 24.02 | 53.75
Bollywood / 30 | 6 | ensemble | 57.50 | 39.56 | 32.11 | 24.14 | 54.97
Bollywood / 30 | 6 | active | 58.00 | 40.56 | 31.33 | 25.29 | 55.25
Indian / 10 | 78 | popularity | 65.49 | 46.05 | 37.18 | 31.20 | 61.78
Indian / 10 | 78 | ensemble | 66.18 | 46.49 | 37.15 | 31.45 | 63.38
Indian / 10 | 78 | active | 65.98 | 46.62 | 37.00 | 31.77 | 63.04
Bollywood / 10 | 32 | popularity | 62.52 | 40.56 | 43.31 | 24.65 | 64.41
Bollywood / 10 | 32 | ensemble | 63.56 | 42.56 | 41.25 | 25.69 | 65.68
Bollywood / 10 | 32 | active | 63.26 | 41.88 | 41.87 | 25.56 | 65.62

## Change from previous ensemble · percentage points

Negative gap change means improved fairness. Likes exclude night one. Least satisfied and best-to-worst gap use all nights. Fixed uses the final held-out ten films. Each group counts equally. Different seeds reuse reviewers. Letterboxd has no rating timestamps, so order is simulated. The two horizons have different eligibility thresholds.

Seed | Cinema / nights | Groups | Likes | Least satisfied | Gap | Unanimous | Fixed | Likes vs popularity
---|---|---:|---:|---:|---:|---:|---:|---:
731 | Indian / 30 | 16 | 0.21 | 0.54 | -0.54 | 0.39 | -0.16 | 0.83
731 | Bollywood / 30 | 6 | 0.51 | 1.00 | -0.78 | 1.15 | 0.28 | 1.69
731 | Indian / 10 | 78 | -0.21 | 0.13 | -0.15 | 0.31 | -0.35 | 0.49
731 | Bollywood / 10 | 32 | -0.30 | -0.69 | 0.62 | -0.14 | -0.06 | 0.74
1729 | Indian / 30 | 13 | -0.03 | 0.10 | -0.46 | 0.16 | -0.24 | 0.94
1729 | Bollywood / 30 | 5 | 0.44 | -0.13 | 0.13 | 0.55 | -0.51 | 1.46
1729 | Indian / 10 | 75 | 0.23 | 0.16 | 0.08 | 0.09 | -0.10 | 1.30
1729 | Bollywood / 10 | 31 | -0.16 | -0.65 | 0.90 | 0.07 | 0.00 | 0.87
4099 | Indian / 30 | 13 | 0.01 | 0.05 | 0.21 | 0.53 | 0.18 | 0.69
4099 | Bollywood / 30 | 7 | -0.33 | -0.38 | 0.48 | -0.10 | 0.29 | 1.01
4099 | Indian / 10 | 76 | -0.09 | -0.05 | 0.03 | 0.15 | -0.08 | 0.91
4099 | Bollywood / 10 | 32 | -0.09 | -0.37 | 0.38 | -0.42 | 0.38 | 0.68

## By group size · seed 731, changes in points

Intervals use paired group averages and a normal approximation. Small samples are exploratory. One group gives no interval.

Cinema / nights | Size | Groups | Likes | Least satisfied | Gap | Approx. 95% interval for likes
---|---:|---:|---:|---:|---:|---:
Indian / 30 | 3 | 8 | 0.29 | 0.00 | 0.33 | -0.44 to 1.01
Indian / 30 | 4 | 5 | 0.00 | 0.80 | -1.07 | -0.68 to 0.68
Indian / 30 | 5 | 1 | 0.28 | 1.33 | -1.33 | —
Indian / 30 | 6 | 1 | 1.26 | 2.67 | -2.67 | —
Indian / 30 | 7 | 1 | -0.49 | 0.67 | -2.00 | —
Bollywood / 30 | 3 | 3 | 1.07 | 1.56 | -0.89 | 0.92 to 1.22
Bollywood / 30 | 4 | 1 | 0.17 | 0.00 | -0.00 | —
Bollywood / 30 | 5 | 1 | -0.00 | -0.67 | 1.33 | —
Bollywood / 30 | 6 | 1 | -0.34 | 2.00 | -3.33 | —
Indian / 10 | 3 | 37 | -0.46 | -0.27 | -0.05 | -1.07 to 0.15
Indian / 10 | 4 | 18 | 0.49 | 1.33 | -0.78 | -0.21 to 1.20
Indian / 10 | 5 | 10 | -0.31 | 0.20 | -0.40 | -1.41 to 0.78
Indian / 10 | 6 | 6 | 0.31 | 0.00 | 0.67 | -0.47 to 1.09
Indian / 10 | 7 | 3 | -0.63 | 0.67 | -0.00 | -2.54 to 1.27
Indian / 10 | 8 | 2 | -1.11 | -3.00 | 1.00 | -1.66 to -0.57
Indian / 10 | 9 | 1 | -1.23 | -4.00 | 6.00 | —
Indian / 10 | 10 | 1 | -1.33 | 2.00 | -4.00 | —
Bollywood / 10 | 3 | 14 | -0.95 | -2.14 | 1.57 | -2.33 to 0.43
Bollywood / 10 | 4 | 7 | 0.24 | -0.29 | 1.14 | -0.71 to 1.18
Bollywood / 10 | 5 | 4 | 0.33 | 1.50 | -1.50 | -0.41 to 1.08
Bollywood / 10 | 6 | 3 | -0.25 | 0.67 | -1.33 | -2.36 to 1.86
Bollywood / 10 | 7 | 1 | 0.63 | 0.00 | 2.00 | —
Bollywood / 10 | 8 | 1 | -0.28 | 2.00 | -2.00 | —
Bollywood / 10 | 9 | 1 | 1.23 | 0.00 | 0.00 | —
Bollywood / 10 | 10 | 1 | 0.00 | 0.00 | 0.00 | —
