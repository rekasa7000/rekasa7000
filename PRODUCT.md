# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, weighted equally (owner, 2026-12-02):

- **Hiring managers and recruiters** deciding whether to interview Regee for
  senior or lead engineering roles. They arrive from a résumé, LinkedIn or a
  referral, often on a laptop between other candidates, and scan fast: current
  role, scope, proof, how to reach him.
- **Prospective clients** (organisations that might hire Regee, or Kloudtech
  through him, to design and build a system). They want outcomes on comparable
  work and a sense of how he works.

Secondary: engineers and friends who come for the playground (the games and
toys) and the guestbook. They are welcome, but the home page is not built
around them.

## Product Purpose

The personal site of Regee Casaña, a software engineer and technical lead in
Bataan, Philippines. It proves he designs, architects and ships production
systems, and gives a visitor four ways onward. Success is any of the four
(owner, 2026-12-02):

1. emails him (`regeecasana57@gmail.com`),
2. opens the résumé (`/resume`, with the PDF at `/Regee-Casana-Resume.pdf`),
3. reads a case study (`/works/[slug]`),
4. connects on LinkedIn (`linkedin.com/in/rekasa`).

## Positioning

An engineer who works across the whole stack, from firmware and IoT stations
to cloud services, geospatial systems and enterprise integrations, and who
leads a team while staying hands-on. The site itself is evidence: it is
hand-built with original 3D, games and illustration, which a template
portfolio cannot truthfully claim.

The personal through-line is growth and the farm he means to retire to one
day ("builds things that grow"; README: "one day I'll trade my keyboard for a
watering can"). It is his own, not a theme.

## Operating Context

- Routes: `/` home; `/works/[slug]` case studies (`oneix`, `kloudtrack`,
  `zendesk-translation`, `water-footprint`, `akosi-music`, `revearth`);
  `/resume`; `/about-me`; `/about-portfolio`; `/artifacts/[slug]` playground
  (`piano`, `matrix`, `snake`, `farm`); `/grove` (Spell Grove);
  `/guestbook-admin`. `/farm` redirects to `/artifacts/farm`.
- Header toggles: dark/light theme and **Galaxy mode** (a 3D view of the
  career as planets).
- Next.js 16 (App Router), React 19, Tailwind 4, three.js, framer-motion,
  next-themes; Supabase realtime (cursors, guestbook), Upstash/Vercel KV,
  Vercel Analytics; deployed on Vercel.

## Capabilities and Constraints

- Career content lives in `src/lib/career-data.ts` and is shared by the home
  page, résumé, galaxy and case studies, so they cannot drift.
- **Display switch** `SIMPLE_TIMELINE` (in `career-data.ts`, currently on):
  some roles show in a simpler public form, without finer timeline details.
  Nothing is deleted and no date is changed. Respect it on every surface.
- The 3D planet hero may leave the home page (owner, 2026-12-02).
- Must keep (owner, 2026-12-02): **Carlos the cat**, **Galaxy mode**, and the
  **guestbook** ("Plant a flower") on the home page, so the owner can see who
  visits. Every flower needs a **name and a flower**: both are required in the
  form and refused by `/api/guestbook` when missing. Flowers planted before
  this rule may have no name.
- The **live multiplayer cursors** run site-wide from the layout; the same
  component counts total visits (`/api/visitors`), so removing it stops the
  count.
- Playground pieces (piano, matrix, snake, farm, Spell Grove) stay reachable.

## Brand Commitments

- Name: **Regee Casaña** (with the ñ). Logo: `public/logo.svg`, a sprout
  between two brackets, in teal, cream and orange.
- Colors, retained exactly: deep teal `#013230`, cream `#f3ebdd`, orange
  `#ff6a1f`, with the role tokens in `src/app/globals.css`.
- Mascot: **Carlos**, a white-and-grey cat in black sunglasses
  (`public/images/carlos/*.webp`; draft artwork made from a description of the
  owner's real cat).
- Voice: first person, plain and warm, short sentences; the garden and farm
  run through it without becoming jargon.
- Visual system: see [DESIGN.md](DESIGN.md) and
  [DESIGN-PHILOSOPHY.md](DESIGN-PHILOSOPHY.md).

## Evidence on Hand

- Career record, figures and bullets: `src/lib/career-data.ts`,
  `src/lib/resume-data.ts`, `src/lib/now.ts`.
- Six case studies with real results: `src/lib/case-studies.ts`.
- Product screenshots: `public/images/works/*.png`.
- Illustrations are voxel dioramas built in code (`src/components/voxel/`);
  their stills and the Carlos portraits are rendered to `public/images/voxel/`
  at `/voxel-lab` in development. The earlier generated paintings
  (`public/images/scenes/`, `public/images/*.webp`) are retired from the
  portfolio and must not return. Game sprites live in `public/images/farm/`.
- Résumé PDF: `public/Regee-Casana-Resume.pdf`.
- **No testimonials, client logos, press or pricing exist.** Do not invent
  any. Figures come only from the files above.

## Product Principles

1. **Proof before personality.** A visitor should know who Regee is, what he
   leads now and what he has shipped within the first screen; the delight
   comes alongside, never in the way.
2. **Every number is true and readable at a glance.** Figures come from the
   career record, carry what they measure, and are never shown mid-animation.
3. **Four doors, all easy.** Email, résumé, case study and LinkedIn are always
   one step away; none is buried.
4. **The site is part of the portfolio.** Craft, games and illustration show
   range, so they stay, but each has a place rather than everything at once.
5. **One record, many views.** Home, résumé, galaxy and case studies read from
   the same data and the same display switch.

## Accessibility & Inclusion

- WCAG AA contrast in light and dark themes; visible focus rings.
- All motion honors `prefers-reduced-motion`; 3D and games have a non-3D
  fallback or are optional.
- Content that matters (roles, figures, contact) is real text, never baked
  into images.
