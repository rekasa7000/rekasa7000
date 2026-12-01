"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import { ArrowUpRight, FileText, Flower2 } from "lucide-react";
import { Header } from "@/components/header";
import { ScrollIndicator } from "@/components/scroll-indicator";
import { FadeInSection } from "@/components/motion-wrappers";
import { Planet3D } from "@/components/three/garden-3d";
import { Starfield } from "@/components/showcase/starfield";
import { MissionStats } from "@/components/showcase/mission-stats";
import { Trajectory } from "@/components/showcase/trajectory";
import { Missions } from "@/components/showcase/missions";
import { SkillOrbit } from "@/components/showcase/skill-orbit";
import { WorkGrid } from "@/components/showcase/work-grid";
import { Guestbook } from "@/components/showcase/guestbook";
import { Carlos, CarlosNote } from "@/components/carlos";
import { CERTIFICATIONS, TICKER_TEXT } from "@/lib/career-data";
import { NOW } from "@/lib/now";

const SOCIAL_LINKS = [
  { label: "GitHub", href: "https://github.com/rekasa7000" },
  { label: "LinkedIn", href: "https://linkedin.com/in/rekasa" },
  { label: "Twitter", href: "https://x.com/regeewashere" },
  { label: "Email", href: "mailto:regeecasana57@gmail.com" },
];

function SectionHeading({ index, title, track }: { index: string; title: string; track: string }) {
  return (
    <FadeInSection>
      <div className="mb-14">
        <div className="section-rule mb-5">
          <span className="session-tag">Field {index}</span>
          <span className="rule-line" aria-hidden="true" />
          <span className="font-accent text-base" style={{ color: "var(--text-secondary)" }}>
            {track}
          </span>
        </div>
        <h2 className="font-display text-4xl md:text-6xl">{title}</h2>
      </div>
    </FadeInSection>
  );
}

/** Live Manila clock for the hero readout. Renders a placeholder until mounted to avoid hydration drift. */
function ManilaClock() {
  const [now, setNow] = useState<string | null>(null);

  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Manila",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const tick = () => setNow(fmt.format(new Date()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  return <span className="tabular-nums">{now ?? "--:--:--"}</span>;
}

const READOUT = [
  { label: "Season", value: <span className="signal-text">● Growing</span> },
  { label: "Soil", value: "Philippines · UTC+8" },
  { label: "Local time", value: <ManilaClock /> },
  { label: "Planting", value: "AI × Web × IoT" },
];

function Ticker() {
  const items = TICKER_TEXT.split(" · ");
  const row = (
    <div className="flex shrink-0 items-center" aria-hidden="true">
      {items.map((item) => (
        <span key={item} className="flex items-center">
          <span className="meta-label px-5 py-3" style={{ color: "inherit", letterSpacing: "0.18em" }}>
            {item}
          </span>
          <Flower2 className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--accent-3)" }} />
        </span>
      ))}
    </div>
  );
  return (
    <div className="marquee relative z-10" role="presentation">
      <span className="sr-only">{TICKER_TEXT}</span>
      <div className="marquee-track">
        {row}
        {row}
      </div>
    </div>
  );
}

const EDUCATION = [
  {
    period: "2020 – 2024",
    degree: "BS Computer Science",
    school: "Bataan Peninsula State University – Main Campus",
    seal: "CUM LAUDE · LATIN HONOR · ",
    facts: [
      { value: "3.63", label: "GPA" },
      { value: "4 yrs", label: "Dean's List" },
      { value: "Software Dev", label: "Major" },
    ],
  },
  {
    period: "2018 – 2020",
    degree: "STEM Strand",
    school: "Microcity College of Business and Technology",
    seal: "WITH HONOR · GRADUATE · ",
    facts: [
      { value: "Math", label: "Foundation" },
      { value: "Science", label: "Foundation" },
      { value: "Tech", label: "Foundation" },
    ],
  },
];

/** Rotating circular-text honor seal. */
function Seal({ text }: { text: string }) {
  const id = `seal-${text.length}-${text.charCodeAt(0)}`;
  return (
    <svg viewBox="0 0 100 100" className="seal" role="img" aria-label={text.replace(/ · /g, ", ").trim()}>
      <defs>
        <path id={id} d="M50 50 m-37 0 a37 37 0 1 1 74 0 a37 37 0 1 1 -74 0" />
      </defs>
      <g className="seal-spin">
        <text
          fontFamily="var(--font-space-mono), monospace"
          fontSize="9.5"
          fontWeight="700"
          letterSpacing="1.6"
          fill="var(--text-primary)"
        >
          <textPath href={`#${id}`} textLength="228">
            {text}
          </textPath>
        </text>
      </g>
      <circle cx="50" cy="50" r="26" fill="var(--accent)" />
      <path
        d="M50 34 l4.5 10 11 1.2 -8.2 7.4 2.3 10.8 -9.6 -5.6 -9.6 5.6 2.3 -10.8 -8.2 -7.4 11 -1.2z"
        fill="#fff8ec"
      />
    </svg>
  );
}

export function HomeContent() {
  return (
    <div
      className="min-h-screen relative transition-colors duration-300"
      style={{ backgroundColor: "var(--bg-primary)", color: "var(--text-primary)" }}
    >
      <Header activePage="home" />
      <ScrollIndicator />

      {/* Main Content */}
      <main className="relative z-10">
        <div className="relative overflow-hidden">
          <div className="hero-sky" aria-hidden="true" />
          <Starfield className="absolute inset-0 w-full h-full" />
          <div className="hero-band" aria-hidden="true" />
          <span className="hero-side left" aria-hidden="true">
            Technical Lead
          </span>
          <span className="hero-side right" aria-hidden="true">
            Bataan · Philippines
          </span>
          <div className="max-w-5xl mx-auto px-6 relative">
            {/* Hero Section — the homestead planet */}
            <section className="relative pt-16 pb-20 md:pt-24 md:pb-28">
              <motion.div
                className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-10"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <span className="session-tag">Welcome</span>
                <span className="meta-label">Technical Lead — Bataan, Philippines</span>
                <span className="meta-label hidden sm:inline font-jp normal-case tracking-normal">
                  レジー・カサーニャ
                </span>
              </motion.div>

              <div className="grid md:grid-cols-12 gap-10 md:gap-6 items-center">
                <div className="md:col-span-7">
                  <motion.h1
                    className="font-display hero-name mb-8"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" }}
                  >
                    Regee
                    <span className="font-accent hero-between">
                      builds things
                      <br />
                      that grow
                    </span>
                    <br />
                    <span className="accent">Casaña</span>
                  </motion.h1>

                  <motion.p
                    className="font-accent text-xl md:text-2xl mb-5"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.25 }}
                  >
                    Technical Lead · Software Engineer · Architect
                  </motion.p>

                  <motion.p
                    className="max-w-lg text-base leading-relaxed mb-10"
                    style={{ color: "var(--text-secondary)" }}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.35 }}
                  >
                    I design, architect and build production systems, from enterprise Zendesk integrations and cloud
                    services to IoT platforms. I lead an eight-person team and stay hands-on.
                  </motion.p>

                  <motion.div
                    className="flex flex-wrap items-center gap-4"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.45 }}
                  >
                    <Link href="/about-me" className="btn-ink">
                      About Me <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link href="/about-portfolio" className="btn-ghost">
                      About Portfolio
                    </Link>
                    <Link href="/resume" className="btn-ghost">
                      <FileText className="w-4 h-4" /> Résumé
                    </Link>
                  </motion.div>
                </div>

                <motion.div
                  className="md:col-span-5 flex flex-col gap-6"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.8, delay: 0.3, ease: "easeOut" }}
                >
                  <Planet3D className="w-full max-w-[360px] mx-auto md:max-w-none" />

                  <dl className="readout text-sm">
                    {READOUT.map((row) => (
                      <div
                        key={row.label}
                        className="readout-row flex items-baseline justify-between gap-4 px-4 py-2.5"
                      >
                        <dt className="meta-label">{row.label}</dt>
                        <dd className="font-mono text-[13px] text-right">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                </motion.div>
              </div>

              <motion.div
                className="flex flex-wrap gap-x-6 gap-y-3 mt-14"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.6 }}
              >
                <span className="meta-label" style={{ color: "var(--accent)" }}>
                  Find me →
                </span>
                {SOCIAL_LINKS.map((link) => (
                  <a
                    key={link.label}
                    href={link.href}
                    target={link.href.startsWith("http") ? "_blank" : undefined}
                    rel="noopener noreferrer"
                    className="link-underline meta-label"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    {link.label}
                  </a>
                ))}
              </motion.div>
            </section>
          </div>
        </div>

        <Ticker />

        {/* By the numbers */}
        <div className="max-w-5xl mx-auto px-6 pt-20 md:pt-24">
          <FadeInSection>
            <div className="section-rule mb-8">
              <span className="session-tag">Harvest</span>
              <span className="rule-line" aria-hidden="true" />
              <span className="meta-label">What has grown so far</span>
            </div>
          </FadeInSection>
          <MissionStats />
        </div>

        {/* This season */}
        <div className="max-w-5xl mx-auto px-6 pt-16">
          <FadeInSection>
            <div className="section-rule mb-8">
              <span className="session-tag">This season</span>
              <span className="rule-line" aria-hidden="true" />
              <span className="meta-label">Updated {NOW.updated}</span>
            </div>
            <dl className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {NOW.items.map((n) => (
                <div key={n.label} className="stage-card p-5">
                  <dt className="meta-label mb-3" style={{ color: "var(--accent)" }}>
                    {n.label}
                  </dt>
                  <dd className="font-display text-lg" style={{ lineHeight: 1.2 }}>
                    {n.text}
                  </dd>
                </div>
              ))}
            </dl>
          </FadeInSection>
        </div>

        <div className="max-w-5xl mx-auto px-6">
          {/* Experience Section */}
          <section className="py-24" id="experience">
            <SectionHeading index="01" title="Experience" track="What I've grown" />
            <FadeInSection>
              <div className="flex items-center justify-between mb-2">
                <span className="meta-label">Growth · 2018 → now</span>
                <span className="meta-label md:hidden" style={{ color: "var(--accent)" }}>
                  Swipe →
                </span>
              </div>
            </FadeInSection>
            <Trajectory />
            <div className="mt-16 md:mt-20">
              <Missions />
            </div>
          </section>

          {/* Education Section */}
          <section className="py-24 border-t" id="education" style={{ borderColor: "var(--border-color)" }}>
            <SectionHeading index="02" title="Education" track="Where I took root" />
            <div className="grid md:grid-cols-2 gap-8">
              {EDUCATION.map((e, i) => (
                <FadeInSection key={e.school} delay={i * 0.1}>
                  <div className="diploma p-6 md:p-8 h-full">
                    <div className="flex items-start justify-between gap-4 mb-6">
                      <div>
                        <div className="meta-label mb-3">{e.period}</div>
                        <h3 className="font-display text-xl md:text-2xl mb-2" style={{ lineHeight: 1.1 }}>
                          {e.degree}
                        </h3>
                        <div className="meta-label" style={{ color: "var(--accent)" }}>
                          {e.school}
                        </div>
                      </div>
                      <Seal text={e.seal} />
                    </div>
                    <dl className="flex flex-wrap gap-x-8 gap-y-4">
                      {e.facts.map((f) => (
                        <div key={f.label}>
                          <dd className="font-display text-lg mb-1">{f.value}</dd>
                          <dt className="meta-label" style={{ fontSize: "0.625rem" }}>
                            {f.label}
                          </dt>
                        </div>
                      ))}
                    </dl>
                  </div>
                </FadeInSection>
              ))}
            </div>
            <FadeInSection delay={0.15}>
              <div className="stage-card p-6 md:p-8 mt-8">
                <div className="meta-label mb-5">Certifications</div>
                <ul className="grid sm:grid-cols-2 gap-x-10 gap-y-4">
                  {CERTIFICATIONS.map((c) => (
                    <li key={c.name} className="flex items-baseline justify-between gap-4 cert-row">
                      <span>
                        <span className="font-display text-lg block" style={{ lineHeight: 1.15 }}>
                          {c.name}
                        </span>
                        <span className="text-sm" style={{ color: "var(--text-secondary)" }}>
                          {c.issuer}
                        </span>
                      </span>
                      <span className="meta-label shrink-0">{c.year}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </FadeInSection>
          </section>

          {/* The dream, illustrated */}
          <FadeInSection>
            <figure className="pb-24">
              <div className="print-frame">
                <Image
                  src="/images/scenes/farm.webp"
                  alt="Storybook illustration of a farm on another planet at night: a domed farmhouse glowing warm, vegetable beds lit by lanterns, a greenhouse dome, a wind turbine and solar panels, with Carlos the cat resting on a rock under a ringed planet"
                  width={1672}
                  height={941}
                  sizes="(min-width: 1024px) 976px, 100vw"
                  className="w-full h-auto block"
                />
              </div>
              <figcaption className="flex flex-wrap justify-between gap-x-4 gap-y-2 mt-5">
                <span className="font-display text-lg">One day, the keyboard for a watering can.</span>
                <span className="meta-label text-right">Plate I — The homestead</span>
              </figcaption>
            </figure>
          </FadeInSection>

          {/* Skills Section */}
          <section id="skills" className="py-24 border-t" style={{ borderColor: "var(--border-color)" }}>
            <SectionHeading index="03" title="Skills & Tools" track="Tools in the shed" />
            <SkillOrbit />
          </section>

          {/* Works Section */}
          <section id="works" className="py-24 border-t" style={{ borderColor: "var(--border-color)" }}>
            <SectionHeading index="04" title="Selected Works" track="Case studies" />
            <WorkGrid />
          </section>

          {/* Guestbook Section */}
          <section id="guestbook" className="py-24 border-t" style={{ borderColor: "var(--border-color)" }}>
            <SectionHeading index="05" title="Plant a flower" track="The visitors' field" />
            <Guestbook />
            <CarlosNote pose="gardener" className="mt-10">
              I water every flower planted here. Leave one and I&apos;ll look after it.
            </CarlosNote>
          </section>

          {/* Contact Section */}
          <section id="contact" className="py-24 border-t" style={{ borderColor: "var(--border-color)" }}>
            <SectionHeading index="06" title="Contact" track="Come say hello" />
            <FadeInSection delay={0.1}>
              <div className="ticket grid md:grid-cols-12">
                <div className="md:col-span-7 p-7 md:p-10">
                  <div className="flex items-center justify-between gap-4 mb-8">
                    <span className="session-tag">Open gate</span>
                    <span className="meta-label">Open invitation</span>
                  </div>
                  <p className="font-display text-2xl md:text-3xl mb-6" style={{ lineHeight: 1.15 }}>
                    Let&apos;s grow something together.
                  </p>
                  <p className="text-base leading-relaxed mb-8" style={{ color: "var(--text-secondary)" }}>
                    I&apos;m always interested in discussing new opportunities, collaborations, or just having a
                    conversation about technology and software development.
                  </p>
                  <a href="mailto:regeecasana57@gmail.com" className="btn-ink">
                    Say hello <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                  <Link href="/resume" className="btn-ghost ml-3 mt-3 sm:mt-0">
                    <FileText className="w-4 h-4" /> Résumé
                  </Link>
                </div>
                <div className="ticket-stub md:col-span-5 p-7 md:p-10 space-y-5">
                  {[
                    { label: "Email", href: "mailto:regeecasana57@gmail.com", text: "regeecasana57@gmail.com" },
                    { label: "LinkedIn", href: "https://linkedin.com/in/rekasa", text: "linkedin.com/in/rekasa" },
                    { label: "GitHub", href: "https://github.com/rekasa7000", text: "github.com/rekasa7000" },
                    { label: "Twitter", href: "https://x.com/regeewashere", text: "@regeewashere" },
                  ].map((c) => (
                    <div key={c.label} className="flex flex-col gap-1 text-sm">
                      <span className="meta-label">{c.label}</span>
                      <a
                        href={c.href}
                        target={c.href.startsWith("http") ? "_blank" : undefined}
                        rel="noopener noreferrer"
                        className="contact-link self-start break-all"
                      >
                        {c.text}
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            </FadeInSection>
          </section>
        </div>
      </main>

      <div className="horizon-strip" aria-hidden="true" />

      {/* Footer */}
      <footer className="border-t" style={{ borderColor: "var(--border-color)" }}>
        <div className="max-w-5xl mx-auto px-6 py-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link href="/farm" aria-label="Follow Carlos to his farm" title="Follow Carlos to his farm" className="carlos-door">
              <Carlos pose="sitting" size={44} />
            </Link>
            <div className="meta-label">
              © {new Date().getFullYear()} Regee Casaña · Grown with care
              <span className="block mt-1" style={{ color: "var(--accent)" }}>
                Guarded by Carlos
              </span>
            </div>
          </div>
          <div className="flex items-center gap-5">
            <span className="meta-label">Playground</span>
            {["piano", "matrix", "snake", "farm"].map((slug) => (
              <Link
                key={slug}
                href={`/artifacts/${slug}`}
                className="link-underline meta-label"
                style={{ color: "var(--text-secondary)" }}
              >
                {slug}
              </Link>
            ))}
            <Link href="/grove" className="link-underline meta-label" style={{ color: "var(--text-secondary)" }}>
              grove
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
