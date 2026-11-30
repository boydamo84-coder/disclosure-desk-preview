# 30 November 2026 — full-site launch audit follow-up

Owner approved all five priorities from the independent curious-visitor and researcher review. Baseline production commit `2ca7439722fc0aaa7a0be16740f8941eb6adca49` (tree `af0b27eb08d35b7c2e35e3fc2f615ae7e55471ac`) remains the rollback point.

- Preserve news search, pagination, article expansion and scroll on in-app navigation and browser Back; retain route/filter context through archive and related-link navigation. Keep keyboard focus clear of sticky header/dock/ticker.
- Historical archive uses document/event year, not 2026 release year; uncertain dates are explicitly identified and release date remains visible. Compare reflects actual selected records. Suppress generic case-connection terms.
- Guest W.NE dock matches the public grouped navigation; five primary destinations and More, Hide menu retained, no guest write access or authenticated editor changes.
- Copy public archive and FOIA source citations, decode media titles safely, surface Watch & Read and videos directly on homepage.

Verification before promotion: launch-audit Chromium regression at 393 and 1280 pixels (actual clipboard, news state/scroll, dated Tremonton records, comparison, keyboard focus and FOIA); guest W.NE layout across five sizes; sponsor navigation at 320/393/1280; case connections and news pagination; production strict 172-file release package. All passed. Legacy W.NE site-integration assertion and M55 fixture fail identically on unchanged baseline. Separate signed-in synthetic mobile writer test verifies selected-word count, undo/redo and page break; clipboard-image insertion did not complete in the headless fixture, so not certified. Real signed-in workflows, physical devices and sponsor promotion remain separate acceptance gates.

No schema changes, account writes, source-record changes, ads, Android changes or sponsor emails. Use a single guarded fast-forward to production only if the baseline is unchanged; verify actual deployed manifest and public route checks before reporting live.
