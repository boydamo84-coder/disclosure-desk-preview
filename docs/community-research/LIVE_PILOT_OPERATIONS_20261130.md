# Community Research pilot — owner-approved operating record
30 November 2026, website pilot only. Gary Boyd authorised deployment/activation and confirmed support inbox and private moderation queue monitoring at least twice daily, and the proposed purpose-specific retention reviews. No paid service, raw HTML/PDF/DOCX/image upload, third-party file processing, automatic outbound email, real production test posts or deletion was authorised. The separately built Android release still requires acceptance; a disposable Android WebView passed actual local Auth/API publishing in 46324786344. Website enablement is not a Play Store approval.

## Operation
- Open Profile → Admin Centre → Community Research Owner review; examine hidden-version review, member and comment reports and urgent mailbox concerns. Triage threats, unlawful content, privacy exposure and exploitation promptly when aware, not after a five-report threshold. Use exact article/version or comment hold with reason; inspect other related versions independently. If a serious emergency, contact appropriate services; do not claim 24/7 coverage.
- Distinguish normal disagreement from harm. Keep the same five-distinct-member automatic publication flag threshold. A private author/commenter report is not a general site ban. Escalate severe/repeated abuse to the owner to consider disabling the offending account through existing authorised account administration, and document why. Users can appeal via support. Do not forward sensitive reporter details or unlawful material.
- Monitor each day at least twice; pause new publications if moderation cannot be covered or abuse rises beyond capacity. Emergency stop is the existing private publication settings singleton (set enabled=false); no site redeploy needed. This prevents new submissions, not access to previously public items. Handle any unsafe existing item using exact holds/removals.
- Review withdrawn/rejected material and removed comments at 30 days, resolved report and audit materials at 90 days, reaction quota at 48h inactivity; inspect aggregate candidate counts using the read-only retention inventory. These are review points, not scheduled purges. Honour data rights requests sooner where applicable; preserve justified evidence/appeal holds, document the decision and next review. For account closure review all linked public versions, comments, reactions, blocks, report/flag/audit identities and request IDs before handling legal erasure and backup restoration separately. Do not run destructive cleanup without a tested dependency-aware procedure and approval.
- Deployment uses new dd_cr2_ namespace; legacy dd_cr_ remains unchanged. Migration is additive and initially OFF. No production fixtures. The owner may inspect the new counts (not private content) to monitor pilot health.

## Feature-specific initial online-safety risk assessment
This is a design-based pre-launch assessment for the new public article and comment functionality, not a certification or whole-service legal determination. Account registration and public username required for posting; guests may read. Article body and reference link are public; no files, images, direct messaging inside the new section, embedded HTML or remote automatic link fetch. No content premoderation; a human can act after reports. Other existing site services (including Chat) must be assessed in their own scope. Child access/age distribution and actual incidence are not measured; never assume the service is adult-only. Review children's access and applicable duties with Ofcom's tools. Initial pilot lacks real-world incident data. Estimates below are conservative judgements of likelihood and impact, not measured rates. Validate against actual reports, usage and Ofcom risk profiles, review immediately on material feature/risk changes, and record a periodic reassessment.

| Category | Likelihood / potential impact | Initial risk and rationale |
|---|---|---|
| Terrorism | Low / severe | Medium: text or external references can encourage or direct; no uploads. |
| Child sexual exploitation and abuse (other than below) | Low / severe | Medium: text/links and public contact attempts remain possible. |
| Grooming | Low / severe | Medium: public comments can initiate contact even without new private messaging. |
| Image-based child sexual abuse | Low / severe | Medium: no image upload/embed, but linked material can be unlawful. |
| Child sexual abuse URLs | Low / severe | Medium: HTTPS validation is structural, not content vetting; urgent escalation/removal. |
| Hate | Medium / serious | Medium: contentious topics can lead to targeted hateful text. |
| Harassment, stalking, threats or abuse | Medium / severe | High: naming witnesses, directed abuse and pile-ons are foreseeable. |
| Coercive control | Low / severe | Medium: public targeting or pressure can occur through text. |
| Intimate image abuse | Low / severe | Medium: external links or private identifying details remain possible. |
| Extreme pornography offences | Low / serious | Medium: external links, no embedded images. |
| Adult sexual exploitation | Low / severe | Medium: text or links can facilitate abuse. |
| Human trafficking | Low / severe | Medium: misuse of text/links not ruled out. |
| Unlawful immigration | Low / serious | Low: not a relevant research purpose, potential misuse of text/links. |
| Fraud/financial offences | Medium / serious | Medium: impersonation, fake donations and malicious links foreseeable. |
| Proceeds of crime | Low / serious | Low: text/link misuse possible, no checkout here. |
| Drugs and psychoactive substances | Low / serious | Low: text or illegal sourcing links possible. |
| Firearms, knives and other weapons | Low / severe | Medium: unsafe instructions/illicit links could be posted. |
| Encouraging suicide or serious self-harm | Low / severe | Medium: hostile interactions or harmful text possible. |
| Foreign interference | Low / severe | Medium: disinformation/targeted manipulation possible, do not equate contrary views with illegality. |
| Animal cruelty | Low / serious | Low: text or external material possible. |
| Cyberflashing | Low / serious | Low: no new image-sending mechanism; links and other existing channels require consideration. |
| Other risks | Medium / serious | Medium–high: exposing private witness data, copyright infringement, misinformation masquerading as fact, coordinated flag abuse. |

Current controls: explicit rules and rights confirmation, no file/HTML upload, strict element and reference grammar checked server-side, identity derived server-side, rate limits, personal blocks, private member/comment reports, emergency takedown and exact version moderation, owner-only access, report audit, withdrawal, public distinction between evidence and claims. No general claim of detecting unlawful links or all illegal text. Mitigation: twice-daily owner checks, prompt emergency response when aware, review actual usage and incidents, pause new publishing if coverage or safety is inadequate, maintain appeal and data rights route. Record actual moderation outcomes and revise controls if harms arise. If serious suspected illegal content is discovered, do not copy/download or distribute it; follow appropriate official reporting/escalation obligations. No endorsement implied by publishing.

Official review references: https://www.ofcom.org.uk/online-safety/illegal-and-harmful-content/illegal-content-duties-under-the-online-safety-act ; https://www.ofcom.org.uk/online-safety/ ; https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/individual-rights/the-right-to-be-informed/ . Owner must maintain the wider service assessment and review applicability and child-safety duties; obtain appropriate independent advice for unresolved questions.
