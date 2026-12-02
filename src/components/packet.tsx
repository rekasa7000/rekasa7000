import Image from "next/image";
import Link from "next/link";
import { Carlos } from "@/components/carlos";
import type { SceneKey } from "@/components/voxel/scenes";
import { VoxelWindow } from "@/components/voxel/voxel-window";

/*
 * The shared pieces of the seed-packet system (DESIGN.md, DESIGN-PHILOSOPHY.md).
 * Fronts: PacketFront. Backs: Label + Field, SectionHead. Every page ends with SiteFoot.
 * These render on the server or the client; none of them hold state.
 */

/**
 * A printed seed packet: a band with the variety, a plate, and facts along the foot. Given a
 * scene, the plate is a voxel diorama: its still first, the live model over it on wide screens.
 */
export function PacketFront({
  scene,
  src,
  alt,
  band,
  footer,
  tilt = 0,
  pan = false,
  priority = false,
  sizes,
  className = "",
}: {
  scene?: SceneKey;
  src: string;
  alt: string;
  band: string;
  /** facts printed along the bottom of the packet, one per line */
  footer?: string[];
  tilt?: number;
  pan?: boolean;
  priority?: boolean;
  sizes: string;
  className?: string;
}) {
  return (
    <figure className={`packet ${className}`} style={{ ["--tilt" as string]: `${tilt}deg` }}>
      <figcaption className="packet-band">
        <span className="packet-variety">{band}</span>
      </figcaption>
      <div className="packet-window">
        {scene ? (
          <VoxelWindow scene={scene} poster={src} alt={alt} sizes={sizes} priority={priority} />
        ) : (
          <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className={pan ? "packet-pan" : undefined} />
        )}
      </div>
      {footer && (
        <div className="packet-foot">
          {footer.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </div>
      )}
    </figure>
  );
}

/** One row of a herbarium label: a typewritten field name and its value. */
export function Field({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="field">
      <dt className="field-term">{term}</dt>
      <dd className="field-value">{children}</dd>
    </div>
  );
}

/** A section heading with an optional plain deck beside it. No eyebrow, no number. */
export function SectionHead({
  id,
  title,
  deck,
  as: Tag = "h2",
}: {
  id: string;
  title: string;
  deck?: string;
  as?: "h1" | "h2";
}) {
  return (
    <div className="hp-head">
      <Tag id={id} className="hp-title">
        {title}
      </Tag>
      {deck && <p className="hp-deck">{deck}</p>}
    </div>
  );
}

/** The footer every page shares: Carlos as the door to his farm. */
export function SiteFoot() {
  return (
    <footer className="hp-foot">
      <div className="hp-wrap hp-foot-inner">
        <Link href="/farm" className="carlos-door" aria-label="Follow Carlos to his farm" title="Follow Carlos to his farm">
          <Carlos pose="sitting" size={44} />
        </Link>
        <p className="hp-foot-text">
          © {new Date().getFullYear()} Regee Casaña · Grown with care in Bataan, Philippines ·{" "}
          <Link href="/about-portfolio" className="ink-link">
            How this site is made
          </Link>
        </p>
      </div>
    </footer>
  );
}
