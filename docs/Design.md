# MovieMatch interface and interaction design

The current design is implemented in [styles.css](../public/styles.css), [index.html](../public/index.html), [app.js](../public/app.js) and [preferences.js](../public/preferences.js). These are observed implementation details. No separate design library is required.

## Visual language

| CSS token | Value | Role |
| --- | --- | --- |
| `--bg` | #151111 | Dark page base and browser theme |
| `--panel` | #211a19 | Raised surfaces |
| `--line` | #443632 | Dividers and borders |
| `--text` | #fff5e5 | Primary copy |
| `--muted` | #b8aaa1 | Secondary details |
| `--accent` | #ffba75 | Amber actions, emphasis and focus |
| `--mint` | #8ce0bc | Shared selections and positive emphasis |

The page uses a radial background and a 320 px minimum body width. DM Sans is the body face. Outfit serves the brand and secondary headings. Georgia serves main headings and movie titles. Google Fonts supplies both with Segoe UI and sans-serif fallbacks. `art(movie)` reserves the setup filmstrip for the local [cinema artwork grid](../public/assets/cinema-grid.png). Movie cards show the actual title and year while loading or if the poster fails. The expanded catalogue includes MetaHub URLs for films without existing artwork. New swipe sessions offer early results and explain the stopping reason. Network access affects fonts and remote posters.

## Screens and states

The Rooms button stays accessible in pair and group headers. Pair setup also exposes Create room, Join with code, group creation and the current code. On narrow screens the pair brand collapses to its symbol after setup. Room errors appear inside the dialog so participants can correct a code without losing the form.

| Screen and code | Behavior |
| --- | --- |
| Entry and dialogs | `initialize` restores a room or starts the entry flow. `invite` and `joinDialog` handle participation. `groupDialog` offers capacity, ranking strategy and a local participant variant. |
| Pair setup | `discover` renders preference controls. `shareDraft` and `refreshPreview` coordinate changes. `partnerSummary` and `markChanges` show the partner's selections and revisions. Users can broaden required choices before confirming again. |
| Group setup | `renderGroup`, `groupRoster` and `groupCounts` show readiness, per-option counts and the eligible intersection. Separate saving choices from waiting for everyone to finish swiping. |
| Discovery | Show a single active movie, artwork, progress and response controls. `attachSwipe` tracks horizontal movement, resets transforms on completion and ignores cancelled drags. Releasing beyond 85 px right likes the movie and left passes. Watched is a separate action. |
| Results | `matches` and `resultCard` distinguish mutual pair choices from inferred suggestions. `groupPicks` shows ranked group cards with strategy context. A match percentage describes ranking. Use the subsequent star panel for observed satisfaction. |
| Rating | `ratingPanel` and group controls collect 1–5 stars. Show submitted and waiting states before revealing completed ratings. A completed group can continue to another night. |

Pair and group forms ask only about language and industry. Confirm & swipe waits for everyone. Genre tags remain on cards for context.

## Preference state language

- **Own only** — Normal checked input. Empty categories permit broad choices.
- **Another participant only** — `partner-choice` uses blue #192e48 with #82baff border. Pair markers identify the partner.
- **Shared** — `shared-choice` uses green #19382e with mint border. In groups this means the viewer and at least one other person checked the option. Read the count against capacity to establish unanimity.
- **Changed** — Pair revision details use `.changed` in #ffdb8d. Compare against the saved baseline so restoring the original selection clears the difference.
- **Conflict** — Explain how many films remain. Pairs need 12 and groups 17. Group setup also validates the individual's own pool. A similar taste badge alone cannot guarantee sufficient titles.

Swipe counters show individual activity without a fixed denominator. Polling defers background redraws during a drag unless results are ready.

The mint Unlimited swipes strip explains separate-device play, shows swipe counts during discovery and offers Share room. Legacy results offer room switching.

## Layout and input

Desktop discovery uses three grid tracks with a 300–480 px central card. Results use a side panel and a three-column grid that drops to two at 1050 px. Review media rules at 1050, 790, 740, 690, 570 and 385 px. At 740 px group layout stacks and the roster moves after the primary area.

Native buttons, inputs and the labelled dialog support keyboard use. Focus-visible controls have a 2 px outline. Star controls have a separate focus rule. Toasts use a polite live region. Arrow keys handle pass and like with guards for dialogs, busy state, repeated keys and focused form controls.

**Incomplete verification** — No accessibility conformance or mobile-device coverage is established by the Node suite. During the planned pilot check long names, counts such as 10/10, fallback art, focus after polling, contrast of secondary text, scrolling on small displays and handoff between players. Record observed failures separately from suggested improvements.
Swipe and result cards contain the entire poster against a dark background. Titles, metadata and result badges sit below the artwork. Genre and year appear in the metadata.

## Screening room refresh

Georgia headlines and warm dark panels carry through setup, discovery, dialogs and results. Pair setup uses a filmstrip, ticket-shaped sharing button and separate create, join and group actions. It stacks below 851px and hides the decorative frames. Disabled navigation and the unlimited strip are hidden during pair setup. Confirm stays sticky in the form. Reduced motion disables transitions and animations. Shared choices remain mint and partner choices blue.

Movie cards retry distinct sources for the same ID using public/posters.js. The title and year remain visible until an image loads or after all sources fail. Non-portrait art retains its original proportions.
