import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VoxelLab } from "./voxel-lab";

export const metadata: Metadata = { title: "Voxel lab", robots: { index: false, follow: false } };

/** Development only: preview the voxel models and render their stills. */
export default function Page() {
  if (process.env.NODE_ENV === "production") notFound();
  return <VoxelLab />;
}
