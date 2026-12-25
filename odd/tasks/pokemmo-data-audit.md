# pokemmo-data-audit

Audit the remaining dataset layers against the local PokeMMO sources, fix stale
items/moves/type-chart data, and make Hidden Power's chosen type selectable and
visible for the Pokémon using it.
Branch: `fix/pokemmo-data-audit`.

## Specs

- **S1** — `"verifica que no pase lo mismo con otra información de la app como los objetos y no se que más (ya que tanto movs como habilidades tenían problemas similares)"`
- **S2** — `"hay un mov llamado "poder oculto", es tipo normal pero en el juego se puede elegir el tipo de preferencia para los pokes que aprenden ese mov, por eso ese mov debería poder elegirse el tipo que está usando en ese momento el poke y no solamente tipo normal"`

## Tasks

- **T1** (S1) Audit and align remaining data: type chart, items list, moves stats and Hidden Power description; tests — worker — `cc29a94`
- **T2** (S2) Shared Hidden Power type selector in calculator and team editor; MovePicker shows effective type; save preserves type — worker — `0832ca3`
- **T3** (S1, S2) Full verification (`npx jest --runInBand`, `npx tsc --noEmit`) and report — `docs` commit

## Log

- **L1** (user): "verifica que no pase lo mismo con otra información de la app como los objetos y no se que más (ya que tanto movs como habilidades tenían problemas similares), aparte de eso, hay un mov llamado "poder oculto", es tipo normal pero en el juego se puede elegir el tipo de preferencia para los pokes que aprenden ese mov, por eso ese mov debería poder elegirse el tipo que está usando en ese momento el poke y no solamente tipo normal"
- **L2** (evidence, explorer audit):
  - Sources: `scripts/source/pokemmo-monsters.json` (720 entries: 649 base + 18 forms + 53 event/boss), `pokemmo-skills.json` (559 skills), `pokemmo-move-es.json` (559), `mmoshowdown/`. No local PokeMMO item table, item-ES map or species-ES map.
  - Items: 276 generated = 263 gen<=5 Showdown + 13 hardcoded PokeMMO; contained 13 Gen2-only items excluded by mmoshowdown's PokeMMO list (`Berry`, `Berserk Gene`, 8 berries, `Pink Bow`, `Polkadot Bow`, `PRZ/PSN Cure Berry`). 27 wild-held non-battle items (Everstone, Lucky Egg, Potion, shards, treasures, etc.) are absent from Showdown battle-item data; 4 PokeMMO-added items lack descriptions; ES comes from Showdown `es-items.ts`.
  - Moves: 571 output (563 base + 8 star). Against PokeMMO skills: type/category/priority 0 mismatches; basePower diff Mist Ball 70 vs 95; accuracy Roar/Whirlwind 100 vs 101; PP Heal Order 10 vs 5; other diffs are variable/OHKO sentinel 1 vs 0. 4 PokeMMO-exclusive moves present; ES 559/559 PokeMMO map; Hidden Power description was stale (IV-based 30–70).
  - Species: 649 base types and stats already match PokeMMO client (0 mismatches); abilities fixed previously. Forms follow 2013 Showdown (46) and differ from PokeMMO client's form list; 27 unobtainable base species still listed (calculator choice). No PokeMMO species-ES map locally.
  - Type chart: `GHOST` and `DARK` attacking `STEEL` were missing `0.5` (2 cells wrong vs PokeMMO BW chart).
  - Abilities: 170 catalog entries; 6 new PokeMMO abilities lack descriptions; `Simple` has no `nameEs` because EN==ES.
- **L3** (implementation):
  - T1: removed 13 illegal Gen2 items from generator; aligned all 559 PokeMMO skills to client stats (type/category/priority/basePower >1/accuracy/PP); updated Hidden Power description; fixed Ghost/Dark vs Steel; added RED-first tests (move stats, item exclusions, type chart, Hidden Power description). Regenerated data: items 263, moves 571, species 695, abilities 170; 0 skill alignment diffs.
  - T2: added shared `HiddenPowerTypePicker` (16 types, Normal excluded), used in `CalculatorPanel` and `TeamMemberEditor`; `MovePicker` displays the chosen effective Hidden Power type/color; team editor preserves `hiddenPowerType` on edit/save. Engine/import/export already supported `MoveInput.hiddenPowerType`.
- **L4** (verification): `node scripts/generate-dataset.mjs` succeeded; `npx jest --runInBand` 19 suites / 323 tests passed; `npx tsc --noEmit` clean. No component-level test harness exists, so the UI wiring was verified by typecheck, diff inspection and existing hidden-power import/export tests.
- **L5** (delivery notes): branch `fix/pokemmo-data-audit` includes `887ba12` (previous species-abilities/PokeMMO ability picker fix), `cc29a94` (T1, ~? lines), `0832ca3` (T2), and the docs commit; total branch slice exceeds ~400 lines (617 authored lines across 3 code commits including the prior abilities slice). No push, APK build, or release performed. Remaining unverifiable/unfixed gaps: no local PokeMMO item/ability ES translation source; 27 non-battle PokeMMO held items and PokeMMO-client-only forms not modeled; 6 ability descriptions and 52 item descriptions missing.
