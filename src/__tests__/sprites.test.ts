// PokeCalc — sprite URL mapping
// Battle formes carry synthetic ids (>= 7000) that PokeAPI sprite URLs reject,
// so they must resolve back to their base species' national dex number.

import { getAllPokemon, nationalDexId } from '../data/pokemon';
import { spriteUrl } from '../data/sprites';

const SPRITE_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

describe('nationalDexId', () => {
  it('maps base species to their own id', () => {
    expect(nationalDexId(25)).toBe(25); // Pikachu
    expect(nationalDexId(485)).toBe(485); // Heatran
  });

  it('maps battle formes to their base species dex number', () => {
    expect(nationalDexId(7004)).toBe(386); // Deoxys-Attack
    expect(nationalDexId(7000)).toBe(172); // Pichu-Spiky-eared
    expect(nationalDexId(7001)).toBe(351); // Castform-Rainy
  });

  it('resolves every forme in the dataset to a base dex number', () => {
    const formes = getAllPokemon().filter((p) => p.id >= 7000);
    expect(formes.length).toBeGreaterThan(0);
    for (const forme of formes) {
      expect(nationalDexId(forme.id)).toBeLessThan(7000);
    }
  });

  it('returns undefined for unknown ids', () => {
    expect(nationalDexId(0)).toBeUndefined();
    expect(nationalDexId(999999)).toBeUndefined();
  });
});

describe('spriteUrl', () => {
  it('builds the PokeAPI raw URL', () => {
    expect(spriteUrl(25)).toBe(`${SPRITE_BASE}/25.png`);
    expect(spriteUrl(7004)).toBe(`${SPRITE_BASE}/386.png`);
  });

  it('never emits a synthetic forme id', () => {
    for (const id of [7000, 7001, 7004, 7045]) {
      expect(nationalDexId(id)).toBeLessThan(7000);
      expect(spriteUrl(id)).toBe(`${SPRITE_BASE}/${nationalDexId(id)}.png`);
    }
  });

  it('returns null without a dex number', () => {
    expect(spriteUrl(0)).toBeNull();
    expect(spriteUrl(999999)).toBeNull();
  });
});
