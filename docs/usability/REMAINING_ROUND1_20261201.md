# Remaining-page usability round 1 — 1 December 2026

Issue #30 is the complete ten-reviewer baseline and backlog. This checkout starts at production `4e41255660f4f9250d02aa10e09a58d31f1bf4fc`. This release addresses the first cross-cutting defects before more specialised improvements. It does not establish a new user rating.

## Implemented

- Resolve narrow-screen geometry on Investigations, Privacy and generated guide H1s, and keep Home primary action clear of theme controls; active SPA semantic main, named heading, focus on intentional route navigation, skip link and consistent secondary-dock context.
- Hosted Hypothesis Lab now uses shared customisable Home/More navigation. Offline preview, editor-loss confirmation, keyboard suppression, native bridge and vault/backup gates preserved.
- Archive search and filters above supporting release material, explicit reset, honest catalogue scope and shareable search/year/type/subject/PURSUE query; mobile comparison layout and visible PURSUE shortcut.
- Map: matching paginated text results with case and original source links; accessible pin labels and clusters; region buttons, persistent public filters, more compact controls and sponsor after map status. Witness sample status distinguishes loading, unavailable, stale, disabled and successful read (and sample counts from totals).
- News: result total, no-match and reset controls; direct source versus Google News redirect identification; exclude demonstrated unrelated movie reviews while preserving relevant reporting about record reviews.
- Boards: create/open collections above advanced features, labelled new name, duplicate-name prevention and legacy duplicate disambiguation, counts by item type, direct timeline-to-Board action and editing private date precision/title/note without rewriting original date, case ID or citations.
- Witness: resume/edit existing local draft, cancel without losing saved version, explicit local unencrypted download, save country, independent fresh public consent. Existing privacy validation and public moderation/account gates unchanged. Drafts still require the existing required observation fields; incomplete/unknown-date draft handling remains open.
- Guide: web lookup vs Android satellite capability; introductory Rendlesham source distinction between DEFE 24/1512 original memorandum and DEFE 24/1948/1 later case file.

## Verification

Production candidate manifest: `9301d01e31135c5f5c67469310e1a4346a202e5c8073292d9c18839ed46eb205` (281 files).

- New task-based Chromium regression at 320, 393, 1280px: geometry, Home hit-test, route focus, Archive search/reset/reload, News empty/reset and classification, Map matching list/pin labels/region URL/witness unavailable, Board duplicate protection and editable timeline with source retention and reload, private witness draft edit/cancel/reload/download and fresh consent, R3 saved tab order. All passed.
- New canonical geometry smoke test: all 103 sitemap URLs × 3 viewport widths = 309 checks; all HTTP 200, matching canonical paths, no horizontal overflow or uncaught JS errors with external requests blocked.
- Passed production package (281 files, 511 dependency references, private files excluded), SEO indexing, news editorial, witness API/static privacy, snapshot model, M34 UI contract, Home/News/dock, news pagination (including 820px), research snapshots with graph/timeline/W.NE/exports, Archive evidence browser with isolated database fixture, BAASS source and clipboard links.
- Hosted R3 existing signed-in mock cloud/vault check passed 393 and 1280px on separate isolated preview package; the preview-only diagnostic is not enabled in production. Shared dock tested in exact production candidate.
- Old research-collaboration suite stops at a pre-existing assertion expecting complete Investigations/flagship article HTML embedded in index.html; baseline already moved flagged case readers to generated data/case-dossier-readers.js and links out to Investigations. Do not misrepresent that full suite as passing. The changed PURSUE URL contract is updated in its assertion; new targeted production tests and existing snapshot/Archive tests pass.
- Tests use Chromium, synthetic device-local data or fixtures, no real accounts/submissions, no actual tile networks or media availability, no physical-device/screen-reader certification, no live RLS claims.

## Next

Keep #30 open, tackle remaining P1 refinements (e.g. full dossier navigation, date/source facets, private Board organisation and unfinished witness drafts), then P2: Who’s Who, document discovery, W.NE guest workflow, featured cases and Rabbit Hole, Watch & Read, podcasts/hearings, help and editorial guides. Independent reviewer reassessment after meaningful batches; pursue 9/10 rather than assume a score. Previously tested Videos, Discussions and Chat are regression-only here. No change to public-news branch, Android build, backend schema or production account gates.
