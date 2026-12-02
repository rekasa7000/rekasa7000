"use client";

import Image from "next/image";
import { useGuestFlowers } from "@/lib/guest-store";
import { ThreeStage, type Builder } from "@/components/three/stage";
import { useBuilder } from "./voxel-window";

const loadGarden = (): Promise<Builder> => import("./garden").then((m) => m.buildGarden);

/**
 * The home page's front: the visitors' garden, live on every screen because the flowers are
 * real. The still underneath is the empty beds, shown until the model is ready.
 */
export function VisitorGarden({ className = "", tilt = 0 }: { className?: string; tilt?: number }) {
  const { flowers, loaded } = useGuestFlowers();
  const build = useBuilder(loadGarden);
  const n = flowers.length;
  const count = !loaded ? "Counting the flowers" : n === 0 ? "Nothing planted yet" : `${n} ${n === 1 ? "flower" : "flowers"} planted by visitors`;

  return (
    <figure id="garden" className={`packet ${className}`} style={{ ["--tilt" as string]: `${tilt}deg` }}>
      <figcaption className="packet-band">
        <span className="packet-variety">The visitors&apos; garden</span>
      </figcaption>
      <div className="packet-window garden-window">
        <Image
          src="/images/voxel/garden.webp"
          alt={`A voxel garden of four raised beds${n ? ` holding ${n} flowers planted by visitors` : ""}, with Carlos the cat walking the paths between them`}
          fill
          priority
          sizes="(min-width: 1024px) 420px, 90vw"
        />
        {build && (
          <div className="voxel-live" aria-hidden="true">
            <ThreeStage build={build} label="" className="voxel-stage" draggable />
          </div>
        )}
      </div>
      <div className="packet-foot">
        <span>{count}</span>
        <a href="#guestbook" className="packet-foot-link">
          Plant yours below
        </a>
      </div>
    </figure>
  );
}
