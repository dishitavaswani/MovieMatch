# MovieMatch architecture

## Runtime and entry points

Run `npm start` with Node.js 20+ at the repository root. The package uses ES modules and Node built-ins. Serving the included models requires no training job. The default URL is http://localhost:3000. The server binds to 0.0.0.0, so use a trusted network.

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

`MOVIEMATCH_MODEL` selects the catalogue. `MOVIEMATCH_NEURAL` defaults to `data/neural-v2.json`. `MOVIEMATCH_CONTENT_PATH` defaults to `data/content.json` with `MOVIEMATCH_CONTENT` weight 2. [Group code](../group.js) reads `attention.json`, `sasrec.json` and `cohort.json` at module load even when a different strategy is selected. Ship these files together.

[Replay entry point](../scripts/replay32.js) sets separate model, catalogue and content paths before imports. [Group trials](../scripts/groups.js) use cached histories and shadow ratings. Raw data and caches stay local. See [Rules](Rules.md) for reproduction and [Phases](Phases.md) for measured results.
