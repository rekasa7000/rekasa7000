"use client";

import Image from "next/image";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ThreeStage, type Builder } from "@/components/three/stage";
import type { SceneKey } from "./scenes";

/*
 * A packet window holding a voxel diorama. The still (a frame rendered from the same model)
 * is always there; on wide screens with data to spare the live model loads over it, sways a
 * little and turns when dragged. Phones and save-data visitors keep the still.
 */

const QUERY = "(min-width: 768px)";
const saveData = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
const subscribe = (cb: () => void) => {
  const m = window.matchMedia(QUERY);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const roomy = () => window.matchMedia(QUERY).matches && !saveData();

/** load a builder lazily, so the models never weigh on the first paint */
export function useBuilder(load: (() => Promise<Builder>) | null) {
  const [build, setBuild] = useState<Builder | null>(null);
  useEffect(() => {
    if (!load) return;
    let alive = true;
    load().then((b) => alive && setBuild(() => b));
    return () => {
      alive = false;
    };
  }, [load]);
  return build;
}

const loaders = new Map<SceneKey, () => Promise<Builder>>();
const loaderFor = (scene: SceneKey) => {
  let l = loaders.get(scene);
  if (!l) {
    l = () => import("./scenes").then((m) => m.SCENES[scene]);
    loaders.set(scene, l);
  }
  return l;
};

export function VoxelWindow({
  scene,
  poster,
  alt,
  sizes,
  priority = false,
}: {
  scene: SceneKey;
  poster: string;
  alt: string;
  sizes: string;
  priority?: boolean;
}) {
  const live = useSyncExternalStore(subscribe, roomy, () => false);
  const build = useBuilder(live ? loaderFor(scene) : null);
  return (
    <>
      <Image src={poster} alt={alt} fill sizes={sizes} priority={priority} />
      {live && build && (
        <div className="voxel-live" aria-hidden="true">
          <ThreeStage build={build} label="" className="voxel-stage" draggable />
        </div>
      )}
    </>
  );
}
