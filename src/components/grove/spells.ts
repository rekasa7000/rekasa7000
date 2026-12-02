/**
 * Seven characters, five skills each. Every skill sits in a slot, and each slot has a fixed key
 * and hand sign, so switching character keeps the same hands: palm, fist, point, peace, rock.
 * Thumbs up and thumbs down switch character. Any two characters can be fused into an evolved
 * form, where each sign fires both characters' skills for that slot at once.
 */

export type CharId = "fire" | "earth" | "gravity" | "water" | "ice" | "lightning" | "wind";

export type SkillId =
  | "fireball"
  | "meteor"
  | "flamethrower"
  | "eruption"
  | "inferno"
  | "rockfall"
  | "boulder"
  | "spikes"
  | "fissure"
  | "quake"
  | "repulse"
  | "crush"
  | "lift"
  | "blackhole"
  | "singularity"
  | "torrent"
  | "tidal"
  | "geyser"
  | "blade"
  | "monsoon"
  | "blizzard"
  | "avalanche"
  | "glacier"
  | "shard"
  | "shatter"
  | "chain"
  | "thunderclap"
  | "smite"
  | "ball"
  | "overcharge"
  | "gust"
  | "tornado"
  | "updraft"
  | "slash"
  | "hurricane";

/** gesture names as MediaPipe's gesture recognizer reports them */
export type Gesture =
  | "Open_Palm"
  | "Closed_Fist"
  | "Pointing_Up"
  | "Victory"
  | "ILoveYou"
  | "Thumb_Up"
  | "Thumb_Down";

export const SLOT_GESTURES: Gesture[] = ["Open_Palm", "Closed_Fist", "Pointing_Up", "Victory", "ILoveYou"];

export const SIGN: Record<Gesture, string> = {
  Open_Palm: "Open palm",
  Closed_Fist: "Fist",
  Pointing_Up: "Point up",
  Victory: "Peace sign",
  ILoveYou: "Rock sign",
  Thumb_Up: "Thumbs up",
  Thumb_Down: "Thumbs down",
};

export interface Skill {
  id: SkillId;
  name: string;
  char: CharId;
  slot: number;
  /** the word to show people; any of `words` also works */
  say: string;
  words: string[];
  cooldown: number;
  blurb: string;
}

export interface Character {
  id: CharId;
  name: string;
  title: string;
  color: string;
  hex: number;
  /** words that switch to this character */
  words: string[];
  skills: Skill[];
}

type Def = Omit<Skill, "char" | "slot">;

const sk = (char: CharId, defs: Def[]): Skill[] => defs.map((d, slot) => ({ ...d, char, slot }));

export const CHARACTERS: Character[] = [
  {
    id: "fire",
    name: "Fire",
    title: "Pyromancer",
    color: "#ff6a1f",
    hex: 0xff6a1f,
    words: ["fire"],
    skills: sk("fire", [
      {
        id: "fireball",
        name: "Fireball",
        say: "fireball",
        words: ["fireball", "fire ball", "fireballs"],
        cooldown: 0.5,
        blurb: "A bolt of fire. Wood catches and the flames spread.",
      },
      {
        id: "meteor",
        name: "Meteor",
        say: "meteor",
        words: ["meteorite", "meteor", "asteroid", "comet"],
        cooldown: 2.6,
        blurb: "A burning rock from the sky, with a shockwave.",
      },
      {
        id: "flamethrower",
        name: "Flamethrower",
        say: "flamethrower",
        words: ["flamethrower", "flame thrower", "flames", "flame"],
        cooldown: 2.2,
        blurb: "A stream of fire you can sweep across the trees.",
      },
      {
        id: "eruption",
        name: "Eruption",
        say: "eruption",
        words: ["eruption", "erupt", "volcano", "magma", "lava"],
        cooldown: 3,
        blurb: "Lava bursts up from the ground under the target.",
      },
      {
        id: "inferno",
        name: "Inferno",
        say: "inferno",
        words: ["inferno", "firestorm", "fire storm", "blaze"],
        cooldown: 4,
        blurb: "Sets a whole crown ablaze at once.",
      },
    ]),
  },
  {
    id: "earth",
    name: "Earth",
    title: "Geomancer",
    color: "#d0954f",
    hex: 0xd0954f,
    words: ["earth"],
    skills: sk("earth", [
      {
        id: "rockfall",
        name: "Rockfall",
        say: "rockfall",
        words: ["rockfall", "rock fall", "landslide", "rock slide", "rocks"],
        cooldown: 2.2,
        blurb: "A shower of stones over the target.",
      },
      {
        id: "boulder",
        name: "Boulder",
        say: "boulder",
        words: ["boulder", "boulders", "stone"],
        cooldown: 1.2,
        blurb: "A heavy rock thrown in an arc. Hits hard.",
      },
      {
        id: "spikes",
        name: "Stone Spikes",
        say: "spikes",
        words: ["stone spikes", "stone spike", "spikes", "spike"],
        cooldown: 2.4,
        blurb: "Spikes of rock burst up through the trunk.",
      },
      {
        id: "fissure",
        name: "Fissure",
        say: "fissure",
        words: ["fissure", "crack", "split", "rift"],
        cooldown: 2.8,
        blurb: "The ground splits and cuts the trunk at its base.",
      },
      {
        id: "quake",
        name: "Quake",
        say: "quake",
        words: ["earthquake", "quake", "tremor"],
        cooldown: 5,
        blurb: "Shakes every tree nearby, cracking roots and dropping leaves.",
      },
    ]),
  },
  {
    id: "gravity",
    name: "Gravity",
    title: "Voidwalker",
    color: "#b9a4ee",
    hex: 0xb9a4ee,
    words: ["gravity"],
    skills: sk("gravity", [
      {
        id: "repulse",
        name: "Repulse",
        say: "repulse",
        words: ["repulse", "repel", "push", "shockwave"],
        cooldown: 1.2,
        blurb: "Blasts the target away from you, and anything lying around.",
      },
      {
        id: "crush",
        name: "Crush",
        say: "crush",
        words: ["crush", "gravity well", "compress", "slam"],
        cooldown: 2.8,
        blurb: "Presses a column of the tree flat from the top down.",
      },
      {
        id: "lift",
        name: "Lift",
        say: "lift",
        words: ["levitate", "lift", "float"],
        cooldown: 2.2,
        blurb: "Tears a chunk out, holds it in the air, then drops it.",
      },
      {
        id: "blackhole",
        name: "Black Hole",
        say: "black hole",
        words: ["black hole", "blackhole", "void", "vanish"],
        cooldown: 3.4,
        blurb: "A hole in the air that eats whatever it touches.",
      },
      {
        id: "singularity",
        name: "Singularity",
        say: "singularity",
        words: ["singularity", "supernova", "implode", "collapse"],
        cooldown: 5,
        blurb: "Pulls everything into orbit, then throws it all outward.",
      },
    ]),
  },
  {
    id: "water",
    name: "Water",
    title: "Tidecaller",
    color: "#4fb0e8",
    hex: 0x4fb0e8,
    words: ["water"],
    skills: sk("water", [
      {
        id: "torrent",
        name: "Torrent",
        say: "torrent",
        words: ["torrent", "water jet", "jet", "spray", "splash"],
        cooldown: 2,
        blurb: "A jet that blasts leaves off and puts fires out.",
      },
      {
        id: "tidal",
        name: "Tidal Wave",
        say: "tidal wave",
        words: ["tidal wave", "tsunami", "wave", "flood"],
        cooldown: 4.5,
        blurb: "A wall of water that rolls through the grove.",
      },
      {
        id: "geyser",
        name: "Geyser",
        say: "geyser",
        words: ["geyser", "fountain", "burst"],
        cooldown: 2.4,
        blurb: "Water erupts upward through the trunk.",
      },
      {
        id: "blade",
        name: "Water Blade",
        say: "water blade",
        words: ["water blade", "blade", "slice", "cut"],
        cooldown: 1.6,
        blurb: "A thin spinning disc that slices straight through wood.",
      },
      {
        id: "monsoon",
        name: "Monsoon",
        say: "monsoon",
        words: ["monsoon", "downpour", "deluge", "rain"],
        cooldown: 5,
        blurb: "A cloudburst that drowns fires and beats the leaves down.",
      },
    ]),
  },
  {
    id: "ice",
    name: "Ice",
    title: "Frostbinder",
    color: "#9fe3ff",
    hex: 0x9fe3ff,
    words: ["ice"],
    skills: sk("ice", [
      {
        id: "blizzard",
        name: "Blizzard",
        say: "blizzard",
        words: ["blizzard", "snowstorm", "freeze", "frost"],
        cooldown: 2.2,
        blurb: "A freezing gale. Frozen wood turns brittle.",
      },
      {
        id: "avalanche",
        name: "Avalanche",
        say: "avalanche",
        words: ["avalanche", "icefall", "hail"],
        cooldown: 3.2,
        blurb: "Blocks of ice drop from the sky and freeze where they land.",
      },
      {
        id: "glacier",
        name: "Glacier",
        say: "glacier",
        words: ["glacier", "ice spike", "iceberg"],
        cooldown: 2.8,
        blurb: "A spike of ice bursts up through the trunk.",
      },
      {
        id: "shard",
        name: "Ice Shard",
        say: "ice shard",
        words: ["ice shard", "shards", "shard", "icicle"],
        cooldown: 0.5,
        blurb: "A quick shard that freezes, or shatters what is frozen.",
      },
      {
        id: "shatter",
        name: "Shatter",
        say: "shatter",
        words: ["shatter", "smash", "break"],
        cooldown: 2.5,
        blurb: "Every frozen voxel nearby bursts at once.",
      },
    ]),
  },
  {
    id: "lightning",
    name: "Lightning",
    title: "Stormcaller",
    color: "#ffe14d",
    hex: 0xffe14d,
    words: ["lightning", "lightening", "electric"],
    skills: sk("lightning", [
      {
        id: "chain",
        name: "Chain Lightning",
        say: "chain lightning",
        words: ["chain lightning", "chain", "arc"],
        cooldown: 2,
        blurb: "Strikes the target, then arcs to the trees around it.",
      },
      {
        id: "thunderclap",
        name: "Thunderclap",
        say: "thunderclap",
        words: ["thunderclap", "thunder clap", "thunder", "clap"],
        cooldown: 2.4,
        blurb: "A shockwave around you that blows everything back.",
      },
      {
        id: "smite",
        name: "Smite",
        say: "smite",
        words: ["smite", "lightning bolt", "bolt", "strike"],
        cooldown: 2.6,
        blurb: "One huge bolt that splits a trunk from top to bottom.",
      },
      {
        id: "ball",
        name: "Ball Lightning",
        say: "ball lightning",
        words: ["ball lightning", "plasma ball", "orb", "ball"],
        cooldown: 3,
        blurb: "A slow crackling orb that bores a tunnel through wood.",
      },
      {
        id: "overcharge",
        name: "Overcharge",
        say: "overcharge",
        words: ["overcharge", "overload", "charge"],
        cooldown: 3.5,
        blurb: "Charges the wood with sparks for a moment, then it bursts.",
      },
    ]),
  },
  {
    id: "wind",
    name: "Wind",
    title: "Skydancer",
    color: "#a8e0c8",
    hex: 0xa8e0c8,
    words: ["wind", "air"],
    skills: sk("wind", [
      {
        id: "gust",
        name: "Gust",
        say: "gust",
        words: ["gust", "breeze", "blow"],
        cooldown: 0.9,
        blurb: "Strips the leaves off the side facing you.",
      },
      {
        id: "tornado",
        name: "Tornado",
        say: "tornado",
        words: ["tornado", "twister", "whirlwind"],
        cooldown: 5,
        blurb: "A twister that wanders the grove, ripping up leaves and wood.",
      },
      {
        id: "updraft",
        name: "Updraft",
        say: "updraft",
        words: ["updraft", "uplift", "launch"],
        cooldown: 2.2,
        blurb: "Throws a column of the tree straight up into the sky.",
      },
      {
        id: "slash",
        name: "Air Slash",
        say: "air slash",
        words: ["air slash", "wind slash", "slash"],
        cooldown: 1.4,
        blurb: "A blade of air that cuts the tree down the middle.",
      },
      {
        id: "hurricane",
        name: "Hurricane",
        say: "hurricane",
        words: ["hurricane", "cyclone", "gale"],
        cooldown: 7,
        blurb: "A gale across the whole grove. Leaves fly and fires roar.",
      },
    ]),
  },
];

export const CHAR: Record<CharId, Character> = Object.fromEntries(CHARACTERS.map((c) => [c.id, c])) as Record<
  CharId,
  Character
>;

export const SKILL: Record<SkillId, Skill> = Object.fromEntries(
  CHARACTERS.flatMap((c) => c.skills).map((s) => [s.id, s]),
) as Record<SkillId, Skill>;

export const charColor = (id: CharId) => CHAR[id].color;

/* ── evolution: any two characters fuse into one ── */

const FUSION_NAMES: Record<string, string> = {
  "earth+fire": "Magma",
  "fire+gravity": "Supernova",
  "fire+water": "Steam",
  "fire+ice": "Frostfire",
  "fire+lightning": "Plasma",
  "fire+wind": "Firestorm",
  "earth+gravity": "Tectonic",
  "earth+water": "Quagmire",
  "earth+ice": "Permafrost",
  "earth+lightning": "Magnetite",
  "earth+wind": "Sandstorm",
  "gravity+water": "Maelstrom",
  "gravity+ice": "Comet",
  "gravity+lightning": "Quasar",
  "gravity+wind": "Vortex",
  "ice+water": "Tundra",
  "lightning+water": "Tempest",
  "water+wind": "Typhoon",
  "ice+lightning": "Aurora",
  "ice+wind": "Whiteout",
  "lightning+wind": "Thunderhead",
};

export const fusionKey = (a: CharId, b: CharId) => [a, b].sort().join("+");
export const fusionName = (a: CharId, b: CharId) => FUSION_NAMES[fusionKey(a, b)] ?? `${CHAR[a].name}-${CHAR[b].name}`;
/** how long an evolved form lasts, in seconds */
export const FUSION_SECS = 30;
/** voxels to destroy to fill the evolution meter */
export const EVOLVE_VOXELS = 6000;

/* ── evolved skills: what each fusion can do ── */

/**
 * Every fusion is a reaction between two elements, with five skills of its own, one per hand
 * sign. The sign sets the form (a thrown bolt, a fall from the sky, a beam, a field that keeps
 * working, a cataclysm); the reaction sets what it does to wood. Names are the fusion's own.
 */
export interface Evolved {
  key: string;
  slot: number;
  name: string;
  blurb: string;
  cooldown: number;
  words: string[];
}

const FORM = [
  "A thrown bolt.",
  "Falls from the sky.",
  "A beam you sweep across the trees.",
  "Leaves a field that keeps working.",
  "The whole reaction at once.",
];
const EVOLVED_COOLDOWN = [0.7, 3, 2.6, 5, 10];

const REACTIONS: Record<string, { line: string; skills: [string, string, string, string, string] }> = {
  "earth+fire": { line: "Molten rock: it leaves pools of lava that keep burning into the wood.", skills: ["Lava Bomb", "Magma Meteor", "Lava Jet", "Lava Pool", "Volcano"] },
  "fire+gravity": { line: "A small star: it pulls everything in, then bursts into flame.", skills: ["Star Shard", "Falling Star", "Solar Beam", "Gravity Furnace", "Supernova"] },
  "fire+water": { line: "Scalding steam: it puts fires out but strips leaves and softens bark.", skills: ["Scald", "Steam Bomb", "Steam Jet", "Sauna", "Geyser Field"] },
  "fire+ice": { line: "Thermal shock: wood freezes, then catches fire, and cracks apart.", skills: ["Frostfire Bolt", "Thermal Comet", "Frostfire Ray", "Thaw Field", "Thermal Shock"] },
  "fire+lightning": { line: "Plasma: it arcs to the nearest wood and sets every arc alight.", skills: ["Plasma Bolt", "Plasma Fall", "Plasma Cutter", "Plasma Field", "Plasma Storm"] },
  "fire+wind": { line: "Fire on the wind: it spins up whirls of flame that wander and spread.", skills: ["Ember Gust", "Fire Rain", "Flame Gale", "Fire Whirl", "Firestorm"] },
  "earth+gravity": { line: "Stone that orbits: it lifts rock, then slams it down.", skills: ["Orbit Stone", "Gravity Boulder", "Rock Lance", "Rock Orbit", "Tectonic Crush"] },
  "earth+water": { line: "Mud: it eats away at the base of trunks until they topple.", skills: ["Mud Ball", "Mudslide", "Mud Jet", "Sinkhole", "Landslide"] },
  "earth+ice": { line: "Frozen ground: spikes of ice burst up and split the wood.", skills: ["Frost Stone", "Glacier Drop", "Ice Lance", "Frozen Ground", "Permafrost"] },
  "earth+lightning": { line: "Charged iron: shards fly like rails and bore straight through.", skills: ["Rail Shard", "Iron Fall", "Rail Beam", "Magnet Field", "Magnetic Storm"] },
  "earth+wind": { line: "Blown sand: it scours bark and leaves away layer by layer.", skills: ["Sand Blast", "Dune Fall", "Sand Jet", "Dust Devil", "Sandstorm"] },
  "gravity+water": { line: "A whirlpool: it drags leaves and wood in and under.", skills: ["Tide Orb", "Water Well", "Undertow", "Whirlpool", "Maelstrom"] },
  "gravity+ice": { line: "A comet's core: it freezes a wide patch, then shatters it.", skills: ["Ice Comet", "Comet Fall", "Frost Ray", "Cold Well", "Comet Shower"] },
  "gravity+lightning": { line: "A quasar: columns of energy cut straight down through the tree.", skills: ["Ion Orb", "Pulsar", "Quasar Beam", "Ion Well", "Quasar"] },
  "gravity+wind": { line: "A vacuum: it sucks leaves and loose wood toward its centre.", skills: ["Vacuum Orb", "Downburst", "Suction", "Vortex", "Black Gale"] },
  "ice+water": { line: "Hail: a barrage of ice that freezes and chips at once.", skills: ["Hailstone", "Ice Floe", "Freezing Spray", "Frost Field", "Frozen Tide"] },
  "lightning+water": { line: "Charged water: the current runs from tree to tree.", skills: ["Storm Bolt", "Thunder Rain", "Charged Torrent", "Storm Pool", "Tempest"] },
  "water+wind": { line: "A waterspout: spinning water that strips and drowns the flames.", skills: ["Spray Shot", "Rain Burst", "Water Gale", "Waterspout", "Typhoon"] },
  "ice+lightning": { line: "Light through ice: frozen wood catches the light and splinters.", skills: ["Prism Bolt", "Crystal Fall", "Aurora Beam", "Prism Field", "Aurora"] },
  "ice+wind": { line: "Driving snow: everything freezes, and the frozen leaves tear away.", skills: ["Snow Shot", "Snow Slide", "Frost Gale", "Blizzard Field", "Whiteout"] },
  "lightning+wind": { line: "A storm cloud: it drifts over and strikes again and again.", skills: ["Spark Gust", "Thunderfall", "Arc Gale", "Thundercloud", "Thunderhead"] },
};

/** the evolved skill a fusion fires for a hand sign */
export function evolvedSkill(a: CharId, b: CharId, slot: number): Evolved {
  const key = fusionKey(a, b);
  const r = REACTIONS[key];
  const name = r?.skills[slot] ?? `${CHAR[a].skills[slot].name} + ${CHAR[b].skills[slot].name}`;
  return {
    key,
    slot,
    name,
    blurb: `${FORM[slot]} ${r?.line ?? ""}`.trim(),
    cooldown: EVOLVED_COOLDOWN[slot],
    words: [name.toLowerCase()],
  };
}

/** the reaction in one line, for the picker */
export const reactionLine = (a: CharId, b: CharId) => REACTIONS[fusionKey(a, b)]?.line ?? "";

/** which of a fusion's skills a spoken phrase names, if any */
export function evolvedSlotIn(a: CharId, b: CharId, phrase: string) {
  const text = phrase.toLowerCase().replace(/\s+/g, " ");
  for (let slot = 4; slot >= 0; slot--) if (text.includes(evolvedSkill(a, b, slot).words[0])) return slot;
  return -1;
}

/* ── voice: one regex for every spoken word, longest first ── */

export type Command = { kind: "skill"; id: SkillId } | { kind: "char"; id: CharId } | { kind: "evolve" };

const WORDS = new Map<string, Command>();
for (const w of ["evolve", "evolution", "fuse", "fusion", "merge"]) WORDS.set(w, { kind: "evolve" });
for (const c of CHARACTERS) {
  for (const w of c.words) WORDS.set(w, { kind: "char", id: c.id });
  for (const s of c.skills) for (const w of s.words) WORDS.set(w, { kind: "skill", id: s.id });
}
const SORTED = [...WORDS.keys()].sort((a, b) => b.length - a.length);
const WORD_RE = new RegExp(`\\b(${SORTED.map((w) => w.replace(/ /g, "\\s+")).join("|")})\\b`, "gi");

/** every skill or character named in a phrase, in the order it was said */
export function commandsInPhrase(text: string): { cmd: Command; word: string }[] {
  const out: { cmd: Command; word: string }[] = [];
  for (const m of text.toLowerCase().matchAll(WORD_RE)) {
    const word = m[1].replace(/\s+/g, " ");
    const cmd = WORDS.get(word);
    if (cmd) out.push({ cmd, word });
  }
  return out;
}
