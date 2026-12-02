import Link from "next/link";
import { ArrowUpRight, FileText, Mail } from "lucide-react";
import { Header } from "@/components/header";
import { Field, PacketFront, SectionHead, SiteFoot } from "@/components/packet";
import { CASE_STUDIES } from "@/lib/case-studies";
import { EMAIL, LINKS } from "@/lib/fronts";

/*
 * The colophon: how the site is made, in the same seed-packet system it describes.
 * The potting shed is the front; the rules, type, stack and roadmap are backs.
 */

const RULES = [
  {
    name: "Front and back",
    text: "Every page is a seed packet: a built front for the delight, a printed back for the facts. The facts never hide inside a picture.",
  },
  { name: "Orange once", text: "Orange marks the one thing that matters on the screen. Teal and cream carry everything else." },
  {
    name: "One moving thing",
    text: "At most one thing moves on its own on a page, and it stops for anyone who prefers reduced motion. Other visitors' cursors are the exception: they are people.",
  },
  { name: "Printed figures", text: "Every number comes from my career record and is set as plain type. Nothing counts up." },
  { name: "Fixed fields", text: "Roles and projects always print the same fields in the same order: role, where, when, results, what it was built with." },
  {
    name: "Lineage",
    text: "Seed packets and herbarium labels, and the method of two design systems of my own, for akosi music and RevEarth.",
  },
];

const TYPE = [
  { face: "Anton", job: "Packet fronts and headings", sample: "Builds things that grow", cls: "spec-display" },
  { face: "Archivo", job: "Reading", sample: "I design, architect and build production systems.", cls: "spec-text" },
  { face: "Courier Prime", job: "Labels and figures", sample: "ROLE  ·  TECHNICAL LEAD  ·  99.9%", cls: "spec-label" },
];

const COLOURS = [
  { name: "Deep teal", hex: "#013230", job: "Ground at night, ink by day" },
  { name: "Cream", hex: "#F3EBDD", job: "Paper by day, ink at night" },
  { name: "Orange", hex: "#FF6A1F", note: "#E8540F by day, for contrast on cream", job: "The one thing that matters" },
  { name: "Packet paper", hex: "#F7EFE1", job: "Every packet front, in both themes" },
];

const STACK = [
  { name: "Experience", role: "What you see and touch", items: "React 19, Tailwind CSS 4, Framer Motion, three.js, Lucide" },
  { name: "Framework", role: "Rendering and routing", items: "Next.js 16, TypeScript, next/font" },
  { name: "Live data", role: "Shared cursors, visitor count, guestbook", items: "Supabase Realtime, Upstash Redis" },
  { name: "Play", role: "The games", items: "three.js, MediaPipe (hand signs in Spell Grove), the Web Speech API" },
  { name: "Roots", role: "Build, check, ship", items: "Bun, ESLint, Git, Vercel" },
];

const PURPOSE = [
  { name: "Showcase", text: "Skills, experience and projects in one place." },
  { name: "Demonstration", text: "Modern web tech in a real, shipped product." },
  { name: "Laboratory", text: "A safe place to try new ideas." },
  { name: "Expression", text: "Purposeful, user-first design made visible." },
];

const APPROACH = [
  { name: "Performance", text: "Pages are pre-rendered; images load lazily." },
  { name: "Accessibility", text: "Semantic HTML, keyboard support, motion off on request." },
  { name: "Responsive", text: "Designed phone-first, scaled up." },
  { name: "Developer experience", text: "TypeScript for safety, ESLint for consistency." },
];

const ROADMAP = [
  { title: "Dark mode", note: "The garden at night", done: true },
  { title: "Seed-packet homepage", note: "One featured packet, the rest as printed backs", done: true },
  { title: "Guestbook garden", note: "Visitors plant a flower", done: true },
  { title: `${CASE_STUDIES.length} case studies`, note: "With real screenshots where the product can be shown", done: true },
  { title: "Spell Grove", note: "A first-person voxel game, cast by voice or hand sign", done: true },
  { title: "Blog", note: "Articles, tutorials, notes", done: false },
  { title: "Performance tuning", note: "Load time and bundle size", done: false },
];

function Prose({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="prose-row">
      <h3 className="prose-title">{title}</h3>
      <div className="prose-body">{children}</div>
    </div>
  );
}

function Rows({ rows }: { rows: { name: string; text: string }[] }) {
  return (
    <dl className="skills">
      {rows.map((r) => (
        <div key={r.name} className="skills-row">
          <dt className="field-term">{r.name}</dt>
          <dd>{r.text}</dd>
        </div>
      ))}
    </dl>
  );
}

export function AboutPortfolioContent() {
  return (
    <div className="hp">
      <Header activePage="about-portfolio" />

      <main id="main">
        <section className="hp-wrap hp-hero" aria-labelledby="colophon-title">
          <div className="hp-hero-copy">
            <h1 id="colophon-title" className="hp-name">
              About this site
            </h1>
            <p className="hp-lead">How this site is built, why it exists, and where it&apos;s going. Take it apart.</p>
            <dl className="label hp-now" aria-label="In short">
              <Field term="Built with">Next.js 16, React 19, TypeScript</Field>
              <Field term="Type">Anton, Archivo, Courier Prime</Field>
              <Field term="Colours">Deep teal, cream, orange</Field>
              <Field term="Hosted">Vercel</Field>
            </dl>
          </div>
          <PacketFront
            className="hp-hero-packet"
            scene="shed"
            src="/images/voxel/shed.webp"
            alt="Voxel diorama: a potting shed with a laptop on the workbench, tools on the wall, seed packets drying on a line, clay pots and soil sacks, and Carlos the cat on the bench"
            band="The potting shed"
            footer={["Plate III · Where this site is made"]}
            tilt={-2}
            priority
            sizes="(min-width: 1024px) 420px, 90vw"
          />
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="rules">
          <SectionHead id="rules" title="The rules it follows" deck="Six rules, written down before the pages were built, so every page can be checked against them." />
          <Rows rows={RULES.map((r) => ({ name: r.name, text: r.text }))} />
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="type">
          <SectionHead id="type" title="Type and colour" />
          <ol className="ledger">
            {TYPE.map((t) => (
              <li key={t.face} className="ledger-row spec-row">
                <span className="ledger-when">{t.face}</span>
                <span className="ledger-what">
                  <span className="ledger-where">{t.job}</span>
                </span>
                <span className={`spec-sample ${t.cls}`}>{t.sample}</span>
              </li>
            ))}
          </ol>
          <ul className="colours">
            {COLOURS.map((c) => (
              <li key={c.name} className="colour">
                <span className="colour-chip" style={{ background: c.hex }} aria-hidden="true" />
                <span className="colour-name">{c.name}</span>
                <span className="colour-hex">
                  {c.hex}
                  {"note" in c && c.note ? <span className="field-quiet"> · {c.note}</span> : null}
                </span>
                <span className="colour-job">{c.job}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="stack">
          <SectionHead id="stack" title="The stack" />
          <dl className="skills">
            {STACK.map((s) => (
              <div key={s.name} className="skills-row">
                <dt className="field-term">{s.name}</dt>
                <dd>
                  {s.items}
                  <span className="field-quiet"> · {s.role}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="why">
          <SectionHead id="why" title="Why it exists" />
          <Rows rows={PURPOSE} />
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="how">
          <SectionHead id="how" title="How it's built" />
          <Rows rows={APPROACH} />
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="next">
          <SectionHead id="next" title="Planting next" />
          <ol className="ledger">
            {ROADMAP.map((r) => (
              <li key={r.title} className="ledger-row" data-done={r.done || undefined}>
                <span className="ledger-when">{r.done ? "Done" : "Planned"}</span>
                <span className="ledger-what">
                  <span className="ledger-role">{r.title}</span>
                </span>
                <span className="ledger-desc">{r.note}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="hp-wrap hp-section">
          <details className="more">
            <summary>
              <span className="more-title">Read the long version</span>
            </summary>
            <div className="more-body">
              <Prose title="Technologies used">
                <p>
                  <strong>Core:</strong> Next.js, the React framework, for server rendering and routing; React for the
                  component architecture; TypeScript for type-safe JavaScript; Tailwind CSS for utility-first styling.
                </p>
                <p>
                  <strong>Design and assets:</strong> Anton, Archivo and Courier Prime for display, reading and labels;
                  Lucide for a consistent icon set; shadcn/ui for accessible components.
                </p>
                <p>
                  <strong>Development tools:</strong> Bun as runtime and package manager, ESLint for code quality, Git
                  for version control, VS Code as the editor.
                </p>
              </Prose>

              <Prose title="Reasons for creation">
                <p>This portfolio was created to serve multiple purposes beyond just showcasing my work:</p>
                <ul>
                  <li>
                    <strong>Professional showcase:</strong> a clean, professional presentation of my skills,
                    experience, and projects that reflects my attention to detail and design sensibility.
                  </li>
                  <li>
                    <strong>Technical demonstration:</strong> an opportunity to demonstrate proficiency with modern web
                    technologies and development practices in a real-world application.
                  </li>
                  <li>
                    <strong>Learning laboratory:</strong> a platform for experimenting with new technologies, design
                    patterns, and development approaches in a controlled environment.
                  </li>
                  <li>
                    <strong>Design philosophy expression:</strong> a manifestation of my belief in purposeful design,
                    user-centric development, and the importance of performance and accessibility.
                  </li>
                </ul>
              </Prose>

              <Prose title="Design philosophy">
                <p>
                  The brand is three colours taken straight off the colour wheel: deep teal, its opposite orange, and a
                  warm cream to sit between them. Teal is the ground, cream is the type, and orange is saved for the one
                  thing on each screen that matters most.
                </p>
                <p>
                  The pages are laid out like a seed packet. Seed packets have printed a painted front and a back of
                  plain directions for over a century; nobody calls them too decorated, because the decoration is on
                  the front and the facts are on the back. Here the voxel dioramas and the games are the fronts, and
                  roles, figures, skills and contact details are the backs, set like herbarium labels: the same fields,
                  in the same order, every time.
                </p>
                <p>
                  Headlines are set in Anton, reading text in Archivo, and labels and figures in Courier Prime. Every
                  picture is a small voxel diorama built in code with three.js, from the same kit as the Spell Grove,
                  and rendered to a still for phones; the live models stop moving for anyone who prefers reduced motion.
                  Carlos is built the same way.
                </p>
              </Prose>

              <Prose title="Technical approach">
                <p>The portfolio was built with performance, accessibility, and maintainability as core priorities:</p>
                <ul>
                  <li>
                    <strong>Performance first:</strong> server-side rendering with Next.js ensures fast initial load
                    times and excellent SEO. Images are optimized and lazy-loaded where appropriate.
                  </li>
                  <li>
                    <strong>Accessibility:</strong> semantic HTML structure, proper heading hierarchy, and keyboard
                    navigation support ensure the site is usable by everyone.
                  </li>
                  <li>
                    <strong>Responsive design:</strong> a mobile-first approach with careful attention to typography
                    scaling and touch interactions across all device sizes.
                  </li>
                  <li>
                    <strong>Developer experience:</strong> TypeScript provides type safety, while ESLint maintains code
                    quality and consistency throughout development.
                  </li>
                </ul>
              </Prose>

              <Prose title="Future development">
                <p>This portfolio is a living project that continues to evolve. Planned improvements include:</p>
                <ul>
                  <li>
                    <strong>Blog section:</strong> a dedicated space for technical articles, tutorials, and thoughts on
                    software development and design.
                  </li>
                  <li>
                    <strong>Performance optimizations:</strong> continuous improvements to loading times, bundle size,
                    and user experience metrics.
                  </li>
                </ul>
                <p>
                  The portfolio itself serves as a continuous learning project and showcase of evolving technical
                  skills. Each update reflects new knowledge and improved development practices.
                </p>
              </Prose>

              <Prose title="Conclusion">
                <p>
                  I consider this portfolio itself one of my works. More than just a showcase, it represents my approach
                  to software development: thoughtful planning, careful execution, and continuous improvement. It
                  demonstrates not just what I can build, but how I think about problems and solutions.
                </p>
              </Prose>
            </div>
          </details>
        </section>

        <section className="hp-wrap hp-section hp-close" aria-labelledby="say-hello">
          <SectionHead id="say-hello" title="Say hello" deck="Questions about how something here works? Ask; I like explaining it." />
          <div className="doors">
            <a href={`mailto:${EMAIL}`} className="door door-primary">
              <Mail className="w-4 h-4" aria-hidden="true" /> Email me
            </a>
            <Link href="/resume" className="door">
              <FileText className="w-4 h-4" aria-hidden="true" /> Résumé
            </Link>
            <a href={LINKS.github} target="_blank" rel="noopener noreferrer" className="door">
              GitHub <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>
      </main>

      <SiteFoot />
    </div>
  );
}
