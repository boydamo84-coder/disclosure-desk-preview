# W.NE research and word-processing acceptance — 30 November 2026

## Status and scope

Ten independent agents (five word-processing roles, five research roles) operated the staged W.NE browser interface using isolated, in-memory authentication and versioned-save fixtures. No live account, private production data, real community submissions, or published research was used. Research results are test drafts, not independent peer-reviewed findings. PDF exports were produced through the actual W.NE print-preview path. No production deployment or native APK certification is implied.

## Changes implemented

- Generate a lazy-loaded public evidence index (14,538 records: historical archive 12,982; videos 745; PURSUE 521; map 276; dossiers 12; FOIA tracker 2). Source filters, pagination and selection across searches; distinct release/incident date labels when supplied. Original catalogue provenance is retained. No new source claims.
- Secure print preview opens synchronously on user activation, sets opener to null, saves before navigating to printable content, and closes on save failure. PDF font/size, table pagination, link wrapping and reference groups improved.
- New citation module inserts linked numbered references at the cursor without replacing a selection, shares numbers with the comparison builder, and makes bibliography generation optional. Bibliography reflects linked citations used in the document. Saved references are explicitly selected for community submission (unchecked by default); private project notes remain private. Existing local reference ledger remains browser-local.
- Prevent stale editor selections overwriting text on formatting/typing. Find across formatted inline spans and Replace All as one native undoable operation; guard against changes between confirm and apply. Correct formatted word counts and single selected navigation tab, inert closed mobile panel. Personal spelling dictionary is browser-local per account.
- Preserve print/DOCX document font/size; native Word lists and improved DOCX import of underline/strike, headings, lists and table cells. Import advises that advanced layout may differ. Mobile comparison label shortened.

## Verification

- Focused regression script: `node scripts/test_wne_research_qa2_browser.cjs` (requires staged build and local Playwright Chromium); 393px mobile and 1280px desktop passed. Covers stale selection, formatted find, replacement undo, public evidence search/pagination, citation insertion and bibliography, privacy/default selection, secure PDF popup and font.
- Public release allowlist/package test passes with 169 files and 166 resolved references. Generated index and citation module explicitly included; fixtures excluded.
- All five researcher workflows passed 13 checks each against final staged source: evidence selection, tables, linked citations, bibliography, isolated save, PDF export, and private-by-default community preview. 98 fixture saves; five native PDF exports (3 pages each, 15 pages, 37 reference entries) inspected for page break and clipping. No public publication.
- Word-processing testers found stale selection, search/undo/count problems, export font/fidelity defects and review limitations. Targeted regressions and roundtrip inspection verified the fixes. Spell/grammar responses were deterministic fixtures, not a live third-party verification. Cloud history recovery still needs real account testing; one fixture run timed out on history. Actual Android WebView print/download and real cloud sync are not certified.
- Research drafts: atmospheric wakes vs Al Taqaddum; Roswell vs Socorro; GOFAST vs FLIR; Pentagon FOIA 25-F-3215 vs 27-F-0917; Trans-en-Provence vs Tern Hill. Flagged differences between incident and release dates, a reported FOIA date discrepancy, archive-only references and incomplete primary-source coverage. These need editorial review, not automatic publication. PDFs delivered separately, not committed to site.

## Next word-processing backlog

Priority: alignment, list toolbar commands, headings/styles, indent/outdent, insert/edit ordinary tables, link, strike and clear formatting, highlight/text colour, selection font, line spacing. Full-document spelling beyond current 4,000-character section cap, accessible review entry, ignore once/all, whole-word search and safe cross-section replacement. Later: page breaks, margins/orientation, headers/footers/page numbers, TOC, comments/track changes, richer import/export. Avoid toolbar crowding on phones; keep research/publishing workflow intact.

Tests are isolated browser trials; no real authentication, physical device or Android native download/print checks. Keep production deployment and Play Store acceptance separate. Baseline production deployment was feb51c6; this is a candidate on feature/community-html-publishing-20261129.
