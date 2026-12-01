import { SPELL_BY_GESTURE, type SpellId } from "./spells";

/**
 * Hand-sign casting from the webcam. MediaPipe's gesture recognizer runs on this device;
 * only the model and its runtime are downloaded. Hold a sign briefly to cast; keep holding to cast again.
 */

const VERSION = "1.2.3";
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`;
const MODEL =
  "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";

const HOLD = 0.32; // seconds a sign must be held before it casts
const REPEAT = 1.25; // seconds of continued holding before it casts again
const MIN_SCORE = 0.55;

type HandState = "loading" | "watching" | "off" | "denied" | "error";

export interface GestureReading {
  gesture: string | null;
  spell: SpellId | null;
  progress: number;
}

export function createHands(
  video: HTMLVideoElement,
  overlay: HTMLCanvasElement,
  cb: {
    onSpell: (id: SpellId) => void;
    onReading: (r: GestureReading) => void;
    onState: (s: HandState, msg?: string) => void;
  },
) {
  let stream: MediaStream | null = null;
  let raf = 0;
  let stopped = false;
  let recognizer: import("@mediapipe/tasks-vision").GestureRecognizer | null = null;
  let connections: { start: number; end: number }[] = [];
  let lastVideoTime = -1;
  let lastTick = 0;
  let held: string | null = null;
  let heldFor = 0;
  let nextFire = HOLD;

  const ctx = overlay.getContext("2d");

  const draw = (hands: { x: number; y: number }[][]) => {
    if (!ctx) return;
    const w = (overlay.width = video.videoWidth || 640);
    const h = (overlay.height = video.videoHeight || 480);
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = Math.max(2, w / 180);
    ctx.lineCap = "round";
    for (const lm of hands) {
      ctx.strokeStyle = "rgba(243, 235, 221, 0.9)";
      ctx.beginPath();
      for (const c of connections) {
        const a = lm[c.start];
        const b = lm[c.end];
        if (!a || !b) continue;
        ctx.moveTo(a.x * w, a.y * h);
        ctx.lineTo(b.x * w, b.y * h);
      }
      ctx.stroke();
      ctx.fillStyle = "#ff6a1f";
      for (const p of lm) {
        ctx.beginPath();
        ctx.arc(p.x * w, p.y * h, Math.max(2.5, w / 150), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  const loop = () => {
    if (stopped) return;
    raf = requestAnimationFrame(loop);
    if (!recognizer || video.readyState < 2) return;
    const now = performance.now();
    if (video.currentTime === lastVideoTime || now - lastTick < 45) return;
    const dt = lastTick ? Math.min(0.2, (now - lastTick) / 1000) : 0;
    lastTick = now;
    lastVideoTime = video.currentTime;

    let result;
    try {
      result = recognizer.recognizeForVideo(video, now);
    } catch {
      return;
    }
    draw(result.landmarks);

    // the strongest recognised sign across both hands
    let best: string | null = null;
    let bestScore = MIN_SCORE;
    for (const list of result.gestures) {
      const g = list[0];
      if (g && g.categoryName !== "None" && g.score > bestScore && SPELL_BY_GESTURE[g.categoryName]) {
        best = g.categoryName;
        bestScore = g.score;
      }
    }

    if (best !== held) {
      held = best;
      heldFor = 0;
      nextFire = HOLD;
    } else if (best) {
      heldFor += dt;
    }
    const spell = best ? (SPELL_BY_GESTURE[best] ?? null) : null;
    if (spell && heldFor >= nextFire) {
      cb.onSpell(spell);
      nextFire = heldFor + REPEAT;
    }
    const progress = !spell ? 0 : heldFor < HOLD ? heldFor / HOLD : 1;
    cb.onReading({ gesture: best, spell, progress });
  };

  /** stop the camera and the recognizer without reporting a state change */
  const release = () => {
    stopped = true;
    cancelAnimationFrame(raf);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
    recognizer?.close();
    recognizer = null;
    ctx?.clearRect(0, 0, overlay.width, overlay.height);
  };

  return {
    async start() {
      stopped = false;
      cb.onState("loading", "Opening the camera…");
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
          audio: false,
        });
      } catch (e) {
        const name = (e as { name?: string }).name;
        cb.onState(
          name === "NotAllowedError" ? "denied" : "error",
          name === "NotAllowedError"
            ? "Camera access was blocked. Allow it in the address bar, then try again."
            : "No camera was found.",
        );
        return;
      }
      if (stopped) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      video.srcObject = stream;
      video.muted = true;
      video.playsInline = true;
      await video.play().catch(() => {});

      cb.onState("loading", "Loading the hand reader…");
      try {
        const { FilesetResolver, GestureRecognizer } = await import("@mediapipe/tasks-vision");
        const files = await FilesetResolver.forVisionTasks(WASM);
        const make = (delegate: "GPU" | "CPU") =>
          GestureRecognizer.createFromOptions(files, {
            baseOptions: { modelAssetPath: MODEL, delegate },
            runningMode: "VIDEO",
            numHands: 2,
          });
        recognizer = await make("GPU").catch(() => make("CPU"));
        connections = GestureRecognizer.HAND_CONNECTIONS;
      } catch {
        // the camera is already open: turn it off before giving up, or its light stays on
        release();
        cb.onState("error", "The hand reader could not load. Check your connection.");
        return;
      }
      if (stopped) {
        recognizer?.close();
        recognizer = null;
        return;
      }
      cb.onState("watching");
      loop();
    },
    stop() {
      release();
      cb.onState("off");
    },
  };
}
