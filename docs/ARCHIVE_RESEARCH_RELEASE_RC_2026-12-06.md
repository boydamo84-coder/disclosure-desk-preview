# Archive research consolidated release candidate — 6 December 2026
Baseline/rollback: official production commit aafd57397f0070becc7511de763f747241950460.
Release branch is GitHub-only, with no Netlify preview or production activation. All changes are
public UI/source metadata or offline QA. The local allowlisted package is rebuilt in CI from the
production source baseline with an append-only NARA catalogue overlay; no private data or API calls.

Included: archive-wide connection suggestions (not proof), evidence identity and aliases, research
packs, case-specific published-update checks and manual search links, reviewed press references and
source geography, historical orbital viewer (user-supplied dated orbital elements; no camera,
location permissions, or automatic live feed), Search and W.NE public source index updates, and
10,622 official Blue Book file-unit identifiers (394 explicit metadata-pending references, not
additional individual sightings). 12,945 canonical individual records, 13,915 catalogue entries.
The original post-AI security and researcher privacy commitment is retained.

The case update button reads published evidence only. Discovery provider jobs, credentials, raw
documents, OCR/derived findings, unapproved links, database/security migrations, recurring jobs,
and Android camera/gyro/AR work remain separate; no new external search calls or production writes.
No live data source is activated by this release. Keep the current publication/review gates.

Local gates: public allowlist, exact catalogue counts, no false dates or matching, case connection
and button regression, press citations, search index, security regression, 25 orbital tests.
Research Gear share metadata is aligned with the existing canonical sitemap route; no monetization
changes. Real browser gate is required before merging: desktop/mobile exact catalogue test and
existing public browser smoke. If it fails, repair and re-run on the same release branch.
The workflow has contents:read and no deploy step; a successful run retains the public-only
artifact for 7 days. Production updates only after explicit acceptance and exact-head green QA.
If production has changed in the meantime, reconcile/retest before merge; rollback to baseline or
its successor approved before release if needed. Do not merge main.
