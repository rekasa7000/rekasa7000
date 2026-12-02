import type { SceneKey } from "@/components/voxel/scenes";

/**
 * The front for each case study: a voxel diorama built in code (src/components/voxel), and the
 * still rendered from it (public/images/voxel, made at /voxel-lab in development).
 */
export const FRONTS: Record<string, { scene: SceneKey; src: string; alt: string }> = {
  oneix: {
    scene: "oneix",
    src: "/images/voxel/oneix.webp",
    alt: "Voxel diorama: a glass greenhouse where a robot hands a glowing orange flower to a gardener, while Carlos the cat watches from the path",
  },
  kloudtrack: {
    scene: "kloudtrack",
    src: "/images/voxel/kloudtrack.webp",
    alt: "Voxel diorama: rain falls from a small cloud onto rows of crops while a weather station reads it and sends a signal, and Carlos the cat keeps dry under a leaf",
  },
  "water-footprint": {
    scene: "water",
    src: "/images/voxel/water.webp",
    alt: "Voxel diorama: rice terraces above a river, striped gauges on the bank, and droplets lifted from the river into a measuring jar, with Carlos the cat at the water's edge",
  },
  "akosi-music": {
    scene: "music",
    src: "/images/voxel/music.webp",
    alt: "Voxel diorama: a flower field at dusk where some of the flowers are speakers, rings of sound spreading toward a small lit stage, and Carlos the cat in headphones",
  },
  revearth: {
    scene: "revearth",
    src: "/images/voxel/revearth.webp",
    alt: "Voxel diorama: a workshop on a hill whose chimney smoke turns into green leaves over young trees, a gauge reading green, and Carlos the cat asleep on the roof",
  },
  "zendesk-translation": {
    scene: "zendesk",
    src: "/images/voxel/zendesk.webp",
    alt: "Voxel diorama: speech bubbles in many colours float through a stone arch and reach a help-desk agent all in one colour, with Carlos the cat sitting on the counter",
  },
};

export const EMAIL = "regeecasana57@gmail.com";

export const LINKS = {
  linkedin: "https://linkedin.com/in/rekasa",
  github: "https://github.com/rekasa7000",
  x: "https://x.com/regeewashere",
};
