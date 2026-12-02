"use client";

import Link from "next/link";
import Image from "next/image";
import { ArrowRight, ArrowUpRight, FileText, Mail } from "lucide-react";
import { Header } from "@/components/header";
import { Carlos } from "@/components/carlos";
import { Field, PacketFront, SectionHead, SiteFoot } from "@/components/packet";
import { EMAIL, FRONTS, LINKS } from "@/lib/fronts";
import { Guestbook } from "@/components/showcase/guestbook";
import { VisitorGarden } from "@/components/voxel/visitor-garden";
import { CASE_STUDIES, visibleResults, type CaseStudy } from "@/lib/case-studies";
import { CERTIFICATIONS, WORK_ENTRIES, academicProjects, homeSkills } from "@/lib/career-data";

/*
 * The home page as a seed packet laid front and back (DESIGN-PHILOSOPHY.md).
 * Fronts carry the illustration and the delight; backs carry the facts in fixed fields.
 * Orange is spent once per view. The front of the page is the visitors' garden, built in voxels
 * from the guestbook; Carlos walking its paths is the page's one ambient motion.
 * (Other visitors' live cursors are people, not decoration, and come from the layout.)
 */

/** Printed, not counted: the same figures as the career record, set as type at rest. */
const FIGURES = [
  { value: "10,000+", label: "Tickets migrated", note: "Zero data loss, 80% faster" },
  { value: "8", label: "Engineers led", note: "Concentrix TPS Philippines" },
  { value: "99.9%", label: "Uptime", note: "KloudTrack, 8+ months running" },
  { value: "41", label: "Subbasins modelled", note: "Water footprint, ±2% accuracy" },
];

const PLAYGROUND = [
  { href: "/artifacts/farm", name: "Carlos's space farm", line: "Grow it, load it, launch it.", src: "/images/play/farm.png" },
  { href: "/grove", name: "Spell Grove", line: "Seven characters, one very patient tree.", src: "/images/play/grove.png" },
  { href: "/artifacts/piano", name: "Piano", line: "Play it on your keyboard.", src: "/images/play/piano.png" },
  { href: "/artifacts/matrix", name: "Matrix", line: "Digital rain, for old times' sake.", src: "/images/play/matrix.png" },
  { href: "/artifacts/snake", name: "Snake", line: "Arrow keys and patience.", src: "/images/play/snake.png" },
];

const TILTS = [-2, 1.5, -1, 2, -1.5, 1];

const current = WORK_ENTRIES.find((e) => e.id === "concentrix");
const jobFor = (c: CaseStudy) => WORK_ENTRIES.find((e) => e.id === c.job);
const studies = CASE_STUDIES.filter((c) => c.showOnHome !== false);
const [featured, ...others] = studies;
const ledger = [...WORK_ENTRIES]
  .reverse()
  .sort((a, b) => Number(!!b.period?.includes("Present")) - Number(!!a.period?.includes("Present")));

/* ── Backs ───────────────────────────────────────────────────────────────── */

function Yield({ study, limit = 3 }: { study: CaseStudy; limit?: number }) {
  return (
    <ul className="yield">
      {visibleResults(study)
        .slice(0, limit)
        .map((r) => (
          <li key={r.label}>
            <span className="yield-value">{r.value}</span>
            <span className="yield-label">{r.label}</span>
          </li>
        ))}
    </ul>
  );
}

export function HomeContent() {
  return (
    <div className="hp">
      <Header activePage="home" />

      <main id="main">
        {/* ── First viewport: proof on the back, the packet front beside it ── */}
        <section className="hp-wrap hp-hero" aria-labelledby="hero-name">
          <div className="hp-hero-copy">
            <h1 id="hero-name" className="hp-name">
              Regee Casaña
            </h1>
            <p className="hp-lead">
              I design, architect and build production systems, from enterprise Zendesk integrations and cloud
              services to IoT platforms. I lead an eight-person team and stay hands-on.
            </p>

            {current && (
              <dl className="label hp-now" aria-label="Current role">
                <Field term="Role">{current.title}</Field>
                <Field term="At">
                  Concentrix{current.period ? <span className="field-quiet"> · {current.period}</span> : null}
                </Field>
                <Field term="Team">Eight engineers</Field>
                <Field term="Based">Bataan, Philippines</Field>
              </dl>
            )}

            <div className="doors" aria-label="Ways to reach me">
              <a href={`mailto:${EMAIL}`} className="door door-primary">
                <Mail className="w-4 h-4" aria-hidden="true" /> Email me
              </a>
              <Link href="/resume" className="door">
                <FileText className="w-4 h-4" aria-hidden="true" /> Résumé
              </Link>
              <a href={LINKS.linkedin} target="_blank" rel="noopener noreferrer" className="door">
                LinkedIn <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
              <a href={LINKS.github} target="_blank" rel="noopener noreferrer" className="door">
                GitHub <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          <VisitorGarden className="hp-hero-packet" tilt={-2} />
        </section>

        {/* ── Figures, printed ── */}
        <section className="hp-wrap" aria-label="In figures">
          <dl className="figures">
            {FIGURES.map((f) => (
              <div key={f.label} className="figure">
                <dd className="figure-value">{f.value}</dd>
                <dt className="figure-label">{f.label}</dt>
                <dd className="figure-note">{f.note}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ── Selected work: one packet in full, the rest as backs ── */}
        <section className="hp-wrap hp-section" aria-labelledby="work">
          <SectionHead id="work" title="Selected work" />

          {featured && FRONTS[featured.slug] && (
            <article className="featured">
              <PacketFront
                className="featured-front"
                src={FRONTS[featured.slug].src}
                alt={FRONTS[featured.slug].alt}
                band={featured.title}
                tilt={-1.5}
                sizes="(min-width: 1024px) 400px, 90vw"
              />
              <div className="featured-back">
                <h3 className="featured-title">{featured.title}</h3>
                <p className="featured-tagline">{featured.tagline}</p>
                <dl className="label">
                  <Field term="Role">{jobFor(featured)?.title}</Field>
                  <Field term="At">{jobFor(featured)?.name}</Field>
                  <Field term="Results">
                    <Yield study={featured} />
                  </Field>
                  <Field term="Built with">{featured.stack.slice(0, 8).join(", ")}</Field>
                </dl>
                <Link href={`/works/${featured.slug}`} className="door door-primary">
                  Read the case study <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </article>
          )}

          <ul className="packets" aria-label="More case studies">
            {others.map((c, i) => {
              const job = jobFor(c);
              const front = FRONTS[c.slug];
              return (
                <li key={c.slug}>
                  <Link href={`/works/${c.slug}`} className="packet-row">
                    <span className="sleeve" aria-hidden="true">
                      {front && (
                        <span className="sleeve-front" style={{ ["--tilt" as string]: `${TILTS[i % TILTS.length]}deg` }}>
                          <Image src={front.src} alt="" fill sizes="112px" />
                        </span>
                      )}
                    </span>
                    {front && (
                      <span className="row-plate" aria-hidden="true">
                        <Image src={front.src} alt="" fill sizes="(max-width: 640px) 92vw, 1px" />
                      </span>
                    )}
                    <span className="row-variety">
                      <span className="row-title">{c.title}</span>
                      <span className="row-tagline">{c.tagline}</span>
                    </span>
                    <span className="row-grown">
                      <span className="field-term">At</span>
                      <span>{job ? `${job.name} · ${job.title}` : ""}</span>
                    </span>
                    <span className="row-yield">
                      <Yield study={c} limit={2} />
                    </span>
                    <span className="row-go">
                      Case study <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {academicProjects.length > 0 && (
            <p className="hp-also">
              <span className="field-term">More projects</span>{" "}
              {academicProjects.map((p, i) => (
                <span key={p.slug}>
                  {i > 0 && ", "}
                  {p.githubUrl ? (
                    <a href={p.githubUrl} target="_blank" rel="noopener noreferrer" className="ink-link">
                      {p.title}
                    </a>
                  ) : (
                    p.title
                  )}
                </span>
              ))}
              <span className="field-quiet"> (academic projects)</span>
            </p>
          )}
        </section>

        {/* ── Experience: the herbarium ledger ── */}
        <section className="hp-wrap hp-section" aria-labelledby="experience">
          <SectionHead id="experience" title="Experience" />

          <ol className="ledger">
            {ledger.map((e) => (
              <li key={e.id} className="ledger-row">
                <span className="ledger-when">{e.period ?? ""}</span>
                <span className="ledger-what">
                  <span className="ledger-role">{e.title}</span>
                  <span className="ledger-where">{e.sub ?? e.name}</span>
                </span>
                <span className="ledger-desc">{e.homeDesc}</span>
              </li>
            ))}
          </ol>

          <div className="ledger-pair">
            <div>
              <h3 className="hp-subtitle">Education</h3>
              <ol className="ledger ledger-tight">
                <li className="ledger-row">
                  <span className="ledger-when">2020 – 2024</span>
                  <span className="ledger-what">
                    <span className="ledger-role">BS Computer Science, Cum Laude</span>
                    <span className="ledger-where">Bataan Peninsula State University · GPA 3.63</span>
                  </span>
                </li>
                <li className="ledger-row">
                  <span className="ledger-when">2018 – 2020</span>
                  <span className="ledger-what">
                    <span className="ledger-role">STEM strand, with honor</span>
                    <span className="ledger-where">Microcity College of Business and Technology</span>
                  </span>
                </li>
              </ol>
            </div>
            <div>
              <h3 className="hp-subtitle">Certifications</h3>
              <ol className="ledger ledger-tight">
                {CERTIFICATIONS.map((c) => (
                  <li key={c.name} className="ledger-row">
                    <span className="ledger-when">{c.year}</span>
                    <span className="ledger-what">
                      <span className="ledger-role">{c.name}</span>
                      <span className="ledger-where">{c.issuer}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ── Skills: plain rows ── */}
        <section className="hp-wrap hp-section" aria-labelledby="skills">
          <SectionHead id="skills" title="Skills and tools" deck="What I reach for, grouped by the job it does." />
          <dl className="skills">
            {homeSkills.map((g) => (
              <div key={g.category} className="skills-row">
                <dt className="field-term">{g.category}</dt>
                <dd>{g.items.join(", ")}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* ── The back garden: fronts only ── */}
        <section className="hp-wrap hp-section" aria-labelledby="playground">
          <div className="play-head">
            <SectionHead
              id="playground"
              title="The back garden"
              deck="Things I built for the fun of it. Carlos looks after them while I'm at work."
            />
            <Carlos pose="gardener" size={96} className="play-carlos" />
          </div>
          <ul className="play-grid">
            {PLAYGROUND.map((p, i) => (
              <li key={p.href}>
                <Link href={p.href} className="play-packet" style={{ ["--tilt" as string]: `${TILTS[i % TILTS.length]}deg` }}>
                  <span className="play-window">
                    <Image src={p.src} alt="" fill sizes="(min-width: 1024px) 200px, 45vw" />
                  </span>
                  <span className="play-name">{p.name}</span>
                  <span className="play-line">{p.line}</span>
                </Link>
              </li>
            ))}
            <li>
              <button
                type="button"
                className="play-packet"
                style={{ ["--tilt" as string]: "1.5deg" }}
                onClick={() => window.dispatchEvent(new CustomEvent("galaxy-mode"))}
              >
                <span className="play-window">
                  <Image src="/images/play/galaxy.png" alt="" fill sizes="(min-width: 1024px) 200px, 45vw" />
                </span>
                <span className="play-name">Galaxy mode</span>
                <span className="play-line">My career as planets you can fly between.</span>
              </button>
            </li>
          </ul>
        </section>

        {/* ── The guestbook: plant a flower ── */}
        <section className="hp-wrap hp-section" aria-labelledby="guestbook">
          <SectionHead
            id="guestbook"
            title="Plant a flower"
            deck="Leave your name and a flower before you go. It grows in the garden at the top of the page."
          />
          <Guestbook />
        </section>

        {/* ── Close: the four doors ── */}
        <section className="hp-wrap hp-section hp-close" aria-labelledby="contact">
          <h2 id="contact" className="hp-title">
            Let&apos;s grow something together.
          </h2>
          <p className="hp-deck">
            Hiring for a lead or senior role, or need a system designed and built? Write to me; I read everything.
          </p>
          <div className="close-doors">
            <a href={`mailto:${EMAIL}`} className="door door-primary door-large">
              <Mail className="w-5 h-5" aria-hidden="true" /> {EMAIL}
            </a>
            <dl className="label close-label">
              <Field term="Résumé">
                <Link href="/resume" className="ink-link">
                  Read it here
                </Link>{" "}
                or{" "}
                <a href="/Regee-Casana-Resume.pdf" className="ink-link">
                  download the PDF
                </a>
              </Field>
              <Field term="LinkedIn">
                <a href={LINKS.linkedin} target="_blank" rel="noopener noreferrer" className="ink-link">
                  linkedin.com/in/rekasa
                </a>
              </Field>
              <Field term="GitHub">
                <a href={LINKS.github} target="_blank" rel="noopener noreferrer" className="ink-link">
                  github.com/rekasa7000
                </a>
              </Field>
              <Field term="X">
                <a href={LINKS.x} target="_blank" rel="noopener noreferrer" className="ink-link">
                  @regeewashere
                </a>
              </Field>
            </dl>
          </div>
        </section>
      </main>

      <SiteFoot />
    </div>
  );
}
