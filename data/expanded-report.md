# Expanded MovieLens 32M replay

The original neural trainer consumed all eligible ratings, then exported only the initial catalogue. The expanded run keeps additional vectors from the same nine-epoch training process. It verifies the original histories and exclusion list before training. The supplement belongs to the replay checkpoint only. Different neural training splits can learn incompatible coordinates.

28,090,298 training ratings. 6403 additional IDs matched through TMDB. 6220 have training ratings, including 1065 Bollywood titles with 21096 training ratings.

## Member like rate (%)

Policy | Original pools | Expanded fallback | Expanded neural | Change on expanded pools (pp) | Fixed after 30, before → after
---|---:|---:|---:|---:|---:
Nash + tracking | 55.904 | 56.027 | 56.039 | 0.013 | 51.728 → 51.760
Frequent-viewer blend | 56.226 | 56.378 | 56.389 | 0.011 | 52.078 → 52.111
Blend + four ranked carryovers | 61.715 | 61.861 | 61.845 | -0.017 | 52.051 → 52.082

The original 704 groups reproduce the saved audit at each size. Extending the same reviewers’ histories changes the initial cards, group formation and candidate pools. Compare the two expanded columns on the same 702 groups to isolate the model effect. Each group counts equally. Ages of the films and language preferences reflect the replay, not the current live questionnaire.

Groups of 3–10, 30 nights, five matched trajectories, 40/25/15/10/10 rank draws, four-star threshold, nights 2–30 for chronological rates. Ten held-out films for the fixed probe. Only the chosen title updates feedback. Carryover is offline.

Of 210600 fresh candidate slots across all 30 nights, 14 were additional films and 8 were Bollywood films. Counts can overlap. A jointly rated pool strongly favors widely rated films.

Size | Groups | New slots | Bollywood slots | Nash before (%) | Nash after (%)
---|---:|---:|---:|---:|---:
3 | 401 | 12 | 7 | 57.177 | 57.229
4 | 127 | 1 | 0 | 55.861 | 55.846
5 | 75 | 1 | 1 | 54.694 | 54.542
6 | 39 | 0 | 0 | 53.938 | 53.970
7 | 25 | 0 | 0 | 52.634 | 52.638
8 | 16 | 0 | 0 | 50.878 | 50.921
9 | 11 | 0 | 0 | 50.923 | 50.839
10 | 8 | 0 | 0 | 51.629 | 51.612

## Individual diagnostic

After the first 24 chronological ratings, predict later ratings for newly linked movies from the 12 adaptive swipes. A score of 0.5 or more predicts four or five stars. Each rating counts once. This is binary classification, separate from group choice. Lower Brier is better.

Subset | Reviewers | Ratings | Accuracy before (%) | Accuracy after (%) | Always below four (%) | Brier before → after
---|---:|---:|---:|---:|---:|---:
added | 1850 | 55628 | 61.167 | 65.834 | 68.417 | 0.23599 → 0.21930
bollywood | 518 | 3815 | 64.797 | 66.684 | 79.030 | 0.22421 → 0.21885

Class imbalance makes a constant negative prediction competitive. These results do not establish a reliable group lift or measure real group satisfaction.
