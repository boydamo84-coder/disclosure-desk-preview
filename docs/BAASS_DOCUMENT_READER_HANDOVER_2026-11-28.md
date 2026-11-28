# BAASS document reader — 28 November 2026
Status: isolated feature candidate; no Netlify or Play deployment. Production baseline `f841c8e06184da97e782d919830c356e9818748c`.

## Source and rights boundary

Existing PURSUE catalogue record `r08-dow-uap-d172`, DOW-UAP-D172, July 30 2009; release 08, November 20 2026. Government PDF: https://www.war.gov/medialink/ufo/docs-112026-release-08/DOW-UAP-D172-BAASS_Ten_Month_Report_July-2009.pdf . Direct automated access returned HTTP 403, so the file is not represented as directly authenticated from the government origin. An independently archived copy from https://uapreadingroom.com/file/dow-uap-d172/ was downloaded for local QA only. It is 65,880,859 bytes, 538 pages, SHA-256 e77a2ce47520686fe2cacc55ce8fdf7820a7614a4eefe9cc0c75b19dff7f4472, matching the independent archive's published checksum. PDF metadata identifies DOW-UAP-D172; `pdfinfo` identifies AES-256 copy-restricted PDF. Neither the PDF nor extracted text is committed, hosted, indexed server-side, or uploaded to any service. We do not circumvent copying restrictions or attempt to recover redacted text.

## Implementation

- Archive > New releases, PURSUE featured card and the interactive D172 record all link to `/baass-ten-month-report`. Dedicated canonical metadata, first-party share image, safe-area viewport, accessible navigation. Sitemap now 25 routes.
- The reader loads the original URL only when explicitly requested, and handles CORS/403 or failed download with instructions to select the saved PDF. Independent archive reference is a labelled external fallback; no proxy/rehosting. Private local PDF processing, max 100 MB / exactly 538 pages, independent archive checksum comparison (not official verification), no persistence, no account writes or network upload.
- Pinned Apache-2.0 PDF.js 5.6.205 legacy distribution, locally served library/worker and licence; no network library CDN. Eval/WASM/XFA disabled. Single-page render with bounded resolution, zoom, page jump; search existing readable text, page counts, progressive lookup, stop, previous/next matching pages. Respect copy permissions: no snippets or text dump in the restricted report. OCR quality and PDF/printed numbering limitations explained.
- Share report or share/copy PDF page to fixed Disclosure Desk URL; optional keyword in URL fragment, not on by default. Shared page+keyword restored when recipient opens their own copy. Android asset MIME recognizes .mjs; no APK rebuilt, physical WebView/device memory/file picker acceptance outstanding.

## Verification

Strict public production-context 167-file allowlist and dependency check, 25 canonical routes, existing 521 PURSUE and 57 profile fallback checks, release guard, inline JS syntax, share preview contract and private boundaries passed. Chromium with generated 538-page synthetic fixture: remote failure handled, 3 matching pages, repeated term counts, navigation, clipboard, deep links, responsive widths 320/393/820/1280. Private QA with actual archived PDF: all 538 pages scanned, 46 matching pages for "radar", 8 pages without readable text; search count matched independent PDF.js/Poppler checks; page rendering and next match passed; text copying hidden. Test PDF remains outside repository. Browser binary from local npm Chromium package after system Chromium and Playwright download failed; isolated GitHub workflow uses synthetic fixture only. Copy/file test does not prove external government CORS, physical Android or actual social preview caches.

## Release

Candidate is guarded/ignored by Netlify. Obtain explicit approval and verify unchanged production head before safe promotion. After deployment verify reader HTML, module/worker MIME, sitemap and archive links, and perform S24 Ultra test with local copy; do not change unrelated community publishing, voting, analytics, auth or provider settings. No backend or recurring service costs added.
