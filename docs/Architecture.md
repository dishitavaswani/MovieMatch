# MovieMatch architecture

## Runtime and entry points

Run `npm start` with Node.js 20+ at the repository root. The package uses ES modules and Node built-ins. Serving the included models requires no training job. The default URL is http://localhost:3000. The server binds to 0.0.0.0, so use a trusted network. For temporary public access without deployment, `cloudflared tunnel --url http://localhost:3000` forwards a Cloudflare Quick Tunnel to the local server. Its temporary URL works only while both processes remain running.

```text
Browser index.html → app.js + preferences.js
       ↕ JSON requests and periodic room snapshots
server.js → catalog.js → eligible films and metadata
          → model.js → pair recommendations
          → group.js → group scores, attention.js or sasrec.js when selected
          → retrieval.js via the rankers → shortlist
          → .data/rooms.json → replay completed feedback on restart
scripts/ → data/ checkpoints, caches, metrics and reports
```

On the configured Windows account, hidden PowerShell shortcuts invoke [the Windows launcher](../scripts/start-windows.js). It checks the homepage on port 3000 and imports the server in the same Node process if necessary. The desktop shortcut adds `--open` to launch the default browser. The shortcuts live outside Git. This is per-user sign-in startup without automatic crash recovery.

## Trace a room through the code

1. [Browser](../public/app.js) `initialize` loads the catalogue and restores credentials or creates/joins a room. `request` uses GET for reads and POST with a body for changes. `persist` keeps credentials and profile references in localStorage. The polling timer runs every 500 ms with guards for concurrent work, stale responses and a slower cadence once setup is locked.
2. [Server](../server.js) serves static files from `public/` and dispatches JSON through `api`. GET `/api/catalog` supplies movies, model information and setup options. GET `/api/network` supplies machine addresses for sharing. POST `/api/rooms` creates a six-character hexadecimal room code and returns a seat token and state.
3. Under `/api/rooms/{code}`, POST `join` adds a guest. A bearer token identifies a seat for room reads and authenticated actions. `local` adds a pair partner. `name` changes a name. `draft`, `edit` and `preferences` manage setup. `vote` and `undo` change swipe history. `choose`, `rate` and group `again` handle outcomes and continuation.
4. `snapshot` builds the requesting seat's view. Drafts live in a WeakMap. Confirmed filters live on players. Legacy genre seeds remain supported by the API. `setupComplete` gates deck access. The server checks the next card on each vote. Group setup sets five common titles aside before building adaptive decks.
5. For new setups, checkPrediction scores after each eligible vote and freezes on a match, manual finish or exhaustion. When any player reaches the end, append up to eight eligible cards absent from all decks, excluding reserved titles. Slower players retain their place. For results without cached scores, `snapshot` filters by every participant's `accepts` and caches results per room. Group responses reduce ranked rows to IDs and scores. Feedback stores the forecast made before ratings. Only the last outstanding rating triggers `remember` → `learnNight`.

Startup migrates incomplete confirmed legacy decks to continuous swiping while keeping votes. Static assets require cache revalidation on reload.

## Persistence and identity

- `rooms` holds runtime state. `save` serializes the room collection through a write queue to a temporary file and renames it to `rooms.json`. Default directory is `.data/`. `MOVIEMATCH_DATA_DIR` overrides it and `PORT` changes the listening port.
- A known previous token links another seat token to a stable profile ID. The partnership key sorts member IDs, so seat order does not change group identity. The internal name `pair` also covers larger groups. `freezeProfiles` captures history for a room.
- Startup reconstructs identities and replays eligible completed feedback in completion order. [Model](../model.js) `snapshotProfiles` decays personal intercepts, embedding adjustments and group correction weights with a 90-day half-life. Historical counts and the short event sequence have separate semantics.
- **Limitations** — Drafts disappear on process restart. Clearing browser credentials can break profile continuity. Room files contain tokens and ratings. The write queue coordinates one process. There is no demonstrated shared database or cross-server synchronization.
- A Quick Tunnel exposes the app to anyone who can reach its URL unless email access is restricted at the tunnel. It does not move room state off the host or make the single-process server highly available.

## Catalogue and prediction pipeline

[Catalogue](../catalog.js) combines curated records and `movielens-model.json` with `indian-films.json` and TMDB-keyed `languages.json`. App IDs, MovieLens IDs and TMDB IDs serve different lookups. Cinema is inferred from original language and production country. Missing metadata can leave it unset. The live world-films supplement merges by TMDB ID and normalized title/year. New films use genre, year and runtime features where the 16-dimensional collaborative representation is missing. Opening cards rotate eligible languages, prioritizing selected languages and then Hindi and English. Historical replay with MOVIEMATCH_MODEL skips this supplement.

[Individual scoring](../model.js) builds feature vectors and fits regularized logistic weights to binary swipes, with optional legacy genre seeds. It ignores watched samples. `neuralProfile` combines learned like/pass representations and content information with the fallback model. The configured neural share is 0.75. Stored personal adjustments shift the log odds. `learnNight` updates local profile state without retraining the global checkpoint.

| Path | Decision |
| --- | --- |
| Pair `recommendations` | Separate mutual likes from predictions. Retrieve for both viewers and preferred languages, apply learned group scoring and history corrections, then diversify up to eight predictions. Mutual matches display 100 while retaining a separate forecast. |
| Group `groupResults` → `rankGroup` | Build a profile per person, exclude vetoed films, compute individual forecasts, honor explicit likes, aggregate, adjust from history and shortlist five. |
| [Retrieval](../retrieval.js) | Merge each member's best rows using a target of 40% capped at 160 with a floor of the requested limit. Rerank with language preference, genre overlap penalty and a novelty bonus for position five. Some modes pass already selected or full candidate sets. |

### Group strategy IDs

- `combined` is the new-room default. Weighted geometric mean uses weights proportional to exp(−3r), where r = (likes + 2)/(completed nights + 4). `nash` uses equal weights.
- `fair` uses 65% mean and 35% minimum. `tracking` weights the mean by prior satisfaction. Older rooms without a strategy fall back to `fair` in group scoring.
- `attention` and `equitable` use [attention](../attention.js) parameters trained with standard or fairness-aware rewards.
- `sasrec` uses [ordered history](../sasrec.js) of up to 12 events and a 30% sequential contribution when available. `calibrated` adjusts for past prediction errors. `hybrid` combines these two with tracked Nash.
- `blend` averages personal scores with a frequent-reviewer rate smoothed by 40 prior observations. It runs tracked Nash over all eligible rows. `cohort` and `allCandidates` are diagnostic controls outside the creation menu.

## Artifact boundaries

In the offline Indian replay, --active compares the existing ensemble with the same scorer after five active card selections. The query uses uncertainty, residual film correlations and redundancy with observed swipes. Only the 24-card opening pool is accessible to the selector.

The offline taste experiment adds per-viewer residual feedback to an activity-weighted title prior using regularized item correlations learned only from training histories. Each trajectory initializes separate profiles. The optional ensemble averages those scores with the earlier Indian neural forecasts before the existing group pipeline. Only chosen ratings update the extra state.

The offline Indian cinema experiment joins Letterboxd ratings to catalogue TMDB IDs in DuckDB. The MovieLens and Indian scripts share the same signed-feedback trainer in `scripts/neural-core.js`. Indian checkpoints are keyed by TMDB ID and used in a separate scoring path. Never load them as MovieLens checkpoints. The replay reuses `trial` from `scripts/groups.js` and the original feedback model.

The offline expanded replay maps unambiguous TMDB IDs through MovieLens 32M links. It keeps the original reviewer exclusions and exports additional item vectors to `expanded-neural.json`. The original-pool control and expanded after arm use those vectors alongside the replay model. The expanded before arm uses the same expanded histories with fallback predictions. The app keeps its separate neural checkpoint.

`MOVIEMATCH_MODEL` selects the catalogue. `MOVIEMATCH_NEURAL` defaults to `data/neural-v2.json`. `MOVIEMATCH_CONTENT_PATH` defaults to `data/content.json` with `MOVIEMATCH_CONTENT` weight 2. [Group code](../group.js) reads `attention.json`, `sasrec.json` and `cohort.json` at module load even when a different strategy is selected. Ship these files together.

[Replay entry point](../scripts/replay32.js) sets separate model, catalogue and content paths before imports. [Group trials](../scripts/groups.js) use cached histories and shadow ratings. Raw data and caches stay local. See [Rules](Rules.md) for reproduction and [Phases](Phases.md) for measured results.

## Variable opening swipes (offline)

The India replay's variable mode shares one query sequence across budgets. It preserves the existing first 12 active slots. Later slots query residual preference information from remaining opening cards plus up to 12 additional rated titles outside that group's nightly and fixed panels. Assertions check distinct votes, shared prefixes and disjoint evaluation movies. Each budget rebuilds its own ensemble from its prefix. Group scoring and nightly updates stay unchanged.

Each viewer has an independent stopping rule in scripts/stopping.js. Starting at swipe two, the taste component scores the 40 most frequently rated training titles. Three consecutive updates must each retain at least four top-five titles and move scores by at most 0.015 on average in absolute value. This gives a five-swipe minimum and a hard cap of 30. Stability is a heuristic and can reflect weak information. Live rooms retain their existing match logic.

## Film metadata experiment

The --rich India replay uses scripts/film-features.js to join unique TMDB matches from the local Letterboxd metadata. Four sparse blocks represent the first eight credited actors, directors, themes plus mini-themes and comma-separated nanogenre descriptors as storytelling proxies. Each available block has norm 0.5. Missing blocks contribute zero. The dot product times 0.15 is added to residual correlation, capped at one. This exploratory fixed weight affects questions, stopping and taste predictions. No neural weights depend on metadata. Full-snapshot descriptors may incorporate later audience information. The rich JSON delta field compares against rich 12 swipes internally. Use rich-report.md for comparisons with the original same-budget models.

## Personalized feature attention (offline)

The --feature-attention replay replaces equal field weights in the rich experiment. scripts/feature-attention.js uses two inputs per metadata field. Support measures accumulated pairwise similarity among observed movies. Agreement measures whether the viewer reacted consistently to similar movies, using products of binary responses centered on training priors. Support is log-scaled and agreement shrinks toward zero with little evidence. A shared four-unit tanh network with field-specific biases and a softmax produces weights summing to one. Without overlap, learned field biases provide a common starting point. Missing descriptors contribute zero similarity.

Each training reviewer supplies a deterministically shuffled prefix of 5 to 30 ratings, limited to reserve four prediction targets. Five passes of gradient descent minimize squared error on those four rating residuals using metadata signals. Training priors include training reviewers, while all evaluation reviewers are excluded from fitting. The loss optimizes individual predictions. Group fairness remains an evaluation outcome. Replay uses the same 0.15 metadata scale, residual correlations, group scoring and neural ensemble as --rich. A separate shuffle stream preserves group construction and rank draws. Only pairwise similarities are shared across viewers. Profile weights are recomputed lazily after new observations, affecting questions, stopping and predictions. No live profile or server changes.

The attention JSON delta fields use the within-run 12-swipe reference. Use the [attention report](../data/feature-attention-report.md) for cross-model comparisons.

## Poster resolution

The audit reads the original catalog with MM_POSTER_AUDIT=1 and writes data/poster-sources.json keyed by movie ID. Normal catalog initialization expands the compact paths and IMDb IDs to a primary URL and optional posterBackups. Matching keeps alternate editions distinct from conflicting identifiers. Reviewed exceptions only affect artwork. The audit follows known MetaHub redirects and checks JPEG signatures for untyped successful responses. It caches checks locally and verifies selected primaries. Alternate URLs may be untested. Recheck artwork when refreshing the catalog.
