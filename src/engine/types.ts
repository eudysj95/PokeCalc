// PokeCalc — Core type definitions
// Gen 5 / PokeMMO: 17 types (no Fairy)

export const TYPE_NAMES = [
  'NORMAL',
  'FIRE',
  'WATER',
  'GRASS',
  'ELECTRIC',
  'ICE',
  'FIGHTING',
  'POISON',
  'GROUND',
  'FLYING',
  'PSYCHIC',
  'BUG',
  'ROCK',
  'GHOST',
  'DRAGON',
  'DARK',
  'STEEL',
] as const;

export type TypeName = (typeof TYPE_NAMES)[number];

export type StatName = 'hp' | 'attack' | 'defense' | 'spattack' | 'spdefense' | 'speed';

export type NatureName =
  | 'hardy' | 'lonely' | 'adamant' | 'naughty'
  | 'bold' | 'docile' | 'impish' | 'lax'
  | 'timid' | 'hasty' | 'serious' | 'jolly' | 'naive'
  | 'modest' | 'mild' | 'quiet' | 'bashful' | 'rash'
  | 'relaxed' | 'sassy' | 'careful' | 'quirky'
  | 'brave' | 'calm' | 'gentle';

// Nature modifiers: +10% / -10% / neutral (0)
export const NATURE_CHART: Record<NatureName, { increase: StatName | null; decrease: StatName | null }> = {
  hardy:   { increase: null,         decrease: null },
  lonely:  { increase: 'attack',     decrease: 'defense' },
  brave:   { increase: 'attack',     decrease: 'speed' },
  adamant: { increase: 'attack',     decrease: 'spattack' },
  naughty: { increase: 'attack',     decrease: 'spdefense' },
  bold:    { increase: 'defense',    decrease: 'attack' },
  docile:  { increase: null,         decrease: null },
  relaxed: { increase: 'defense',    decrease: 'speed' },
  impish:  { increase: 'defense',    decrease: 'spattack' },
  lax:     { increase: 'defense',    decrease: 'spdefense' },
  timid:   { increase: 'speed',      decrease: 'attack' },
  hasty:   { increase: 'speed',      decrease: 'defense' },
  serious: { increase: null,         decrease: null },
  jolly:   { increase: 'speed',      decrease: 'spattack' },
  naive:   { increase: 'speed',      decrease: 'spdefense' },
  modest:  { increase: 'spattack',   decrease: 'attack' },
  mild:    { increase: 'spattack',   decrease: 'defense' },
  quiet:   { increase: 'spattack',   decrease: 'speed' },
  bashful: { increase: null,         decrease: null },
  rash:    { increase: 'spattack',   decrease: 'spdefense' },
  calm:    { increase: 'spdefense',  decrease: 'attack' },
  gentle:  { increase: 'spdefense',  decrease: 'defense' },
  sassy:   { increase: 'spdefense',  decrease: 'speed' },
  careful: { increase: 'spdefense',  decrease: 'spattack' },
  quirky:  { increase: null,         decrease: null },
};

export type Weather = 'rain' | 'sun' | 'sand' | 'hail' | 'snow';
export type Terrain = 'electric' | 'grassy' | 'psychic';

/** Major status conditions (Showdown IDs). Omitted means no status. */
export type StatusName = 'brn' | 'par' | 'psn' | 'tox' | 'slp' | 'frz';

export interface PokemonInput {
  speciesId: number;
  level: number;
  nature: NatureName;
  evs: Partial<Record<StatName, number>>;
  ivs: Partial<Record<StatName, number>>;
  item?: string;
  ability?: string;
  isCritical?: boolean;
  /** Combat stat stages (-6..+6); omitted means 0. */
  stages?: Partial<Record<StatName, number>>;
  /** Major status condition; omitted means no status. */
  status?: StatusName;
  /**
   * Current HP in absolute values; omitted means full HP.
   * Affects Multiscale, Blaze/Torrent/Overgrow/Swarm and the KO chance.
   */
  currentHp?: number;
}

export interface MoveInput {
  moveId: number;
  isStar?: boolean; // PokeMMO star move override
  /**
   * Hidden Power chosen type (PokeMMO: fixed 60 BP, type freely chosen and
   * NOT tied to IVs). Ignored for other moves; NORMAL is not a legal choice.
   */
  hiddenPowerType?: TypeName;
}

export interface FieldState {
  weather?: Weather;
  terrain?: Terrain;
  attackerSide: {
    isReflect?: boolean;
    isLightScreen?: boolean;
    isTailwind?: boolean;
  };
  defenderSide: {
    isReflect?: boolean;
    isLightScreen?: boolean;
    isTailwind?: boolean;
  };
}

export interface DamageResult {
  rolls: number[];    // 16 damage rolls (Gen 5 random factor). For multi-hit
                      // moves these are PER-HIT rolls; min/max below are totals.
  min: number;        // Min total damage (multi-hit: minHits × rolls[0])
  max: number;        // Max total damage (multi-hit: maxHits × rolls[15])
  koPct: number;      // 0–100, computed against the defender's current HP
  defenderHp: number; // Defender's max HP (0 when unknown)
  /** Hit-count range for multi-hit moves (e.g. [2, 5]); omitted otherwise. */
  hits?: [number, number];
  /** Defender's current HP when set (below max); omitted at full HP. */
  defenderCurrentHp?: number;
  /** Effective speeds (stages/status/items/tailwind/weather applied). */
  attackerSpeed?: number;
  defenderSpeed?: number;
  /** Species name of the faster side; undefined on a speed tie. */
  fasterName?: string;
  description: string;
}

export interface PokemonData {
  id: number;
  name: string;
  nameEs?: string;
  types: TypeName[];
  baseStats: Record<StatName, number>;
  /** Not fully evolved — can still evolve (Eviolite marker). */
  nfe?: boolean;
  abilities: string[]; // regular abilities first, hidden ability (if any) last
  learnset: number[]; // move IDs this Pokemon can learn
}

export interface MoveData {
  id: number;
  name: string;
  type: TypeName;
  category: 'physical' | 'special' | 'status';
  basePower: number;
  accuracy: number;
  pp: number;
  priority: number;
  isStar?: boolean;
  starBasePower?: number;
  /** Multi-hit move: fixed count (2) or [min, max] (Showdown `multihit`). */
  multihit?: number | [number, number];
  /** Battle flags from Showdown data (punch/slicing/contact/...). */
  flags?: MoveFlags;
  /** Move has a secondary effect (Sheer Force marker). */
  hasSecondary?: boolean;
  description?: string;
}

/** Subset of Showdown move flags used by the engine. */
export interface MoveFlags {
  contact?: boolean;
  punch?: boolean;
  bullet?: boolean;
  sound?: boolean;
  slicing?: boolean;
  pulse?: boolean;
  bite?: boolean;
  recoil?: boolean;
  /** Jump Kick / High Jump Kick crash damage (Reckless marker). */
  crash?: boolean;
}

export interface ItemData {
  id: number;
  name: string;
  nameEs?: string;
  description?: string;
}

export interface AbilityData {
  name: string;
  nameEs?: string;
  description?: string;
}

export const DEFAULT_FIELD: FieldState = {
  attackerSide: {},
  defenderSide: {},
};
