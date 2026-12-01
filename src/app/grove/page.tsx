import type { Metadata } from "next";
import { SpellGrove } from "@/components/grove/spell-grove";

export const metadata: Metadata = {
  title: "Spell Grove · Regee Casaña",
  description:
    "A first-person voxel clearing where you cast fireballs, meteors and lightning at a tree, by voice or by hand sign.",
};

export default function GrovePage() {
  return <SpellGrove />;
}
