# Indian cinema replay

[Letterboxd 140M](https://huggingface.co/datasets/titouann/letterboxd-140M-movies-ratings-2026) provides individual star ratings but no rating timestamps. The Indian subset uses unique TMDB matches to MovieMatch cinema labels. Bollywood follows the app’s Hindi + Indian production definition. Membership is a proxy based on substantial Indian film history and at least four 4+ ratings in the opening 24. It does not establish nationality, stated preferences or a preference over other cinema.

The prior MovieLens audit included just eight Bollywood slots out of 210,600 expanded candidate slots. Restricting MovieLens to Indian titles left only nine reviewers with at least 334 ratings. Even the best triple shared 172 after the first 24. An exact chronological 30-night replay is therefore unavailable.

## Method

- Seed 731 permutes histories before looking at targets. Use 12 adaptive swipes from 24 cards. The first two cards inform filters and genre seeds as in the historical benchmark. Time comes from simulated positions, one day per step. Real viewing order and time decay cannot be validated here.
- All reviewers meeting the stated history cutoff are held out, including those who do not form groups. Fit the same 24-dimensional, nine-epoch like/pass neural trainer on shorter histories with at least 13 ratings. Each fit uses only the specified Indian or Hindi subset.
- Form groups by shared titles, searching up to 80 candidates per seat without looking at their later scores. Membership is disjoint within each size. Reviewers can recur across sizes. Require ten fresh, jointly rated films per night plus ten unseen fixed probe films. No missing rating is filled in.
- Base is the expanded MovieLens replay model. Local blends 75% newly trained predictions with 25% base when available. Popularity uses training-only four-star rates with five pseudo-likes and five pseudo-passes. All three use identical Nash tracking, language and diversity adjustments and the same feedback updater. Only the initial personal scores change.
- Five matched trajectories sample ranks with 40/25/15/10/10 percent weights. Only the chosen title supplies feedback. Likes are 4+ stars. Average member like rates exclude night one. Least satisfied member and gap use all nights. Fixed measures the final expected like rate on the same ten held-out films.
- Intervals in percentage points use paired per-group differences and a normal approximation. Small samples are exploratory. Each group counts once in the pooled result. Sizes with no qualifying groups receive no score.

## Indian cinema · 30 nights

823858 ratings (435339 Hindi) from 70360 viewers. Training used 523895 ratings (286829 Hindi) from 9432 reviewers on 3967 titles. History cutoff 334. Eligible held-out viewers 216. Matched groups 16.

Size | Groups | Base % | Local % | Change pp | Approx. 95% interval | Popularity %
---|---:|---:|---:|---:|---:|---:
3 | 8 | 53.02 | 62.82 | 9.80 | 7.35 to 12.24 | 62.53
4 | 5 | 57.59 | 67.55 | 9.97 | 6.05 to 13.88 | 67.28
5 | 1 | 43.45 | 50.76 | 7.31 | — | 50.90
6 | 1 | 46.90 | 55.06 | 8.16 | — | 54.02
7 | 1 | 51.82 | 60.79 | 8.97 | — | 60.89
8 | 0 | — | — | — | — | —
9 | 0 | — | — | — | — | —
10 | 0 | — | — | — | — | —

2646 Hindi candidate slots of 4800. Local minus base 9.54 percentage points.

Policy | Likes % | All liked % | Least satisfied % | Gap pp | Fixed %
---|---:|---:|---:|---:|---:
base | 53.39 | 23.28 | 36.42 | 33.08 | 48.34
india | 62.93 | 29.87 | 46.54 | 32.33 | 63.03
popularity | 62.65 | 29.18 | 45.96 | 32.75 | 63.93

## Bollywood · 30 nights

435339 ratings (435339 Hindi) from 48402 viewers. Training used 292241 ratings (292241 Hindi) from 6525 reviewers on 1595 titles. History cutoff 334. Eligible held-out viewers 62. Matched groups 6.

Size | Groups | Base % | Local % | Change pp | Approx. 95% interval | Popularity %
---|---:|---:|---:|---:|---:|---:
3 | 3 | 50.96 | 55.79 | 4.83 | 1.97 to 7.69 | 54.33
4 | 1 | 51.55 | 55.34 | 3.79 | — | 55.52
5 | 1 | 53.93 | 58.07 | 4.14 | — | 57.10
6 | 1 | 60.80 | 62.64 | 1.84 | — | 62.30
7 | 0 | — | — | — | — | —
8 | 0 | — | — | — | — | —
9 | 0 | — | — | — | — | —
10 | 0 | — | — | — | — | —

1800 Hindi candidate slots of 1800. Local minus base 4.04 percentage points.

Policy | Likes % | All liked % | Least satisfied % | Gap pp | Fixed %
---|---:|---:|---:|---:|---:
base | 53.19 | 21.15 | 35.11 | 32.78 | 40.21
india | 57.24 | 24.37 | 40.78 | 30.22 | 53.75
popularity | 56.32 | 24.02 | 39.56 | 29.89 | 53.75

## Indian cinema · 10 nights

823858 ratings (435339 Hindi) from 70360 viewers. Training used 339719 ratings (199245 Hindi) from 8520 reviewers on 3950 titles. History cutoff 134. Eligible held-out viewers 1024. Matched groups 78.

Size | Groups | Base % | Local % | Change pp | Approx. 95% interval | Popularity %
---|---:|---:|---:|---:|---:|---:
3 | 37 | 55.74 | 65.41 | 9.67 | 7.45 to 11.89 | 64.96
4 | 18 | 58.06 | 65.40 | 7.35 | 4.36 to 10.33 | 65.25
5 | 10 | 60.18 | 66.40 | 6.22 | 3.75 to 8.69 | 66.13
6 | 6 | 60.74 | 67.78 | 7.04 | 2.19 to 11.88 | 67.04
7 | 3 | 58.52 | 66.77 | 8.25 | -1.62 to 18.13 | 66.03
8 | 2 | 63.33 | 69.31 | 5.97 | -2.47 to 14.41 | 69.03
9 | 1 | 57.53 | 61.98 | 4.44 | — | 60.74
10 | 1 | 66.89 | 68.00 | 1.11 | — | 69.56

3743 Hindi candidate slots of 7800. Local minus base 8.16 percentage points.

Policy | Likes % | All liked % | Least satisfied % | Gap pp | Fixed %
---|---:|---:|---:|---:|---:
base | 57.69 | 25.04 | 38.82 | 37.23 | 55.08
india | 65.86 | 31.48 | 46.59 | 36.77 | 62.75
popularity | 65.49 | 31.20 | 46.05 | 37.18 | 61.78

## Bollywood · 10 nights

435339 ratings (435339 Hindi) from 48402 viewers. Training used 223713 ratings (223713 Hindi) from 6164 reviewers on 1595 titles. History cutoff 134. Eligible held-out viewers 358. Matched groups 32.

Size | Groups | Base % | Local % | Change pp | Approx. 95% interval | Popularity %
---|---:|---:|---:|---:|---:|---:
3 | 14 | 58.68 | 62.96 | 4.29 | 1.94 to 6.63 | 63.23
4 | 7 | 59.44 | 63.17 | 3.73 | 1.68 to 5.78 | 61.98
5 | 4 | 60.56 | 65.22 | 4.67 | 1.72 to 7.61 | 64.56
6 | 3 | 58.27 | 61.73 | 3.46 | 0.28 to 6.63 | 60.62
7 | 1 | 59.68 | 60.95 | 1.27 | — | 56.83
8 | 1 | 58.89 | 58.33 | -0.56 | — | 55.28
9 | 1 | 63.95 | 66.17 | 2.22 | — | 61.48
10 | 1 | 66.89 | 69.56 | 2.67 | — | 67.78

3200 Hindi candidate slots of 3200. Local minus base 3.77 percentage points.

Policy | Likes % | All liked % | Least satisfied % | Gap pp | Fixed %
---|---:|---:|---:|---:|---:
base | 59.50 | 23.47 | 37.69 | 41.87 | 58.31
india | 63.27 | 25.63 | 41.50 | 42.31 | 65.56
popularity | 62.52 | 24.65 | 40.56 | 43.31 | 64.41
