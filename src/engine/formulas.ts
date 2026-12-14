// PokeCalc — Gen 5 base damage formula (PokeMMO)
// Reference: https://bulbapedia.bulbagarden.net/wiki/Damage#Generation_V

import { StatName, NATURE_CHART } from './types';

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
