# Accessibility audit, December 27, 2026

Target: WCAG 2.2 level AA. This is a record of what was tested, not a claim of full conformance.

## What was tested

- **Automated:** axe-core 4.14.1 with the WCAG 2.0, 2.1 and 2.2 A and AA rules plus best practices, on 43 page states covering every page type. Each was run at 1280 px in light and dark and at 375 px in light and dark. After the fixes: no violations.
- **By keyboard:** skip link, header search, phone menu, station page tabs, 3D map (guide, search, place card), network map, enquiry form.
- **Reflow:** 40 page states at 320 px wide, and at 390 px with the WCAG 1.4.12 text spacing.
- **Contrast:** axe could not decide some text (over maps, charts and overlapping layers). The colour pairs were worked out by hand; not every single element was measured.
- **Every page:** all 817 pages opened at 1280 px and 375 px, with every tab, for script errors, sideways overflow, empty tabs and missing headings.

## Found and fixed

| Issue | WCAG | Fix |
|---|---|---|
| White digits on the Line 2 and Line 6 bullets were 3.7:1 | 1.4.3 | Bullets are 14% darker, now at least 4.7:1 |
| Wide tables could not be scrolled by keyboard on phones | 2.1.1 | Tables that overflow become focusable, named regions (`assets/motion.js`) |
| Hidden text in wide tables widened the page on phones | 1.4.10 | `.wide` is now a positioning container |
| "What you can walk to" table overflowed at 320 px | 1.4.10 | It scrolls inside its own box |
| Escape did not close the phone menu from inside it | 2.1.1, best practice | Closes it and returns focus to the button |
| On phones, search took focus before the Menu button above it | 2.4.3 | The button now comes first |
| Escape did not close the 3D map guide, and focus was not returned | 2.4.3 | Both fixed |
| Choosing a place in the 3D map sent focus to the top of the page | 2.4.3 | Focus stays in the search box. Closing a card returns there |
| Many home page links had only the browser's thin focus ring | 2.4.7 | One 3 px ring everywhere |
| Focused items could hide behind the sticky tab bar | 2.4.11 | Scroll padding on pages with tabs |
| Station tabs ignored Home and End | best practice | Added |
| Two tables had an empty column header | 1.3.1 | Named |

## Not tested or known limits

- No session with NVDA, JAWS, VoiceOver or TalkBack. Names, roles and states were checked in the accessibility tree only.
- No testing with disabled people.
- Reduced motion was checked in the code, not with the system setting turned on.
- The 3D city and the aerial comparisons are visual. Station, neighbourhood and project pages carry the same facts as text.
- Map backgrounds come from OpenFreeMap. Small street labels on them were not measured.
- axe ran on one or more pages of each type, not on all of them.
