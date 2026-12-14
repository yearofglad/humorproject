# Consumer demo feature audit

`/demo` uses the consumer app’s current styles, photo assets, 3D badges, rank celebration and report dialog. It uses fictional members and browser-local data. It does not authenticate Google accounts, call Gemini, upload files to Supabase or mutate production records.

| Consumer feature | Demo behavior |
| --- | --- |
| Navigation and identity | Browse, Create and Profile stay inside the demo. Face changes with sign-in state. |
| Gallery | Newest, Most liked and Saved; topic filters; twelve captions per page; human and AI labels. |
| Ratings and social activity | Funny / Not for me, persistent vote changes, counts, usernames, avatars and clickable caption links. |
| Caption details and sharing | Full photo, author, votes, photo credit, saved prompts and sample permalink. New caption prompts are visible only as their sample creator. |
| Creation | Sample photo or local upload, topic, situation, prepared generation, editable private draft, save, publish and history. |
| Recovery and limits | Invalid photo validation, test generation error with retained inputs and retry, five local generations per day, draft validation and duplicate-publish prevention. |
| Weekly challenge | Shared photo, one entry per member, top three, remaining standings, own rank, previous week and closed voting. |
| Matchups | Multiple same-photo pairs, reveal results, change picks, next pair and points counted once per pair. |
| Taste Twins | Agreement calculated from sample ratings; links to member profiles. |
| Profiles | Own editor; other members’ public profiles; name, avatar, bio, captions and lifetime sample stats. |
| Ranks | Silver through Diamond, floating badges, name colors, point totals, private-profile progress and badge guide, rank-up shower. |
| Return visits | Weekly goals and live local challenge standings update as sample actions change. |
| Reports | Same dialog and reason choices as production; validation, duplicate protection and local success state. |
| Access states | Signed-out gates, compact simulated login, banned badge and blocked workspace; unban restores rank. |
| Sample controls | Populated gallery / Fresh start, six member identities, open / closed week, reset. |

## Recording boundaries

- Sample generations are prepared text, not evidence of a live Gemini request. Use the real app to demonstrate real generation and Google authentication.
- Sample photo and avatar uploads stay in local storage. Local draft history is not production generation telemetry.
- Sample reports remain in this browser; they do not populate the real admin queue.
- Sample share links open the caption only where that sample data exists. Custom uploads and captions do not transfer to another browser.
- Historical point baselines make all six ranks available. The sample stats represent fixtures, not real people.

## Verification

Automated checks cover vote replacement, all rank tiers, rank-up points, challenge sorting and archives, closed votes, human examples, taste agreement, valid matchup pairs, unique picks, draft ownership and idempotent publishing, bans, report validation and weekly goals. Browser checks cover navigation, creation and editing, profiles, filters, account states, reporting and responsive layout.
