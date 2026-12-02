import { commandsInPhrase, type Command } from "./spells";

/**
 * Voice casting through the browser's speech recognition.
 * Interim results are matched too, so a skill fires while you are still saying it.
 */

type VoiceState = "listening" | "off" | "unsupported" | "denied" | "error";

interface RecognitionAlt {
  transcript: string;
}
interface RecognitionResult {
  isFinal: boolean;
  0: RecognitionAlt;
}
interface RecognitionEvent {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}
interface Recognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

export function voiceSupported() {
  if (typeof window === "undefined") return false;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return !!(w.SpeechRecognition ?? w.webkitSpeechRecognition);
}

export function createVoice(cb: {
  onCommand: (cmd: Command, word: string) => void;
  onHeard: (text: string, final: boolean) => void;
  /** while evolved: which of the fusion's skills a phrase names, or -1 */
  evolvedIn?: (text: string) => number;
  onEvolved?: (slot: number) => void;
  onState: (s: VoiceState, msg?: string) => void;
}) {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  let rec: Recognition | null = null;
  let active = false;
  let restartTimer = 0;
  // how many commands each result has already run, so a growing interim phrase never casts twice
  let fired = new Map<number, number>();

  const begin = () => {
    if (!Ctor || !active) return;
    rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.maxAlternatives = 1;
    fired = new Map();
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const text = r[0].transcript.trim();
        if (!text) continue;
        cb.onHeard(text, r.isFinal);
        const slot = cb.evolvedIn?.(text) ?? -1;
        if (slot >= 0) {
          // an evolved skill's name wins over any base skill word inside it
          if (!fired.has(i)) cb.onEvolved?.(slot);
          fired.set(i, Number.MAX_SAFE_INTEGER);
          continue;
        }
        const found = commandsInPhrase(text);
        const done = fired.get(i) ?? 0;
        for (let k = done; k < found.length; k++) cb.onCommand(found[k].cmd, found[k].word);
        if (found.length > done) fired.set(i, found.length);
      }
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        active = false;
        cb.onState("denied", "Microphone access was blocked. Allow it in the address bar, then try again.");
      } else if (e.error === "network") {
        cb.onState("error", "Speech recognition needs a connection in this browser.");
      }
      // "no-speech" and "aborted" just end the session; onend restarts it
    };
    rec.onend = () => {
      rec = null;
      if (!active) return;
      window.clearTimeout(restartTimer);
      restartTimer = window.setTimeout(begin, 250);
    };
    try {
      rec.start();
      cb.onState("listening");
    } catch {
      cb.onState("error", "Could not start listening.");
    }
  };

  return {
    start() {
      if (!Ctor) {
        cb.onState("unsupported", "Voice casting needs Chrome, Edge or Safari.");
        return;
      }
      if (active) return;
      active = true;
      begin();
    },
    stop() {
      active = false;
      window.clearTimeout(restartTimer);
      try {
        rec?.abort();
      } catch {
        /* already stopped */
      }
      rec = null;
      cb.onState("off");
    },
  };
}
