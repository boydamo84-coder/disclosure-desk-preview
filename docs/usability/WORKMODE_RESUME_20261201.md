# 1 December 2026 — launch usability continuation and acceptance

Baseline: `production` at `a8b7f4411d4ac5bb342e1f1fe4026b06949ce661`. The live manifest matched the prior strict build (SHA-256 `ee0c7ef941793d50b3e836a08207cbdd386c1cf3975c07ca44adcf737b567bba`). Resumed the interrupted Work mode checkout with six modified files and its independent reviewer observations. No need to recreate the universal search, public dossiers, people profiles or earlier video/discussion/chat work.

## Candidate changes

- Search document headlines open their precise cited source within the case, open the relevant disclosure, and focus the source heading. Classify official and research records conservatively; modestly prioritise original records for relevance. Add a keyboard jump to the page controls before the list. Search remains public metadata only.
- Archive case contents shortcuts to the research sources/timeline, Evidence DNA graph and accounts/explanations; labelled supplementary catalogue dates; on Close/Escape/Back, restore the specific visible case opener (or the archive search control for a direct link). Continue to distinguish reported observations, archive metadata and actual verified sources. No editorial certification is implied.
- News: first story and controls before the slot A banner; placement still available as a high-visibility in-feed sponsorship, guide wording accurate, human-readable sponsor labels. Distinguish available/cached results from an online-confirmed feed, clear stale checking state; disabled votes describe their unavailable state; lost write acknowledgement instructs read/reload before retry, no fabricated zero summary if RPC fails. Keep one-vote-per-registered-account contract.
- W.NE Citations → Export references: downloadable APA-style text, BibTeX and RIS in document-citations or explicit full saved-reference collection scope. Local-only downloads; no document mutations, no private data sent externally; explicit academic metadata review guidance, no invented dates/authors. Preserve saved source locator/attribution/basis where supplied. Add keyboard skip links to public Research Edition and guest preview.
- No database migration, account change, OAuth change, public submission or Android build. The Community Evidence frontend and SQL gates stay OFF. Activation requires separate real role/schema/registry/forum provisioning acceptance. The existing source expansion programme (12 enriched dossiers, 67 profiles, 44 sourced entries per earlier audit) remains ongoing; no unsupported press/testimony added.

## Verified tests (exact runtime candidate)

- Strict production-context allowlist: 286 files; 521 actual HTML/static JSON dependencies; no internal SQL/QA/private files in package.
- Canonical browser geometry: 103 routes at 320/393/1280px = 309 checks.
- Loopback Chromium: new launch-resume suite at 320/393/1280px (Archive opener focus, precise document source focus, keyboard paging jump, News positioning, truthful disabled vote) plus APA-style/BibTeX/RIS downloads and collection/document scope at 393 and 1280px.
- Existing Search, Home/News/dock, News pagination, Archive case-scroll/people, remaining round 3, W.NE library and W.NE usability suites pass. Older usability test now uses the actual visible Show tools action after compact landscape/split transition rather than assuming controls remain open.
- Community Evidence standalone disposable PostgreSQL and Chromium with local test identities: verified publishing, roles, registry, duplicate reporting, four versus five flags, hide/restore linked forum post, votes, replies and moderation, no production writes.
- News voting: genuine disposable PostgreSQL test plus shipped browser component with same disposable RPC implementation. Repeat votes, independent accounts, reload persistence, switch, remove, guest auth boundary, permission-denied direct table write and server-commit-before-lost-reply recovery passed.
- These are real browser and disposable database tests. They do not certify live authenticated writes, real devices, assistive technology, live Google OAuth or external editorial verification.

## Remaining acceptance and roadmap

Ten independent AI persona reviewers tested the local release candidate in actual Chromium. Their overall scores (rounded to one decimal) were:
 
| Persona | Score |
| --- | ---: |
| First-time mobile visitor | 9.2 |
| Academic researcher | 9.0 |
| Mobile visitor | 9.0 |
| Keyboard accessibility reviewer | 9.1 |
| Case researcher (mean of three tested areas) | 9.4 |
| Experienced web user | 9.1 |
| Sceptical evidence reader | 9.2 |
| Journalist | 9.1 |
| Casual enthusiast | 9.0 |
| Community contributor/moderator (isolated fixture only) | 9.1 |

These are scoped AI usability opinions, not human ratings, a certification, or a claim that every page scored 9. News received individual 8.8–8.9 ratings before the final compact mobile spacing refinement. Reviewed citation metadata for the Halt memo was improved after reviewers identified gaps, with regression coverage; no additional rating is claimed. The final package manifest SHA-256 is `59951b91732a995747feb9f57e780841f54269ae1c5988385ff19955dd6c023a`. Repeat actual production visual check after deployment. Community Evidence activation, Google OAuth verification/public-account backup and restore, signed-in production journey acceptance, physical Android and real assistive-technology acceptance remain gates; content research continues incrementally (world records, archive local press and testimony, Who's Who). Main remains the news mirror; do not write website source to main. Git branches inherit repository visibility; never assume production is private.
