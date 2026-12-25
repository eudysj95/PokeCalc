#!/usr/bin/env node
/**
 * Regenerates PokeCalc datasets — PokeMMO-accurate.
 *
 * Sources (fetched into scripts/source/ on demand, gitignored):
 *   old-*.js        — Pokémon Showdown @ 2013-08-18 (BW2 era): the gen-5 baseline
 *                     PokeMMO runs on (no Fairy type, no gen6+ content).
 *   cur-*.ts        — current Pokémon Showdown: modern display names, acc/pp,
 *                     item/ability lists.
 *   es-*.ts         — current Showdown Spanish text (official game translations).
 *   mmoshowdown/    — community PokeMMO damage calc (github.com/PokeMMO-Showdown/
 *                     mmoshowdown-damage-calc): POKEMMO_PATCH + POKEMMO_SPECIES_PATCH
 *                     with PokeMMO's verified move powers and base-stat changes,
 *                     plus its PokeMMO-legal item/ability additions.
 *   pokemmo-monsters.json / pokemmo-skills.json — PokeMMO client export
 *                     (github.com/Team-Porygon-PokeMMO/PokeMMO-Data): source of
 *                     species abilities, species learnsets and PokeMMO move list/names.
 *   pokemmo-move-es.json — PokeMMO Spanish move names (Gen 5-era official
 *                     names, e.g. Amortiguador), from
 *                     github.com/F-l-a/Alphapedia-translations.
 *
 * Outputs:
 *   src/data/raw/monsters.json   — 649 species + 46 formes (PokeMMO stat patches,
 *                                  abilities, learnsets, nameEs)
 *   src/data/raw/moves.json      — BW2 moves + PokeMMO power patches + 4 PokeMMO
 *                                  exclusive moves + 8 star moves
 *   src/data/raw/items.json      — gen-5 items + PokeMMO-added items
 *   src/data/raw/abilities.json  — abilities used by species (PokeMMO client +
 *                                  formes) with modern ES names
 *   src/i18n/moves-es.json       — EN → ES move names (incl. star variants)
 *
 * Usage: npm run generate:data
 */
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const SOURCE = path.join(__dirname, 'source');

const RAW_BASE = 'https://raw.githubusercontent.com/smogon/pokemon-showdown';
const OLD_COMMIT = 'f2f973fe299f09a5e365d969c83ae8e4dd1cbe20'; // 2013-08-18, pre-XY
const MMO_REPO = 'https://github.com/PokeMMO-Showdown/mmoshowdown-damage-calc.git';
const OLD_FILES = ['moves', 'pokedex', 'abilities', 'items', 'learnsets'];
const ES_FILES = ['moves', 'items', 'abilities', 'pokedex'];
const CUR_FILES = ['moves', 'abilities', 'items'];
// PokeMMO client exports (community: Team-Porygon-PokeMMO/PokeMMO-Data).
// monsters.json carries the real PokeMMO learnsets (level/egg/tutor/TM/event)
// and skills.json the PokeMMO move list (client-English names, e.g. Softboiled).
const POKEMMO_DATA_BASE = 'https://raw.githubusercontent.com/Team-Porygon-PokeMMO/PokeMMO-Data/main';
// PokeMMO Spanish move names (community translation map for PokeMMO tools).
// PokeMMO keeps the older Gen 5 ES names, not Showdown's modern official ES.
const POKEMMO_MOVE_ES_URL = 'https://raw.githubusercontent.com/F-l-a/Alphapedia-translations/main/es/move-es.json';

// PokeMMO-added items (from the community calc's forum announcement).
const POKE_MMO_ITEMS = [
  'Assault Vest', 'Clear Amulet', 'Covert Cloak', 'Heavy-Duty Boots', 'Eject Pack',
  'Loaded Dice', 'Luminous Moss', 'Punching Glove', 'Room Service', 'Safety Goggles',
  'Snowball', 'Throat Spray', 'Weakness Policy',
];
// Gen-2-only items present in Showdown's gen-5 items that PokeMMO does not ship.
const POKEMMO_ILLEGAL_ITEMS = new Set([
  'Berry', 'Berserk Gene', 'Bitter Berry', 'Burnt Berry', 'Gold Berry',
  'Ice Berry', 'Mint Berry', 'Miracle Berry', 'Mystery Berry', 'Pink Bow',
  'Polkadot Bow', 'PRZ Cure Berry', 'PSN Cure Berry',
]);
// PokeMMO ability names that do not exist in modern Showdown; map to the
// Showdown ability key that owns the equivalent ES translation.
const POKEMMO_ABILITY_ALIASES = {
  reactivegas: 'neutralizinggas', // ES: Gas Reactivo
  snowplow: 'slushrush',          // ES: Quitanieves
};

// PokeMMO community names for Rotom appliances. Showdown uses the official
// Spanish translations (Rotom Calor, Rotom Lavado, ...), but PokeMMO players
// identify the forms by the appliance itself.
const POKEMMO_SPECIES_NAME_ES = {
  'Rotom-Heat': 'Rotom Microondas',
  'Rotom-Wash': 'Rotom Lavadora',
  'Rotom-Frost': 'Rotom Nevera',
  'Rotom-Fan': 'Rotom Ventilador',
  'Rotom-Mow': 'Rotom Podadora',
};

const warnings = [];
const warn = (msg) => warnings.push(msg);

const toID = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

async function ensureSources() {
  fs.mkdirSync(SOURCE, { recursive: true });
  const downloads = [
    ...OLD_FILES.map((f) => ({
      file: path.join(SOURCE, `old-${f}.js`),
      url: `${RAW_BASE}/${OLD_COMMIT}/data/${f}.js`,
    })),
    ...ES_FILES.map((f) => ({
      file: path.join(SOURCE, `es-${f}.ts`),
      url: `${RAW_BASE}/master/data/text/es/${f}.ts`,
    })),
    ...CUR_FILES.map((f) => ({
      file: path.join(SOURCE, `cur-${f}.ts`),
      url: `${RAW_BASE}/master/data/${f}.ts`,
    })),
    {
      file: path.join(SOURCE, 'pokemmo-monsters.json'),
      url: `${POKEMMO_DATA_BASE}/monsters.json`,
    },
    {
      file: path.join(SOURCE, 'pokemmo-skills.json'),
      url: `${POKEMMO_DATA_BASE}/skills.json`,
    },
    {
      file: path.join(SOURCE, 'pokemmo-move-es.json'),
      url: POKEMMO_MOVE_ES_URL,
    },
  ];
  for (const { file, url } of downloads) {
    if (fs.existsSync(file)) continue;
    process.stdout.write(`downloading ${path.basename(file)}...\n`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`fetch failed ${url}: ${res.status}`);
    fs.writeFileSync(file, await res.text());
  }
  const mmoDir = path.join(SOURCE, 'mmoshowdown');
  if (!fs.existsSync(mmoDir)) {
    process.stdout.write('cloning mmoshowdown-damage-calc...\n');
    const { execSync } = require('child_process');
    execSync(`git clone --depth 1 ${MMO_REPO} "${mmoDir}"`, { stdio: 'inherit' });
  }
}

function loadOld(name, exportName) {
  return require(path.join(SOURCE, `old-${name}.js`))[exportName];
}

function loadTsExport(file, exportName) {
  const ts = require('typescript');
  const src = fs.readFileSync(path.join(SOURCE, file), 'utf8');
  const { outputText } = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  });
  const mod = { exports: {} };
  new Function('exports', 'module', outputText)(mod.exports, mod);
  return mod.exports[exportName];
}

/** Extract a plain-object `const NAME = {...}` literal from a TS source file. */
function loadObjectConst(file, constName) {
  const text = fs.readFileSync(path.join(SOURCE, file), 'utf8');
  const start = text.indexOf(`const ${constName}`);
  if (start < 0) throw new Error(`${constName} not found in ${file}`);
  const open = text.indexOf('{', text.indexOf('=', start));
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}') {
      depth--;
      if (depth === 0) return new Function(`return (${text.slice(open, i + 1)})`)();
    }
  }
  throw new Error(`unbalanced literal for ${constName}`);
}

// Battle flags carried into moves.json (stable across gens for BW moves).
// Source: modern Showdown data — includes PokeMMO's slicing/bullet patches.
const MOVE_FLAG_KEYS = ['contact', 'punch', 'bullet', 'sound', 'slicing', 'pulse', 'bite'];

function extractMoveFlags(modern) {
  const flags = {};
  for (const key of MOVE_FLAG_KEYS) {
    if (modern.flags?.[key]) flags[key] = true;
  }
  if (modern.recoil) flags.recoil = true;
  if (modern.hasCrashDamage) flags.crash = true;
  return flags;
}

/** True when the move has a secondary effect (Sheer Force marker). */
function hasSecondaryEffect(modern) {
  return Boolean(
    modern.secondary || (Array.isArray(modern.secondaries) && modern.secondaries.length > 0),
  );
}

function writeJson(relPath, data) {
  const abs = path.join(ROOT, relPath);
  fs.writeFileSync(abs, JSON.stringify(data, null, 2) + '\n');
  console.log(`  wrote ${relPath} (${fs.statSync(abs).size} bytes)`);
}

async function main() {
  await ensureSources();

  const movedex = loadOld('moves', 'BattleMovedex');
  const pokedex = loadOld('pokedex', 'BattlePokedex');
  const abilitydex = loadOld('abilities', 'BattleAbilities');
  const itemdex = loadOld('items', 'BattleItems');
  const learnsets = loadOld('learnsets', 'BattleLearnsets');

  const esMoves = loadTsExport('es-moves.ts', 'MovesText');
  const esItems = loadTsExport('es-items.ts', 'ItemsText');
  const esAbilities = loadTsExport('es-abilities.ts', 'AbilitiesText');
  const esPokedex = loadTsExport('es-pokedex.ts', 'PokedexText');

  const curMoves = loadTsExport('cur-moves.ts', 'Moves');
  const curAbilities = loadTsExport('cur-abilities.ts', 'Abilities');
  const curItems = loadTsExport('cur-items.ts', 'Items');

  // PokeMMO client exports: real PokeMMO learnsets + PokeMMO Spanish move names.
  const mmoMonsters = JSON.parse(fs.readFileSync(path.join(SOURCE, 'pokemmo-monsters.json'), 'utf8'));
  const mmoSkills = JSON.parse(fs.readFileSync(path.join(SOURCE, 'pokemmo-skills.json'), 'utf8'));
  const mmoMoveEs = JSON.parse(fs.readFileSync(path.join(SOURCE, 'pokemmo-move-es.json'), 'utf8'));

  // PokeMMO client species abilities, in slot order. The client repeats the
  // first slot when a species has only one normal ability, so callers dedupe.
  // Custom event/boss slots ("--", Config:/Task:/Startup:) are not playable.
  const mmoAbilityByNum = new Map();
  for (const m of mmoMonsters) {
    if (m.id >= 1 && m.id <= 649) {
      const names = (m.abilities ?? [])
        .map((a) => a?.name)
        .filter((n) => n && n !== '--' && !/^(Config|Task|Startup):/.test(n));
      mmoAbilityByNum.set(m.id, names);
    }
  }

  // Legacy 2013 Showdown ability names (Compoundeyes, Lightningrod) map to
  // modern display names; custom PokeMMO names stay as the client spells them.
  const canonicalAbilityName = (name) => curAbilities[toID(name)]?.name ?? name;

  // Client base-species entries (national 1..649) carry the full PokeMMO movepool
  // union across learn methods (level, egg, tutor, TM, event, evolve).
  const mmoLearnsetByNum = new Map();
  for (const m of mmoMonsters) {
    if (m.id >= 1 && m.id <= 649) {
      mmoLearnsetByNum.set(m.id, new Set((m.moves ?? []).map((mv) => mv.id)));
    }
  }
  // PokeMMO ES move name by move number: client skill id -> PokeMMO English
  // name (e.g. Softboiled, Snowscape) -> community PokeMMO ES translation map.
  const mmoMoveEsByNum = new Map();
  for (const s of mmoSkills) {
    const es = mmoMoveEs[s.name];
    if (es) mmoMoveEsByNum.set(s.id, es);
  }
  const mmoSkillById = new Map(mmoSkills.map((s) => [s.id, s]));

  const mmoMovePatch = loadObjectConst(
    path.join('mmoshowdown', 'calc/src/data/moves.ts'), 'POKEMMO_PATCH');
  const mmoSpeciesPatch = loadObjectConst(
    path.join('mmoshowdown', 'calc/src/data/species.ts'), 'POKEMMO_SPECIES_PATCH');

  const currentMoves = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/raw/moves.json'), 'utf8'));

  // Modern display name by national move number (fixes 2013-era no-space names
  // and later renames like Hi Jump Kick → High Jump Kick).
  const modernNameByNum = new Map();
  for (const m of Object.values(curMoves)) {
    if (m.num > 0 && !modernNameByNum.has(m.num)) modernNameByNum.set(m.num, m.name);
  }

  // ── Species ────────────────────────────────────────────────────────────────
  const species = [];
  const abilityNamesUsed = new Set();
  const baseKeyByNum = new Map();
  const normalize = (s) => toID(s);

  const baseKeys = Object.entries(pokedex)
    .filter(([k, e]) => e.num >= 1 && e.num <= 649 && !e.forme)
    .map(([k]) => k);

  const speciesPatchById = new Map(
    Object.entries(mmoSpeciesPatch).map(([k, v]) => [toID(k), v]),
  );

  // PokeMMO client movepools only list a species' own moves (Charmander has
  // the egg moves, Charizard none), so every species still inherits the whole
  // pre-evolution chain. Battle formes (Cherrim-Sunshine, Darmanitan-Zen)
  // additionally union the base species' line: the pokedex `prevo` links can
  // skip a stage (cherrimsunshine.prevo = cherubi, not cherrim). The 2013
  // Showdown BW2 learnsets remain only as a fallback for unmapped species.
  const learnsetNumsFor = (startKeys) => {
    const moveNums = new Set();
    const visited = new Set();
    const queue = [...startKeys];
    while (queue.length > 0) {
      const cur = queue.pop();
      if (!cur || visited.has(cur)) continue;
      visited.add(cur);
      const mmoNums = mmoLearnsetByNum.get(pokedex[cur]?.num);
      if (mmoNums) {
        for (const id of mmoNums) moveNums.add(id);
      } else {
        for (const moveKey of Object.keys(learnsets[cur]?.learnset ?? {})) {
          const mv = movedex[moveKey];
          if (mv && mv.num > 0) moveNums.add(mv.num);
        }
      }
      queue.push(pokedex[cur]?.prevo);
    }
    return [...moveNums].sort((a, b) => a - b);
  };

  const buildSpecies = (key, e) => {
    const mmoAbilities = !e.forme ? mmoAbilityByNum.get(e.num) : undefined;
    const rawAbilities = mmoAbilities?.length
      ? mmoAbilities
      : Object.values(e.abilities ?? {});
    const abilities = [...new Set(rawAbilities.map(canonicalAbilityName))];
    abilities.forEach((a) => abilityNamesUsed.add(a));

    const startKeys = [key];
    if (e.forme) {
      const baseKey = baseKeyByNum.get(e.num);
      if (baseKey && baseKey !== key) startKeys.push(baseKey);
    }
    const learnsetNums = learnsetNumsFor(startKeys);

    const esName = POKEMMO_SPECIES_NAME_ES[e.species] ?? esPokedex[key]?.name;
    return {
      name: e.species,
      ...(esName && esName !== e.species ? { nameEs: esName } : {}),
      types: e.types.map((t) => t.toUpperCase()),
      baseStats: {
        hp: e.baseStats.hp,
        attack: e.baseStats.atk,
        defense: e.baseStats.def,
        spattack: e.baseStats.spa,
        spdefense: e.baseStats.spd,
        speed: e.baseStats.spe,
      },
      // Not-fully-evolved marker (Eviolite): the species can still evolve.
      ...(e.evos && e.evos.length > 0 ? { nfe: true } : {}),
      abilities,
      learnset: learnsetNums,
    };
  };

  for (const key of baseKeys) {
    const e = pokedex[key];
    const entry = buildSpecies(key, e);
    if (entry.learnset.length === 0) warn(`species ${e.species} has no learnset`);
    baseKeyByNum.set(e.num, key);

    // PokeMMO base-stat patch (56 Pokemon).
    const patch = speciesPatchById.get(toID(e.species));
    if (patch?.bs) {
      const map = { hp: 'hp', at: 'attack', df: 'defense', sa: 'spattack', sd: 'spdefense', sp: 'speed' };
      for (const [k, v] of Object.entries(patch.bs)) {
        if (map[k]) entry.baseStats[map[k]] = v;
        else warn(`unknown bs key ${k} in patch for ${e.species}`);
      }
    }
    species.push({ id: e.num, ...entry });
  }

  // PokeMMO uses battle formes (Rotom-Wash etc.): include all gen-5 formes.
  const formes = Object.entries(pokedex)
    .filter(([k, e]) => e.num >= 1 && e.num <= 649 && e.forme)
    .sort((a, b) => a[1].num - b[1].num || a[0].localeCompare(b[0]));
  let formeId = 7000;
  for (const [key, e] of formes) {
    const entry = buildSpecies(key, e);
    if (entry.learnset.length === 0) {
      const baseKey = baseKeyByNum.get(e.num);
      if (baseKey) entry.learnset = learnsetNumsFor([baseKey]);
    }
    species.push({ id: formeId++, ...entry });
  }
  species.sort((a, b) => a.id - b.id);
  const baseCount = species.filter((s) => s.id <= 649).length;
  if (baseCount !== 649) warn(`expected 649 base species, got ${baseCount}`);

  // ── Moves ──────────────────────────────────────────────────────────────────
  const moves = [];
  const seenMoveIds = new Set();
  const moveByName = new Map(); // normalized name → move
  for (const e of Object.values(movedex)) {
    if (!(e.num > 0)) continue; // Hidden Power variants + CAP/unreleased lack num
    if (seenMoveIds.has(e.num)) warn(`duplicate move id ${e.num} (${e.name})`);
    seenMoveIds.add(e.num);

    const name = modernNameByNum.get(e.num) ?? e.name;
    const desc = e.desc || e.shortDesc;
    const modern = curMoves[toID(name)];
    const move = {
      id: e.num,
      name,
      type: e.type.toUpperCase(),
      category: e.category.toLowerCase(),
      basePower: e.basePower ?? 0,
      accuracy: e.accuracy === true ? 101 : typeof e.accuracy === 'number' ? e.accuracy : 100,
      pp: e.pp ?? 5,
      priority: e.priority ?? 0,
      ...(desc ? { description: desc } : {}),
    };
    // Multi-hit moves (Showdown `multihit`). Beat Up (per-team-member BP)
    // and Triple Kick (BP ramps 10/20/30) need custom math — excluded.
    if (e.multihit && !['Beat Up', 'Triple Kick'].includes(name)) {
      move.multihit = e.multihit;
    }
    if (modern) {
      if (typeof modern.accuracy === 'number') move.accuracy = modern.accuracy;
      if (typeof modern.pp === 'number') move.pp = modern.pp;
      if (typeof modern.priority === 'number') move.priority = modern.priority;
      const flags = extractMoveFlags(modern);
      if (Object.keys(flags).length > 0) move.flags = flags;
      if (hasSecondaryEffect(modern)) move.hasSecondary = true;
    }
    moves.push(move);
    moveByName.set(toID(name), move);
  }

  // PokeMMO move-power patch (verified: Thunderbolt/Ice Beam/Flamethrower 90,
  // Outrage 90, Sucker Punch 70, Knock Off 20, Hidden Power 60, ...).
  let patched = 0;
  for (const [patchName, patch] of Object.entries(mmoMovePatch)) {
    if (patch.bp == null) continue; // flag-only entries (isBullet/isSlicing/...)
    const move = moveByName.get(toID(patchName));
    if (move) {
      move.basePower = patch.bp;
      patched++;
    } else if (!patchName.startsWith('Hidden Power')) {
      // Move PokeMMO added on top of gen 5 (Fell Stinger, Flying Press, ...).
      const modern = curMoves[toID(patchName)];
      if (!modern || !(modern.num > 0)) {
        warn(`PokeMMO patch move "${patchName}" not found in modern data`);
        continue;
      }
      const entry = {
        id: modern.num,
        name: modern.name,
        type: String(modern.type).toUpperCase(),
        category: String(modern.category ?? 'physical').toLowerCase(),
        basePower: patch.bp,
        accuracy: typeof modern.accuracy === 'number' ? modern.accuracy : 100,
        pp: typeof modern.pp === 'number' ? modern.pp : 5,
        priority: typeof modern.priority === 'number' ? modern.priority : 0,
      };
      const flags = extractMoveFlags(modern);
      if (Object.keys(flags).length > 0) entry.flags = flags;
      if (hasSecondaryEffect(modern)) entry.hasSecondary = true;
      if (modern.multihit && !['Beat Up', 'Triple Kick'].includes(entry.name)) {
        entry.multihit = modern.multihit;
      }
      moves.push(entry);
      moveByName.set(toID(modern.name), entry);
      seenMoveIds.add(modern.num);
      warn(`added PokeMMO exclusive move "${modern.name}" (bp ${patch.bp})`);
    }
  }
  moves.sort((a, b) => a.id - b.id || Number(!!b.isStar) - Number(!!a.isStar));
  console.log(`  pokeMMO move-power patches applied: ${patched}`);

  // Align move stats with PokeMMO client skill data after PokeMMO patches and
  // before star moves are cloned (fixes Mist Ball BP, Heal Order PP, Roar and
  // Whirlwind accuracy, etc.). base_power <= 1 is a variable/OHKO sentinel.
  for (const move of moves) {
    if (move.isStar) continue;
    const skill = mmoSkillById.get(move.id);
    if (!skill) continue;
    if (skill.type) move.type = String(skill.type).toUpperCase();
    if (skill.skill_damage_type) {
      move.category = String(skill.skill_damage_type).toLowerCase();
    }
    if (typeof skill.base_power === 'number' && skill.base_power > 1) {
      move.basePower = skill.base_power;
    }
    if (typeof skill.base_accuracy === 'number') move.accuracy = skill.base_accuracy;
    if (typeof skill.base_pp === 'number') move.pp = skill.base_pp;
    if (typeof skill.priority === 'number') move.priority = skill.priority;
  }

  // PokeMMO Hidden Power: fixed 60 BP and a freely chosen type, independent of IVs.
  const hiddenPower = moveByName.get(toID('Hidden Power'));
  if (hiddenPower) {
    hiddenPower.description =
      "Deals damage to one adjacent target. In PokeMMO, Hidden Power has a fixed base power of 60 and its type is freely chosen by the user (any type except Normal); it is not tied to the user's IVs.";
  }

  // PokeMMO star moves: keep custom descriptions, take stats from base.
  const stars = currentMoves.filter((m) => m.isStar);
  for (const star of stars) {
    const baseName = star.name.replace(' ★', '');
    const base = moves.find((m) => m.name === baseName);
    if (!base) throw new Error(`star base move not found: ${baseName}`);
    moves.push({
      id: base.id,
      name: `${base.name} ★`,
      type: base.type,
      category: base.category,
      basePower: 140,
      accuracy: base.accuracy,
      pp: base.pp,
      priority: base.priority,
      isStar: true,
      starBasePower: 140,
      ...(base.flags ? { flags: base.flags } : {}),
      ...(base.hasSecondary ? { hasSecondary: true } : {}),
      ...(base.multihit ? { multihit: base.multihit } : {}),
      ...(star.description ? { description: star.description } : {}),
    });
  }
  moves.sort((a, b) => a.id - b.id || Number(!!b.isStar) - Number(!!a.isStar));

  // EN → ES move name dictionary (keyed by modern display names).
  // PokeMMO's own Spanish names win; Showdown's modern ES strings are the
  // fallback for moves PokeMMO does not ship (star variants, extras).
  const movesEs = {};
  for (const m of moves) {
    if (m.isStar) continue;
    const esName = mmoMoveEsByNum.get(m.id) ?? esMoves[toID(m.name)]?.name;
    if (esName && esName !== m.name) movesEs[m.name] = esName;
    else if (!mmoMoveEsByNum.has(m.id) && !esMoves[toID(m.name)]) {
      warn(`no ES entry for move "${m.name}"`);
    }
  }
  for (const star of moves.filter((m) => m.isStar)) {
    const baseName = star.name.replace(' ★', '');
    if (movesEs[baseName]) movesEs[star.name] = movesEs[baseName];
  }

  // ── Abilities ──────────────────────────────────────────────────────────────
  // Catalog is built from the canonical abilities used by species (PokeMMO
  // client base species + battle formes), mapping legacy Showdown IDs to modern
  // names and PokeMMO customs to the equivalent Showdown ES translation.
  const abilities = [];
  const seenAbilities = new Set();
  for (const usedName of abilityNamesUsed) {
    const key = toID(usedName);
    if (seenAbilities.has(key)) continue;
    const modern = curAbilities[key];
    const aliasKey = POKEMMO_ABILITY_ALIASES[key];
    if (!modern && !aliasKey) {
      warn(`ability "${usedName}" used by species but not in modern ability data`);
      continue;
    }
    seenAbilities.add(key);
    const name = modern?.name ?? usedName;
    const sourceKey = modern ? key : aliasKey;
    const esName = esAbilities[sourceKey]?.name;
    const oldEntry = abilitydex[key] ?? abilitydex[sourceKey];
    const desc = oldEntry?.desc || oldEntry?.shortDesc;
    abilities.push({
      name,
      ...(esName && esName !== name ? { nameEs: esName } : {}),
      ...(desc ? { description: desc } : {}),
    });
  }
  abilities.sort((a, b) => a.name.localeCompare(b.name));

  // ── Items ──────────────────────────────────────────────────────────────────
  const items = [];
  const seenItemIds = new Set();
  const seenItemNames = new Set();
  let itemIdx = 0;
  const pushItem = (item) => {
    const lower = item.name.toLowerCase();
    if (seenItemNames.has(lower)) return;
    if (seenItemIds.has(item.id)) item.id = 10000 + itemIdx++; // national ids collide on some gen1 items
    seenItemNames.add(lower);
    seenItemIds.add(item.id);
    items.push(item);
  };

  const buildItem = (id, name, key) => {
    const esName = esItems[key]?.name;
    const modern = curItems[key];
    const desc = modern?.desc || modern?.shortDesc || itemdex[key]?.desc || itemdex[key]?.shortDesc;
    return {
      id,
      name,
      ...(esName && esName !== name ? { nameEs: esName } : {}),
      ...(desc ? { description: desc } : {}),
    };
  };

  for (const [key, e] of Object.entries(curItems)) {
    if (!(e.gen != null && e.gen <= 5)) continue;
    if (!e.name) continue;
    if (POKEMMO_ILLEGAL_ITEMS.has(e.name)) continue;
    pushItem(buildItem(e.num ?? 10000 + itemIdx++, e.name, key));
  }
  for (const name of POKE_MMO_ITEMS) {
    const key = toID(name);
    const e = curItems[key];
    if (!e) {
      warn(`PokeMMO item "${name}" not found in modern data`);
      continue;
    }
    pushItem(buildItem(e.num ?? 10000 + itemIdx++, e.name, key));
    warn(`added PokeMMO item "${e.name}"`);
  }
  items.sort((a, b) => a.name.localeCompare(b.name));

  // ── Validate ───────────────────────────────────────────────────────────────
  const VALID_TYPES = new Set([
    'NORMAL', 'FIRE', 'WATER', 'GRASS', 'ELECTRIC', 'ICE', 'FIGHTING', 'POISON',
    'GROUND', 'FLYING', 'PSYCHIC', 'BUG', 'ROCK', 'GHOST', 'DRAGON', 'DARK', 'STEEL',
  ]);
  for (const s of species) {
    for (const t of s.types) {
      if (!VALID_TYPES.has(t)) warn(`species ${s.name} has invalid type ${t}`);
    }
  }
  for (const m of moves) {
    if (!VALID_TYPES.has(m.type)) warn(`move ${m.name} has invalid type ${m.type}`);
    if (!['physical', 'special', 'status'].includes(m.category)) {
      warn(`move ${m.name} has invalid category ${m.category}`);
    }
  }

  // ── Write ──────────────────────────────────────────────────────────────────
  console.log('writing outputs...');
  writeJson('src/data/raw/monsters.json', species);
  writeJson('src/data/raw/moves.json', moves);
  writeJson('src/data/raw/items.json', items);
  writeJson('src/data/raw/abilities.json', abilities);
  writeJson('src/i18n/moves-es.json', movesEs);

  console.log(`\nspecies:   ${species.length} (${baseCount} base + ${species.length - baseCount} formes)`);
  console.log(`moves:     ${moves.length} (${stars.length} star variants)`);
  console.log(`items:     ${items.length}`);
  console.log(`abilities: ${abilities.length}`);
  console.log(`move i18n: ${Object.keys(movesEs).length} entries`);

  if (warnings.length) {
    console.log(`\n${warnings.length} note(s)/warning(s):`);
    for (const w of warnings) console.log(`  - ${w}`);
  } else {
    console.log('\nno warnings');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
