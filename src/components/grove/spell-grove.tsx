"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  ArrowLeft,
  Camera,
  CameraOff,
  CircleHelp,
  Flame,
  Hand,
  Keyboard,
  Mic,
  MicOff,
  Moon,
  Orbit,
  Snowflake,
  Sprout,
  Sun,
  Volume2,
  VolumeX,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { createGrove, type GroveApi, type Hud } from "./engine";
import { createHands, type GestureReading } from "./hands";
import { SPELL, SPELLS, type SpellId } from "./spells";
import { createVoice, voiceSupported } from "./voice";

/** A meteor: a voxel rock with a fiery tail. Lucide has no meteor, so it is drawn here. */
function MeteorIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <rect x="12" y="12" width="8" height="8" rx="1.5" />
      <path d="M11 9 4 2M13 7 9 3M9 13 3 7" />
    </svg>
  );
}

const ICONS: Record<SpellId, LucideIcon | typeof MeteorIcon> = {
  fireball: Flame,
  meteor: MeteorIcon,
  lightning: Zap,
  frost: Snowflake,
  gust: Wind,
  void: Orbit,
  regrow: Sprout,
};

type Status = { on: boolean; busy: boolean; msg: string | null };
const OFF: Status = { on: false, busy: false, msg: null };

export function SpellGrove() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const camCanvasRef = useRef<HTMLCanvasElement>(null);
  const api = useRef<GroveApi | null>(null);
  const voice = useRef<ReturnType<typeof createVoice> | null>(null);
  const hands = useRef<ReturnType<typeof createHands> | null>(null);
  const source = useRef<string>("");
  const started = useRef(false);

  const { resolvedTheme, setTheme } = useTheme();
  const dusk = resolvedTheme === "dark";

  const [hud, setHud] = useState<Hud | null>(null);
  const [locked, setLocked] = useState(false);
  const [intro, setIntro] = useState(true);
  const [touch, setTouch] = useState(false);
  const [muted, setMuted] = useState(false);
  const [mic, setMic] = useState<Status>(OFF);
  const [cam, setCam] = useState<Status>(OFF);
  const [reading, setReading] = useState<GestureReading | null>(null);
  const [heard, setHeard] = useState<{ text: string; final: boolean } | null>(null);
  const [caption, setCaption] = useState<{ id: SpellId; how: string; n: number } | null>(null);
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null);
  const [flash, setFlash] = useState<{ color: string; strength: number; n: number } | null>(null);
  const [want, setWant] = useState<{ voice: boolean; hands: boolean }>({ voice: false, hands: false });
  const [canSpeak, setCanSpeak] = useState(true);
  const [entered, setEntered] = useState(false);

  /* ── engine ── */

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    setTouch(window.matchMedia("(pointer: coarse)").matches);
    setCanSpeak(voiceSupported());
    let n = 0;
    let game: GroveApi;
    try {
      game = createGrove(canvas, wrap, {
        onHud: setHud,
        onToast: (text) => setToast({ text, n: ++n }),
        onFlash: (color, strength) => setFlash({ color, strength, n: ++n }),
        onLock: setLocked,
        onKeyCast: (id) => {
          if (!started.current) return false;
          source.current = `Key ${SPELL[id].key}`;
          return true;
        },
        onCast: (id) => {
          setCaption({ id, how: source.current, n: ++n });
          source.current = "";
        },
      });
    } catch {
      setToast({ text: "This browser could not start WebGL, so the grove can't load here.", n: ++n });
      return;
    }
    api.current = game;
    return () => {
      game.destroy();
      api.current = null;
    };
  }, []);

  useEffect(() => {
    api.current?.setDusk(dusk);
  }, [dusk]);

  useEffect(() => {
    api.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3400);
    return () => clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!caption) return;
    const id = setTimeout(() => setCaption(null), 2600);
    return () => clearTimeout(id);
  }, [caption]);

  useEffect(() => {
    if (!heard?.final) return;
    const id = setTimeout(() => setHeard(null), 2400);
    return () => clearTimeout(id);
  }, [heard]);

  /* ── casting from voice and hands ── */

  const castFrom = useCallback((id: SpellId, how: string) => {
    if (!started.current) return;
    source.current = how;
    if (!api.current?.cast(id)) source.current = "";
  }, []);

  const startVoice = useCallback(() => {
    if (voice.current) return;
    setMic({ on: true, busy: true, msg: null });
    voice.current = createVoice({
      onSpell: (id, word) => castFrom(id, `Heard “${word}”`),
      onHeard: (text, final) => setHeard({ text, final }),
      onState: (s, msg) => {
        if (s === "listening") setMic({ on: true, busy: false, msg: null });
        else if (s === "error") setMic((m) => ({ ...m, busy: false, msg: msg ?? null }));
        else {
          setMic({ on: false, busy: false, msg: msg ?? null });
          if (s !== "off") voice.current = null;
        }
      },
    });
    voice.current.start();
  }, [castFrom]);

  const stopVoice = useCallback(() => {
    voice.current?.stop();
    voice.current = null;
    setMic(OFF);
    setHeard(null);
  }, []);

  const startHands = useCallback(() => {
    const video = videoRef.current;
    const overlay = camCanvasRef.current;
    if (hands.current || !video || !overlay) return;
    setCam({ on: true, busy: true, msg: "Opening the camera…" });
    hands.current = createHands(video, overlay, {
      onSpell: (id) => castFrom(id, `Sign: ${SPELL[id].sign}`),
      onReading: setReading,
      onState: (s, msg) => {
        if (s === "watching") setCam({ on: true, busy: false, msg: null });
        else if (s === "loading") setCam({ on: true, busy: true, msg: msg ?? null });
        else {
          setCam({ on: false, busy: false, msg: msg ?? null });
          hands.current = null;
          setReading(null);
        }
      },
    });
    void hands.current.start();
  }, [castFrom]);

  const stopHands = useCallback(() => {
    hands.current?.stop();
    hands.current = null;
    setCam(OFF);
    setReading(null);
  }, []);

  useEffect(
    () => () => {
      voice.current?.stop();
      hands.current?.stop();
    },
    [],
  );

  const enter = () => {
    started.current = true;
    setEntered(true);
    setIntro(false);
    api.current?.unlockAudio();
    if (want.voice && !mic.on) startVoice();
    if (want.hands && !cam.on) startHands();
    if (!touch) api.current?.lock();
  };

  const openHelp = () => {
    setWant({ voice: mic.on, hands: cam.on });
    setIntro(true);
    if (document.pointerLockElement) document.exitPointerLock();
  };

  const tapSpell = (id: SpellId) => {
    if (!started.current) return;
    castFrom(id, touch ? "Tapped" : "Clicked");
  };

  const integrity = hud ? Math.round(hud.integrity * 100) : 100;
  const capSpell = caption ? SPELL[caption.id] : null;
  const readingSpell = reading?.spell ? SPELL[reading.spell] : null;

  return (
    <div className="grove-root">
      <div ref={wrapRef} className="grove-stage">
        <canvas ref={canvasRef} className="grove-canvas" aria-label="First-person view of a voxel clearing with one large tree" />
      </div>

      {flash && (
        <div
          key={flash.n}
          className="grove-flash"
          style={{ background: flash.color, ["--peak" as string]: flash.strength }}
          aria-hidden="true"
        />
      )}
      {!intro && <div className="grove-crosshair" aria-hidden="true" />}

      {/* top bar */}
      <header className="grove-top">
        <Link href="/" className="grove-home" aria-label="Back to the home page">
          <ArrowLeft className="w-4 h-4" />
          <Image src="/logo.svg" alt="" width={22} height={22} unoptimized className="grove-logo" />
          <span className="grove-title">Spell Grove</span>
        </Link>

        <nav className="grove-book" aria-label="Spellbook">
          {SPELLS.map((s) => {
            const Icon = ICONS[s.id];
            const cd = hud?.cooldown[s.id] ?? 0;
            const firing = caption?.id === s.id;
            return (
              <button
                key={s.id}
                type="button"
                className="grove-slot"
                data-firing={firing || undefined}
                data-held={readingSpell?.id === s.id || undefined}
                style={{ ["--spell" as string]: s.color, ["--cd" as string]: cd }}
                onClick={() => tapSpell(s.id)}
                title={`${s.name}: say “${s.say}”, sign ${s.sign.toLowerCase()}, or press ${s.key}`}
                aria-label={`Cast ${s.name}`}
              >
                <Icon className="grove-slot-icon" />
                <span className="grove-slot-key">{s.key}</span>
                {cd > 0 && <span className="grove-slot-cd" aria-hidden="true" />}
              </button>
            );
          })}
        </nav>

        <div className="grove-tools">
          <button
            type="button"
            className="grove-tool"
            data-on={mic.on || undefined}
            data-busy={mic.busy || undefined}
            onClick={() => (mic.on ? stopVoice() : startVoice())}
            disabled={!canSpeak}
            title={canSpeak ? (mic.on ? "Stop listening" : "Cast by voice") : "Voice casting needs Chrome, Edge or Safari"}
            aria-pressed={mic.on}
          >
            {mic.on ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span className="grove-tool-label">Voice</span>
          </button>
          <button
            type="button"
            className="grove-tool"
            data-on={cam.on || undefined}
            data-busy={cam.busy || undefined}
            onClick={() => (cam.on ? stopHands() : startHands())}
            title={cam.on ? "Turn the camera off" : "Cast with hand signs"}
            aria-pressed={cam.on}
          >
            {cam.on ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
            <span className="grove-tool-label">Hands</span>
          </button>
          <button
            type="button"
            className="grove-tool grove-tool-icon"
            onClick={() => setMuted((m) => !m)}
            title={muted ? "Sound on" : "Sound off"}
            aria-label={muted ? "Sound on" : "Sound off"}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            className="grove-tool grove-tool-icon"
            onClick={() => setTheme(dusk ? "light" : "dark")}
            title={dusk ? "Switch to daylight" : "Switch to dusk"}
            aria-label={dusk ? "Switch to daylight" : "Switch to dusk"}
          >
            {dusk ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button type="button" className="grove-tool grove-tool-icon" onClick={openHelp} title="How to play" aria-label="How to play">
            <CircleHelp className="w-4 h-4" />
          </button>
        </div>
      </header>

      {toast && (
        <div key={toast.n} className="grove-toast" role="status">
          {toast.text}
        </div>
      )}
      {(mic.msg || (cam.msg && !cam.on)) && !intro && (
        <div className="grove-warn" role="alert">
          {mic.msg ?? cam.msg}
        </div>
      )}

      {/* caption: what was cast, or what the mic is hearing */}
      {!intro && (
        <div className="grove-caption" aria-live="polite">
          {capSpell ? (
            <div key={caption!.n} className="grove-caption-pill grove-caption-cast">
              <span className="grove-caption-lead">The spell is called the</span>
              <span className="grove-caption-name" style={{ color: capSpell.color }}>
                {capSpell.name}
              </span>
              {caption!.how && <span className="grove-caption-how">{caption!.how}</span>}
            </div>
          ) : mic.on && heard ? (
            <div className="grove-caption-pill grove-caption-heard" data-final={heard.final || undefined}>
              <Mic className="w-3.5 h-3.5" /> “{heard.text}”
            </div>
          ) : mic.on && !mic.busy ? (
            <div className="grove-caption-pill grove-caption-idle">
              <span className="grove-dot" /> Listening. Say a spell: fireball, meteor, lightning…
            </div>
          ) : null}
        </div>
      )}

      {/* webcam, picture in picture */}
      <div className="grove-cam" hidden={!cam.on}>
        <div className="grove-cam-frame">
          <video ref={videoRef} className="grove-cam-video" playsInline muted />
          <canvas ref={camCanvasRef} className="grove-cam-overlay" />
          {cam.busy && <div className="grove-cam-busy">{cam.msg}</div>}
        </div>
        <div className="grove-cam-read">
          {readingSpell ? (
            <>
              <span
                className="grove-ring"
                style={{ ["--p" as string]: reading?.progress ?? 0, ["--spell" as string]: readingSpell.color }}
                aria-hidden="true"
              />
              <span>
                {readingSpell.sign} <b style={{ color: readingSpell.color }}>{readingSpell.name}</b>
              </span>
            </>
          ) : (
            <span className="grove-cam-hint">{cam.busy ? "Getting ready…" : "Show a sign and hold it"}</span>
          )}
        </div>
      </div>

      {/* tree readout */}
      {hud && !intro && (
        <aside className="grove-tree" aria-label="Tree status">
          <div className="grove-tree-head">
            <span className="meta-label">Tree</span>
            <span className="grove-tree-pct">{integrity}%</span>
          </div>
          <div className="grove-meter" aria-hidden="true">
            <span style={{ width: `${integrity}%` }} />
          </div>
          <dl className="grove-stats">
            <div>
              <dt>Casts</dt>
              <dd>{hud.casts}</dd>
            </div>
            <div>
              <dt>Voxels</dt>
              <dd>{hud.cleared.toLocaleString()}</dd>
            </div>
            <div>
              <dt>Felled</dt>
              <dd>{hud.felled}</dd>
            </div>
          </dl>
          {(hud.burning > 0 || hud.frozen > 0) && (
            <div className="grove-tree-state">
              {hud.burning > 0 && (
                <span style={{ color: "#ff8a3d" }}>
                  <Flame className="w-3 h-3" /> {hud.burning} burning
                </span>
              )}
              {hud.frozen > 0 && (
                <span style={{ color: "#9fe3ff" }}>
                  <Snowflake className="w-3 h-3" /> {hud.frozen} frozen
                </span>
              )}
            </div>
          )}
        </aside>
      )}

      {!intro && !locked && !touch && (
        <button type="button" className="grove-resume" onClick={() => api.current?.lock()}>
          Click to look around
          <span>Esc lets go of the mouse</span>
        </button>
      )}

      {intro && (
        <div className="grove-intro">
          <div className="grove-card" role="dialog" aria-modal="true" aria-labelledby="grove-heading">
            <p className="meta-label">Playground · first person</p>
            <h1 id="grove-heading" className="grove-heading">
              Spell Grove
            </h1>
            <p className="grove-sub">A clearing for practising spells on one very patient tree.</p>

            <p className="meta-label grove-label">Cast by</p>
            <div className="grove-modes">
              <button
                type="button"
                className="grove-mode"
                aria-pressed={want.voice}
                onClick={() => setWant((w) => ({ ...w, voice: !w.voice }))}
                disabled={!canSpeak}
              >
                <Mic className="w-5 h-5" />
                <b>Voice</b>
                <span>{canSpeak ? "Say the spell's name" : "Needs Chrome, Edge or Safari"}</span>
              </button>
              <button
                type="button"
                className="grove-mode"
                aria-pressed={want.hands}
                onClick={() => setWant((w) => ({ ...w, hands: !w.hands }))}
              >
                <Hand className="w-5 h-5" />
                <b>Hand signs</b>
                <span>Show a sign to your webcam</span>
              </button>
              <div className="grove-mode grove-mode-static">
                <Keyboard className="w-5 h-5" />
                <b>Keys</b>
                <span>{touch ? "Tap a spell at the top" : "Number keys 1 to 7, always on"}</span>
              </div>
            </div>

            <table className="grove-table">
              <thead>
                <tr>
                  <th>Spell</th>
                  <th>Say</th>
                  <th>Sign</th>
                  <th>Key</th>
                </tr>
              </thead>
              <tbody>
                {SPELLS.map((s) => {
                  const Icon = ICONS[s.id];
                  return (
                    <tr key={s.id}>
                      <td>
                        <span className="grove-table-spell">
                          <Icon className="w-4 h-4" style={{ color: s.color }} />
                          <span>
                            <b>{s.name}</b>
                            <small>{s.blurb}</small>
                          </span>
                        </span>
                      </td>
                      <td>“{s.say}”</td>
                      <td>{s.sign}</td>
                      <td>
                        <kbd>{s.key}</kbd>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <p className="grove-controls">
              {touch
                ? "Left thumb walks, right thumb looks around. Spells land where you look."
                : "W A S D to walk, Shift to run, the mouse to look. Spells land where you look. Esc lets go of the mouse."}
            </p>

            <button type="button" className="btn-ink grove-go" onClick={enter}>
              {entered ? "Back to the grove" : "Enter the grove"}
            </button>

            <p className="grove-privacy">
              Hand signs are read on this device; only the model is downloaded. Voice uses your browser&apos;s
              speech service, which in Chrome sends the audio to Google to be transcribed.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
