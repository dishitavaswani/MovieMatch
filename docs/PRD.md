# MovieMatch product requirements

## Purpose and audience

Two friends or a group of up to ten need a movie they can watch together. They may disagree on language, cinema, genre or the relative importance of each person's taste. The product helps them narrow the catalogue, express individual tastes independently and choose a film. A second goal is to study how recommendations and fairness change with feedback.

**Status key across these docs** — Implemented means present in the working tree. Optional means selectable in the app. Offline means available for experiments only. Incomplete means an outcome or verification is missing. Planned means a stated next step. Proposals have no delivery commitment.

## Implemented user journey and acceptance criteria

| Stage | Observable behavior |
| --- | --- |
| Start | A pair can invite a partner or pass a device. A group creator selects 3–10 seats and a strategy. Participants can join by code or link or take turns locally. Full groups reject extra participants. |
| Set preferences | Choose languages, required or preferred language matching and cinema industries. Examples include Hindi, English, Bollywood and Hollywood. Empty selections allow broad discovery. Confirm to begin swiping once everyone is ready. Genre taste is learned from responses. |
| Coordinate | Participants see draft selections before confirmation. Distinguish shared and other-only options. Pair setup shows suggested changes and differences after edits. Groups show member choices and counts. |
| Resolve conflicts | The intersection of eligible titles must support 12 cards for a pair or 17 films for a group. Offer broader filters or preferred languages. Never silently discard a required constraint. |
| Confirm | Keep cards unavailable until the room is connected, everyone confirms and there is no conflict. Reopen before the first swipe, clear existing confirmations and require everyone to confirm again. After swiping starts the lock survives undo. |
| Discover | Each viewer starts with up to 12 cards with like, pass or already watched. Adapt later cards from previous answers. After three responses each, allow manual results. With at least one like per person, stop on mutual pair likes or a top score of 70+. Allow concurrent swipes on separate devices. Extend the queue whenever any participant reaches its end, until a decision or exhaustion. |
| Decide | Pairs see mutual likes and up to eight further recommendations. Groups see five ranked films. Exclude current passes and watched titles from suggestions. People make the final choice. |
| Review | Collect a whole number from one to five stars per person. Hide individual ratings until everyone submits. Lock the choice once rating begins. Update histories once per completed night. |
| Return | Recognize returning participants through browser credentials. Completed groups can start another night with the same membership and strategy. |

## Success measures

- **Decision quality** — Track the fraction of viewers giving four or five stars, unanimous likes and average stars. A displayed match score is a prediction or match indicator. It cannot substitute for a submitted rating.
- **Fairness** — Compare the least satisfied member's like rate over repeated nights and the difference between the highest and lowest rates. Report group sizes separately.
- **Learning** — Measure the same held-out movies at different history lengths alongside chronological results. See [evaluation rules](Rules.md) and the [audit](../data/audit-report.md).
- **Usability** — During the planned pilot, ask about decision time, ease of resolving conflicts, whether people felt represented and willingness to reuse. These are manual observations. No target or pilot outcome has been established.

## Scope and gaps

**Implemented default** — New groups use Nash social welfare with long-term tracking. Other models are optional. Pair ranking has its own pipeline. See [Architecture](Architecture.md).

**Offline only** — Carrying four films forward in the small-pool simulation. The live group reserve protects five films within one night. These solve different problems.

**Incomplete** — Sustained improvement from feedback and satisfaction in real groups remain unverified. MovieLens supplies individual ratings. A shared movie night, joint choice and inferred filters are simulated.

**Planned** — Pause feature development, learn the implementation and test with friends on a trusted network. See [Phases](Phases.md). Public hosting, account recovery and streaming availability are outside the demonstrated workflow.
