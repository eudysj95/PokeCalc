// PokeCalc — Golden damage values vs smogon/damage-calc (gen56)
//
// These are ABSOLUTE values reproduced from the Showdown reference calc for
// the matchup reported by the friend (Chansey vs Breloom, L50) — not ratio
// tolerances. They pin the staged-pipeline fix:
//   - Bug A: fixed-damage moves (Seismic Toss → flat level damage)
//   - Bug B: multi-hit totals (Bullet Seed → 2-5 hit range)
//   - Bug C: modifier stage rounding (Mach Punch 190-226, CC 377-447)
//
// Reference setup (calc.pokemonshowdown.com, Breloom Adamant 252 Atk
// Technician + Life Orb vs Chansey Bold 252 Def Eviolite, both L50):
//   Mach Punch:   190-226 (58.2-69.3%)
//   Close Combat: 377-447 (115.6-137.1%)
//   Seismic Toss (Chansey): 50 flat
//   Bullet Seed: multi-hit range (single-hit per roll: 60-71)

import { calculate } from '../engine/index';
import { PokemonInput } from '../engine/types';

/** Showdown's damage % display truncates to 1 decimal (58.28 → 58.2). */
const pct = (dmg: number, hp: number) => (Math.floor((dmg / hp) * 1000) / 10).toFixed(1);

const breloom: PokemonInput = {
  speciesId: 286, // Breloom
  level: 50,
  nature: 'adamant',
  evs: { attack: 252 },
  ivs: { attack: 31 },
  ability: 'Technician',
  item: 'Life Orb',
};

const chansey: PokemonInput = {
  speciesId: 113, // Chansey
  level: 50,
  nature: 'bold',
  evs: { defense: 252, hp: 4 }, // standard spread → 326 HP (matches screenshot)
  ivs: { defense: 31 },
  item: 'Eviolite',
};

describe('golden: Breloom (Technician + Life Orb) vs Chansey (Eviolite) L50', () => {
  it('Mach Punch: 190-226 (58.2-69.3%)', () => {
    const r = calculate(breloom, chansey, { moveId: 183 });
    expect(r.min).toBe(190);
    expect(r.max).toBe(226);
    expect(r.defenderHp).toBe(326);
    expect(pct(r.min, r.defenderHp)).toBe('58.2');
    expect(pct(r.max, r.defenderHp)).toBe('69.3');
  });

  it('Close Combat: 377-447 (115.6-137.1%)', () => {
    const r = calculate(breloom, chansey, { moveId: 370 });
    expect(r.min).toBe(377);
    expect(r.max).toBe(447);
    expect(pct(r.min, r.defenderHp)).toBe('115.6');
    expect(pct(r.max, r.defenderHp)).toBe('137.1');
  });

  it('Bullet Seed: per-hit 60-71, totals across 2-5 hits', () => {
    const r = calculate(breloom, chansey, { moveId: 331 });
    // per-hit rolls (Technician 25→37 BP chain, STAB, Life Orb)
    expect(r.rolls[0]).toBe(60);
    expect(r.rolls[15]).toBe(71);
    // totals: 2×min roll … 5×max roll
    expect(r.min).toBe(120);
    expect(r.max).toBe(355);
    expect(r.hits).toEqual([2, 5]);
    // KO chance uses the hit-count distribution (35/35/15/15)
    expect(r.koPct).toBeGreaterThan(0);
    expect(r.koPct).toBeLessThan(100);
  });
});

describe('golden: fixed-damage moves (bug A)', () => {
  it('Seismic Toss from Chansey vs Breloom: flat 50 (= level)', () => {
    const r = calculate(chansey, breloom, { moveId: 69 });
    expect(r.min).toBe(50);
    expect(r.max).toBe(50);
    expect(r.rolls).toHaveLength(16);
    expect(r.rolls.every((v) => v === 50)).toBe(true);
    // 50 vs Breloom 135 HP — not a KO
    expect(r.defenderHp).toBe(135);
    expect(r.koPct).toBe(0);
  });

  it('Night Shade deals level damage', () => {
    const r = calculate(chansey, breloom, { moveId: 101 });
    expect(r.min).toBe(50);
    expect(r.max).toBe(50);
  });

  it('Dragon Rage always deals 40', () => {
    const r = calculate(breloom, chansey, { moveId: 82 });
    expect(r.min).toBe(40);
    expect(r.max).toBe(40);
  });

  it('Sonic Boom always deals 20', () => {
    const r = calculate(breloom, chansey, { moveId: 49 });
    expect(r.min).toBe(20);
    expect(r.max).toBe(20);
  });

  it('fixed damage still respects type immunity', () => {
    // Normal move (Seismic Toss is Fighting — use Night Shade vs Normal-immune
    // nothing; instead: Sonic Boom (Normal) vs a Ghost)
    const gengar = { ...chansey, speciesId: 94 }; // Ghost/Poison
    const r = calculate(breloom, gengar, { moveId: 49 }); // Sonic Boom
    expect(r.max).toBe(0);
    expect(r.description).toContain('no effect');
  });
});

describe('golden: multi-hit KO chance (bug B)', () => {
  it('Bullet Seed KO chance is between single-hit and guaranteed', () => {
    // Single hit max is 71 vs 326 HP → 0%; 5 hits max is 355 → can KO
    const singleHitMax = 71;
    expect(singleHitMax).toBeLessThan(326);

    const r = calculate(breloom, chansey, { moveId: 331 });
    // Exact chance: P(total >= 326) over hit counts 2-5 (35/35/15/15)
    // 2 hits: impossible (max 142); 3 hits: impossible (max 213);
    // 4 hits: needs ~81.5/hit — only top rolls; 5 hits: needs 65.2/hit
    expect(r.koPct).toBeGreaterThan(0);
    expect(r.koPct).toBeLessThanOrEqual(15 + 15); // at most the 4+5 hit mass
  });
});
