# W.NE website usability milestone — 30 November 2026

## Baseline and scope

Owner requested fixes from the ten-reviewer independent word-processing audit, explicitly prioritising mobile Editor-first view, clear page boundaries, and removing the redundant Research Studio Home button. Owner also confirmed the existing site Hide menu and fullscreen controls; these remain unchanged. Production baseline `72fd38bc56c8cbfff7a4090b457a94d60d9151f8` (tree `ca39176ad586ed55af6934c2599292aa685e55a6`). Candidate branch `feature/wne-usability-20261130`. Website only. No database migrations, production writes/publishing, Android version changes or deployment in this milestone.

## Implemented

- Phone portrait/landscape defaults to full-width Editor and remembers any explicitly selected Editor, Library or Side by side layout. Compact studio heading, tools and titles, library text-size control hidden in Editor-only, correct Show/Hide tools label and ARIA even when optional button is absent. Hide duplicate outer Home (internal programmatic bridge remains; Create or open and File > Open remain). Site docking and fullscreen preserved.
- Display-only approximate page start and numbered page boundary guides derived from paper/orientation/margins, separate from editable content. Explicit breaks visible and placed according to caret, including before a heading and within ordinary paragraphs. Fit page uses selected paper width, height and margins. View supplies Print/PDF preview. Continuous reflow retained; page guides are not exact pagination, and print reflows independently.
- Undo/redo of document font/size without undoing unrelated preceding writing; group contiguous typing snapshots when custom history active; selection bookmarks and formatting dialog focus restoration. Standard Ctrl+Z/Y for whole-document replacement when it is the latest action, checked affected sections before replay; existing dedicated recovery remains. Native Ctrl+Shift+arrow selection restored, Ctrl+Alt+Up/Down reserved for section jumps. Tab in lists indents/outdents; table Tab preserved.
- Selected font and paragraph style controls, semantic clear formatting for full-paragraph selection, direct bullets/numbering/alignment, context-aware table edit, persistent save/word/selection count, keyboard File menu focus/wrap, Ctrl+A clarification and explicit whole-document text copy with clipboard-permission fallback. Section position and selection cached when navigating within an open document.
- Search scope retained across section jumps, global next/previous, current match ordinal and single replace; Ctrl+H opens Replace. Review metadata survives saving through direct DOM comment anchor insertion, unanchored/previously removed comments exposed rather than silently lost. Updated proofing category counts and stale full-check notice, ignore filters on batch count.
- Bounded, browser-side DOCX metadata interpretation restores supported direct run font/size/color, paragraph align/spacing, common page size/orientation/margins, manual breaks, header/footer literals and PAGE field. Explicit warning content shown before separate-copy import. Original file untouched; complex features, custom/unequal margins, multi-section layouts and oversized/unsupported images are honestly warned. Image export uses verified PNG/JPEG pixel dimensions and proportional sizing. Single document Word and PDF copies no longer inject the file title as duplicate body text.

## Test evidence — pre-deploy candidate

Strict production-context staging: 171 allowlisted files, 167 HTML/static JSON references, forbidden private/internal items excluded. R3 preview guarded. Writer HTML 44 inline scripts parsed and JS syntax validated. Browser tests use staged actual runtime, isolated synthetic auth/document service; no production requests or publication attempts. Final runs exit 0:
- test_wne_launch_mobile.cjs
- test_wne_launch_formatting.cjs
- test_wne_launch_longform.cjs (85,000 original words, 20 sections, then two inserted words; global find/replacement, recovery and reopen)
- test_wne_launch_proofing.cjs
- test_wne_launch_recovery.cjs
- test_wne_research_qa2_browser.cjs
- test_wne_usability_release.cjs (8 additional scenarios: mobile orientation/default/explicit preference/Hide tools, page guides and break save integrity, font undo/redo, spacing caret, comment anchor, cross-section search and global undo/redo, keyboard File and clipboard all, self-contained DOCX import/export)
- test_m70_release_guard.cjs --bundle
- Original independent audit synthetic Word fixture additionally verified Letter, header/footer, PAGE, page break, right alignment, 18pt color text preserved; embedded 600x240 image ratio 2.5 after export.

Mobile comparison at 393x640 emulated viewport: candidate iframe height 477px, first editable body y=291px, i.e. 186px visible with persistent status; prior audit recorded 17px. Existing site menu Hide and fullscreen, plus separate editor Hide tools still available. This is headless Chromium with synthetic account, not a claim of native phone keyboard/long press coverage.

## Remaining / next acceptance

- Confirm exact verified candidate staged branch, then owner explicitly approves website deployment. Keep current production rollback ZIP/checkpoint. Never merge separate Android branch in website deployment. Verify live runtime hashes and read-only routes after any promotion.
- Real-device mobile keyboard resize, iOS/Android native long-press/selection drag/copy menus, real screen reader/zoom, and actual authenticated production smoke require separate explicit physical validation.
- On-screen page guides intentionally estimate page boundaries in reflow mode; the actual print/PDF layout is ground truth. A truly paginated WYSIWYG editing canvas, full multi-section chronological history, richer mixed-selection formatting and partial-selection clear semantics, rectangular table cell selections, dictionary removal UI, richer ODT/RTF fidelity, more font sizes/families, and optional unbranded PDF remain future refinements. No specialist Word clone (macros, mail merge, full collaborative track changes) was added.
