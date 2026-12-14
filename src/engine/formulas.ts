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

/**
 * Apply the random factor for Gen 5.
 * Each damage roll is multiplied by a random integer in [85, 100] / 100.
 * Returns all 16 possible rolls (85 through 100).
 */
export function getRandomRolls(baseDamage: number): number[] {
  const rolls: number[] = [];
  for (let i = 85; i <= 100; i++) {
    rolls.push(Math.floor((baseDamage * i) / 100));
  }
  return rolls;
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
