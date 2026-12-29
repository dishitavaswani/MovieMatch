# MovieMatch

MovieMatch helps 2–10 people pick a movie together. Each person sets language and cinema preferences, swipes independently and rates the final pick. Group Mode supports live room invites, shared devices and repeated movie nights.

The project includes MovieLens-trained models, adaptive swiping, group fairness experiments and reproducible offline evaluations. See the [SASRec and calibration results](data/sequential-report.md), [attention comparison](data/attention-report.md) and [Nash comparison](data/welfare-report.md).

## Run locally

See the [active preference learning comparison](data/active-report.md) for the offline experiment varying five swipe cards across three simulated orders.

The [personalization replay](data/taste-report.md) compares Indian cinema models against local popularity over three simulated orders. It does not change live rankings.

See the [Indian cinema and Hindi-only report](data/india-report.md) for simulated group results using Letterboxd ratings. These models are offline experiments.

The [expanded MovieLens experiment](data/expanded-report.md) measures how adding neural vectors for newly linked titles affects matched group choices and individual predictions. The experiment is offline. See [reproduction instructions](docs/Rules.md).

Install Node.js 20 or newer, then run from the project folder:

```sh
npm start
```

Open [http://localhost:3000](http://localhost:3000). The trained movie catalog is included. There are no packages to install or API keys to configure.

### Windows shortcuts

On the configured Windows account, MovieMatch starts quietly at sign-in. Double-click the **MovieMatch** desktop shortcut to open the app or start it again. Closing the browser leaves the server running. Use a trusted network since the server also accepts LAN connections.

To disable automatic startup, press Win+R, enter `shell:startup` and remove only the MovieMatch shortcut. Signing out stops the current session. The desktop shortcut still works independently. Shortcuts are local to this computer and depend on the project and Node paths. A fresh clone still uses `npm start`.

### Share temporarily over the internet with Cloudflare

Cloudflare Quick Tunnels can give your running local app a temporary public URL. This does not deploy MovieMatch: your computer remains the server, and both MovieMatch and the tunnel must stay running.

1. Install [`cloudflared`](https://developers.cloudflare.com/tunnel/downloads/) if it is not already available in PowerShell. Quick Tunnels do not require a Cloudflare account or domain.
2. Start MovieMatch with `npm start`, unless it is already running on port 3000.
3. In a second PowerShell window, run:

   ```powershell
   cloudflared tunnel --url http://localhost:3000
   ```

4. Copy the `https://…trycloudflare.com` URL printed by Cloudflare and open it to create a room. Share the room invite link from that page with your friends; it will use the public tunnel hostname.

The URL is temporary and changes when the tunnel is restarted. Stop the tunnel with Ctrl+C; stop MovieMatch separately if you started it in a terminal. Anyone who can reach the URL can open the app, so share it only with people you trust. To require email verification, use a current `cloudflared` version and add `--allowed-mail friend@example.com` to the tunnel command. Quick Tunnels are for testing and development, not reliable production hosting.

## Posters, recent films and live matching

The multilingual supplement is built from the [TMDB v11 snapshot](https://huggingface.co/datasets/ada-datadruids/full_tmdb_movies_dataset). Save its CSV as .data/films.csv and run python scripts/world-films.py to rebuild data/world-films.json. Only the compact supplement is needed at runtime. The importer selects released non-adult features with posters, mixing high vote counts and later years within language quotas. This expands discovery without retraining the MovieLens network.

The [Cinemeta feed](https://v3-cinemeta.strem.io/catalog/movie/top.json) supplies a local release snapshot. Run npm run refresh:movies and restart the server to refresh it. Previous IDs remain available for saved rooms. MovieLens links supply IMDb IDs for [MetaHub posters](https://images.metahub.space/). The browser requests external artwork and falls back to the movie title and year. Feed dates do not guarantee local availability. Unknown languages or industries cannot satisfy hard filters.

For newly confirmed rooms, after three responses and at least one like per viewer, a mutual pair like or top score of 70/100 triggers results. This is a product heuristic. After three responses each, Show best picks now also works without likes. Participants on separate devices can swipe simultaneously. Whenever anyone reaches the end, up to eight eligible titles are appended to all decks without advancing anyone else. This continues until a decision or exhaustion. Historical replay metrics still use their original fixed inputs.

## Two-person movie night

Open **Rooms** and select **Create room** or **New group** to get a code and invite link. Select **Join with code** to enter another host’s room. Enter a six-character code or paste an invite link on the same server. On a different device, open the host's invite link. Each MovieMatch server has its own rooms.

1. Open your room and invite your partner using the room link or pass the device after confirming your preferences.
2. Select languages and film industries. Both players confirm before the first swipe. The first deck has 12 cards. A match can end it early and extra rounds have no fixed count.
3. When both people finish, open **Matches**. Shared likes are shown first, followed by movies predicted to suit both people.
4. Choose a movie to make it tonight's pick.

For two separate devices on the same Wi-Fi, run the server on one computer and use its invite link. The host may need to allow Node.js through their local firewall. For temporary public internet access without deploying, use the Cloudflare Quick Tunnel instructions above.

## Ranking and content experiment

Run `npm run train:ranking` with the extracted 32M ratings and the original benchmark catalog present. This creates the ranking checkpoint and the overlap exclusion list. Then run `npm run train:content` with Python 3 and the original data/ml-32m.zip archive, followed by `npm run train` and `npm run compare`. Existing trained artifacts are included. The comparison runs each configuration in a fresh process and recalibrates the group layer.

The optional ranking objective adds 0.5 times the negative log sigmoid of the liked-minus-passed score margin to binary cross-entropy for opposite-label pairs from one viewer. The content encoder uses normalized sparse TF-IDF embeddings of recurring MovieLens tag phrases plus genre features. A signed profile weights each swiped film by feedback minus the learned item prior. Cosine similarity shifts the neural logit. The weight of 2 was selected from 0.5, 1 and 2 on development pairs.

On 1,130 comparison pairs with twelve swipes each, baseline Precision@5 was 60.78%, ranking alone 60.48%, content alone 61.06%, and both 60.69%. Content alone is the app default. Both changes together led on development pairs at 58.18%. The comparison cohort has been used for selection, so an independent replication is needed to confirm the small gain.

## Neural collaborative filtering

The live ranker blends 75% neural and 25% existing hybrid predictions before fitting the group correction. Adaptive card selection uses the original policy. The neural user tower pools separate learned like and pass embeddings from likes and passes, scales by the square root of the history length and applies tanh. A separate item embedding and bias produce a sigmoid prediction. Nine epochs with a decaying learning rate use binary cross-entropy training on shuffled blocks of twelve observations and up to 24 separate targets per user block. The runtime stores only embeddings needed for the existing catalog. Missing movies use the original predictor.

Download [MovieLens 32M](https://grouplens.org/datasets/movielens/32m/) and extract ratings.csv and README.txt under data/ml-32m/. The GroupLens usage terms in that README apply. Run these commands in order.

```sh
npm run train:neural
npm run train
npm run evaluate
npm run evaluate -- --test-pairs
node scripts/train-movielens.js --pairs --test-pairs --neural=1
```

Of 32,000,204 ratings, 31,943,204 remained after dropping 310 histories sharing a movie and timestamp with any calibration or evaluation user. This is a cross-release overlap check using anonymous records. Development Precision@5 on 1,223 pairs was 55.88% for an equal blend, 56.40% for 75% neural and 55.91% for neural alone. On the same 1,130 comparison pairs as before, the selected blend scored 58.30%, neural alone 58.11%, and the previous combined model 57.13%. The gain measures the dataset and model changes together. The benchmark uses simulated pairs and repeated users.

## Follow-up experiment

The previous results above used signed embeddings. The current model learns separate like and pass embeddings initialized as opposites and trains for nine epochs. On development pairs the 75% blend scored 57.68%, versus 56.93% for a half blend and 57.30% for neural alone. On the same 1,130 comparison pairs the 12-swipe result increased from 58.30% to 60.78%. The comparison set has been reused. These changes were evaluated together.

The evaluator also reports the exact expected random score, a perfect ranking ceiling, and how many pairs have fewer than five positives. The longer-history diagnostic consumes all 24 available ratings with identical later candidates. The community diagnostic ranks by neural item bias alone. The uncorrected score uses the geometric mean without a learned adjustment. To replay the previous model, set MOVIEMATCH_NEURAL to ./data/neural.json for the evaluation command.

## Original recommendation model

MovieMatch uses the MovieLens latest-small dataset (September 2018), with 100,836 ratings by 610 anonymized users on 9,742 movies. Combining this dataset with the original curated titles yields 9,748 unique catalog entries, including six additional films released after the dataset was collected.

The recommendation pipeline uses two stages:

1. **Offline collaborative filtering:** biased matrix factorization learns 16 latent preference dimensions for each movie from the MovieLens star ratings using stochastic gradient descent.
2. **Room personalization:** separate regularized logistic regression models fit each player's swipe observations using the learned movie embeddings, community rating bias, and movie content features. A learned logistic correction adjusts the geometric mean of the two scores. Mutual likes take priority, and explicit passes are excluded.

Training is evaluated against 10,083 held-out ratings from the dataset. The validation rating RMSE is 0.84036 stars, compared with 1.03631 for the global-mean baseline. The production model is then refit using all 100,836 ratings. These figures measure held-out star-rating prediction, while the final two-player fit scores are estimates from the swipes.

The app stores rooms locally in the ignored `.data` folder and uses private player tokens to identify swipes.

## Dataset and training

The source files are in `data/ml-latest-small/`. The training script generates `data/movielens-model.json`, the catalog and trained movie-factor artifact used by the server.

To reproduce training, run:

```sh
npm run train
npm test
```

Dataset: [GroupLens MovieLens latest-small](https://grouplens.org/datasets/movielens/latest/), downloaded from the [official data archive](https://files.grouplens.org/datasets/movielens/ml-latest-small.zip). The full original license and citation are in `data/ml-latest-small/README.txt`. It permits research use under its stated conditions and requires GroupLens permission for commercial or revenue-bearing use.

Citation: F. Maxwell Harper and Joseph A. Konstan. 2015. The MovieLens Datasets: History and Context. ACM Transactions on Interactive Intelligent Systems 5 (4). [DOI](https://doi.org/10.1145/2827872).

MovieLens supplies titles, release years, genres, ratings, community tags and external IDs. For imported entries, the app uses posters or title cards and links to their MovieLens pages. The existing curated titles retain their descriptions, runtimes and posters.

## Verify

Run `npm run evaluate` for development or `npm run evaluate -- --test-pairs` for the separate comparison. Users 301?390 supply 36,668 pair/movie examples for logistic regression. Embeddings and aggregate rating features used for these examples exclude those users. The regression adjusts the log odds of the geometric mean using both predictions, disagreement, their product, film bias, rating count and a smoothed mean. Ratings of at least four stars count as likes. The target requires both viewers to like the film.

Development uses users 501?610 and the comparison uses users 391?500. Each run excludes its evaluation users from both training stages. Each player has 24 historical cards available, with the same first two ratings supplying genre seeds. Fixed selection takes the first 12. Adaptive selection replaces positions 3, 5, 7, 9 and 11 from the available pool as feedback arrives. The replay approximates live availability using films with recorded ratings. Only co-rated films after position 24 count for ranking. Pairs need at least ten such films. Precision@5 is the fraction of the top five both users liked.

Across 1,130 overlapping comparison pairs, popularity scored 50.44%, fixed selection with geometric mean 57.20%, adaptive alone 57.04%, learned aggregation alone 56.46%, and both 57.13%. The combined changes showed no measurable gain here. Earlier experiments started scoring after position 12 and used different candidate pools. These simulated pairs provide no direct joint viewing labels.

```sh
npm test
```

## Post-watch feedback

Already watched uses a turn and excludes the film without training a dislike. Pick a film under Matches and return there after watching. Each player submits a single 1?5 star rating. The first submission locks the selection. The app reveals both scores after both submit. On a shared device use Pass to partner. Keep the room active until both have rated.

Run `npm run feedback` to see aggregate results from local rooms. A successful night means both gave at least four stars. The Brier scores compare squared prediction error before and after local calibration on the same chosen films. Lower is better. Direct matches are reported separately. These outcomes measure selected films only and cannot estimate top-five precision.

New rooms reuse individual histories and the correction for the current pair. Each example adjusts an intercept and genre weights for its selection type. Room weights and pre-watch forecasts are frozen to avoid learning from their own outcomes. Ratings are stored locally in .data/rooms.json.

## Repeated movie nights

Run `npm run simulate` to replay the original evaluation users with frozen starting profiles. The replay uses the same 12 adaptive swipes and reserves the first 24 observations per viewer. Movies both rated afterward are ordered by the later timestamp and split into consecutive groups of ten. Five nights require 50 co-rated films and ten nights require 100. Each cohort stays fixed. Movie availability is inferred from rating history, so this is a retrospective simulation.

The two policies rank identical titles each night. Only the adaptive policy sees the two ratings of its top choice after scoring. Each pair gets independent calibration weights using the live update formula. The original version pooled completed rooms across the server. The new version scopes each shared correction to its pair. The simulation writes no room data. Both ratings must be at least four for success. Brier scores compare both predictions on the feedback policy's pick. Rank metrics use each policy's own choices.

Across nights 2–5 for 230 pairs, top-choice success rose from 58.91% to 59.46%. Across nights 2–10 for 100 pairs it rose from 58.67% to 59.44%. The cohorts overlap and some users appear in many pairs. Compare policies within nights because available movies change over time.


## Persistent profiles

This browser remembers the primary seat and most recent local partner via saved room credentials. Returning partner reuses the second seat. New partner replaces that local shortcut. On separate devices each browser retains its own primary profile. Profiles follow these credentials across rooms and name changes. Clearing site storage loses the local link. Rooms on different server instances have independent histories.

After both ratings arrive, the server applies a binary logistic gradient step to each person's 24-dimensional embedding correction and intercept using that film's neural output vector. Four or five stars are positive. Older ratings lacking individual forecasts use a neutral 0.5 starting estimate. Pair feedback updates separate genre and intercept weights. The accumulated corrections halve every 90 days. The server replays completed events from rooms.json at startup and freezes profile snapshots when the second player joins.

The same simulation now compares three policies. Each simulated pair starts independently to prevent shared users from transferring outcomes across trials. Time decay uses the latest rating timestamp in each ten-film slate. Each policy learns only from its own selection. On nights 2?5 the new top choice succeeded 59.13% of the time versus 59.46% with the previous feedback. Nights 2?10 yielded 59.56% versus 59.44%. Precision@5 reached 48.98% and 46.42% respectively. The frozenOnProfile and profileBrier columns compare calibration on the same profile-selected movie. These overlapping cohorts give descriptive estimates.

## MovieLens 32M repeated-night benchmark

Run `npm run simulate:32m` from the project root with the original 32M archive and extracted ratings. Use `npm run simulate:32m -- --cached` to reuse the separate replay checkpoints. The per-night metrics and summaries are in data/replay-results.json.

The first 2,200 users with at least 1,000 catalog ratings and no movie/timestamp match in latest-small were reserved. Training excluded these histories and potential cross-release matches. The neural model used 28,090,298 ratings. The content vectors exclude those users' tags. The original small catalog and group calibration cohort are retained. Greedy pairing in file order required 300 shared titles after each person's initial 24 observations. All 1,100 pairs are disjoint.

The 30-night replay follows the same three policies and outcome definition as the short replay. Night one is excluded from follow-up metrics. lift95 is a normal approximation using paired differences in per-pair success rates relative to frozen predictions. trend95 compares that advantage on nights 21–30 with nights 2–10. The average advantage was 0.53 percentage points (95% interval 0.25 to 0.81). The change in advantage was 0.56 points (interval −0.10 to 1.22). The simulation uses prolific reviewers and inferred shared choices. Actual movie nights may differ.

## Diagnosing the decline

Run `npm run diagnose` after the 32M replay to write data/diagnostics.json. The diagnostic shuffles each pair's 30 intact pools with a seeded shuffle, retaining the original time intervals for profile decay. This counterfactual intentionally breaks chronology. It measures order sensitivity. It does not simulate a deployable chronological policy.

Across 1,100 pairs the jointly liked fraction fell from 26.67% on nights 2–10 to 17.31% on nights 21–30. Frozen success fell from 47.85% to 35.85%. With shuffled order, learning-model success was 41.05% early and 42.52% late. Conditional success when a joint hit existed also fell in chronological order, from 60.15% to 55.03%.

A logistic reranker fitted on 550 pairs and evaluated on the remaining 550 increased top-choice success from 40.70% to 40.77% on nights 2–30. The paired interval includes zero. Keeping five high-ranked unchosen movies for one additional night alongside ten fresh options reached 44.21%. Keeping the total at ten by dropping some fresh options reached 39.62%. These exploratory pool experiments use the same evaluation cohort. The live app already ranks the eligible catalog.

## Personalized retrieval experiment

Run `npm run retrieval` after the cached 32M replay is built. Results are in data/retrieval-results.json. Each player scores eligible movies with the current neural embedding, content, and individual profile. Take the top 40% per player, with a floor of the requested list length and a cap of 160 per person. Merge by candidate identity, then score for the pair. Mutual likes stay separate. Starting at position two, subtract 0.055 times maximum genre Jaccard similarity to earlier selections. Position five also gives a bonus of up to 0.09 to less frequently rated films. Scores displayed in the app are pre-diversification satisfaction estimates.

All four policies replay the same 1,100 disjoint pairs with separate feedback histories. Only the first result receives feedback. Ten films per night for 30 nights reproduce the earlier comparison. The wider sensitivity check uses 20 films for 15 nights from the same 300 films. Exclude the first night in each case. Compare strategies within each pool size. Diversity is mean pairwise genre Jaccard distance among the top five. Ratings is their mean historical rating count. Intervals use paired differences per simulated pair.

In the ten-film trial the full strategy produced one extra successful top pick across 31,900 follow-up nights. Precision@5 moved from 29.98% to 29.92%, while diversity rose from 0.776 to 0.790. Wider pools showed equal top-pick success across strategies. The replay does not measure the full-catalog retrieval cap or feedback on lower-ranked exploratory picks.

## Choosing among five movies

Run `npm run choices` after the 32M replay to reproduce data/choice-results.json. Each of 1,100 disjoint pairs sees the same 30 chronological ten-film pools. Five seeded, stratified choice sequences per pair use assumed rank probabilities of 40%, 25%, 15%, 10%, and 10%. The rank draw uses no ratings. Each learning policy sees only the selected film's two ratings after selection. The frozen control uses the same draws and exploration bonus. The diverse control removes the bonus. The first control always picks rank one and updates from it.

The report averages within pairs before computing approximate paired 95% intervals. Night one initializes feedback. Chosen is shared enjoyment of the selected title, top is shared enjoyment of the first recommendation, and p5 is the fraction of the five both rated at least four. Exploratory counts choices where the bonus changed the fifth film. Trend compares the learning advantage over frozen in nights 21–30 versus 2–10.

Across nights 2–30 learning improved selected-title success from 33.46% to 33.88%. The advantage showed no clear growth. Exploration changed 1.32% of selections and had no clear effect on joint enjoyment. These are simulated choices using historical ratings. Actual user choice probabilities are unknown.

## Movie night preferences

Each player can select original languages and cinema categories before swiping. Blank selections are open. Language and cinema are filters, with alternatives within each question. The app infers genre preferences from swipes. The shared results use the intersection of both players' filters. Start a new room to change choices after swiping.

Original language and production countries are matched by TMDB ID using [The Movies Dataset](https://www.kaggle.com/datasets/rounakbanik/the-movies-dataset). Industry labels approximate country and original language, such as US English for Hollywood and Indian Hindi for Bollywood. Audio tracks and dubbing availability vary by service. The catalog includes 466 additional Indian films with metadata-based scoring. The previous evaluation used the original MovieLens titles.

### Language and genre replay

Run `npm run preferences` with the cached 32M replay files to regenerate data/preference-results.json. This reproduces the choices experiment (33.88% full baseline). For the four matched arms, infer up to four genres and supported original languages from likes among the first two cards, leaving missing preferences open. Genres influence adaptive swipes and profile initialization. Language filters apply to the ten candidates after initialization. No cinema filter or replacement films are used. Skip nights with fewer than five eligible titles in every matched arm, including feedback. Intervals use paired differences across pairs.

Across 1,065 contributing pairs on nights 2-30, chosen success was 33.96% without preferences, 33.93% with genres, 32.97% with language and 32.95% with both. 1,084 of 33,000 pools were too small. These proxies cannot establish what users would explicitly request. No inferred language selection included Hindi.

### Required and preferred languages

Required (the default) restricts original language. Preferred adds 0.025 per matching player to ranking utility without changing the predicted satisfaction score. This weight is a design choice. Cinema remains required. The live app searches the eligible catalog before shortlisting and retrieves additional preferred-language candidates.

Run `npm run refill` with cached 32M replay files for data/refill-results.json. Same initial genre profiles, inferred languages, chronological pools, rank draws and feedback rules as the choices experiment. The replay isolates post-swipe ranking with fixed initial profiles. It does not simulate questionnaire-driven changes to initial cards or the live full-catalog retrieval pass. After hard filtering, refill draws the most recently reserved eligible titles up to ten candidates. Only previously unshown films enter the reserve. Preferred alone leaves ten candidates so refill is unnecessary. Mixed alternates which partner requires a language by pair index.

Each strategy learns on its own available nights. Compare common nights 2-30 (30,851 pair-nights, 1,065 pairs) using equal pair weights and paired approximate 95% intervals. Selected success reached 32.95% required, 33.05% required with refill, 33.22% mixed with refill, 33.81% preferred and 33.92% genres alone. Across all 33,000 nights refill restored 34 required slates. No inferred Hindi preferences were present. These results measure historical joint ratings, not stated language satisfaction.

### Fixed holdout alongside chronological feedback

Run `npm run fixed` with the cached 32M replay files to regenerate data/fixed-results.json. The preferred-language arm uses the same seeded five choice sequences per pair as the refill experiment. Across all 1,100 pairs, sampled chosen success on nights 2-30 reproduces 33.78%. The earlier 33.81% figure used the smaller intersection of language policies.

For 1,075 pairs with at least 310 shared post-setup movies, rank movies 301-310 as a read-only test alongside the original 30 ten-movie nights. Only the chronological selection updates profiles. Within each trial, the frozen comparator retains the initial swipe model. Index i is after i earlier feedback events, measured before the next selection with time decay, plus one final test immediately after update 30. The fixed comparator is constant. Compare changes within each pool because the held-out titles come from a later period.

Expected success weights both-rating-at-least-four indicators by 40%, 25%, 15%, 10%, 10% across ranks. Chosen uses sampled ranks. Intervals use paired differences after averaging within each pair. Trend subtracts the average learning advantage on nights 2-10 from that on nights 21-30. Intervals are approximate and pointwise.

| Prior updates | Fixed learning | Fixed frozen | Chronological learning | Chronological frozen |
| --- | ---: | ---: | ---: | ---: |
| 1-9 | 29.53% | 29.47% | 40.41% | 40.15% |
| 10-19 | 29.65% | 29.47% | 32.48% | 32.11% |
| 20-29 | 29.79% | 29.47% | 29.32% | 28.84% |
| 30 | 29.92% | 29.47% | - | - |

Fixed expected success gained 0.45 percentage points after 30 updates (95% interval 0.12 to 0.78). The fixed early-to-late gain was 0.26 points (0.04 to 0.47). The average fixed advantage over nights 2-30 was 0.19 points (-0.06 to 0.45). First-pick improvement remained uncertain. Results depend on the assumed choice probabilities and historical ratings of prolific reviewers.

## Group Mode

Choose Group mode, enter a name and select 3-10 people including yourself. Share the room code or link, or add people on the same device and use Switch. Every person confirms before swiping. Language and industry restrictions must leave 17 films so 12 cards and five unshown titles are available. Editing before the first swipe reopens confirmation. Ratings appear together after everyone submits. Completed group feedback updates each profile and the group identified by the sorted member profile IDs. Adding a local player creates a fresh identity.

The starting group fit is 65% of mean predicted enjoyment plus 35% of the lowest prediction. The weights are a design choice. The score is a ranking heuristic. Each member contributes candidates. An explicit pass or watched vote excludes the film. Group feedback learns the fraction of members rating a title at least four stars. The two-person app retains its existing pair model.

### MovieLens 32M group replay

Run `npm run groups` with the cached 32M replay files. The JSON report is data/group-results.json. Each size draws from the same 2,200 prolific reviewers. Within a size the groups are disjoint. Reviewers are ordered by coverage of the 600 most-rated replay titles. For each seat, greedily maximize shared title coverage among the next 20 reviewers (three for sizes below five). Membership uses viewing history, including later title IDs, without looking at rating values. At least 310 common titles after setup are required. Participants and films differ across sizes. The size-two row uses the group scoring rule for comparison and the existing two-person feedback target.

Sort by the latest member timestamp for each title. Use 30 chronological ten-title pools and the next ten as a fixed holdout. Use inferred genres and soft languages from setup. Five seeded runs sample ranks with probabilities 40%, 25%, 15%, 10%, 10%. The three policies use the same draws with separate histories. Only the selected movie updates learning policies. The average control removes the minimum term. Frozen retains the fairness term without updates. Fixed metrics integrate over rank probabilities before nights 1, 11 and 21 and after update 30. This tests ranking on jointly rated movies, not the full-catalog UI or actual group choices.

Chronological windows in the JSON cover nights 2-10, 11-20, 21-30, and 2-30. Delta fields subtract the named control from fair, averaging the five runs per group before computing approximate paired 95% intervals. Intervals are exploratory, especially with very few groups. Majority means strictly over half. Lowest is the average minimum member rating per selection. The table uses nights 2-30 and the change on the fixed pool after 30 updates.

| Size | Groups | Members rating 4+ | All rating 4+ | Mean minimum / 5 | Minimum vs average ranking | Fixed member gain (pp) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2 | 1068 | 57.29% | 35.08% | 3.277 | -0.0001 | 0.40 |
| 3 | 402 | 57.09% | 22.62% | 3.021 | -0.0004 | 0.10 |
| 4 | 127 | 56.35% | 14.50% | 2.817 | 0.0001 | 0.14 |
| 5 | 78 | 55.72% | 10.07% | 2.637 | -0.0139 | 0.64 |
| 6 | 37 | 52.91% | 6.19% | 2.489 | 0.0011 | -0.14 |
| 7 | 24 | 51.47% | 3.56% | 2.272 | -0.0053 | 0.34 |
| 8 | 16 | 51.84% | 2.28% | 2.221 | -0.0004 | 0.15 |
| 9 | 12 | 53.06% | 1.95% | 2.132 | -0.0034 | -0.33 |
| 10 | 8 | 48.73% | 1.29% | 2.009 | 0.0129 | 0.51 |

### Nash social welfare and repeated group nights

New groups default to Nash plus tracking. The creation menu also offers original ranking, Nash alone, and original ranking with tracking. Existing rooms retain their strategy. After everyone rates the pick, each device can use Next night with this group to enter the same new room with its existing members. The roster shows each member's count of four- or five-star picks. Only completed nights count. History belongs to the exact set of profiles and follows each profile across seat changes.

Nash uses the geometric mean of predicted enjoyment with a floor of 1e-8 for the logarithm. Tracking uses each person's smoothed rate (likes + 2)/(completed nights + 4). Weights are proportional to exp(-3 times that rate). These are design choices. Tracking alone weights the mean component of the original 65/35 rule. The combined strategy uses the weights in the geometric mean. Individual models and group adjustments continue to learn as before. Tracking gives all completed nights equal weight while neural updates retain time decay.

Run npm run welfare using the same cached data as npm run groups. The [comparison report](data/welfare-report.md) includes group sizes, metrics and paired intervals. [Full results](data/welfare-results.json) include chronological windows and fixed evaluations at 0, 10, 20 and 30 updates. The experiment uses the exact same group sampling order, candidate pools and rank draws as the group replay. Each policy has independent feedback histories.

### Neural attention experiment

Group Mode offers **Neural attention** and **Neural attention + fairness**. Nash plus tracking remains the default. The [attention report](data/attention-report.md) compares the same replay groups and rank draws with both previous baselines. See [all windows and metrics](data/attention-results.json).

Run `npm run train:attention` against the cached MovieLens 32M replay inputs to regenerate data/attention.json. Then run `npm run attention` to reproduce the report. The training command reads the first 1,800 eligible users with at least 450 in-catalog ratings outside replay-excluded.json. That exclusion file includes all 2,200 evaluation reviewers. The training and validation pools may overlap with the base recommender's training data. They are separate from each other and the evaluation cohort. The sampler favors reviewers with high title overlap, so these results concern simulated groups of prolific reviewers.

The sampler generated 8,741 training slates from a 1,500-reviewer pool and 1,482 validation slates from a 300-reviewer pool. Only a random selection from each training slate updates the next night's history. Each member's features include a bias, predicted enjoyment, its difference from the group mean, smoothed historical like rate and its difference from the group mean, experience, and group size. A shared eight-unit tanh network produces one logit per member. Softmax attention pools the predicted enjoyment scores. The same parameters serve all sizes and member orders.

Both models train for six epochs with Adam and select the lowest validation cross-entropy. The listwise target uses a softmax over movie rewards. The control reward is the fraction who liked the film. The fairness variant averages that fraction with a weighted fraction where member weights are proportional to exp(-6 times prior smoothed like rate). The 50% tradeoff is fixed. The network learns attention weights by gradient descent. This surrogate rewards helping historically underserved people and does not directly minimize the measured 30-night gap. Attention parameters are frozen at inference. Member embeddings, shared adjustments and historical inputs still update.

Across 704 groups of 3-10, adding the fairness term to attention lowered the best-to-worst gap by 0.28 percentage points and raised the lowest member's like rate by 0.15 points. Against Nash plus tracking, the gap widened by 0.66 points and mean likes fell by 0.05 points. The original and Nash results exactly reproduced the prior experiment. Two-person simulations are a separate reference. The live two-player model is unchanged.

### Personalized calibration and SASRec

Run `npm run train:sasrec` after preparing the 32M replay data, then `npm run sequential`. The app includes the trained weights so normal use requires neither training nor raw ratings.

The explicit-feedback SASRec variant predicts a four-star-or-higher rating for the next specified movie. It uses the final causal query of a single eight-dimensional attention block, learned item, binary rating and positional embeddings, residual connections, normalization and a feed-forward layer. Training samples chronological prefixes from 1,500 reviewers, with 300 separate validation reviewers. The replay exclusion list keeps evaluation users out of training. The model uses binary cross-entropy on actual next ratings. Six epochs of Adam reduced validation log loss from 0.618 to 0.551 on 11,952 supported examples.

The replay begins with observed swipe order and appends only selected movies after feedback. The live app appends new swipe events to existing profile history. SASRec uses up to 12 events and supplies 30% of the score alongside the existing personal model. Unknown titles fall back to that model. Personalized calibration adds a regularized per-person logit correction using earlier rating residuals and accumulated Bernoulli variance. Neither feature changes the four-star evaluation threshold. The [report](data/sequential-report.md) includes paired intervals across sizes 2–10. The default group ranking stays Nash with long-term tracking.

### Local data

Raw MovieLens archives, extracted rating tables, training histories and local room sessions are excluded from Git. The repository contains model weights, movie metadata and aggregate results. Use the app on a trusted local network. The original datasets remain subject to their providers' terms.

### Diagnosing the group like rate

See the [matched replay and fairness results](data/audit-report.md). With the MovieLens 32M replay cache prepared, run `npm run train:cohort` to regenerate the frequent-viewer statistics and `npm run audit` for both experiments. Run `node scripts/audit-report.js` to reproduce the report from saved results alone.

The optional **Nash + frequent-viewer ratings** group setting blends personal predictions with a smoothed movie prior. Nash with long-term tracking remains the default. Carrying four unselected movies into the next night is a simulation experiment for small pools.

## Variable opening swipes (offline)

Run these PowerShell commands with the Indian ratings and replay artifacts described above. The report checks the saved active controls before writing [the comparison](data/variable-report.md).

```powershell
foreach ($seed in 731,1729,4099) {
  $env:INDIA_SEED = "$seed"
  node scripts/india-replay.js 334 30 --variable
  node scripts/india-replay.js 334 30 --hindi --variable
  node scripts/india-replay.js 134 10 --variable
  node scripts/india-replay.js 134 10 --hindi --variable
}
Remove-Item Env:INDIA_SEED
node scripts/variable-report.js
```

## Film metadata replay

Repeat the variable commands above replacing --variable with --rich, then run `node scripts/rich-report.js`. Requires the saved variable controls, local DuckDB installation from Indian data preparation, .data/films.parquet and .data/cinema.csv. [Results](data/rich-report.md) compare matching budgets.

## Personalized feature attention (offline)

Repeat the four variable replay commands for each seed with --feature-attention in place of --variable. Then run `node scripts/rich-report.js --feature-attention` to compare against saved --rich results at the same swipe budgets. See the [attention comparison](data/feature-attention-report.md). This mode uses the same local data dependencies as the film metadata experiment.

## Poster maintenance

[Poster audit](data/poster-report.md) covers the live catalog. Rebuild after refreshing films with `python scripts/audit-posters.py --check --write` from the project root using Node, Python 3, curl and the TMDB snapshot at .data/films.csv. The command contacts public image providers and reuses .data/posters-*.txt logs. Archive those logs outside .data before a fresh network check. Restart the server after rebuilding. Manual title matches live in data/poster-review.json.
