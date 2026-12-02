---
name: Regee Casaña
description: A portfolio printed as a seed packet, front and back.
colors:
  deep-teal: "#013230"
  cream: "#f3ebdd"
  seal-orange: "#ff6a1f"
  seal-orange-light: "#e8540f"
  packet-paper: "#f7efe1"
  paper-raised: "#fbf6ec"
  teal-raised: "#06403d"
  ink-soft: "#2f5552"
  sage-soft: "#b9c7bb"
  rule-light: "#dccfb9"
  rule-dark: "#0f4d49"
  rule-strong-dark: "#3d7a74"
  packet-shadow-dark: "#001513"
  band-stamp: "#d7e0d6"
  signal-light: "#1f7a55"
  signal-dark: "#9be0b5"
  resume-paper: "#fffdf7"
typography:
  display:
    fontFamily: "Anton, Arial Narrow, sans-serif"
    fontSize: "clamp(3.25rem, 7.4vw, 6rem)"
    fontWeight: 400
    lineHeight: 0.92
    letterSpacing: "0.005em"
  headline:
    fontFamily: "Anton, Arial Narrow, sans-serif"
    fontSize: "clamp(2.25rem, 5vw, 3.75rem)"
    fontWeight: 400
    lineHeight: 0.95
  figure:
    fontFamily: "Anton, Arial Narrow, sans-serif"
    fontSize: "clamp(2.25rem, 4vw, 3.25rem)"
    fontWeight: 400
    lineHeight: 1
  title:
    fontFamily: "Anton, Arial Narrow, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1
  lead:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "clamp(1.125rem, 1.55vw, 1.3rem)"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Archivo, Helvetica Neue, Arial, sans-serif"
    fontSize: "0.975rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Courier Prime, Courier New, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0.06em"
  figure-mono:
    fontFamily: "Courier Prime, Courier New, monospace"
    fontSize: "1.05rem"
    fontWeight: 700
    lineHeight: 1.3
rounded:
  none: "0px"
  input: "2px"
  pill: "999px"
spacing:
  field-y: "0.6rem"
  field-x: "0.95rem"
  row-y: "1.35rem"
  row-gap: "1.5rem"
  gutter: "clamp(1rem, 4vw, 2rem)"
  section: "clamp(4.5rem, 10vh, 7rem)"
  container: "72rem"
components:
  door-primary:
    backgroundColor: "{colors.seal-orange-light}"
    textColor: "{colors.deep-teal}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "0.55rem 1.1rem"
    height: "2.75rem"
  door-primary-dark:
    backgroundColor: "{colors.seal-orange}"
    textColor: "{colors.deep-teal}"
    rounded: "{rounded.pill}"
    padding: "0.55rem 1.1rem"
    height: "2.75rem"
  door:
    backgroundColor: "transparent"
    textColor: "{colors.deep-teal}"
    typography: "{typography.body}"
    rounded: "{rounded.pill}"
    padding: "0.55rem 1.1rem"
    height: "2.75rem"
  packet:
    backgroundColor: "{colors.packet-paper}"
    textColor: "{colors.deep-teal}"
    rounded: "{rounded.none}"
  packet-band:
    backgroundColor: "{colors.deep-teal}"
    textColor: "{colors.cream}"
    typography: "{typography.title}"
    padding: "0.85rem 1rem 0.95rem"
  label:
    backgroundColor: "{colors.paper-raised}"
    textColor: "{colors.deep-teal}"
    rounded: "{rounded.none}"
  label-dark:
    backgroundColor: "{colors.teal-raised}"
    textColor: "{colors.cream}"
    rounded: "{rounded.none}"
  field:
    typography: "{typography.body}"
    padding: "0.6rem 0.95rem"
  field-term:
    textColor: "{colors.ink-soft}"
    typography: "{typography.label}"
  input:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.deep-teal}"
    rounded: "{rounded.input}"
    padding: "0.7rem 0.9rem"
    height: "2.75rem"
  pick:
    backgroundColor: "transparent"
    textColor: "{colors.deep-teal}"
    rounded: "{rounded.pill}"
    padding: "0.3rem 0.8rem"
    height: "2.25rem"
  pick-selected:
    backgroundColor: "{colors.deep-teal}"
    textColor: "{colors.cream}"
    rounded: "{rounded.pill}"
  site-header:
    backgroundColor: "{colors.cream}"
    textColor: "{colors.deep-teal}"
    height: "68px"
  site-header-dark:
    backgroundColor: "{colors.deep-teal}"
    textColor: "{colors.cream}"
    height: "68px"
  nav-link:
    textColor: "{colors.ink-soft}"
    typography: "{typography.body}"
  shot-frame:
    backgroundColor: "{colors.paper-raised}"
    rounded: "{rounded.none}"
  dream-card:
    backgroundColor: "{colors.packet-paper}"
    textColor: "{colors.deep-teal}"
    rounded: "{rounded.none}"
    padding: "clamp(1.5rem, 3vw, 2.25rem)"
  colour-chip:
    rounded: "{rounded.none}"
    height: "4.5rem"
  resume-sheet:
    backgroundColor: "{colors.resume-paper}"
    textColor: "{colors.deep-teal}"
    rounded: "{rounded.input}"
    padding: "2.5rem clamp(1.25rem, 5vw, 3rem)"
    width: "820px"
---

# Design System: Regee Casaña

The shipped design system of the site: the home page, the inner pages, and the
shared tokens beneath every page. The *why* lives in
[DESIGN-PHILOSOPHY.md](DESIGN-PHILOSOPHY.md): the seed packet, the herbarium
label, and the front/back split. Who the site is for and what it may claim
lives in [PRODUCT.md](PRODUCT.md).

Source of truth: [src/app/globals.css](src/app/globals.css) (the base tokens at
the top, the block headed `Home: the seed packet` with the packet tokens on
`:root` / `.dark`, `home: the guestbook as packet front`, `guestbook
validation`, `shared header, in ink`, `Inner pages in the packet system`, and
`Résumé: a plain, print-first document`, and `voxel fronts`),
[src/app/layout.tsx](src/app/layout.tsx) (fonts),
[src/components/packet.tsx](src/components/packet.tsx) (PacketFront, Field,
SectionHead, SiteFoot), [src/lib/fronts.ts](src/lib/fronts.ts) (FRONTS, EMAIL,
LINKS), the voxel kit in [src/components/voxel](src/components/voxel)
(`vox.ts`, `scenes.ts`, `garden.ts`, `voxel-window.tsx`, `visitor-garden.tsx`),
[src/lib/guest-store.ts](src/lib/guest-store.ts),
[src/components/carlos.tsx](src/components/carlos.tsx),
[src/components/header.tsx](src/components/header.tsx),
[src/components/showcase/guestbook.tsx](src/components/showcase/guestbook.tsx),
and the pages that use them: [home](src/app/home-content.tsx),
[case studies](src/app/works/[slug]/page.tsx),
[about me](src/app/about-me/about-me-content.tsx),
[colophon](src/app/about-portfolio/about-portfolio-content.tsx),
[résumé](src/app/resume/page.tsx) and [404](src/app/not-found.tsx).
Everything below ships today on `/`, `/works/*`, `/about-me`,
`/about-portfolio`, `/resume` and the 404. `/grove` and `/guestbook-admin` were
not redesigned; see Known gaps.

## Overview

**Creative North Star: "The Seed Packet, Front and Back"**

Every region of the page is either a **front** or a **back**. Fronts are
voxel dioramas, built in code, printed on tilted cream packet paper, ringed in
teal ink and dropped onto the page with a hard offset shadow: they carry the
personality (the visitors' garden, Carlos, the case-study scenes, the
playground). Backs are herbarium labels and ledgers: typewritten field names,
hairline rules, the same fields in the same order every time. They carry the
career. A visitor who reads only the backs gets the whole record; one who looks
only at the fronts gets the whole personality.

The ground is deep teal in dark theme and cream paper in light, with a faint
vertical ruling (2px every 16px) and a site-wide paper grain. Orange is the
packet's seal: one per view, on the primary door. The page is finite: a
first viewport, printed figures, one featured packet in full, the other
projects as backs, the ledger, skills, the back garden, the guestbook, and a
close with the four doors. Inner pages keep the same order in miniature: a
hero of copy, a label of facts and one tilted packet front; then backs (ledgers,
labels, figures, framed screenshots); then a close with doors and the shared
footer.

| | **Front**: full ornament | **Back**: plain, still branded |
|---|---|---|
| Where | The hero packet (the visitors' garden), the featured project's packet, the sleeve fronts in the project rows, the back-garden packets, Carlos; on inner pages each hero packet (a case study's diorama, the greenhouse office, the potting shed), the about page's dream card, and Carlos on the 404 | The current-role label, figures, project backs, the experience ledger, education and certifications, skills, the visitor ledger, the planting slip, the close label, the footer; on inner pages the facts label, every ledger, the Built-with label, product screenshots, the type specimen and colour chips, the long-version disclosure, and the résumé |
| Allowed | Voxel diorama (its still, or the live model over it), display-face band, hard offset shadow, tilt (−2° to 2°), the one ambient motion | Role colors, 1.5px strong rules and 1px hairlines, dashed field dividers, Courier Prime field names, fixed-field grids |
| Never | Facts that exist only inside a picture | Illustration behind text, tilt, ambient motion, decorative pills, a box inside a box |

**Key Characteristics:**
- Printed object, not screen chrome: flat ink fields, square corners on paper, hard offset shadows.
- Packet paper stays cream with teal ink in both themes.
- Orange once per view, on the primary door only.
- Fixed back fields: Role, At, Team, Based, Results, Built with, More projects.
- Numbers are static type from the career record.
- One ambient motion per page: the hero diorama (on home, the visitors' garden).
- Three families, three jobs: Anton, Archivo, Courier Prime.

### Motion

One ambient moment, plus small hover and focus responses. All honor
`prefers-reduced-motion`, which collapses every animation and transition
globally.

- **Home: the visitors' garden.** Carlos walks the paths between the beds and
  goes to look at a newly planted flower; on arrival the beds sprout in a quick
  wave, and later only a new flower grows. Live on every screen, because the
  flowers are real. This is the home page's only ambient motion.
- **Inner pages: the hero diorama.** Each diorama has one mechanism moving (the
  project's job, shown as a machine), and the stage's camera sways ±0.14 rad on
  a slow sine (`Math.sin(t * 0.13)`) and turns when dragged. Live only at
  `min-width: 768px` without save-data; phones keep the still.
- **Reduced motion:** the stage draws one settled frame and runs no loop; the
  garden shows every flower grown and Carlos seated, not walking. Off-screen
  stages stop rendering (IntersectionObserver).
- **Held still on purpose:** the featured ONEix packet on home is a still (no
  `scene` prop), as are the sleeve fronts, row plates and play packets, so the
  garden stays the one thing moving.
- **The one exception:** other visitors' live cursors come from the layout and
  appear only when someone else is on the page. They are information, not
  ornament (DESIGN-PHILOSOPHY.md, principle 6).
- **Responses, not ambience:** pull-a-packet (0.45s, `cubic-bezier(0.16, 1, 0.3, 1)`),
  play-packet straighten-and-lift (0.3s, same curve), door lift with a 3px hard
  shadow (0.18s ease), row arrow nudge 4px (0.25s ease), the header link's ink
  underline drawing in (0.3s, `cubic-bezier(0.22, 1, 0.36, 1)`), and the
  long-version chevron turning (0.25s, same curve).
- **Figures never move.** No count-ups.

**The Still-First Rule.** Every diorama ships a still rendered from the same
model, and the still is always in the window. The live model only loads over
it (`.voxel-live`, `aria-hidden`), so nothing jumps, and a phone, a save-data
visitor or a failed load still gets the whole picture.

## Colors

Retained exactly; do not add hues. Deep teal, cream and orange are the brand
(PRODUCT.md); everything else is a role value that flips between themes.
Components reference role custom properties (`--bg-primary`, `--text-primary`,
`--accent`…), never raw hex.

### Primary
- **Seal Orange** (`seal-orange` in dark, `seal-orange-light` in light, the `--accent` role): the packet's seal. Spent once per view, and only on `.door-primary`: on home, *Email me* in the first viewport, *Read the case study* on the featured packet, *Plant it* on the planting slip, and the email address in the close; on a case study, *Talk to me about it*; on about me and the colophon, the email door in the close; on the résumé, *Download PDF*; on the 404, *Back home*. Also `::selection`. Text on it is deep teal (`--on-accent`). The colophon prints it as "#FF6A1F, #E8540F by day, for contrast on cream".

### Neutral
- **Deep Teal** (`deep-teal`): dark-theme ground (`--bg-primary`), light-theme ink (`--text-primary`, `--border-strong`), and in both themes the packet's ink, packet band, and light-theme packet shadow.
- **Cream** (`cream`): light-theme ground, dark-theme ink, and the text on every packet band.
- **Raised Paper / Raised Teal** (`paper-raised` light, `teal-raised` dark; `--bg-secondary`): the herbarium label's ground and the sleeve pocket.
- **Soft Ink / Soft Sage** (`ink-soft` light, `sage-soft` dark; `--text-secondary`): field names, decks, taglines, ledger places and dates.
- **Rules** (`rule-light` / `rule-dark`, `--border-color`): 1px hairlines between rows and the dashed dividers between fields. `--border-strong` (deep teal light, `rule-strong-dark` dark) draws the 1.5px rule that opens every back and outlines labels and doors.
- **Packet Paper** (`packet-paper`) and **Band Stamp** (`band-stamp`): the packet's cream stock and the muted cream for secondary lines printed on a teal band. Fixed across themes. Packet paper is also the ground of the about page's dream card.
- **Résumé Paper** (`resume-paper`, `#fffdf7`): the résumé sheet only, a fixed print stock with deep teal ink in both themes, so the page prints as it looks.
- **Packet Shadow** (deep teal light, `packet-shadow-dark` dark): the hard offset shadow under every packet and every lifted door.

### Tertiary
- **Signal Green** (`signal-light` / `signal-dark`, `--signal`): success only. The guestbook's "Planted." confirmation.

Illustration colors live outside the UI palette and never style UI: the voxel palette `C` in `vox.ts` (the brand teal, cream, packet paper and orange, plus grass, leaf, dirt, stone, wood, water, flower and Carlos colors) and the `SKIES` gradients (day, rain, dusk, night) paint the dioramas; `GUEST_COLORS` in `src/lib/guestbook.ts` (pink, orange, cream, lilac, peach, all taken from `C`) colors the guest swatches and the garden's flowers. The old garden pigments in the base tokens (`--petal`, `--lilac`, `--accent-3` and kin) now feed only unused legacy CSS.

### Named Rules
**The Seal Rule.** Orange marks one thing per view: the primary door. Count orange elements at any scroll position; more than one, and one becomes teal or cream.

**The Ink Rule.** Focus rings (`:focus-visible`), the scroll-progress bar (`--text-primary` at 0.5 opacity), header link underlines, icon-button hovers, Carlos's name tag, the garden's name tags and form errors are drawn in ink, deliberately, so they never spend the seal. A form error is never orange.

**The Printed Packet Rule.** Packet paper is cream with teal ink in both themes, like a printed object that does not change with room lighting. Only its shadow deepens in dark.

### Theming
Light and dark swap only the role values under `.dark` in globals.css; brand
hues and packet tokens hold. Dark is the signature look (teal ground, cream
type); light inverts it (cream paper, teal ink). The packet tokens
(`--packet-paper` `#f7efe1`, `--packet-ink` `#013230`, `--packet-ink-soft`
`#2f5552`, `--packet-shadow` `#013230`) are declared on `:root`, and `.dark`
overrides only `--packet-shadow` (`#001513`), so a packet, door or label works
on any page. Every page in the system wears the `.hp` wrapper (page ground,
ink, min-height 100vh) and `.hp-wrap` for its column.

## Typography

**Display Font:** Anton (with Arial Narrow)
**Body Font:** Archivo (with Helvetica Neue, Arial)
**Label/Mono Font:** Courier Prime (with Courier New)

**Character:** A poster-weight condensed face printed on the packet, a plain
grotesque for reading, and a typewriter for the label. All three are loaded
through `next/font` in layout.tsx; no fourth family.

### Hierarchy
- **Display** (Anton 400, `clamp(3.25rem, 7.4vw, 6rem)`, 0.92, uppercase, balanced): the name in the first viewport only.
- **Headline** (Anton 400, `clamp(2.25rem, 5vw, 3.75rem)`, 0.95, uppercase): section titles. The close's title grows to `clamp(2.5rem, 6.2vw, 4.75rem)` at 15ch.
- **Figure** (Anton 400, `clamp(2.25rem, 4vw, 3.25rem)`, 1): the four printed figures.
- **Title** (Anton 400, 1.5rem, 1, uppercase): project row titles, sub-section heads (Education, Who stopped by). The packet band runs `clamp(1.5rem, 2.6vw, 2.125rem)`; the featured title `clamp(2rem, 3.6vw, 2.75rem)`; play-packet names 1.2rem.
- **Lead** (Archivo 400, `clamp(1.125rem, 1.55vw, 1.3rem)`, 1.5, max 40ch): the one sentence under the name; decks run at body size, max 44–52ch.
- **Body** (Archivo 400, 0.975rem, 1.5): field values, ledger descriptions (max 62ch), skills (max 75ch). Ledger roles and figure labels at 600.
- **Label** (Courier Prime 400, 0.75rem, 0.06em, uppercase): every field name, the packet foot and stamp lines. Dates in the ledger and figure notes run in Courier Prime at 0.8125rem / 0.78rem, sentence case.
- **Figure, typed** (Courier Prime 700, 1.05rem): the Results values on a back.
- **Inner-page heads** (all Anton 400, uppercase): the about page's principle words (`.ledger-big`, `clamp(1.5rem, 2.6vw, 2rem)`), the dream line (`clamp(1.75rem, 3.4vw, 2.6rem)`), the long-version summary (`clamp(1.4rem, 2.4vw, 1.85rem)`) and its prose heads (1.35rem). A case study's title uses the Display style; its "Need" statements run at `clamp(1.125rem, 1.7vw, 1.35rem)` in Archivo.
- **Résumé** (print scale): name in Anton 3rem uppercase; section heads in Courier Prime 700, 0.7rem, 0.16em, uppercase, deep teal over a 1px deep-teal rule; body Archivo 0.875rem / 1.5; contact lines Courier Prime 0.72rem.

### Named Rules
**The Three Jobs Rule.** Anton prints fronts and headings, Archivo carries reading, Courier Prime types labels and figures. No fourth family, no script as decoration.

**The Typed Field Rule.** A field name on a back is always Courier Prime, uppercase, 0.06em, in soft ink. That is what makes rows comparable at a glance.

## Layout

A single centered column, max 72rem, side gutter `clamp(1rem, 4vw, 2rem)`.
Sections open with `clamp(4.5rem, 10vh, 7rem)` of space; a section head is a
two-column grid (title left, deck right-aligned, bottom-aligned).

- **First viewport:** 7fr / 5fr grid. Left: name, lead, the current-role label, the doors. Right: the hero packet (the visitors' garden), max 25rem wide, tilted −2°.
- **Figures:** four columns between two 1.5px strong rules, divided by 1px hairlines.
- **Featured:** 5fr packet front / 7fr back.
- **Project backs:** rows of five columns (sleeve 6.5rem, variety, At, Results, the go link), 1.5rem gaps, 1.35rem vertical padding.
- **Ledger:** 9.5rem date column, role and place, description. Education and certifications pair side by side with a tighter 6rem date column.
- **Back garden:** six columns of play packets, 2rem × 1.5rem gaps.
- **Guestbook:** 7fr visitor ledger ("Who stopped by") / 4fr planting slip. The flowers themselves grow in the hero garden, not here.
- **Close:** headline, deck, then the large primary door beside the contact label.

Inner pages reuse the home grids:

- **Inner hero:** the same 7fr / 5fr first viewport: a back link (Courier Prime, uppercase, soft ink), the title, the lead, a facts label (`.label.hp-now`), and a PacketFront at −2°. Every inner page now has a diorama; `.hp-hero-solo` (one column, lead widened to 52ch) remains in the CSS and in the case-study template for a slug missing from `FRONTS`, but no page renders it.
- **Case-study figures:** the four-column figure strip; six figures set `data-cols="3"` and sit in two rows of three (two columns at ≤1023px), so no figure is left alone.
- **Two-column ledgers:** `.ledger-two` rows and `.ledger-pairs` lists use `1fr / 2fr` (a word, then its line) in place of the dated three-column ledger.
- **Beyond code:** 5fr ledger / 7fr dream card. **Need:** two equal columns. **Long version:** prose rows at 4fr / 8fr, body max 68ch.
- **Colophon:** specimen rows at 9.5rem / 1fr / 2fr (face, job, sample); colour chips in four columns.
- **Résumé:** one 820px sheet, centred, with a bar of doors above it; no site header.

**Breakpoints.** At **≤1023px** every two-column grid stacks, figures become 2 × 2, project rows become a sleeve beside stacked fields, the play grid drops to three columns, two-column ledgers and specimen rows become single column, colour chips drop to two columns, and the dream card stops tilting. At **≤640px** the field-name column narrows to 5.5rem, the play grid drops to two, Carlos leaves the back-garden head, and project rows trade the sleeve for a full-width plate (16:7) above the title, because touch has no hover.

**The Space-Not-Boxes Rule.** On a back, facts are grouped by spacing and divided by one hairline. A bordered container is for an object you act on as a unit (a packet, a label, a planting slip), never nested.

## Elevation & Depth

Depth is paper stacked on a desk: flat ink fields, hard offset shadows with no
blur, a slight tilt on a front. No glass, no blur halos, no gradients behind
text. Backs sit flat on the page.

### Shadow Vocabulary
- **Packet** (`box-shadow: 10px 10px 0 var(--packet-shadow)`): every packet front (the home hero garden and the featured packet, each inner page's hero packet).
- **Play packet** (`box-shadow: 6px 6px 0 var(--packet-shadow)`, rising to `9px 9px 0` on hover/focus): back-garden packets.
- **Dream card** (`box-shadow: 6px 6px 0 var(--packet-shadow)`): the about page's one-line dream, a small front on packet paper.
- **Sleeve front** (`box-shadow: 4px 4px 0 var(--packet-shadow)`): the small packet tucked into each project row's sleeve.
- **Door lift** (`box-shadow: 3px 3px 0 var(--packet-shadow)` with `translate(-2px, -2px)`): any door on hover.
- **Icon button** (`box-shadow: 2px 2px 0 var(--packet-shadow)`): the header's galaxy and theme buttons on hover, with an ink edge.
- **None:** every back. Product screenshots in `.shot-frame` and the résumé sheet are backs: a 1.5px ink edge, no shadow.

`--packet-shadow` is deep teal in light and `packet-shadow-dark` in dark.

### Named Rules
**The Hard Shadow Rule.** Every shadow is a hard offset in packet-shadow teal, zero blur. A shadow belongs to a front or to a door being pressed, never to a back.

## Shapes

Paper is square. Packets, packet windows, labels, the sleeve pocket and the
row plate have square corners (0) and a 1.5px ink edge. Tilts on fronts run
−2° to 2° (hero garden −2°, featured −1.5°, every inner hero packet −2°, the dream card −0.75°; rows and play packets cycle −2, 1.5, −1, 2,
−1.5, 1). Doors and flower picks are pills (999px): the only round things you
press. Inputs and the résumé sheet are nearly square (2px). Screenshot frames
and colour chips are square with a 1.5px ink edge.
Dashed rules divide fields inside a label; solid rules divide rows.

## Components

### Ritual vocabulary

| Form | Source | On this site | Where |
|---|---|---|---|
| **Packet front** | The illustrated front of a seed packet | Cream paper, 1.5px teal edge, teal band printing the variety in Anton, a plate window (1:1.08) holding a voxel diorama, optional Courier foot lines; tilted, hard shadow | Hero ("The visitors' garden", foot printing the live flower count and "Plant yours below"), featured project, each inner page's hero |
| **Voxel diorama** | The illustration on the packet | A small island seen from three-quarters above, built voxel by voxel in code, with Carlos somewhere in it and one mechanism moving: the project's job shown as a machine | Every packet window, sleeve front, row plate and Carlos portrait |
| **Herbarium label** | The typed label on a pressed specimen | A ruled box (1.5px strong edge, raised ground) of fields: Courier term in a 7rem column, value beside it, dashed dividers | Current role (Role, At, Team, Based), featured back (Role, At, Results, Built with), close (Résumé, LinkedIn, GitHub, X), planting slip |
| **Field** | One line of the label | `term / value` grid, 0.6rem × 0.95rem padding | Inside every label; the same term style heads skills rows and the "At" cell of project rows |
| **Ledger** | A collector's register | A 1.5px strong top rule, rows divided by 1px hairlines, Courier date column | Experience, education, certifications, who stopped by |
| **Figures** | Packet-back weight and yield lines | Four Anton numerals with a bold label and a Courier note saying where they come from | Under the first viewport; Results inside backs as typed Courier values |
| **Sleeve + pull-a-packet** | A packet tucked in a seed-rack pocket | Each project row carries a small tilted front in a paper pocket; hover or focus lifts it 1rem and counter-tilts it out of the sleeve | Selected work, all non-featured projects |
| **Play packet** | Novelty packets on the rack | Cream packet, 4:3 screenshot window, Anton name, one line; straightens and lifts on hover/focus | The back garden: farm, Spell Grove, piano, matrix, snake, galaxy mode (a button) |
| **Doors** | The order slip | Pill links in ink outline; the primary door is the view's seal | First viewport, featured back, planting slip, close; every inner page's close, the résumé bar, the 404 |
| **Screenshot frame** | A pressed specimen under glass | `.shot-frame`: 1.5px ink edge, raised ground, no shadow, no tilt; a Courier caption below | A case study's "The product" |
| **Dream card** | A note pinned to the packet | Packet paper, 1.5px teal edge, Anton line, soft-ink note, a door to the farm; tilted −0.75°, 6px shadow | About me, Beyond code |
| **Long version** | A folded insert | `.more`: a `<details>` between two 1.5px strong rules, Anton summary, an ink chevron | About me, colophon |

Every form carries information. No form exists only to decorate.

### The shared module
[src/components/packet.tsx](src/components/packet.tsx) holds the stateless
pieces every page builds from; [src/lib/fronts.ts](src/lib/fronts.ts) holds the
shared data.

- **`PacketFront`** (optional `scene`, `src`, `alt`, `band`, optional `footer: string[]`, `tilt`, `pan`): a `<figure class="packet">` with the band (`.packet-band` / `.packet-variety`), the plate window, and up to two Courier foot lines (`.packet-foot`, one span per line). Given a `scene`, the window is a `VoxelWindow` (the still at `src`, the live model over it on wide screens); without one it is the plain still. `tilt` sets `--tilt`. No page passes `pan` any more (see Known gaps).
- **`Field`** (`term`, children): one `dt.field-term` / `dd.field-value` row, placed inside a `dl.label`.
- **`SectionHead`** (`id`, `title`, optional `deck`, `as`): `.hp-head` with an Anton `.hp-title` and a plain deck. No eyebrow, no number.
- **`SiteFoot`**: the footer every page shares (see Footer).
- **`FRONTS`**: `{ scene, src, alt }` for all six case studies (oneix, kloudtrack, water-footprint, akosi-music, revearth, zendesk-translation), keyed by slug: the diorama builder, its still in `public/images/voxel`, and full alt text. A slug missing from it would render a solo hero.
- **`EMAIL`** and **`LINKS`** (`linkedin`, `github`, `x`): the contact facts, typed once.

### Case-study template
[src/app/works/[slug]/page.tsx](src/app/works/[slug]/page.tsx), in order:

1. **Hero:** back link ("All work"), title, tagline, a facts label (`.label.hp-now`), and a PacketFront from `FRONTS` at −2° carrying the project's diorama, whose band is the project and whose foot is the employer and role. With no front, `.hp-hero-solo` (no slug takes this path today).
2. **Figures:** the printed figure strip, static; `data-cols="3"` when there are six.
3. **The product:** real screenshots, each in a flat `.shot-frame` with a Courier caption. A screenshot is a back: no shadow, no tilt.
4. **The need:** two plain statements side by side.
5. **How it works:** a ledger whose date column reads "Step NN".
6. **My part:** a `ledger-two` ledger (what, then how).
7. **Built with:** a label with Stack and, when public, Code.
8. **Close:** "Want one like it?", then *Talk to me about it* (the primary door), *Next: project*, and GitHub when public.

### About me
[src/app/about-me/about-me-content.tsx](src/app/about-me/about-me-content.tsx):
a hero with a facts label (Name, Role, Studied, Based), **CarlosNote** under it
(Carlos at his desk; his name tag `.carlos-name` is Courier Prime in soft ink,
never orange), and the greenhouse-office packet (the `greenhouse` diorama at
night, "Plate II · Where the work gets done"). Then `ledger-two` ledgers for
origin and destinations, a `ledger-pairs` list for principles (an Anton word,
then its line), a skills-style list for what is growing, the **dream card**
beside a tight ledger, and the **long version** in a `.more` disclosure.

### Colophon
[src/app/about-portfolio/about-portfolio-content.tsx](src/app/about-portfolio/about-portfolio-content.tsx):
the potting-shed packet (the `shed` diorama, "Plate III · Where this site is
made"); the rules as a skills-style list; a **type specimen**
(`.spec-row` ledger rows: face, job, a sample set in that face); **colour
chips** (`.colours` / `.colour`, a 4.5rem `.colour-chip` with an ink edge, the
name at 600, the hex in Courier, the job in soft ink), with orange noted as
"#E8540F by day, for contrast on cream"; a roadmap ledger whose done dates
turn signal green; and the long version.

### Résumé
[src/app/resume/page.tsx](src/app/resume/page.tsx): a print-first back. A bar
with *Back home* and the primary *Download PDF* door, then one sheet on résumé
paper with a 1.5px deep-teal edge, a 2px radius and no shadow. Section heads
are ink with a rule beneath; list markers are leaf green. Print strips the bar
and the edge.

### 404 and the playground bar
The 404 is Carlos (oops, his voxel portrait) as the front, a headline, a lead and three doors with
*Back home* primary. The playground pages (`/artifacts/*`) carry a slim bar
whose back link is a `.nav-link` in soft ink.

### Buttons (Doors)
- **Shape:** pill (999px), min height 2.75rem, 1.5px edge.
- **Primary (`.door-primary`):** seal orange fill and edge, deep teal text at 1.1875rem / 700 so it reads as large text in both themes. One per view. The close's version (`door-large`) grows to `clamp(1.1875rem, 2.4vw, 1.5rem)`.
- **Secondary (`.door`):** transparent with a 1.5px strong-rule edge, ink text at 600, an inline Lucide icon or the off-site arrow.
- **Hover:** lifts `translate(-2px, -2px)` onto a 3px hard packet shadow; secondary doors also take the faint hover wash. The primary keeps its fill.
- **Focus:** the global ink ring.
- **Disabled (Plant it while sending):** 60% opacity, progress cursor.

### Cards / Containers
- **Packet:** square, cream packet paper, 1.5px teal edge, packet shadow, tilt via `--tilt`.
- **Label:** square, 1.5px strong edge, raised ground (`--bg-secondary`), no shadow. Fields inside, never another box.

### Inputs / Fields
- **Text input:** 1.5px strong edge, page ground, 2px radius, min 2.75rem.
- **Flower picks:** pill toggles (`aria-pressed`), 1.5px edge; selected fills with ink and prints in the page ground.
- **Colour swatches:** 2.25rem circles; the active one gets a two-ring ink halo (3px ground, 5px ink). Disabled (sunflowers are always yellow) dims them to 40%.
- **Validation:** name and flower are both required. Client errors appear inline under the field in ink at 600 with an alert icon; the input edge thickens to 2px ink, picks turn dashed, focus moves to the first thing to fix. The server repeats the check (`missing_name`) and the client maps it back to the name field.
- **Status line:** soft ink; ink and 600 when invalid; signal green when planted.

### Navigation
`.site-header`: sticky, 68px, on a solid page ground (`--bg-primary`, no
blur) with a 1.5px hairline (`--border-color`) bottom edge. At left, the logo
(a 2px hard packet shadow in light, a 1px strong ring in dark) and the Anton
wordmark over `.site-tagline`: Courier Prime, 0.75rem, 0.12em, soft ink, led by
`.site-dot`, a 0.4rem signal-green circle ("Growing in the Philippines"). On
home and large screens, section anchors (`#work`, `#experience`, `#skills`,
`#contact`) in Archivo 500 soft ink. At right, page links (About Me, About
Portfolio; the current page in ink at 700), the galaxy button and the theme
toggle as `.icon-btn` pills that hover to an ink edge.

Every header link is a `.nav-link`: on hover a 1.5px **ink** underline draws
in from the left and the text turns ink. A 3px `.scroll-progress` bar in ink at
0.5 opacity runs along the bottom edge.

### The voxel kit
[src/components/voxel/vox.ts](src/components/voxel/vox.ts) is the one way
illustrations are made. A `Vox` grid becomes one merged geometry with only the
exposed faces, vertex colours and baked corner shading, so a diorama is a few
meshes, not thousands of cubes. Colours come from the palette `C`; helpers
build the recurring pieces (`island`, `flower` in six blooms, `pot`, `sapling`,
`tree`, `pine`, `person`, `carlos` in seven poses). `stage()` sets the shared
lights (hemisphere plus a shadow-casting sun, warmer at night), a sky gradient
from `SKIES`, and the orbiting camera (sway ±0.14 rad, drag to turn, still under
reduced motion). [scenes.ts](src/components/voxel/scenes.ts) holds one builder
per front, each with one mechanism moving: ONEix (a robot hands a glowing flower
to a gardener), KloudTrack (rain read by a weather station), water footprint
(droplets lifted into a measuring jar), Akosi Music (speaker flowers sending
rings toward a stage at dusk), Revearth (chimney smoke turning into leaves),
Zendesk translation (many-coloured bubbles pass an arch and arrive in one
colour), the greenhouse office (About me, night) and the potting shed
(colophon); plus `carlosBuilder(pose)` for the portraits. A new front is a new
builder in this file, never a painted image.

### VoxelWindow and the stills
`VoxelWindow` ([voxel-window.tsx](src/components/voxel/voxel-window.tsx)) fills
a packet window: the still (`public/images/voxel/<scene>.webp`) is always
rendered as the `next/image`, and at `min-width: 768px` without save-data the
builder is imported lazily and the live model mounts over it in `.voxel-live`
(`aria-hidden`, `draggable`). The stills are frames of the same models,
rendered at the dev-only `/voxel-lab` and written to `public/images/voxel` by
`/api/voxel-still` (404 in production). Sleeve fronts, row plates and the
featured packet use the stills directly. Carlos's portraits
(`/images/voxel/carlos-<pose>.webp`: sitting, gardener, oops, astronaut, desk)
come from the same pipeline.

### The visitors' garden (signature)
The home hero front ([visitor-garden.tsx](src/components/voxel/visitor-garden.tsx),
[garden.ts](src/components/voxel/garden.ts)), `id="garden"`: a packet band
("The visitors' garden") over four raised beds where every guestbook flower
grows (16 slots a bed; each flower keeps the same slot while the set is
unchanged). Live on every screen, over the empty-beds still
(`/images/voxel/garden.webp`) until the model loads. Hover a flower, or tap it
(held 4s), and a `.garden-tag` names who planted it: a stake label in packet ink
with cream Courier Prime at 0.75rem, 0.04em, no radius. Carlos walks the paths
and goes to a newly planted flower. The foot prints the live count ("Counting
the flowers", "Nothing planted yet", "N flowers planted by visitors") and a
`.packet-foot-link` ("Plant yours below", 1px underline in the foot's ink) to
`#guestbook`.

The flowers come from one shared store, [guest-store.ts](src/lib/guest-store.ts)
(`useGuestFlowers`, `guestStore.plant`), used by both the garden and the
guestbook, so a flower planted below appears in the hero at once. The guestbook
itself is all back: the "Who stopped by" visitor ledger (date, flower dot, name,
"planted a tulip") and the planting slip, a label with Your name, Flower, Colour
and the *Plant it* door; on success the status line links to `#garden`.

### Footer
`SiteFoot`, shared by every page in the system: a 1.5px strong rule, Carlos
(sitting, 44px) as a door to the farm, one line of soft-ink text at 0.875rem
with an ink link to how the site is made.

## Do's and Don'ts

### Do:
- **Do** spend orange once per view, on the primary door; keep focus rings, progress and errors in ink.
- **Do** print every fact on a back in the fixed fields (Role, At, Team, Based, Results, Built with, More projects); leave a missing field missing.
- **Do** keep packet paper `#f7efe1` with `#013230` ink in both themes, with a hard 10px / 6px / 4px offset shadow.
- **Do** set figures as static type from the career record, each with what it measures and where.
- **Do** give a project row its sleeve and pull-a-packet on hover and focus, and a full-width plate at ≤640px.
- **Do** keep one ambient motion per page (the garden on home, the hero diorama inside) and stop it under `prefers-reduced-motion`.
- **Do** make every illustration a voxel diorama from `vox.ts`, ship its still from `/voxel-lab`, and keep the still in the window under any live model.
- **Do** keep tilt between −2° and 2°, and only on fronts.
- **Do** build new pages from `packet.tsx` (PacketFront, Field, SectionHead, SiteFoot) inside `.hp` / `.hp-wrap`, and take dioramas, stills and contact facts from `fronts.ts`.
- **Do** use `.hp-hero-solo` when a page has no diorama yet, rather than a placeholder front.
- **Do** frame real screenshots flat in `.shot-frame`; they are proof, a back.

### Don't:
- **Don't** add a hue; the palette is retained exactly.
- **Don't** put a second orange in view: no orange focus rings, borders, underlines, badges or errors.
- **Don't** animate numbers, or let a second diorama, petals or tickers move beside the hero's one motion; on home the featured packet stays a still.
- **Don't** bring back painted or generated plates; an illustration is built in code.
- **Don't** tilt, shadow or decorate a back, or nest a box inside a box. Screenshots and the résumé are backs.
- **Don't** give a header link, form error or name tag an orange state.
- **Don't** use glass, blur halos or gradients behind text.
- **Don't** add a fourth type family or decorative script.
- **Don't** put a fact only inside a picture.

### Accessibility
- **Focus:** `2px solid var(--text-primary)`, offset 3px, 3px radius, globally.
- **Contrast (measured):** deep teal on cream 11.8:1, on packet paper 12.3:1; cream on deep teal 11.8:1; soft ink on cream 7.0:1; soft sage on deep teal 8.0:1. Deep teal on light-theme orange `#e8540f` is 3.8:1, which is why the primary door is set at 19px bold (large text); on dark-theme `#ff6a1f` it is 4.9:1.
- Doors and inputs are at least 2.75rem tall.
- Decorative fronts in project rows are `aria-hidden`; every diorama still carries full alt text (the garden's names its flower count), and the live canvas over it is `aria-hidden`, so the still speaks for both.
- All motion honors `prefers-reduced-motion`.

### Known gaps
- The old painted plates and their `.json` sidecars still sit in `public/images` (`scenes/`, `greenhouse`, `shed`, `homestead`, `carlos/`), unused by the portfolio, except `/images/carlos/*.webp`, which the farm game's dialogue (`src/components/artifacts/farm.tsx`) still uses. `src/components/showcase/scene-art.tsx` still points at `scenes/` but nothing imports it.
- Unused CSS: `.packet-pan` and its keyframes (PacketFront still accepts `pan`, but no page passes it), `.gb-packet .guest-field`, `.guest-field`, the `.gb .sway, .gb .twinkle` override, and `.hp-hero-solo` (kept for a slug without a front). `.garden-window` is set on the garden's window but has no CSS.
- `/grove` (Spell Grove) and `/guestbook-admin` were not redesigned. The Spell Grove keeps its own HUD, backdrop blurs and an overshoot easing on its message rise (`grove-rise`); none of that is a rule of this system.
- Old showcase components remain unused in `src/components/showcase` (about-me-visuals, about-portfolio-visuals, count-up, missions, mission-stats, skill-orbit, trajectory, work-grid and kin, now also scene-art, garden and plot-scenes, whose only importer `src/components/three/garden-3d.tsx` is itself unused), with their CSS still in globals.css (offset shadows in orange and gold, the bouncing lever, the switchboard). Only `guestbook.tsx` is still imported. None of it is a rule of this system.
- `.resume-role` in globals.css is set in orange but no page renders it; it is dead CSS, not a second seal.
- Open ceiling notes from the finish review: play packets read as Polaroid frames rather than packets; the desktop sleeve carries no print; backs borrow no packet-back typography.
