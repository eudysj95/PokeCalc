// PokeCalc — Gen 5 base damage formula (PokeMMO)
// Reference: https://bulbapedia.bulbagarden.net/wiki/Damage#Generation_V

import { StatName, NATURE_CHART, Weather, StatusName } from './types';

/**
 * Gen 5 base damage formula:
 * floor(floor(floor(2 * level / 5 + 2) * power * attack / defense) / 50) + 2)
 *
 * Critical hit: if crit, attack/defense stats swap to use the better
 * offensive stat and worse defensive stat respectively.
 */
export function calcBaseDamage(
  level: number,
  power: number,
  attack: number,
  defense: number,
): number {
  if (power === 0 || attack === 0 || defense === 0) return 0;

  const levelFactor = Math.floor((2 * level) / 5 + 2);
  const numerator = Math.floor(Math.floor(levelFactor * power * attack) / defense);
  return Math.floor(numerator / 50) + 2;
}

/**
 * Calculate a single stat from base + IV + EV + nature modifier.
 *
 * HP formula: floor(((2 * base + IV + floor(EV/4)) * level / 100) + level + 10)
 * Other stats: floor(((2 * base + IV + floor(EV/4)) * level / 100) + 5) * nature
 */
export function calcStat(
  statName: StatName,
  base: number,
  iv: number,
  ev: number,
  level: number,
  natureMultiplier: 1.1 | 1.0 | 0.9 = 1.0,
): number {
  const evFactor = Math.floor(ev / 4);
  const raw = Math.floor(((2 * base + iv + evFactor) * level) / 100);

  if (statName === 'hp') {
    return raw + level + 10;
  }

  return Math.floor((raw + 5) * natureMultiplier);
}

/**
 * Get the nature multiplier for a given stat based on nature name.
 */
export function getNatureMultiplier(
  nature: string,
  stat: StatName,
): 1.1 | 1.0 | 0.9 {
  const entry = NATURE_CHART[nature as keyof typeof NATURE_CHART];
  if (!entry) return 1.0;

  if (entry.increase === stat) return 1.1;
  if (entry.decrease === stat) return 0.9;
  return 1.0;
}

/**
 * Stat stage multiplier (Gen 5 formula):
 *   +n → (2 + n) / 2   (e.g. +1 → 1.5, +6 → 4)
 *   -n → 2 / (2 - n)   (e.g. -1 → 2/3, -6 → 0.25)
 * Stages are clamped to the legal -6..+6 range.
 */
export function getStageMultiplier(stage: number): number {
  const s = Math.max(-6, Math.min(6, Math.round(stage)));
  return s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
}

// ── Gen 5 rounding helpers (ported from smogon/damage-calc util.ts) ──────────

/**
 * Game Freak rounds DOWN on .5 (not the usual half-up).
 */
export function pokeRound(num: number): number {
  return num % 1 > 0.5 ? Math.ceil(num) : Math.floor(num);
}

/** 16-bit overflow wrap (damage cap). */
export function OF16(n: number): number {
  return n > 65535 ? n % 65536 : n;
}

/** 32-bit overflow wrap. */
export function OF32(n: number): number {
  return n > 4294967295 ? n % 4294967296 : n;
}

/**
 * Chain integer modifier(s) with intermediate rounding (gen56 chainMods).
 * M starts at 4096 (= 1.0); each mod folds in with round-half-up at 1/4096
 * precision, then the result is clamped to [lowerBound, upperBound].
 *
 * Chain bounds used by the engine:
 * - base power: chainMods(bpMods, 41, 2097152)
 * - attack/defense: chainMods(statMods, 410, 131072)
 * - final: chainMods(finalMods, 41, 131072)
 */
export function chainMods(mods: number[], lowerBound: number, upperBound: number): number {
  let M = 4096;
  for (const mod of mods) {
    if (mod !== 4096) {
      M = (M * mod + 2048) >> 12;
    }
  }
  return Math.max(Math.min(M, upperBound), lowerBound);
}

/**
 * Per-roll final damage (gen56 getFinalDamage). ORDER MATTERS:
 * 1. random factor floor(base * (85 + i) / 100) — applied FIRST
 * 2. STAB (integer mod / 4096, result stays fractional until pokeRound)
 * 3. type effectiveness: floor(pokeRound(x) * effectiveness)
 * 4. burn: floor(x / 2)
 * 5. final modifier chain: pokeRound(max(1, x * finalMod / 4096)), OF16-wrapped
 *
 * Applying the whole modifier product before the roll (the old pipeline)
 * floors at the wrong point and drifts ±1-3 damage from Showdown.
 */
export function getFinalDamage(
  baseAmount: number,
  i: number,
  effectiveness: number,
  isBurned: boolean,
  stabMod: number,
  finalMod: number,
): number {
  let damageAmount = Math.floor(OF32(baseAmount * (85 + i)) / 100);
  // Skip a no-op STAB so overflow math stays exact (DaWoblefet)
  if (stabMod !== 4096) damageAmount = OF32(damageAmount * stabMod) / 4096;
  damageAmount = Math.floor(OF32(pokeRound(damageAmount) * effectiveness));
  if (isBurned) damageAmount = Math.floor(damageAmount / 2);
  return OF16(pokeRound(Math.max(1, OF32(damageAmount * finalMod) / 4096)));
}

/**
 * Fixed-damage moves (gen56 handleFixedDamageMoves): flat damage that
 * ignores power, attack, STAB and the random roll. Type immunities still
 * apply (checked before this in calculate()).
 * Psywave is intentionally not handled — its damage is random per use.
 */
export function getFixedDamage(moveName: string, level: number): number {
  if (moveName === 'Seismic Toss' || moveName === 'Night Shade') return level;
  if (moveName === 'Dragon Rage') return 40;
  if (moveName === 'Sonic Boom') return 20;
  return 0;
}

/**
 * Effective Speed for turn order (gen56 getFinalSpeed):
 * stat stages, then Tailwind x2 and the weather/status boosts
 * (Chlorophyll/Sand Rush/Swift Swim x2 in their weather, else Quick Feet
 * x1.5 while statused), Choice Scarf x1.5, and finally paralysis /2
 * unless Quick Feet. Clamped to the gen5 cap of 10000.
 */
export function getEffectiveSpeed(args: {
  base: number;
  iv: number;
  ev: number;
  level: number;
  nature: string;
  stage?: number;
  ability?: string;
  item?: string;
  status?: StatusName;
  tailwind?: boolean;
  weather?: Weather;
}): number {
  const { base, iv, ev, level, nature, stage = 0, ability, item, status, tailwind, weather } = args;

  let speed = calcStat('speed', base, iv, ev, level, getNatureMultiplier(nature, 'speed'));
  speed = Math.floor(speed * getStageMultiplier(stage));

  const abil = (ability ?? '').toUpperCase();
  const itemUpper = (item ?? '').toUpperCase();

  if (tailwind) speed = Math.floor(speed * 2);

  if (
    (abil === 'CHLOROPHYLL' && weather === 'sun') ||
    (abil === 'SAND RUSH' && weather === 'sand') ||
    (abil === 'SWIFT SWIM' && weather === 'rain')
  ) {
    speed = Math.floor(speed * 2);
  } else if (abil === 'QUICK FEET' && status) {
    speed = Math.floor(speed * 1.5);
  }

  if (itemUpper === 'CHOICE SCARF') speed = Math.floor(speed * 1.5);

  // Paralysis halves Speed; Quick Feet ignores the drop (gen56 applies last)
  if (status === 'par' && abil !== 'QUICK FEET') speed = Math.floor(speed / 2);

  return Math.max(0, Math.min(10000, speed));
}
