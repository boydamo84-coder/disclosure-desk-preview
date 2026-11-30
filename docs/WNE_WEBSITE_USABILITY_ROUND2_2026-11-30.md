# W.NE website usability follow-up and actual guest demo — 30 November 2026

**Status:** DEPLOYED with owner approval on 30 November 2026. Production is dd9dc737f88d233aba99dc76e95d7b40bbabfd74 (exact tested source tree 365f3590fbb38079f4c7afc05ef4c7ae650913c5). Prior production and rollback target: 7075c1cca3e472c1ecdd9ce76e988c91e4256c1e. No Android app, database schema, private account data, publishing configuration or other site functionality was changed.

## Owner-approved changes

- File, Home, Insert, Citations, Review and View can be tapped again to close their menu; switch tabs without leaving overlapping menus. Escape and keyboard focus remain supported.
- One bounded chronological undo/redo timeline for section content, document font/size and document-wide replacements; coalesce consecutive typing by actual selection offsets and refuse replay on mismatched content. Preserve chronological history across section navigation. No reliance on browser undo when custom history is active. Exceptionally large edits may exceed bounded local history; an explicit warning is shown and saved versions remain an independent recovery option.
- Default Editor view for new sessions on desktop/mobile; explicit Split/Library stays persistent. Entering a short viewport compacts tools automatically and restores prior portrait preference. Modal/drawer keyboard focus handled inside the iframe. Visible selected-size state, mixed bold/italic/underline, additional common fonts and text sizes, title and current-section indication, accessible selected count. Clipboard/shortcuts dialog retains native clipboard shortcuts and plain-text paste.
- Explicit rectangular/row/column table selection with preview, copy cells and confirmed clear; undo restores contents. Normal text drag remains native rather than overriding it as table selection.
- Plain PDF default; optional Disclosure Desk branding in Page Layout. Printed image-only paragraph with recognisable adjacent caption grouped; exact native print dialog is pagination ground truth. Individual page margins from 5–55 mm and source Word drawing dimensions retained within supported image limits. RTF basic bold/italic/underline import, original source unchanged; complex Word/RTF/ODT formatting/fields still limited and warned.
- Account-local personal dictionary review/remove; full-document counts remain explicitly last-scan values until rechecked.
- Actual synthetic W.NE screenshot in sign-in and guest-only preview; fictional field observation report, formatted evidence table and section navigation. Guest view Editor first, image enlarges, existing interactive sample and Library remain read-only. Create-account link points to existing Disclosure Desk profile registration; no guest auth/editor/cloud document APIs added.
- Bumped changed runtime URLs to usability-round2-20261130 and added one explicitly reviewed screenshot to the public allowlist.

## Regression results

Production staging: 172 allowlisted files, 172 validated static references. Manifest SHA-256 73fede5313b2d36d7ce57cb37d5ceed4bd300be6c6f0ae9a19256243c428242a. Package and M70 release guard passed; Writer HTML parsed (44 inline scripts), CSS/JS syntax checks passed. This tested package was promoted unchanged.

Current exact bundle passed:
- Mobile, formatting, 85,000-word longform, proofing, recovery suites.
- QA2 393/1280 px, previous usability release, new round-two regression (all six menu toggles, mixed global/local undo/redo, grouped typing, clipboard paste, dictionary removal, exact cell selection & undo, modal focus, 130.75 CSS px editor visible in short landscape).
- New export/guest suite: actual generated DOCX round-trip at 336 px (3.5 inches), unequal margins, RTF B/I; actual Chromium PDFs plain and branded, grouped caption; screenshot loaded, guest reflow and read-only navigation.
- Legacy comparison DOCX table export; inline import copy safety; library ZIP restore. Two-account local JSON recovery also passed on locally served candidate (12 checks). Older tests updated narrowly to support the already-present TXT/RTF/ODT import, current explicit comparison-table marker, versioned assets and installed Chromium. No production writes or public publication attempts.

## Live deployment verification

Owner approved promotion; non-forced production ref update confirmed. Live manifest SHA-256 matched 73fede5313b2d36d7ce57cb37d5ceed4bd300be6c6f0ae9a19256243c428242a. All 20 changed public assets plus four unchanged sentinel files matched the candidate: JS/CSS/PNG/JSON matched byte-for-byte; HTML matched after normalising only hosting clean-URL anchor rewrites. All nine public route checks returned HTTP 200, including the guest preview, screenshot, Writer, sign-in and recovery pages. No production document edits, account actions or Android deployment. Keep the prior production commit and prior staged package as rollback. Guest preview: https://uapdisclosuredesk.com/research/guest-preview.

## Limits / next acceptance

Physical Android/iOS keyboard, OS context menu, rich clipboard across apps and real screen reader/account/cloud acceptance still need a disposable test document and owner consent. Screen page guides deliberately remain estimates; native print dialog provides exact print page boundaries/count instead of a fragile in-editor paginator. Native text drags are kept intact; the explicit cell picker is the supported rectangular selection. Complex source style fidelity, any out-of-range margins/images, browser/OS font availability and specialist Word features remain limited. Existing downloadable document/recovery copies retained rather than adding an untested cloud duplication operation. No cloud collaboration or specialist Word clone.
