# Regee Casaña — Design Philosophy

> **Front and back.** The site is a seed packet. The front is the illustration
> that makes you want to plant it; the back is printed with plain facts in the
> same order every time. Celebrate on the front, keep the back for the work.

This document explains *why* the site looks the way it does.
[DESIGN.md](DESIGN.md) is the *what*: the tokens and components as shipped.
[PRODUCT.md](PRODUCT.md) is who it is for and what it may claim. When two of
them disagree, fix whichever is wrong. Don't let them drift.

**Colors are retained exactly.** Deep teal, cream and orange, and the role
tokens in [globals.css](src/app/globals.css), are the brand. Nothing here adds
a hue. Everything below is about how much of each to spend, and where.

**This is also the house philosophy.** Since 2026-12-08 every product under
the rekasa7000 name follows it, not only this site. [The house
style](#the-house-style) says what every product inherits and what each one
chooses for itself.

---

## Lineage: where this document came from

| Date | Event |
|---|---|
| 2018 → 2026 | The site grows by addition: a career galaxy, a 3D homestead planet, painted illustration plates, a farm game, falling petals, a starfield, a skills marquee, live visitor cursors, a guestbook, Spell Grove. Each piece is good. No rule says where it goes, so all of it lands on the home page at once: about fifteen screens, orange on some thirty things, five type families, six things moving. |
| 2026-12-02 | The owner compares the site against his own two design systems, **akosi music** (*kazari*: ornament for the occasion) and **RevEarth** (*shibui*: less, but quieter), and adopts their method for the portfolio: a written philosophy, rules with tests, a budget for the loud things. |
| 2026-12-02 | The direction is chosen: akosi-style abundance with a budget, on a lineage of the site's own: the **seed packet** and the **herbarium label**. This document is written; the home page is rebuilt against it. |
| 2026-12-02 | During the rebuild the owner keeps the guestbook ("Plant a flower") on the home page so he can see who visits, and asks that every flower carry a name. The live cursors stay too: they are people, not ornament (see principle 6). |
| 2026-12-02 | The owner finds the site carries too many generated images while the two games he built sit at the bottom as links. The painted plates and Carlos portraits are retired. Every front becomes a **voxel diorama built in code** with the Spell Grove's kit and palette, one per case study, with the mechanism the project performs as its one moving part. The home front becomes the **visitors' garden**, where every guestbook flower grows under its planter's name. Carlos is rebuilt in voxels. The site draws its own pictures, which is itself proof of the craft. |
| 2026-12-08 | The owner asks for one uniform design across the products under the rekasa7000 name. Reading the four written systems side by side shows they already share one idea under four names: akosi's *hare* and *ke*, rezorb's *loud shell, quiet cargo*, this site's *front and back*, and rewire's near-empty drill screen. Front and back is chosen as the house style: it is the newest, it already holds the best rules of akosi and RevEarth, and rehearse already inherits its colors. akosi music and RevEarth stay separate brands. This document becomes the house master, and rewire is the first product rewritten against it. |

The lesson is the one akosi already learned: abundance is fine, but only with
an order. A page where everything is decorated has no front and no back.

---

## Research: what the site stands on

### 1. The seed packet

Selling garden seed in small printed paper packets is usually credited to the
Shaker communities of New York and New England around the turn of the 19th
century. By the late 1800s seed houses such as D. M. Ferry & Co. and W. Atlee
Burpee printed packets and catalogs in full-colour chromolithography, and the
packet settled into a form that has barely changed since:

- **The front** names the variety in large type and shows the crop at its
  best, painted bigger and brighter than life. Its job is desire. (On this
  site the front is not painted but built: a voxel diorama made in code.)
- **The back** carries the directions: when to sow, how deep, how far apart,
  days to sprout, days to harvest, the weight, and a stamp such as *Packed for
  1926*. Every packet of the same house prints those fields in the same place.
  Its job is trust.

Nobody has ever complained that a seed packet is too decorated, because the
decoration is on the front and the facts are on the back. That is the whole
idea of this site.

### 2. The herbarium label

A herbarium sheet is a pressed plant mounted on card. In one corner sits a
small printed or typewritten label in a fixed set of fields: the name, who
collected it, where, when, the habitat, a collection number. The plant is the
spectacle; the label is what makes it a record. A thousand sheets can be
compared because every label answers the same questions in the same order.

On this site the label is the format for facts: role, where, when, what was
built, and the figures, always in the same fields.

### 3. The owner's own precedents

- **akosi music** splits every surface into *hare* (the festive occasion: full
  ornament) and *ke* (everyday work: calm, still branded), allows one teal
  highlight and one ambient moment per view, and insists every ornament carry
  information. This site takes the split and calls it **front** and **back**.
- **RevEarth** shows every number with what it measures and over what period,
  never invents a comparison, and caps the typefaces at three. This site takes
  those rules for its figures and its type.

---

## Front and back

Every region of every page is one or the other. That decides how much
ornament it gets.

| | **Front**: full ornament | **Back**: plain, still branded |
|---|---|---|
| Where | The first viewport, the voxel dioramas, the visitors' garden, the playground (farm, Spell Grove, the toys, galaxy mode), Carlos | Roles and dates, figures, skills, education, certifications, contact details, the guestbook's visitor list and planting slip, the résumé |
| Allowed | Voxel dioramas built in code, the giant display name, hard offset shadows, a slight tilt, the paper grain, Carlos | Brand colors, hairline rules, the typewriter label face, fixed-field layouts |
| Never | Facts that exist only inside a picture | Illustration behind text, tilt, motion, decorative pills, boxes inside boxes |

A visitor who only reads the backs gets the whole career. A visitor who only
looks at the fronts gets the whole personality. Neither has to wade through
the other.

---

## The house style

One brand, many products. A visitor who meets two of them should know they
come from the same hand: the same three colors, the same three typefaces, the
same split between a front that celebrates and a back that works. Each product
keeps its own story; none keeps its own palette.

### Who is in the house

| Product | Its front metaphor | What orange marks | Status |
|---|---|---|---|
| This site | The seed packet and the herbarium label | The primary door | Source of the house style |
| rewire | The copper wire, and the patina it grows with use | Your voice: the timer on your turn, the live waveform, the primary button | Aligned 2026-12-08 |
| rehearse | The marked-up script | The pause and emphasis markers | Palette aligned. Uses four type families (Anton, Space Grotesk, Space Mono, Fraunces), which breaks principle 7 |
| rezorb | Space and orbit | Not yet chosen | Not aligned: its own magenta and violet palette and fonts |
| rekap, rebudget, reliva | Not yet chosen | Not yet chosen | No design written yet. Each joins when it gets one |

**Outside the house:** akosi music (*kazari*) and RevEarth (*shibui*) are
separate brands with their own palettes and philosophies. The house borrows
their rules, never their looks.

### What every product inherits

1. **The palette, exactly.** Deep teal `#013230`, cream `#f3ebdd`, orange
   `#ff6a1f` (and `#e8540f` by day, for orange marks on cream), with the role
   values in [DESIGN.md](DESIGN.md). A product may use the functional roles
   (signal green for success) for state, never for decoration. No product adds
   a hue to its interface. Illustration may carry its own colors, but only
   inside the illustration, as the voxel palette does here.
2. **Dark is the signature.** Teal ground and cream ink; light theme inverts
   it to cream paper and teal ink.
3. **Three typefaces.** Anton for display, Archivo for text, Courier Prime for
   labels and figures. Products that run offline bundle them.
4. **Front and back,** and principles 2 to 9 below, with their tests.
5. **The wordmark pattern.** The product name in lowercase, set in the
   typewriter face, with its mark in orange on a deep-teal tile to its left.
6. **Plain words.** Short sentences, second person, no hype. Every number says
   what it measures and over what period.
7. **The accessibility floor.** Text at least 4.5:1, large text and controls
   at least 3:1, in both themes. `prefers-reduced-motion` is honored. Color is
   never the only signal. Watch two known pairs: deep teal on `#e8540f` is
   3.80:1 and signal green `#1f7a55` on cream is 4.46:1, so both fail for small
   text. Put small text on `#ff6a1f` (4.89:1) and small success text on raised
   paper (4.91:1). This site's light-theme primary door still uses the first
   pair and needs that fix.

### What each product chooses

Each product writes a short `DESIGN-PHILOSOPHY.md` of its own that links here
and answers six things, and nothing else:

1. **Its front and its back:** which screens or regions are which.
2. **Its front metaphor:** a real object or tradition, researched the way the
   seed packet is above. Not a costume.
3. **The one thing orange marks.**
4. **Its ambient moment,** or that it has none.
5. **Its own principles,** each with a test.
6. **Its exceptions to a house rule,** each named with a reason, the way the
   live cursors are named in principle 6.

---

## Principles

Each principle has a test. A page that fails a test is not finished.

Principles 2 to 9 are house rules: every product follows them, reading
"page" as "screen" where it is an app. Principles 1 and 10, and the
live-cursor exception in 6, belong to this site only.

1. **Proof before personality.** The first viewport says who Regee is, what he
   leads now, what he has shipped, and how to reach him. The illustration sits
   beside that, never in front of it.
   *Test:* a recruiter who leaves after one screen can name his current role,
   one thing he built, and one way to contact him.

2. **Orange is the seal on the packet: once per view.** Orange marks the one
   thing that matters in the visible screen, usually the primary action or the
   single most important figure. Teal and cream carry everything else.
   *Test:* at any scroll position, count orange elements in the viewport. More
   than one, and one becomes teal or cream.

3. **Every ornament says something.** A packet's ornament sells *that* crop. A
   plot number, a "Field 01" tag or a decorative pill that carries no fact is
   cut or made to carry one.
   *Test:* point at any decorative element and say what fact it carries. If you
   can't, it goes.

4. **Backs are fixed-format.** Every role and project prints the same fields in
   the same order: what it is, where, when, the figures, what it was built
   with, where to read more. Missing fields stay missing; nothing is padded.
   *Test:* hide the titles. The rows still line up field for field.

5. **Printed, not counted.** Figures are set as type, at rest, from the career
   record (see PRODUCT.md, Evidence). Each figure says what it measures and
   where. No count-up animations: a figure caught mid-count is a wrong figure.
   *Test:* screenshot any section mid-scroll. Every number on it is true.

6. **One ambient moment per page.** At most one decorative thing moves on its
   own. Entrance reveals and hover responses are not ambient; drifting petals,
   twinkling stars, swaying flowers and tickers are. Other visitors' live
   cursors are the one exception, because they are information, not
   ornament: they appear only when someone else is here. Everything honors
   `prefers-reduced-motion`.
   *Test:* stop scrolling and touch nothing, alone on the page. At most one
   region is moving.

7. **Three type families, three jobs.** A display face for packet fronts and
   headings, a text face for reading, a typewriter face for labels and figures.
   No fourth family and no script used as decoration.
   *Test:* inspect the page's computed font families. Three, or fewer.

8. **Layer like paper.** Depth comes from printed sheets stacked on a desk:
   flat ink fields, hard offset shadows, a slight tilt on a front. Not glass,
   not blur halos, not gradients behind text.

9. **Space on the back, not boxes.** Facts are grouped by spacing and divided by
   one hairline. A bordered box is for an object you act on as a unit (a
   packet, a ticket); never a box inside a box.
   *Test:* in any back region, count bordered containers. One per object, none
   nested.

10. **A page you can finish.** The home page is a packet, not a catalog: one
    featured project in full, the rest as backs, and a link to everything else.
    *Test:* the home page is no taller than about seven desktop screens.

---

## Anti-references (what the site must not look like)

- **The previous home page.** Everything decorated, orange everywhere, fifteen
  screens, six things moving at once.
- **A template developer portfolio.** Hero, skill bars, a grid of identical
  project cards, a contact form. Nothing in it could only be Regee's.
- **Costume.** Japanese script as decoration, farm clip-art, cottagecore
  pastiche, a garden theme that turns roles into puns.
- **Count-up stats and logo walls.** Numbers that animate, and skill icons used
  as wallpaper instead of information.
- **Glass and neon.** Frosted panels, glow halos, purple-blue gradients: off
  palette and off material.
- **Invented proof.** Testimonials, client logos or figures that are not in the
  career record.

---

## References

- Shaker seed industry and the paper seed packet: Hancock Shaker Village and
  Shaker Heritage Society histories of the Shaker garden-seed trade.
- D. M. Ferry & Co. and W. Atlee Burpee & Co. seed packets and catalogs, late
  19th to early 20th century (chromolithographed fronts, printed directions).
- Herbarium specimen labels: the standard fields of a botanical collection
  label (name, collector, number, date, locality, habitat).
- akosi music, `DESIGN-PHILOSOPHY.md`: *kazari*, the *hare*/*ke* split, one
  highlight and one ambient moment per view.
- RevEarth, `DESIGN-PHILOSOPHY.md`: honest numbers, plain words, three
  typefaces.
- rezorb, `DESIGN.md`: *loud shell, quiet cargo*, the same split under a
  fourth name.
- rewire, `docs/DESIGN-PHILOSOPHY.md`: the first product written against the
  house style.
