import Image from "next/image";

/**
 * Carlos, the site mascot: a white cat with a grey cap and black sunglasses, built in voxels
 * (src/components/voxel/vox.ts) and rendered to these portraits at /voxel-lab.
 */
const POSES = {
  sitting: { w: 476, h: 770, alt: "Carlos the cat, in voxels, sitting in black sunglasses" },
  gardener: { w: 614, h: 828, alt: "Carlos the cat, in voxels, in a straw hat watering an orange flower" },
  oops: { w: 600, h: 823, alt: "Carlos the cat, in voxels, beside a flower pot he knocked over" },
  astronaut: { w: 496, h: 826, alt: "Carlos the cat, in voxels, in a space helmet holding a flower" },
  desk: { w: 684, h: 865, alt: "Carlos the cat, in voxels, at a desk with a laptop" },
} as const;

export type CarlosPose = keyof typeof POSES;

export function Carlos({
  pose,
  size = 120,
  className = "",
  float = false,
}: {
  pose: CarlosPose;
  size?: number;
  className?: string;
  float?: boolean;
}) {
  const p = POSES[pose];
  return (
    <Image
      src={`/images/voxel/carlos-${pose}.webp`}
      alt={p.alt}
      width={p.w}
      height={p.h}
      sizes={`${size}px`}
      className={`carlos ${float ? "carlos-float" : ""} ${className}`}
      style={{ width: size, height: "auto" }}
    />
  );
}

/** Carlos with a speech bubble. */
export function CarlosNote({
  pose,
  children,
  size = 112,
  className = "",
}: {
  pose: CarlosPose;
  children: React.ReactNode;
  size?: number;
  className?: string;
}) {
  return (
    <div className={`carlos-note ${className}`}>
      <Carlos pose={pose} size={size} />
      <p className="carlos-bubble">
        <span className="meta-label carlos-name">Carlos says</span>
        {children}
      </p>
    </div>
  );
}
