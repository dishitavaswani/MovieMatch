# Personalization on Indian cinema

The 50/50 ensemble beat local popularity in 12 of 12 pooled comparisons and the previous neural policy in 10. These reuse reviewers and are sensitivity checks, not independent replications. No live change.

## Original matched replays (seed 731)

Member like rates in percent. Differences in percentage points are calculated before rounding. Each group counts once. All original control metrics were checked against the saved [Indian runs](india-report.md).

Cinema / nights | Groups | Popularity | Previous neural | Activity prior | Personal | Ensemble | vs popularity | vs previous
---|---:|---:|---:|---:|---:|---:|---:|---:
Indian / 30 | 16 | 62.65 | 62.93 | 62.90 | 63.27 | 63.27 | 0.62 | 0.34
Bollywood / 30 | 6 | 56.32 | 57.24 | 57.14 | 57.10 | 57.50 | 1.18 | 0.26
Indian / 10 | 78 | 65.49 | 65.86 | 65.40 | 65.66 | 66.18 | 0.69 | 0.33
Bollywood / 10 | 32 | 62.52 | 63.27 | 63.06 | 63.25 | 63.56 | 1.04 | 0.28

The activity prior weights movie like rates toward frequent training reviewers, capped at five, and shrinks toward standard popularity with 30 pseudo-observations. Personal adds correlations of star ratings after subtracting reviewer averages and residual film averages. Correlations are shrunk for sparse overlap. Each viewer starts with their own 12 binary swipes and learns only from their own four-star outcome on each selected movie. The ensemble averages this prediction and the previous neural score. All policies retain the same downstream profile updates, Nash tracking and diversity ranking.

The personal method was evaluated first. The ensemble was added after inspecting the original seed. Alternate seeds change the synthetic order, group composition and choice draws. Letterboxd lacks rating timestamps. The 10-night arms have a different history cutoff and training cohort.

## Sensitivity to ordering

Seed | Cinema / nights | Groups | Popularity | Previous | Ensemble | vs popularity | vs previous
---|---|---:|---:|---:|---:|---:|---:
731 | Indian / 30 | 16 | 62.65 | 62.93 | 63.27 | 0.62 | 0.34
731 | Bollywood / 30 | 6 | 56.32 | 57.24 | 57.50 | 1.18 | 0.26
731 | Indian / 10 | 78 | 65.49 | 65.86 | 66.18 | 0.69 | 0.33
731 | Bollywood / 10 | 32 | 62.52 | 63.27 | 63.56 | 1.04 | 0.28
1729 | Indian / 30 | 13 | 61.01 | 61.58 | 61.99 | 0.98 | 0.41
1729 | Bollywood / 30 | 5 | 54.64 | 55.22 | 55.66 | 1.02 | 0.44
1729 | Indian / 10 | 75 | 65.83 | 66.98 | 66.90 | 1.07 | -0.08
1729 | Bollywood / 10 | 31 | 65.77 | 66.36 | 66.79 | 1.02 | 0.43
4099 | Indian / 30 | 13 | 63.92 | 64.33 | 64.60 | 0.69 | 0.28
4099 | Bollywood / 30 | 7 | 58.43 | 59.50 | 59.78 | 1.35 | 0.28
4099 | Indian / 10 | 76 | 65.72 | 66.74 | 66.72 | 1.00 | -0.02
4099 | Bollywood / 10 | 32 | 64.01 | 64.36 | 64.78 | 0.77 | 0.43

## Group sizes on the original seed

Paired intervals are approximate and unreliable for small samples. W/T/L counts compare each group’s average over five matched trajectories against popularity.

Cinema / nights | Size | Groups | Gain pp | W/T/L | Approx. 95% interval pp
---|---:|---:|---:|---|---:
Indian / 30 | 3 | 8 | 0.80 | 4/0/4 | -0.28 to 1.89
Indian / 30 | 4 | 5 | 1.07 | 4/0/1 | 0.15 to 1.98
Indian / 30 | 5 | 1 | -1.66 | 0/0/1 | —
Indian / 30 | 6 | 1 | -0.34 | 0/0/1 | —
Indian / 30 | 7 | 1 | 0.20 | 1/0/0 | —
Bollywood / 30 | 3 | 3 | 1.15 | 3/0/0 | -0.23 to 2.53
Bollywood / 30 | 4 | 1 | 1.90 | 1/0/0 | —
Bollywood / 30 | 5 | 1 | 1.38 | 1/0/0 | —
Bollywood / 30 | 6 | 1 | 0.34 | 1/0/0 | —
Indian / 10 | 3 | 37 | 0.82 | 21/7/9 | -0.11 to 1.76
Indian / 10 | 4 | 18 | 0.46 | 8/2/8 | -0.41 to 1.33
Indian / 10 | 5 | 10 | 1.07 | 7/0/3 | -0.35 to 2.48
Indian / 10 | 6 | 6 | 0.25 | 3/1/2 | -0.47 to 0.96
Indian / 10 | 7 | 3 | 0.21 | 1/0/2 | -2.69 to 3.12
Indian / 10 | 8 | 2 | -0.42 | 0/1/1 | -1.23 to 0.40
Indian / 10 | 9 | 1 | 2.96 | 1/0/0 | —
Indian / 10 | 10 | 1 | 0.44 | 1/0/0 | —
Bollywood / 10 | 3 | 14 | 0.26 | 5/5/4 | -0.47 to 1.00
Bollywood / 10 | 4 | 7 | 1.98 | 6/0/1 | 0.24 to 3.73
Bollywood / 10 | 5 | 4 | -0.22 | 1/1/2 | -2.40 to 1.96
Bollywood / 10 | 6 | 3 | 0.99 | 1/0/2 | -2.04 to 4.02
Bollywood / 10 | 7 | 1 | 4.13 | 1/0/0 | —
Bollywood / 10 | 8 | 1 | 4.44 | 1/0/0 | —
Bollywood / 10 | 9 | 1 | 3.70 | 1/0/0 | —
Bollywood / 10 | 10 | 1 | 1.33 | 1/0/0 | —

## Fairness and held-out probe on the original seed

Cinema / nights | Model | Least satisfied % | Gap pp | Unanimity % | Fixed probe %
---|---|---:|---:|---:|---:
Indian / 30 | popularity | 45.96 | 32.75 | 29.18 | 63.93
Indian / 30 | india | 46.54 | 32.33 | 29.87 | 63.03
Indian / 30 | ensemble | 47.08 | 31.92 | 30.43 | 63.58
Bollywood / 30 | popularity | 39.56 | 29.89 | 24.02 | 53.75
Bollywood / 30 | india | 40.78 | 30.22 | 24.37 | 53.75
Bollywood / 30 | ensemble | 39.56 | 32.11 | 24.14 | 54.97
Indian / 10 | popularity | 46.05 | 37.18 | 31.20 | 61.78
Indian / 10 | india | 46.59 | 36.77 | 31.48 | 62.75
Indian / 10 | ensemble | 46.49 | 37.15 | 31.45 | 63.38
Bollywood / 10 | popularity | 40.56 | 43.31 | 24.65 | 64.41
Bollywood / 10 | india | 41.50 | 42.31 | 25.63 | 65.56
Bollywood / 10 | ensemble | 42.56 | 41.25 | 25.69 | 65.68
