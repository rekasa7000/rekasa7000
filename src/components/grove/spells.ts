/** The spellbook: what each spell is called, the words that cast it, and the hand sign that casts it. */

export type SpellId = "fireball" | "meteor" | "lightning" | "frost" | "gust" | "void" | "regrow";

/** gesture names as MediaPipe's gesture recognizer reports them */
export type Gesture =
  | "Open_Palm"
  | "Closed_Fist"
  | "Pointing_Up"
  | "Victory"
  | "ILoveYou"
  | "Thumb_Down"
  | "Thumb_Up";

export interface Spell {
  id: SpellId;
  name: string;
  key: string;
  /** the word to show people; any of `words` also works */
  say: string;
  /** spoken words that cast it, longest first so "fireball" wins over "fire" */
  words: string[];
  gesture: Gesture;
  sign: string;
  color: string;
  hex: number;
  cooldown: number;
  blurb: string;
}

export const SPELLS: Spell[] = [
  {
    id: "fireball",
    name: "Fireball",
    key: "1",
    say: "fireball",
    words: ["fireball", "fire ball", "fireballs", "flame", "blaze", "burn", "fire"],
    gesture: "Open_Palm",
    sign: "Open palm",
    color: "#ff6a1f",
    hex: 0xff6a1f,
    cooldown: 0.55,
    blurb: "Sets the wood alight. Fire spreads leaf to leaf.",
  },
  {
    id: "meteor",
    name: "Meteor",
    key: "2",
    say: "meteor",
    words: ["meteorite", "meteor", "asteroid", "comet", "impact"],
    gesture: "Closed_Fist",
    sign: "Fist",
    color: "#ffb347",
    hex: 0xffb347,
    cooldown: 2.4,
    blurb: "Calls a burning rock down from the sky.",
  },
  {
    id: "lightning",
    name: "Lightning",
    key: "3",
    say: "lightning",
    words: ["lightning", "lightening", "thunder", "bolt", "storm", "zap"],
    gesture: "Pointing_Up",
    sign: "Point up",
    color: "#ffe680",
    hex: 0xffe680,
    cooldown: 1.1,
    blurb: "Splits the crown straight down the middle.",
  },
  {
    id: "frost",
    name: "Frost",
    key: "4",
    say: "freeze",
    words: ["blizzard", "freeze", "frozen", "frost", "ice", "cold"],
    gesture: "Victory",
    sign: "Peace sign",
    color: "#9fe3ff",
    hex: 0x9fe3ff,
    cooldown: 0.8,
    blurb: "Puts out fire. Frozen wood shatters on the next hit.",
  },
  {
    id: "gust",
    name: "Gust",
    key: "5",
    say: "gust",
    words: ["whirlwind", "hurricane", "tornado", "gust", "wind", "blow"],
    gesture: "ILoveYou",
    sign: "Rock sign",
    color: "#f3ebdd",
    hex: 0xf3ebdd,
    cooldown: 1.0,
    blurb: "Strips the leaves and fans the flames.",
  },
  {
    id: "void",
    name: "Void",
    key: "6",
    say: "void",
    words: ["black hole", "blackhole", "obliterate", "oblivion", "vanish", "void"],
    gesture: "Thumb_Down",
    sign: "Thumbs down",
    color: "#b9a4ee",
    hex: 0xb9a4ee,
    cooldown: 3.0,
    blurb: "Opens a hole in the air that eats whatever it touches.",
  },
  {
    id: "regrow",
    name: "Regrow",
    key: "7",
    say: "regrow",
    words: ["regrow", "restore", "revive", "bloom", "heal", "grow"],
    gesture: "Thumb_Up",
    sign: "Thumbs up",
    color: "#9bdcab",
    hex: 0x9bdcab,
    cooldown: 2.0,
    blurb: "Grows the tree back, good as new.",
  },
];

export const SPELL: Record<SpellId, Spell> = Object.fromEntries(SPELLS.map((s) => [s.id, s])) as Record<
  SpellId,
  Spell
>;

export const SPELL_BY_GESTURE: Partial<Record<string, SpellId>> = Object.fromEntries(
  SPELLS.map((s) => [s.gesture, s.id]),
);

/** one regex for every spoken word, longest alternatives first */
const WORD_TO_SPELL = new Map<string, SpellId>();
for (const s of SPELLS) for (const w of s.words) WORD_TO_SPELL.set(w, s.id);
const WORDS = [...WORD_TO_SPELL.keys()].sort((a, b) => b.length - a.length);
const WORD_RE = new RegExp(`\\b(${WORDS.map((w) => w.replace(/ /g, "\\s+")).join("|")})\\b`, "gi");

/** every spell named in a phrase, in the order it was said */
export function spellsInPhrase(text: string): { id: SpellId; word: string }[] {
  const out: { id: SpellId; word: string }[] = [];
  for (const m of text.toLowerCase().matchAll(WORD_RE)) {
    const word = m[1].replace(/\s+/g, " ");
    const id = WORD_TO_SPELL.get(word);
    if (id) out.push({ id, word });
  }
  return out;
}
