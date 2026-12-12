# Graphic Timeline — private QA and heuristic review
Date: 12 December 2026
No production deployment or external paid service calls.

## Verified browser runs
- Run 49028652279: 63 Chromium scenario groups (21 × portrait, landscape, desktop), including real mouse drag, date preservation, graphic label and thumbnail editing, sharing privacy, SVG/PNG download.
- Run 49028697270: same 63 groups passed on commit 7b3d44de55e2c7bbc6d388da0dec4901e5fecb81, plus W.NE fixture, publication mock, and 381-file allowlisted public staging.
- The original presentation regression was corrected; the second failure was a nested summary test selector ambiguity.
- All 33 Roswell/Rendlesham demo events subsequently received source-grounded short labels and symbols, preserving original dates, source IDs and full descriptions. Current candidate 397b5797643e7a85c3a970bd270973e6c0b51687 has additional guest-demo and presentation restoration assertions. Run 49028877502 pending at review time.

## Ten persona heuristic assessment (model-generated estimates, not independent bots or real users)
| Persona | Provisional score / 10 | Outstanding issue |
|---|---:|---|
| First-time visitor | 8.8 | Discoverability of editing and exports; actual first-use observation |
| Researcher | 9.1 | Confirm full-site saved-board and source workflows |
| Graphic designer | 8.4 | Verify typography, spacing and visual output using actual screenshots; style presets |
| Mobile user | 8.5 | Physical touchscreen drag, landscape density and scrolling |
| Historian | 9.1 | Date precision and full evidence retained; check date changes |
| Journalist | 8.8 | Verify printable output and attribution on exports |
| Community contributor | 8.8 | Live authenticated publication and moderation not verified |
| W.NE power user | 8.5 | Existing timeline/citation integration passes fixture; graphic-layout fidelity needs assessment |
| Accessibility user | 8.3 | Keyboard controls available; screen reader, zoom and contrast testing outstanding |
| Presentation creator | 8.6 | Multi-page print and presentation layout checks outstanding |

Mean 8.69; scores are heuristic, not measured user satisfaction. Do not present as actual independent ratings or round up to pass the 9+ target. 
## Release gate
Keep all work private until latest QA is green, visual/interaction checks and missing options addressed, and owner authorizes one consolidated deployment. No claim that the latest candidate is verified based on older runs. Washington 1952 is being researched separately and should not be included without reviewing that branch and conflicts.
