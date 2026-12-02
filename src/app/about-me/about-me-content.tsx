import Link from "next/link";
import { ArrowUpRight, FileText, Mail } from "lucide-react";
import { CarlosNote } from "@/components/carlos";
import { Header } from "@/components/header";
import { Field, PacketFront, SectionHead, SiteFoot } from "@/components/packet";
import { WORK_ENTRIES } from "@/lib/career-data";
import { EMAIL, LINKS } from "@/lib/fronts";

/*
 * About me, in the seed-packet system (DESIGN-PHILOSOPHY.md): the greenhouse diorama is the
 * front; who I am, how I work and where I'm headed are backs, set as plain ledgers.
 */

const current = WORK_ENTRIES.find((e) => e.id === "concentrix");

const STAGES = [
  { title: "Curiosity", text: "It started with wanting to know how things work." },
  { title: "Training", text: "Computer Science at BPSU, graduating Cum Laude." },
  { title: "Craft", text: "Understand the problem, design it well, deliver real value." },
];

const PRINCIPLES = [
  { on: "Simplicity", off: "over complexity" },
  { on: "Users first", off: "over features first" },
  { on: "Always learning", off: "over standing still" },
  { on: "Together", off: "over solo" },
  { on: "Quality", off: "over quantity" },
];

const FOCUS = [
  { title: "Real-time data", note: "Processing and visualization" },
  { title: "IoT systems", note: "Architecture and integration" },
  { title: "Team leadership", note: "Leading and mentoring" },
  { title: "AI / ML", note: "Practical applications" },
  { title: "Modern web", note: "Frameworks and tooling" },
];

const BEYOND = [
  { title: "Open source", text: "Contributing back." },
  { title: "Community", text: "Sharing what I learn." },
  { title: "Balance", text: "Time to reflect and grow." },
];

const DESTINATIONS = [
  { title: "Software architect", text: "Bridge technical excellence and business value." },
  { title: "Mentor", text: "Help the next generation of developers." },
  { title: "Founder", text: "A company that solves real-world problems." },
];

function Prose({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="prose-row">
      <h3 className="prose-title">{title}</h3>
      <div className="prose-body">{children}</div>
    </div>
  );
}

export function AboutMeContent() {
  return (
    <div className="hp">
      <Header activePage="about-me" />

      <main id="main">
        <section className="hp-wrap hp-hero" aria-labelledby="about-title">
          <div className="hp-hero-copy">
            <h1 id="about-title" className="hp-name">
              About me
            </h1>
            <p className="hp-lead">
              The person behind the code: where I started, what I believe, and where I&apos;m headed.
            </p>
            <dl className="label hp-now" aria-label="In short">
              <Field term="Name">Regee Casaña</Field>
              {current && <Field term="Role">{current.title}</Field>}
              <Field term="Studied">BS Computer Science, Cum Laude · Bataan Peninsula State University</Field>
              <Field term="Based">Bataan, Philippines</Field>
            </dl>
            <CarlosNote pose="desk">
              I&apos;m the cat. I supervise every commit from the desk and take credit for most of them.
            </CarlosNote>
          </div>
          <PacketFront
            className="hp-hero-packet"
            scene="greenhouse"
            src="/images/voxel/greenhouse.webp"
            alt="Voxel diorama: a desk with an old computer tracing a chart under a glass lean-to, sunflowers and tulips in clay pots, Carlos the cat asleep on a stool, and a ringed planet in the night sky"
            band="The greenhouse office"
            footer={["Plate II · Where the work gets done"]}
            tilt={-2}
            priority
            sizes="(min-width: 1024px) 420px, 90vw"
          />
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="origin">
          <SectionHead id="origin" title="Where it started" />
          <ol className="ledger">
            {STAGES.map((s) => (
              <li key={s.title} className="ledger-row ledger-two">
                <span className="ledger-what">
                  <span className="ledger-role">{s.title}</span>
                </span>
                <span className="ledger-desc">{s.text}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="principles">
          <SectionHead id="principles" title="How I work" deck="Five things I choose, every time there is a choice." />
          <ul className="ledger ledger-pairs">
            {PRINCIPLES.map((p) => (
              <li key={p.on} className="ledger-row">
                <span className="ledger-role ledger-big">{p.on}</span>
                <span className="ledger-desc">{p.off}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="growing">
          <SectionHead id="growing" title="Now growing" />
          <dl className="skills">
            {FOCUS.map((f) => (
              <div key={f.title} className="skills-row">
                <dt className="field-term">{f.title}</dt>
                <dd>{f.note}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="beyond">
          <SectionHead id="beyond" title="Beyond code" />
          <div className="beyond">
            <ul className="ledger ledger-tight">
              {BEYOND.map((b) => (
                <li key={b.title} className="ledger-row">
                  <span className="ledger-what">
                    <span className="ledger-role">{b.title}</span>
                  </span>
                  <span className="ledger-desc">{b.text}</span>
                </li>
              ))}
            </ul>
            <figure className="dream">
              <blockquote className="dream-line">One day I&apos;ll trade my keyboard for a watering can.</blockquote>
              <figcaption className="dream-note">
                A small farm, a rocking chair, a cat, a dog, the smell of flowers, and a horizon that asks nothing of me.
              </figcaption>
              <Link href="/artifacts/farm" className="door">
                Play Carlos&apos;s space farm <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </figure>
          </div>
        </section>

        <section className="hp-wrap hp-section" aria-labelledby="next">
          <SectionHead id="next" title="Next destinations" />
          <ol className="ledger">
            {DESTINATIONS.map((d) => (
              <li key={d.title} className="ledger-row ledger-two">
                <span className="ledger-what">
                  <span className="ledger-role">{d.title}</span>
                </span>
                <span className="ledger-desc">{d.text}</span>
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
              <Prose title="Background">
                <p>
                  I&apos;m a software engineer with a passion for building scalable applications and solving complex
                  problems. My journey in technology began during my college years at Bataan Peninsula State
                  University, where I graduated Cum Laude with latin honor, specializing in software engineering,
                  algorithms, and system design.
                </p>
                <p>
                  What started as curiosity about how things work evolved into a deep appreciation for the craft of
                  software development. I believe that great software is not just about writing code—it&apos;s about
                  understanding problems, designing elegant solutions, and creating value for users.
                </p>
              </Prose>

              <Prose title="Philosophy">
                <p>
                  I believe in writing clean, maintainable code and focusing on user experience. My approach combines
                  technical excellence with practical problem-solving, always considering the real-world impact of the
                  software I build.
                </p>
                <p>Core principles I follow:</p>
                <ul>
                  <li>Simplicity over complexity</li>
                  <li>User-centric design and development</li>
                  <li>Continuous learning and improvement</li>
                  <li>Collaborative problem-solving</li>
                  <li>Quality over quantity</li>
                </ul>
              </Prose>

              <Prose title="Current focus">
                <p>
                  Currently, I&apos;m a technical lead at Concentrix, leading a team of eight engineers who build
                  enterprise Zendesk integrations, while staying hands-on. At Kloudtech I owned KloudTrack, a real-time
                  IoT weather platform, end to end. Leading has taught me the importance of balancing technical
                  innovation with practical constraints.
                </p>
                <p>I&apos;m particularly interested in:</p>
                <ul>
                  <li>Real-time data processing and visualization</li>
                  <li>IoT system architecture and integration</li>
                  <li>Team leadership and mentoring</li>
                  <li>AI/ML applications in practical software solutions</li>
                  <li>Modern web technologies and frameworks</li>
                </ul>
              </Prose>

              <Prose title="Beyond code">
                <p>
                  When I&apos;m not coding, I enjoy exploring new technologies, contributing to open-source projects,
                  and sharing knowledge with the developer community. I&apos;m particularly fascinated by AI/ML
                  applications and their potential to solve everyday problems.
                </p>
                <p>
                  I also believe in the importance of work-life balance and continuous personal growth. Whether
                  it&apos;s learning a new programming language, reading about design principles, or simply taking time
                  to reflect on past projects, I&apos;m always looking for ways to improve both professionally and
                  personally.
                </p>
              </Prose>

              <Prose title="Future vision">
                <p>
                  Looking ahead, I aspire to become a software architect who can bridge the gap between technical
                  excellence and business value. I want to build systems that not only solve complex problems but also
                  make a positive impact on people&apos;s lives.
                </p>
                <p>
                  My long-term goals include mentoring the next generation of developers, contributing to meaningful
                  open-source projects, and perhaps starting my own technology company focused on solving real-world
                  problems through innovative software solutions.
                </p>
              </Prose>
            </div>
          </details>
        </section>

        <section className="hp-wrap hp-section hp-close" aria-labelledby="say-hello">
          <SectionHead id="say-hello" title="Say hello" deck="Hiring, or need a system designed and built? Write to me; I read everything." />
          <div className="doors">
            <a href={`mailto:${EMAIL}`} className="door door-primary">
              <Mail className="w-4 h-4" aria-hidden="true" /> Email me
            </a>
            <Link href="/resume" className="door">
              <FileText className="w-4 h-4" aria-hidden="true" /> Résumé
            </Link>
            <a href={LINKS.linkedin} target="_blank" rel="noopener noreferrer" className="door">
              LinkedIn <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </section>
      </main>

      <SiteFoot />
    </div>
  );
}
