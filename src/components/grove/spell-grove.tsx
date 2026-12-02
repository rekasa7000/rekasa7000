"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  Activity,
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  Atom,
  Box,
  Boxes,
  Camera,
  CameraOff,
  ChevronsUp,
  CircleDot,
  Bomb,
  CircleHelp,
  CloudRain,
  Diamond,
  Disc3,
  Droplet,
  Droplets,
  Expand,
  Fan,
  Flame,
  FlameKindling,
  Gem,
  Hand,
  Haze,
  Hexagon,
  Keyboard,
  Mic,
  MicOff,
  Moon,
  Mountain,
  Orbit,
  Pyramid,
  Radar,
  Slice,
  Snowflake,
  Sparkles,
  Split,
  Sun,
  Tornado,
  Triangle,
  Volume2,
  VolumeX,
  Waves,
  Waypoints,
  Wind,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { createGrove, type GroveApi, type Hud } from "./engine";
import { createHands, type GestureReading } from "./hands";
import {
  CHAR,
  CHARACTERS,
  evolvedSkill,
  evolvedSlotIn,
  FUSION_SECS,
  fusionName,
  reactionLine,
  SIGN,
  SKILL,
  SLOT_GESTURES,
  type CharId,
  type Command,
  type Gesture,
  type SkillId,
} from "./spells";
import { DownNote, PlayersPanel, TogetherPanel, useTogether } from "./together";
import { createVoice, voiceSupported } from "./voice";

/** A meteor: a voxel rock with a fiery tail. Lucide has no meteor, so it is drawn here. */
function MeteorIcon({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} style={style} aria-hidden="true">
      <rect x="12" y="12" width="8" height="8" rx="1.5" />
      <path d="M11 9 4 2M13 7 9 3M9 13 3 7" />
    </svg>
  );
}

type Icon = LucideIcon | typeof MeteorIcon;

const SKILL_ICON: Record<SkillId, Icon> = {
  fireball: Flame,
  meteor: MeteorIcon,
  flamethrower: FlameKindling,
  eruption: ArrowUpFromLine,
  inferno: Sun,
  rockfall: Boxes,
  boulder: Hexagon,
  spikes: Triangle,
  fissure: Split,
  quake: Activity,
  repulse: Expand,
  crush: ArrowDownToLine,
  lift: ChevronsUp,
  blackhole: CircleDot,
  singularity: Atom,
  torrent: Droplets,
  tidal: Waves,
  geyser: ArrowUpFromLine,
  blade: Disc3,
  monsoon: CloudRain,
  blizzard: Wind,
  avalanche: Box,
  glacier: Pyramid,
  shard: Diamond,
  shatter: Gem,
  chain: Waypoints,
  thunderclap: Radar,
  smite: Zap,
  ball: Sparkles,
  overcharge: Bomb,
  gust: Fan,
  tornado: Tornado,
  updraft: ArrowUpFromLine,
  slash: Slice,
  hurricane: Haze,
};

const CHAR_ICON: Record<CharId, Icon> = {
  fire: Flame,
  earth: Mountain,
  gravity: Orbit,
  water: Droplet,
  ice: Snowflake,
  lightning: Zap,
  wind: Wind,
};

const ORDER = CHARACTERS.map((c) => c.id);
const step = (id: CharId, dir: 1 | -1) => ORDER[(ORDER.indexOf(id) + dir + ORDER.length) % ORDER.length];

/** browser facts that never change while the page is open, read without a hydration mismatch */
const noSubscribe = () => () => {};
const useBrowserFact = (read: () => boolean, server: boolean) => useSyncExternalStore(noSubscribe, read, () => server);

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
  const charRef = useRef<CharId>("fire");
  const seq = useRef(0);
  /** "evolve" was just said; the next two names spoken pick the pair */
  const evolveWish = useRef<{ at: number; picks: CharId[] } | null>(null);

  const { resolvedTheme, setTheme } = useTheme();
  // the server cannot know the theme, so wait until hydrated before showing the day/dusk icon
  const hydrated = useBrowserFact(() => true, false);
  const dusk = hydrated && resolvedTheme === "dark";

  const [char, setChar] = useState<CharId>("fire");
  const [hud, setHud] = useState<Hud | null>(null);
  const hudMeter = useRef(0);
  const [locked, setLocked] = useState(false);
  const [intro, setIntro] = useState(true);
  const [entered, setEntered] = useState(false);
  const touch = useBrowserFact(() => window.matchMedia("(pointer: coarse)").matches, false);
  const canSpeak = useBrowserFact(voiceSupported, true);
  const [muted, setMuted] = useState(false);
  const [mic, setMic] = useState<Status>(OFF);
  const [cam, setCam] = useState<Status>(OFF);
  const [reading, setReading] = useState<GestureReading | null>(null);
  const [heard, setHeard] = useState<{ text: string; final: boolean } | null>(null);
  const [caption, setCaption] = useState<{
    lead: string;
    name: string;
    color: string;
    color2?: string;
    how: string;
    n: number;
    id?: SkillId;
    slot?: number;
  } | null>(null);
  const [toast, setToast] = useState<{ text: string; n: number } | null>(null);
  const [flash, setFlash] = useState<{ color: string; strength: number; n: number } | null>(null);
  const [want, setWant] = useState<{ voice: boolean; hands: boolean }>({ voice: false, hands: false });
  const [picker, setPicker] = useState<CharId[] | null>(null);
  const together = useTogether(api);

  const c = CHAR[char];

  /* ── switching character ── */

  const switchTo = useCallback((id: CharId, how: string, up?: boolean) => {
    if (id === charRef.current || api.current?.fused) return;
    charRef.current = id;
    setChar(id);
    api.current?.setCharacter(id, up);
    const ch = CHAR[id];
    setCaption({ lead: "Now playing", name: `${ch.name} · ${ch.title}`, color: ch.color, how, n: ++seq.current });
  }, []);

  const castSkill = useCallback(
    (id: SkillId, how: string) => {
      if (!started.current) return;
      const fused = api.current?.fused;
      if (fused && (SKILL[id].char === fused.a || SKILL[id].char === fused.b)) {
        source.current = how;
        if (!api.current?.castFused(SKILL[id].slot)) source.current = "";
        return;
      }
      const owner = SKILL[id].char;
      if (owner !== charRef.current) {
        charRef.current = owner;
        setChar(owner);
      }
      source.current = how;
      if (!api.current?.cast(id)) source.current = "";
    },
    [],
  );

  const castSlot = useCallback(
    (slot: number, how: string) => {
      if (!started.current) return;
      if (api.current?.fused) {
        source.current = how;
        if (!api.current.castFused(slot)) source.current = "";
        return;
      }
      castSkill(CHAR[charRef.current].skills[slot].id, how);
    },
    [castSkill],
  );

  /* ── evolving ── */

  const evolve = useCallback((a: CharId, b: CharId) => {
    if (!api.current?.evolve(a, b)) {
      setToast({ text: "The evolution meter isn't full yet. Keep breaking wood.", n: ++seq.current });
      return false;
    }
    setPicker(null);
    setCaption({
      lead: "Evolved into",
      name: fusionName(a, b),
      color: CHAR[a].color,
      color2: CHAR[b].color,
      how: `${CHAR[a].name} + ${CHAR[b].name}, for ${FUSION_SECS} seconds`,
      n: ++seq.current,
    });
    return true;
  }, []);

  const openEvolve = useCallback(() => {
    if (!started.current || api.current?.fused) return;
    if ((api.current && hudMeter.current < 1) || !api.current) {
      setToast({ text: "The evolution meter isn't full yet. Keep breaking wood.", n: ++seq.current });
      return;
    }
    setPicker([charRef.current]);
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);

  /* ── engine ── */

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    let game: GroveApi;
    try {
      game = createGrove(canvas, wrap, {
        onHud: (h) => {
          hudMeter.current = h.meter;
          setHud(h);
        },
        onToast: (text) => setToast({ text, n: ++seq.current }),
        onFlash: (color, strength) => setFlash({ color, strength, n: ++seq.current }),
        onLock: setLocked,
        onKeySlot: (slot) => {
          const sk = CHAR[charRef.current].skills[slot];
          castSkill(sk.id, `Key ${slot + 1}`);
        },
        onKeySwitch: (dir) => {
          if (!started.current) return;
          switchTo(step(charRef.current, dir), dir > 0 ? "Key E" : "Key Q", dir > 0);
        },
        onKeyEvolve: () => openEvolve(),
        onCast: (id, also) => {
          const sk = SKILL[id];
          if (also) {
            const sb = SKILL[also];
            setCaption({
              lead: `${fusionName(sk.char, sb.char)}:`,
              name: evolvedSkill(sk.char, sb.char, sk.slot).name,
              color: CHAR[sk.char].color,
              color2: CHAR[sb.char].color,
              how: source.current,
              n: ++seq.current,
              slot: sk.slot,
            });
          } else
            setCaption({ lead: "The spell is called", name: sk.name, color: CHAR[sk.char].color, how: source.current, n: ++seq.current, id, slot: sk.slot });
          source.current = "";
        },
      });
    } catch {
      setToast({ text: "This browser could not start WebGL, so the grove can't load here.", n: ++seq.current });
      return;
    }
    api.current = game;
    return () => {
      game.destroy();
      api.current = null;
    };
  }, [castSkill, switchTo, openEvolve]);

  useEffect(() => {
    api.current?.setDusk(dusk);
  }, [dusk]);

  useEffect(() => {
    api.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3600);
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

  /* ── voice and hands ── */

  const onCommand = useCallback(
    (cmd: Command, word: string) => {
      if (!started.current) return;
      const wish = evolveWish.current;
      if (cmd.kind === "evolve") {
        evolveWish.current = { at: performance.now(), picks: [] };
        if (hudMeter.current < 1) setToast({ text: "The evolution meter isn't full yet. Keep breaking wood.", n: ++seq.current });
        return;
      }
      if (cmd.kind === "char") {
        if (wish && performance.now() - wish.at < 5000) {
          if (!wish.picks.includes(cmd.id)) wish.picks.push(cmd.id);
          if (wish.picks.length === 2) {
            evolveWish.current = null;
            evolve(wish.picks[0], wish.picks[1]);
          }
          return;
        }
        switchTo(cmd.id, `Heard “${word}”`);
      } else castSkill(cmd.id, `Heard “${word}”`);
    },
    [castSkill, switchTo, evolve],
  );

  const onSign = useCallback(
    (g: Gesture) => {
      if (!started.current) return;
      if ((g === "Thumb_Up" || g === "Thumb_Down") && api.current?.fused) return;
      if (g === "Thumb_Up") switchTo(step(charRef.current, 1), "Thumbs up", true);
      else if (g === "Thumb_Down") switchTo(step(charRef.current, -1), "Thumbs down", false);
      else {
        const slot = SLOT_GESTURES.indexOf(g);
        if (slot >= 0) castSlot(slot, `Sign: ${SIGN[g]}`);
      }
    },
    [castSlot, switchTo],
  );

  const startVoice = useCallback(() => {
    if (voice.current) return;
    setMic({ on: true, busy: true, msg: null });
    voice.current = createVoice({
      onCommand,
      onHeard: (text, final) => setHeard({ text, final }),
      evolvedIn: (text) => {
        const f = api.current?.fused;
        return f ? evolvedSlotIn(f.a, f.b, text) : -1;
      },
      onEvolved: (slot) => {
        const f = api.current?.fused;
        castSlot(slot, f ? `Heard “${evolvedSkill(f.a, f.b, slot).name}”` : "Heard");
      },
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
  }, [onCommand, castSlot]);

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
      onSign,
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
  }, [onSign]);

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
    api.current?.setCharacter(charRef.current);
    if (want.voice && !mic.on) startVoice();
    if (want.hands && !cam.on) startHands();
    if (!touch) api.current?.lock();
  };

  const openHelp = () => {
    setWant({ voice: mic.on, hands: cam.on });
    setIntro(true);
    if (document.pointerLockElement) document.exitPointerLock();
  };

  const pick = (id: CharId) => {
    if (started.current) switchTo(id, touch ? "Tapped" : "Clicked");
    else {
      charRef.current = id;
      setChar(id);
      api.current?.setCharacter(id);
    }
  };

  const fusionNow = hud?.fusion ?? null;
  const readingLabel = (() => {
    const g = reading?.gesture;
    if (!g) return null;
    if (g === "Thumb_Up") return { sign: SIGN[g], does: `Next: ${CHAR[step(char, 1)].name}`, color: CHAR[step(char, 1)].color };
    if (g === "Thumb_Down") return { sign: SIGN[g], does: `Back: ${CHAR[step(char, -1)].name}`, color: CHAR[step(char, -1)].color };
    const slot = SLOT_GESTURES.indexOf(g);
    if (slot < 0) return null;
    if (fusionNow) return { sign: SIGN[g], does: evolvedSkill(fusionNow.a, fusionNow.b, slot).name, color: CHAR[fusionNow.a].color, slot };
    return { sign: SIGN[g], does: c.skills[slot].name, color: c.color, slot };
  })();

  const elderPct = hud ? Math.round(hud.elder.integrity * 100) : 100;
  const target = hud?.target;
  const fusion = hud?.fusion ?? null;
  const meterPct = Math.round((hud?.meter ?? 0) * 100);

  return (
    <div className="grove-root" style={{ ["--elem" as string]: c.color }}>
      <div ref={wrapRef} className="grove-stage">
        <canvas ref={canvasRef} className="grove-canvas" aria-label="First-person view of a voxel grove: one huge tree in the middle and a ring of smaller trees" />
      </div>

      {flash && (
        <div key={flash.n} className="grove-flash" style={{ background: flash.color, ["--peak" as string]: flash.strength }} aria-hidden="true" />
      )}
      {!intro && <div className="grove-crosshair" aria-hidden="true" />}

      {/* top: home, characters, tools */}
      <header className="grove-top">
        <Link href="/" className="grove-home" aria-label="Back to the home page">
          <ArrowLeft className="w-4 h-4" />
          <Image src="/logo.svg" alt="" width={22} height={22} unoptimized className="grove-logo" />
          <span className="grove-title">Spell Grove</span>
        </Link>

        <div className="grove-centre">
          <nav className="grove-chars" aria-label="Characters">
            {!touch && <kbd className="grove-kbd">Q</kbd>}
            {CHARACTERS.map((ch) => {
              const Icon = CHAR_ICON[ch.id];
              return (
                <button
                  key={ch.id}
                  type="button"
                  className="grove-char"
                  aria-pressed={fusion ? ch.id === fusion.a || ch.id === fusion.b : ch.id === char}
                  disabled={!!fusion}
                  style={{ ["--c" as string]: ch.color }}
                  onClick={() => pick(ch.id)}
                  title={`${ch.name}, the ${ch.title}. Say “${ch.words[0]}” to switch.`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{ch.name}</span>
                </button>
              );
            })}
            {!touch && <kbd className="grove-kbd">E</kbd>}
          </nav>
          {fusion && !intro && (
            <div className="grove-fused" style={{ ["--a" as string]: CHAR[fusion.a].color, ["--b" as string]: CHAR[fusion.b].color }}>
              <Sparkles className="w-3.5 h-3.5" />
              <b>{fusion.name}</b>
              <span>
                {CHAR[fusion.a].name} + {CHAR[fusion.b].name}
              </span>
              <span className="grove-fused-time">{Math.ceil(fusion.left)}s</span>
            </div>
          )}
          {target && !intro && (
            <div className="grove-target" data-life={target.life}>
              <span className="grove-target-name">
                {target.name}
                {target.life === "regrowing" && <em> · growing back</em>}
                {target.life === "dead" && <em> · felled</em>}
              </span>
              <span className="grove-target-bar" aria-hidden="true">
                <span style={{ width: `${Math.round(target.integrity * 100)}%` }} />
              </span>
              <span className="grove-target-pct">{Math.round(target.integrity * 100)}%</span>
            </div>
          )}
        </div>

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
          <button type="button" className="grove-tool grove-tool-icon" onClick={() => setMuted((m) => !m)} title={muted ? "Sound on" : "Sound off"} aria-label={muted ? "Sound on" : "Sound off"}>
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
      {hud?.net && !intro && <PlayersPanel net={hud.net} onLeave={together.leave} />}
      {hud?.net?.down && !intro && <DownNote down={hud.net.down} />}
      {(mic.msg || (cam.msg && !cam.on)) && !intro && (
        <div className="grove-warn" role="alert">
          {mic.msg ?? cam.msg}
        </div>
      )}

      {/* bottom: caption above the skill bar */}
      {!intro && (
        <div className="grove-bottom">
          <div className="grove-caption" aria-live="polite">
            {caption ? (
              <div key={caption.n} className="grove-caption-pill grove-caption-cast">
                <span className="grove-caption-lead">{caption.lead}</span>
                <span
                  className="grove-caption-name"
                  style={
                    caption.color2
                      ? { backgroundImage: `linear-gradient(90deg, ${caption.color}, ${caption.color2})`, color: "transparent", backgroundClip: "text", WebkitBackgroundClip: "text" }
                      : { color: caption.color }
                  }
                >
                  {caption.name}
                </span>
                {caption.how && <span className="grove-caption-how">{caption.how}</span>}
              </div>
            ) : mic.on && heard ? (
              <div className="grove-caption-pill grove-caption-heard" data-final={heard.final || undefined}>
                <Mic className="w-3.5 h-3.5" /> “{heard.text}”
              </div>
            ) : mic.on && !mic.busy ? (
              <div className="grove-caption-pill grove-caption-idle">
                <span className="grove-dot" /> Listening. Say a skill, or a name like “water” to switch.
              </div>
            ) : null}
          </div>

          <nav className="grove-bar" aria-label={fusion ? `${fusion.name} skills` : `${c.name} skills`}>
            <button
              type="button"
              className="grove-evolve"
              data-ready={(!fusion && meterPct >= 100) || undefined}
              data-fused={!!fusion || undefined}
              style={{
                ["--p" as string]: fusion ? fusion.left / FUSION_SECS : meterPct / 100,
                ["--a" as string]: fusion ? CHAR[fusion.a].color : c.color,
                ["--b" as string]: fusion ? CHAR[fusion.b].color : "#f3ebdd",
              }}
              onClick={openEvolve}
              disabled={!!fusion}
              title={fusion ? `${fusion.name}: ${Math.ceil(fusion.left)} seconds left` : meterPct >= 100 ? "Evolve: fuse two characters" : `Evolution ${meterPct}%. Break wood to fill it.`}
              aria-label={fusion ? `${fusion.name}, ${Math.ceil(fusion.left)} seconds left` : `Evolve, ${meterPct}% charged`}
            >
              <span className="grove-evolve-ring" aria-hidden="true">
                <Sparkles className="w-4 h-4" />
              </span>
              <span className="grove-slot-name">{fusion ? fusion.name : "Evolve"}</span>
              <span className="grove-slot-sign">{fusion ? `${Math.ceil(fusion.left)}s` : meterPct >= 100 ? (touch ? "Ready" : "Ready · F") : `${meterPct}%`}</span>
            </button>
            {fusion
              ? [0, 1, 2, 3, 4].map((slot) => {
                  const sa = CHAR[fusion.a].skills[slot];
                  const sb = CHAR[fusion.b].skills[slot];
                  const IconA = SKILL_ICON[sa.id];
                  const IconB = SKILL_ICON[sb.id];
                  const cd = fusion.cooldown[slot] ?? 0;
                  const ev = evolvedSkill(fusion.a, fusion.b, slot);
                  return (
                    <button
                      key={slot}
                      type="button"
                      className="grove-slot grove-slot-fused"
                      data-firing={caption?.slot === slot || undefined}
                      data-held={readingLabel?.slot === slot || undefined}
                      style={{ ["--spell" as string]: CHAR[fusion.a].color, ["--spell2" as string]: CHAR[fusion.b].color, ["--cd" as string]: cd }}
                      onClick={() => castSlot(slot, touch ? "Tapped" : "Clicked")}
                      title={`${ev.name}: ${ev.blurb} Sign ${SIGN[SLOT_GESTURES[slot]].toLowerCase()} or press ${slot + 1}.`}
                      aria-label={`Cast ${ev.name}`}
                    >
                      <span className="grove-slot-face">
                        <IconA className="grove-slot-icon grove-slot-icon-a" />
                        <IconB className="grove-slot-icon grove-slot-icon-b" />
                        {!touch && <span className="grove-slot-key">{slot + 1}</span>}
                        {cd > 0 && <span className="grove-slot-cd" aria-hidden="true" />}
                      </span>
                      <span className="grove-slot-name">{ev.name}</span>
                      <span className="grove-slot-sign">{SIGN[SLOT_GESTURES[slot]]}</span>
                    </button>
                  );
                })
              : c.skills.map((s) => {
              const Icon = SKILL_ICON[s.id];
              const cd = hud?.cooldown[s.id] ?? 0;
              return (
                <button
                  key={s.id}
                  type="button"
                  className="grove-slot"
                  data-firing={caption?.id === s.id || undefined}
                  data-held={readingLabel?.slot === s.slot || undefined}
                  style={{ ["--spell" as string]: c.color, ["--cd" as string]: cd }}
                  onClick={() => castSlot(s.slot, touch ? "Tapped" : "Clicked")}
                  title={`${s.name}: ${s.blurb} Say “${s.say}”, sign ${SIGN[SLOT_GESTURES[s.slot]].toLowerCase()}, or press ${s.slot + 1}.`}
                  aria-label={`Cast ${s.name}`}
                >
                  <span className="grove-slot-face">
                    <Icon className="grove-slot-icon" />
                    {!touch && <span className="grove-slot-key">{s.slot + 1}</span>}
                    {cd > 0 && <span className="grove-slot-cd" aria-hidden="true" />}
                  </span>
                  <span className="grove-slot-name">{s.name}</span>
                  <span className="grove-slot-sign">{SIGN[SLOT_GESTURES[s.slot]]}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* webcam, with this character's signs */}
      <div className="grove-cam" hidden={!cam.on}>
        <div className="grove-cam-frame">
          <video ref={videoRef} className="grove-cam-video" playsInline muted />
          <canvas ref={camCanvasRef} className="grove-cam-overlay" />
          {cam.busy && <div className="grove-cam-busy">{cam.msg}</div>}
        </div>
        <div className="grove-cam-read">
          {readingLabel ? (
            <>
              <span className="grove-ring" style={{ ["--p" as string]: reading?.progress ?? 0, ["--spell" as string]: readingLabel.color }} aria-hidden="true" />
              <span>
                {readingLabel.sign} <b style={{ color: readingLabel.color }}>{readingLabel.does}</b>
              </span>
            </>
          ) : (
            <span className="grove-cam-hint">{cam.busy ? "Getting ready…" : "Show a sign and hold it"}</span>
          )}
        </div>
        <ul className="grove-legend">
          {c.skills.map((s) => (
            <li key={s.id} data-on={readingLabel?.slot === s.slot || undefined}>
              <span>{SIGN[SLOT_GESTURES[s.slot]]}</span>
              <b>{fusion ? evolvedSkill(fusion.a, fusion.b, s.slot).name : s.name}</b>
            </li>
          ))}
          <li>
            <span>Thumbs up / down</span>
            <b>{fusion ? "Locked while evolved" : "Switch character"}</b>
          </li>
        </ul>
      </div>

      {/* grove readout */}
      {hud && !intro && (
        <aside className="grove-tree" aria-label="Grove status">
          <div className="grove-tree-head">
            <span className="meta-label">Elder Tree</span>
            <span className="grove-tree-pct">{elderPct}%</span>
          </div>
          <div className="grove-meter" data-life={hud.elder.life} aria-hidden="true">
            <span style={{ width: `${elderPct}%` }} />
          </div>
          <dl className="grove-stats">
            <div>
              <dt>Standing</dt>
              <dd>
                {hud.standing}/{hud.total}
              </dd>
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
                  <Flame className="w-3 h-3" /> {hud.burning.toLocaleString()} burning
                </span>
              )}
              {hud.frozen > 0 && (
                <span style={{ color: "#9fe3ff" }}>
                  <Snowflake className="w-3 h-3" /> {hud.frozen.toLocaleString()} frozen
                </span>
              )}
            </div>
          )}
        </aside>
      )}

      {touch && !intro && (
        <button type="button" className="grove-jump" onPointerDown={() => api.current?.jump()} aria-label="Jump">
          Jump
        </button>
      )}

      {!intro && !picker && !locked && !touch && (
        <button type="button" className="grove-resume" onClick={() => api.current?.lock()}>
          Click to look around
          <span>Esc lets go of the mouse</span>
        </button>
      )}

      {picker && (
        <div className="grove-intro">
          <div className="grove-card grove-picker" role="dialog" aria-modal="true" aria-labelledby="grove-evolve-heading">
            <button type="button" className="grove-picker-x" onClick={() => setPicker(null)} aria-label="Close">
              <X className="w-4 h-4" />
            </button>
            <p className="meta-label">Evolution</p>
            <h2 id="grove-evolve-heading" className="grove-heading grove-heading-sm">
              {picker.length === 2 ? fusionName(picker[0], picker[1]) : "Fuse two"}
            </h2>
            <p className="grove-sub">
              {picker.length === 2
                ? `${CHAR[picker[0]].name} + ${CHAR[picker[1]].name}. ${reactionLine(picker[0], picker[1])} Five new skills for ${FUSION_SECS} seconds.`
                : "Pick two characters. Together they become something new, with five skills of its own."}
            </p>
            {picker.length === 2 && (
              <ol className="grove-evolved-list">
                {[0, 1, 2, 3, 4].map((slot) => (
                  <li key={slot}>
                    <span>{SIGN[SLOT_GESTURES[slot]]}</span>
                    <b>{evolvedSkill(picker[0], picker[1], slot).name}</b>
                  </li>
                ))}
              </ol>
            )}
            <div className="grove-pick-grid">
              {CHARACTERS.map((ch) => {
                const Icon = CHAR_ICON[ch.id];
                const on = picker.includes(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className="grove-pick"
                    aria-pressed={on}
                    style={{ ["--c" as string]: ch.color }}
                    onClick={() =>
                      setPicker((pk) => {
                        if (!pk) return pk;
                        if (pk.includes(ch.id)) return pk.filter((x) => x !== ch.id);
                        return pk.length >= 2 ? [pk[1], ch.id] : [...pk, ch.id];
                      })
                    }
                  >
                    <Icon className="w-5 h-5" />
                    <b>{ch.name}</b>
                    <span>{ch.title}</span>
                  </button>
                );
              })}
            </div>
            {picker.length === 2 && (
              <ul className="grove-pick-preview">
                {[0, 1, 2, 3, 4].map((slot) => (
                  <li key={slot}>
                    <span>{SIGN[SLOT_GESTURES[slot]]}</span>
                    <b>
                      {CHAR[picker[0]].skills[slot].name} + {CHAR[picker[1]].skills[slot].name}
                    </b>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              className="btn-ink grove-go"
              disabled={picker.length !== 2}
              onClick={() => {
                if (picker.length === 2 && evolve(picker[0], picker[1]) && !touch) api.current?.lock();
              }}
            >
              {picker.length === 2 ? `Evolve into ${fusionName(picker[0], picker[1])}` : "Pick two"}
            </button>
          </div>
        </div>
      )}

      {intro && (
        <div className="grove-intro">
          <div className="grove-card" role="dialog" aria-modal="true" aria-labelledby="grove-heading">
            <p className="meta-label">Playground · first person</p>
            <h1 id="grove-heading" className="grove-heading">
              Spell Grove
            </h1>
            <p className="grove-sub">One enormous Elder Tree, a ring of smaller ones, and seven ways to knock them all down. They always grow back.</p>

            <p className="meta-label grove-label">Cast by</p>
            <div className="grove-modes">
              <button type="button" className="grove-mode" aria-pressed={want.voice} onClick={() => setWant((w) => ({ ...w, voice: !w.voice }))} disabled={!canSpeak}>
                <Mic className="w-5 h-5" />
                <b>Voice</b>
                <span>{canSpeak ? "Say the skill's name" : "Needs Chrome, Edge or Safari"}</span>
              </button>
              <button type="button" className="grove-mode" aria-pressed={want.hands} onClick={() => setWant((w) => ({ ...w, hands: !w.hands }))}>
                <Hand className="w-5 h-5" />
                <b>Hand signs</b>
                <span>Show a sign to your webcam</span>
              </button>
              <div className="grove-mode grove-mode-static">
                <Keyboard className="w-5 h-5" />
                <b>Keys</b>
                <span>{touch ? "Tap a skill at the bottom" : "1 to 5, Q and E to switch, always on"}</span>
              </div>
            </div>

            <p className="meta-label grove-label">Choose who you play</p>
            <div className="grove-chars grove-chars-card">
              {CHARACTERS.map((ch) => {
                const Icon = CHAR_ICON[ch.id];
                return (
                  <button key={ch.id} type="button" className="grove-char" aria-pressed={ch.id === char} style={{ ["--c" as string]: ch.color }} onClick={() => pick(ch.id)}>
                    <Icon className="w-4 h-4" />
                    <span>{ch.name}</span>
                  </button>
                );
              })}
            </div>

            <table className="grove-table">
              <caption>
                <b style={{ color: c.color }}>{c.name}</b>, the {c.title}
              </caption>
              <thead>
                <tr>
                  <th>Skill</th>
                  <th>Say</th>
                  <th>Sign</th>
                  <th>Key</th>
                </tr>
              </thead>
              <tbody>
                {c.skills.map((s) => {
                  const Icon = SKILL_ICON[s.id];
                  return (
                    <tr key={s.id}>
                      <td>
                        <span className="grove-table-spell">
                          <Icon className="w-4 h-4" style={{ color: c.color }} />
                          <span>
                            <b>{s.name}</b>
                            <small>{s.blurb}</small>
                          </span>
                        </span>
                      </td>
                      <td>“{s.say}”</td>
                      <td>{SIGN[SLOT_GESTURES[s.slot]]}</td>
                      <td>
                        <kbd>{s.slot + 1}</kbd>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <p className="grove-controls">
              {touch
                ? "Left thumb walks, right thumb looks around, Jump to jump. Skills land where you look."
                : "W A S D to walk, Shift to run, Space to jump, the mouse to look. Skills land where you look. Saying any skill's name switches to its character for you."}{" "}
              Breaking wood fills the evolution meter; when it is full, fuse two characters (F, the Evolve button, or say “evolve fire and earth”).
            </p>

            <TogetherPanel t={together} onPlay={enter} />

            <button type="button" className="btn-ink grove-go" onClick={enter}>
              {entered ? "Back to the grove" : "Enter the grove"}
            </button>

            <p className="grove-privacy">
              Hand signs are read on this device; only the model is downloaded. Voice uses your browser&apos;s speech service, which in Chrome sends the audio to Google to be transcribed.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
