# UAPDisclosureDesk Archive and Who’s Who expansion

1 December 2026 · Isolated development candidate · `feature/archive-evidence-20261201`

The baseline is GitHub `production` at `9cc26e4d5bd1c2f5daa88b8a404a60e12624000c`. All 180 entries in its staged production manifest matched the live release manifest, SHA-256 `473126869044eece105897cfb27726ca78f13536633531ec597b69da38281ed6`. The staged Community Research and W.NE launch branch was reviewed separately. It contains divergent work.

## Editorial coverage

| Case | Evidence added and points still open |
| --- | --- |
| Rendlesham Forest | Halt’s January memorandum, UK archive file trail, ITV Anglia and Forestry England material. Resolve observation-specific dates and bearings and locate local police logs and early Suffolk coverage. |
| Roswell | The July 1947 regional announcement and Brazel interview citation, early national reporting and the 1995 Air Force report. The July 9 interview is available as a transcription cross-checked against NARA; locate a complete facsimile. |
| USS Nimitz | Fravor’s written testimony, the original CBS interview, San Diego regional coverage, official video-release record and published modelling. Separate the visual encounter, later recording and reported radar observations. The early forum thread remains a lead. |
| Japan Airlines Flight 1628 | FAA notes, the early Washington Post article, Sam Rich’s Anchorage Daily News interview, the FAA closeout and recording-release notice. Seek the original audio and radar outputs, and an attributable period Japanese-language source. The FAA collection remains a separately linked record. |
| Socorro | Blue Book statement and document locators, the Air Force helicopter inquiry and the June 1964 NICAP bulletin. The archive catalogue and a published document-by-document finding aid identify the folios; individual case-file scans and local newspaper coverage need further review. |
| Trans-en-Provence | French-language CNES/GEIPAN sources, the gendarmerie statement, technical report, laboratory annex, photographs and aviation correspondence. Use the witness designation and preserve the archive’s handling of identifiers. |
| Al Taqaddum | Original DVIDS recording and AARO balloon-cluster analysis. DVIDS and the resolution paper give different days in October 2017. |
| Army PR49 | An exact DVIDS asset match across PURSUE and the AARO case listing. AARO’s description records zoom changes and the absence of an accompanying witness narrative. |

The case panels use separate labels for firsthand material, contemporary and retrospective reporting, original recordings, official documents and analysis. Source rows carry attribution, dates or missing-date labels, locators, context and source URLs. Links go to publisher or archive copies with the copy’s provenance labelled. Related evidence groups and timelines collapse on mobile. Evidence can go to Boards and W.NE citations through existing paths.

The existing Who’s Who renderer now serves 62 source-linked profiles. Added Charles Halt, William “Mack” Brazel, Kenju Terauchi, Sam Rich and Lonnie Zamora. Expanded David Fravor and Alex Dietrich. Added six sourced case-to-person relationships. The existing claim-level assessment and voting configuration remains in force.

## Resuming the research queue

`node scripts/archive_research.cjs` returns the current counts. `node scripts/archive_research.cjs --collection=PURSUE --next=10` returns the next catalogue entries for classification. Use the collection filter for any publisher or collection. Each case file has a stable ID and a review date. A reviewed case with no admissible additions is recorded in `ledger.json` under `reviewOnly`; archive and historical press leads stay in the editorial ledger until matched with evidence. Re-run the tooling after any batch to incorporate catalogue changes.

| Measure | This candidate |
| --- | ---: |
| Catalogue records in the verified production-derived inventory | 13,517 |
| Individual case records, after two explicit cross-list aliases | 12,941 |
| Reviewed and enriched in this programme | 8 |
| Remaining individual case records | 12,933 |
| Source entries added, including firsthand testimony sources | 33, including 8 firsthand sources |
| Enriched cases with outstanding research questions | 8 |
| Collections and reference records | 29 |
| Historical newspaper keyword leads | 25 |
| PURSUE records still awaiting classification | 520 |
| Inaccessible source leads logged | 1 |
| Who’s Who profiles added / expanded | 5 / 2 |

The denominator counts catalogue case files and sighting-log records. Further triage will establish which records describe the same incident. The two proven aliases are the 1947 Roswell summary to the featured Roswell case, and PURSUE PR049 to AARO PR49 via DVIDS asset 1006111. The verified live package includes the curated source references and seed research but lacks the full GEIPAN and Brazil individual-case datasets. Add them to the queue when a verified publication-ready inventory is available.

## Community Evidence

Validated links and plain-text submissions from registered members with opted-in public usernames appear immediately as **Awaiting review** once the feature is authorised and activated. A source verification decision attests to provenance; each claim retains its own evidentiary merits. A contributor can add publisher or witness attribution, date with day/month/year precision, short quotation, context and case relevance. Community actions include helpful votes, nested replies, reporting, attribution, published contribution history, research achievement badges and existing Board and W.NE citation actions.

A contributor can also choose **Also post to Discussion Boards**. The system generates one summary in the existing forum’s **Community Archive Evidence** subject, with a Case and Evidence link. This follows the same public visibility as the Archive submission. Five distinct registered accounts reporting an item in the same moderation round cause an atomic hold and hide the linked forum post. Four flags leave the item visible. Duplicate flags, self-reports and unauthorised votes or edits are rejected on the server. The contributor and authorised moderators retain access through their private views. A moderator can restore, verify, mark disputed or insufficient, reject, hide comments and resolve reports, with recorded reasons. Restoration opens a new flag round and can restore the case-linked post. Independent forum removals retain their own status. The Community Research article and upload gates are independent of this feature.

## Staging and release

- SQL draft: `supabase/ARCHIVE_COMMUNITY_EVIDENCE_DRAFT_NOT_APPLIED.sql`. It defaults to disabled and uses the site’s existing registered accounts, public pseudonyms and moderator role. The web flag is also disabled in release staging.
- A review-authorised release would apply the reviewed schema, reconcile the known case registry via `node scripts/archive_research.cjs --registry-sql`, and provision the forum subject through the existing subject-creation RPC via the moderator-only `provision_discussion` action. These operations require a separate activation decision. Keep both gates disabled during provisioning and operational checks.
- The complete official site package and Android embedded development snapshot use the existing allowlist. The draft SQL, fixture account data, media leads and audit documentation stay outside the public package. A future real-device acceptance pass should check all affected navigation and WebView interactions.

## Verification

- The strict production-context bundle staged 192 public files. The checks passed for static dependencies, executable inline scripts, canonical links, the case relationship graph and the Who’s Who source contract. The branch’s Netlify preview guard rejects the candidate.
- The browser suite passed at 320, 393, 820 and 1280 pixels using loopback and isolated identities. It covered case navigation, collapsible source and timeline panels, W.NE citation saving, Boards, public contributor details, automatic submission visibility, the linked forum record, votes, discussion replies and reporting. Who’s Who browser regressions passed at 393 and 1280 pixels. The Android embedded package passed its source and manifest contract; physical Android acceptance is pending.
- The disposable PostgreSQL fixture passed authentication and role checks, contributor privacy, source deduplication, quotas, report uniqueness, four-versus-five flag behaviour, hiding and restoring the linked forum post, moderation auditing and account deletion.
- The older W.NE site-integration contract expects a historical navigation layout which differs from the production baseline. W.NE citation integration for the new evidence surfaces passed in Chromium.
