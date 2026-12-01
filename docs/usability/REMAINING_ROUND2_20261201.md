# Remaining-page usability round 2 — 1 December 2026

Scope: issue #30, production base `931febdfc476054da94d341c1058404a8e31d42b`. This batch improves document/person/case discovery, not the previously prioritised Videos, Discussions or Chat. No new source claims, private account data, backend schema, news mirror branch or Android release.

## Implemented

- Who's Who: direct name matches sorted ahead of context matches; name-only mode, complete role list, documented case relationships, years appearing in attributed milestones, first displayed-name letter, ascending/descending names; exact count and empty/reset, public filter URL and profile/back/summary return. Move sponsor after four matching cards (or below short list). Compact advanced filters, focusable skip target, results heading; accessible mobile navigation. Context match does not establish a relationship.
- All 67 canonical person pages: jump-to-contents, 226 existing dated source-linked milestone records surfaced in standalone summaries, explicit attributed/non-verification wording, copy citations to clipboard (selectable fallback), directory and interactive profile links retain public filters. Source claims and dates are not newly independently reviewed; existing attribution remains subject to editorial checks.
- PURSUE: search-first layout, optional filter expansion, exact agency, release and file type, title/agency/release ordering, 521-record catalogue total distinct from matching result count, clear/reset, persistent public filters, existing offline export and Board/W.NE transfer. Keep matching filters when opening a record hash; initial direct link prioritises the target. Full BAASS spotlight and official catalogue/source snapshot reachable from top links; full crawlable index remains.
- FOIA: reset/filter persistence on standalone tracker, matching count out of two requests, both administrative and underlying record distinctions preserved. Embedded research tracker gets reset without polluting home URL. Exact dates/statuses unchanged.
- Sources and worldwide programmes: make searches and results earlier; move lengthy methodology and correspondence below directory with explicit jump links. Add persistent source-country/type and programme-jurisdiction/documented institutional status filters, clear/reset, honest empty counts, no-match hint adjacent to search. Focusable skip targets; correct singular grammar.
- Rabbit Hole: 20-at-a-time results (94 catalogue entries in reviewer fixture), append without replacing existing cards; focus first new record; title and stated-year sorts; filters/reset, URL persistence; explicit disputed/unverified label. Featured cases: 13 items, matching counts, sort, reset and URL. Both: visible Open case & sources controls and either directly catalogued supporting URL, existing linked source summary for selected flagship case, or explicit no-direct-URL-on-card message. Original case-file evidence limitations untouched.

## Ten-reviewer independent pre-refinement audit

Exact staged candidate manifest `e83e7c1af766982e7d269dec460a6354b1cc9dc1ed3e62a68cdcbb8637d27b3c`. Ten independent synthetic experienced web users performed actual Chromium tasks across the eight surfaces (320/393/1280 widths). All reported no uncaught page errors or horizontal overflow. These are simulated ratings, not visitor survey results or a sitewide score. Each chose representative person pages; all 67 canonical person pages also underwent automated geometry/status checks. External requests blocked, no real accounts/provider tests.

|Reviewer|Who|Profile|PURSUE|FOIA|Sources|World|Rabbit|Featured|
|---|---:|---:|---:|---:|---:|---:|---:|---:|
|1 mobile sceptic|8.5|8.8|8.0|8.8|8.1|8.1|8.3|8.8|
|2 desktop researcher|9.0|9.0|8.2|9.0|8.8|8.7|8.0|8.3|
|3 keyboard-first|8.4|9.1|9.0|8.9|8.4|8.4|8.7|8.6|
|4 mobile archivist|8.8|9.1|9.2|9.1|8.8|8.7|7.9|8.1|
|5 impatient phone user|8.4|8.6|8.0|8.7|8.0|8.3|8.7|8.9|
|6 journalist|9.0|9.0|9.0|9.0|8.6|8.7|8.1|8.8|
|7 returning researcher|8.7|9.1|8.1|9.0|8.1|8.5|8.6|8.9|
|8 verification specialist|8.9|9.2|8.0|9.2|8.6|8.9|8.1|8.8|
|9 returning mobile visitor|8.4|9.1|7.9|8.9|8.0|8.2|8.7|9.0|
|10 sceptical desktop editor|8.8|9.0|8.0|9.1|8.0|8.5|8.2|8.7|
|Mean|8.69|9.00|8.34|8.97|8.34|8.50|8.33|8.69|

Mean 8.6075. Major observed findings: record anchor cleared matching agency/sort filters; long mobile introductory content delayed search/results; Sources empty message rendered far below filters; no focus on three standalone skip targets; headings skipped levels in result lists; case cards often lacked direct source link even with dossier links, some disputed cases honestly had research leads only.

All of these functional/placement findings addressed in the final candidate. At 393px (same 780px-height reviewer viewport), comparison of top positions in document CSS pixels, review -> final measured:

- Who search 597 -> 380; first card 997 -> 721.
- PURSUE search 958 -> 308; first card 1978 -> 550.
- Sources search 986 -> 411; first result 1238 -> 587.
- World programmes search 737 -> 419; first result 1130 (comparable mobile check) -> 690.
- The first result on some 320px pages still requires a small scroll; see later iterations for further compacting, not a claim of perfect UX.

## Final verification

Production candidate manifest `58664b8c4aa7d6470d0700ab7979820ed240a4ea40629d5246096dff75f3bf13` (281 files). New round-two task tests pass at 320, 393, 1280: matching record hash preserves CIA/earliest filters, fresh direct D172 record first, source citation copy, filtered summary/back, export, URL/reload, search/reset, Rabbit pagination/new source-state controls, case modal Escape, adjacent empty state. Layout/skip-target check passed at three widths. 309 canonical page/viewport checks passed, round-one task regression passed, public package/SEO, existing people directory at 393/1280, BAASS source links and M39 tracker test updated for the already-approved methodology disclosure, actual WHS wording and seven-slot nav. RC1, M68 and M76 tests passed on pre-refinement candidate with equivalent temporary Chrome executable override. No live accounts, physical devices, real screen reader, real provider traffic or new editorial sign-off tested.

## Remaining

Do not assign the final candidate a new numerical score without another independent repeat. Further P1 refinements and P2 work: true dated source/claim-level validation, more primary and properly permitted local testimony, detailed documents/date/source facets, direct pinpoint citations (incl. Roswell FBI teletype), source and programme filtered bibliography export and citation actions, private Board organisation and incomplete witness drafts, W.NE guest/workflow/recovery, Watch & Read and Podcasts/LIVE, Help/guide and long editorial dossier navigation. Community/video/discussion prior workflows remain regression-only.
