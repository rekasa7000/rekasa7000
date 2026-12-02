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

---

## Lineage: where this document came from

| Date | Event |
|---|---|
| 2018 → 2026 | The site grows by addition: a career galaxy, a 3D homestead planet, painted illustration plates, a farm game, falling petals, a starfield, a skills marquee, live visitor cursors, a guestbook, Spell Grove. Each piece is good. No rule says where it goes, so all of it lands on the home page at once: about fifteen screens, orange on some thirty things, five type families, six things moving. |
| 2026-12-02 | The owner compares the site against his own two design systems, **akosi music** (*kazari*: ornament for the occasion) and **RevEarth** (*shibui*: less, but quieter), and adopts their method for the portfolio: a written philosophy, rules with tests, a budget for the loud things. |
| 2026-12-02 | The direction is chosen: akosi-style abundance with a budget, on a lineage of the site's own: the **seed packet** and the **herbarium label**. This document is written; the home page is rebuilt against it. |
| 2026-12-02 | During the rebuild the owner keeps the guestbook ("Plant a flower") on the home page so he can see who visits, and asks that every flower carry a name. The live cursors stay too: they are people, not ornament (see principle 6). |
| 2026-12-02 | The owner finds the site carries too many generated images while the two games he built sit at the bottom as links. The painted plates and Carlos portraits are retired. Every front becomes a **voxel diorama built in code** with the Spell Grove's kit and palette, one per case study, with the mechanism the project performs as its one moving part. The home front becomes the **visitors' garden**, where every guestbook flower grows under its planter's name. Carlos is rebuilt in voxels. The site draws its own pictures, which is itself proof of the craft. |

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

## Principles

Each principle has a test. A page that fails a test is not finished.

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
