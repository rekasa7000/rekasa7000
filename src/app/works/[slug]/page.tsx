import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { existsSync } from "node:fs";
import path from "node:path";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, Mail } from "lucide-react";
import { Header } from "@/components/header";
import { Field, PacketFront, SectionHead, SiteFoot } from "@/components/packet";
import { WORK_ENTRIES } from "@/lib/career-data";
import { CASE_STUDIES, visibleFacts, visibleResults } from "@/lib/case-studies";
import { EMAIL, FRONTS } from "@/lib/fronts";

/*
 * A case study as a seed packet: the voxel diorama is the front, the real product screenshot
 * is the proof, and need, flow, results and role are printed backs in fixed fields.
 */

export function generateStaticParams() {
  return CASE_STUDIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const study = CASE_STUDIES.find((c) => c.slug === slug);
  return study ? { title: `${study.title} — case study · Regee Casaña`, description: study.tagline } : {};
}

/** a screenshot only ships if the file is really there */
const hasImage = (src?: string) => !!src && existsSync(path.join(process.cwd(), "public", src));

export default async function CaseStudyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const index = CASE_STUDIES.findIndex((c) => c.slug === slug);
  if (index < 0) notFound();
  const study = CASE_STUDIES[index];
  const next = CASE_STUDIES[(index + 1) % CASE_STUDIES.length];
  const job = WORK_ENTRIES.find((e) => e.id === study.job);
  const front = FRONTS[study.slug];
  const shots = [
    { src: study.coverImage, caption: `${study.title}, as built` },
    ...(study.slug === "kloudtrack"
      ? [{ src: "/images/works/kloudtrack-public.png", caption: "The public dashboard: live readings for any barangay, in English and Filipino" }]
      : []),
  ].filter((s) => hasImage(s.src));
  const results = visibleResults(study);

  return (
    <div className="hp">
      <Header activePage="other" />

      <main id="main">
        <section className={`hp-wrap hp-hero${front ? "" : " hp-hero-solo"}`} aria-labelledby="study-title">
          <div className="hp-hero-copy">
            <Link href="/#work" className="back-link">
              <ArrowLeft className="w-4 h-4" aria-hidden="true" /> All work
            </Link>
            <h1 id="study-title" className="hp-name">
              {study.title}
            </h1>
            <p className="hp-lead">{study.tagline}</p>
            <dl className="label hp-now" aria-label="Facts">
              {visibleFacts(study).map((f) => (
                <Field key={f.label} term={f.label}>
                  {f.value}
                </Field>
              ))}
            </dl>
          </div>
          {front ? (
            <PacketFront
              className="hp-hero-packet"
              scene={front.scene}
              src={front.src}
              alt={front.alt}
              band={study.title}
              footer={job ? [job.name, job.title] : undefined}
              tilt={-2}
              priority
              sizes="(min-width: 1024px) 420px, 90vw"
            />
          ) : null}
        </section>

        {results.length > 0 && (
          <section className="hp-wrap" aria-label="Results">
            <dl className="figures" data-cols={results.length === 6 ? 3 : undefined}>
              {results.map((r) => (
                <div key={r.label} className="figure">
                  <dt className="figure-label">{r.label}</dt>
                  <dd className="figure-value">{r.value}</dd>
                  <dd className="figure-note">{r.note}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        {shots.length > 0 && (
          <section className="hp-wrap hp-section" aria-labelledby="product">
            <SectionHead id="product" title="The product" />
            <div className="shots">
              {shots.map((s) => (
                <figure key={s.src} className="shot">
                  <div className="shot-frame">
                    <Image
                      src={s.src!}
                      alt={`Screenshot: ${s.caption}`}
                      width={1600}
                      height={1000}
                      sizes="(min-width: 1024px) 1100px, 100vw"
                      className="shot-img"
                    />
                  </div>
                  <figcaption className="shot-caption">{s.caption}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}

        <section className="hp-wrap hp-section" aria-labelledby="need">
          <SectionHead id="need" title="The need" />
          <div className="need">
            {study.need.map((n) => (
              <p key={n}>{n}</p>
            ))}
          </div>
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="flow">
          <SectionHead id="flow" title="How it works" />
          <ol className="ledger">
            {study.flow.map((s) => (
              <li key={s.step} className="ledger-row">
                <span className="ledger-when">Step {s.step}</span>
                <span className="ledger-what">
                  <span className="ledger-role">{s.title}</span>
                </span>
                <span className="ledger-desc">{s.detail}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="part">
          <SectionHead id="part" title="My part" />
          <ul className="ledger">
            {study.role.map((r) => (
              <li key={r.title} className="ledger-row ledger-two">
                <span className="ledger-what">
                  <span className="ledger-role">{r.title}</span>
                </span>
                <span className="ledger-desc">{r.text}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="built">
          <SectionHead id="built" title="Built with" />
          <dl className="label">
            <Field term="Stack">{study.stack.join(", ")}</Field>
            {study.github && (
              <Field term="Code">
                <a href={study.github} target="_blank" rel="noopener noreferrer" className="ink-link">
                  View on GitHub
                </a>
              </Field>
            )}
          </dl>
        </section>

        <section className="hp-wrap hp-section hp-close" aria-labelledby="talk">
          <SectionHead id="talk" title="Want one like it?" deck="Tell me what you're building. I'll tell you honestly how I'd approach it." />
          <div className="doors">
            <a href={`mailto:${EMAIL}?subject=${encodeURIComponent(`About ${study.title}`)}`} className="door door-primary">
              <Mail className="w-4 h-4" aria-hidden="true" /> Talk to me about it
            </a>
            <Link href={`/works/${next.slug}`} className="door">
              Next: {next.title} <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            {study.github && (
              <a href={study.github} target="_blank" rel="noopener noreferrer" className="door">
                GitHub <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            )}
          </div>
        </section>
      </main>

      <SiteFoot />
    </div>
  );
}
