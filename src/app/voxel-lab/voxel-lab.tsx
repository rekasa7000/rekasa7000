"use client";

import { useEffect, useState } from "react";
import { ThreeStage, type Builder } from "@/components/three/stage";
import { guestStore } from "@/lib/guest-store";
import { GUEST_COLORS, GUEST_KINDS } from "@/lib/guestbook";
import type { CarlosPose } from "@/components/voxel/vox";

/*
 * Preview: /voxel-lab?view=oneix (or garden, carlos-desk, …), add &seed=40 to fill the garden
 * with sample flowers. Render: press the button to write every still to public/images/voxel.
 */

const POSES: CarlosPose[] = ["sitting", "gardener", "oops", "astronaut", "desk"];

type Job = { name: string; build: Builder; w: number; h: number; trim: boolean };

async function jobs(): Promise<Job[]> {
  const { SCENES, carlosBuilder } = await import("@/components/voxel/scenes");
  const { buildGarden } = await import("@/components/voxel/garden");
  return [
    ...Object.entries(SCENES).map(([name, build]) => ({ name, build, w: 1000, h: 1080, trim: false })),
    { name: "garden", build: buildGarden, w: 1000, h: 1080, trim: false },
    ...POSES.map((p) => ({ name: `carlos-${p}`, build: carlosBuilder(p), w: 1000, h: 1000, trim: true })),
  ];
}

/** crop to what was drawn, keeping a small margin */
function trim(src: HTMLCanvasElement, pad: number) {
  const g = src.getContext("2d")!;
  const { data, width, height } = g.getImageData(0, 0, src.width, src.height);
  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] > 6) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1 + pad * 2;
  out.height = y1 - y0 + 1 + pad * 2;
  out.getContext("2d")!.drawImage(src, x0, y0, x1 - x0 + 1, y1 - y0 + 1, pad, pad, x1 - x0 + 1, y1 - y0 + 1);
  return out;
}

async function render(THREE: typeof import("three"), j: Job) {
  const { fitFov } = await import("@/components/voxel/vox");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(2);
  renderer.setSize(j.w, j.h, false);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, j.w / j.h, 0.1, 400);
  const api = j.build({ THREE, scene, camera, renderer, reduce: true });
  if (api.hfov) fitFov(camera, api.hfov);
  api.update(12, 0);
  renderer.render(scene, camera);
  // down-sample the double-size frame for clean edges
  let out = document.createElement("canvas");
  out.width = j.w;
  out.height = j.h;
  const g = out.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(renderer.domElement, 0, 0, j.w, j.h);
  if (j.trim) out = trim(out, 6);
  api.dispose?.();
  renderer.dispose();
  renderer.forceContextLoss();
  return out;
}

export function VoxelLab() {
  const [view, setView] = useState<{ name: string; build: Builder } | null>(null);
  const [log, setLog] = useState<string[]>([]);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const name = q.get("view");
    const seed = Number(q.get("seed") ?? 0);
    for (let i = 0; i < seed; i++)
      guestStore.plant({
        id: `sample-${i}`,
        name: ["Ana", "Miguel", "Jo", "Priya", "Sam", "Lea", "Tomás", "Kai"][i % 8],
        kind: GUEST_KINDS[i % GUEST_KINDS.length],
        color: GUEST_COLORS[(i * 3) % GUEST_COLORS.length],
        at: Date.now(),
      });
    if (name)
      jobs().then((all) => {
        const j = all.find((x) => x.name === name);
        if (j) setView({ name: j.name, build: j.build });
      });
  }, []);

  const renderAll = async () => {
    const THREE = await import("three");
    for (const j of await jobs()) {
      const canvas = await render(THREE, j);
      const data = canvas.toDataURL("image/webp", 0.9);
      const res = await fetch("/api/voxel-still", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: j.name, data }),
      });
      const info = (await res.json()) as { bytes?: number; error?: string };
      setLog((l) => [...l, `${j.name}: ${canvas.width}×${canvas.height} ${info.bytes ?? info.error}`]);
    }
    setLog((l) => [...l, "done"]);
  };

  return (
    <main style={{ padding: 24, display: "grid", gap: 16, background: "#f7efe1", minHeight: "100vh", color: "#013230" }}>
      <button type="button" onClick={renderAll} id="render-all" style={{ justifySelf: "start", padding: "8px 14px", border: "1.5px solid" }}>
        Render all stills
      </button>
      <pre id="lab-log">{log.join("\n")}</pre>
      {view && (
        <div id="lab-view" style={{ position: "relative", width: 700, height: 756, border: "1.5px solid" }}>
          <ThreeStage build={view.build} label={view.name} className="voxel-stage" draggable />
        </div>
      )}
    </main>
  );
}
