// Generates data/pokedex.json for the given generations from the PokeAPI CSV data and the
// PMD Sprite Collab tracker (sprite availability and artist credits).
// Usage: node scripts/build-roster.mjs <generation 1-9> [...]. Downloads are cached in .cache/roster.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const cacheDir = path.join(root, '.cache', 'roster');
const out = path.join(root, 'data', 'pokedex.json');
const revsOut = path.join(root, 'data', 'sprite-revs.json');
const POKEAPI = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv/';
// Sprite Collab first for the freshest tracker, our mirror if it is unreachable.
const COLLAB = ['https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/', 'https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/'];
const LANG = { fr: '5', es: '7', en: '9' };
const ULTRA_BEASTS = new Set([793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806]);
const PARADOX = new Set([984, 985, 986, 987, 988, 989, 990, 991, 992, 993, 994, 995, 1005, 1006, 1009, 1010, 1020, 1021, 1022, 1023]);
/** Sprite Collab form names kept as selectable forms: regional forms only (no cosmetic forms, megas or gigantamax). Tauros' breeds are `Paldea` (Combat), `Paldea_Blaze` and `Paldea_Aqua`. */
const REGIONS = ['Alola', 'Galar', 'Hisui', 'Paldea', 'Paldea_Blaze', 'Paldea_Aqua'];

const gens = process.argv.slice(2).map(Number);
if (!gens.length || gens.some((g) => !Number.isInteger(g) || g < 1 || g > 9)) {
  console.error('usage: node scripts/build-roster.mjs <generation 1-9> [...]');
  process.exit(1);
}

async function get(url) {
  const target = path.join(cacheDir, path.basename(url));
  try {
    return await fs.readFile(target, 'utf8');
  } catch {}
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const text = await res.text();
  await fs.mkdir(cacheDir, { recursive: true });
  await fs.writeFile(target, text);
  return text;
}

/** The first of the urls that answers. */
async function getFirst(urls) {
  let error;
  for (const url of urls) {
    try {
      return await get(url);
    } catch (e) {
      error = e;
    }
  }
  throw error;
}

/** Minimal CSV reader (quoted cells, no line breaks inside cells). */
function csv(text) {
  const [head, ...rows] = text
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const cells = [];
      let cell = '';
      let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quoted && ch === '"' && line[i + 1] === '"') (cell += '"'), i++;
        else if (ch === '"') quoted = !quoted;
        else if (ch === ',' && !quoted) cells.push(cell), (cell = '');
        else cell += ch;
      }
      return [...cells, cell];
    });
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

const [species, pokemon, names, types, typeRows, evolutions, trackerText, creditText] = await Promise.all([
  get(POKEAPI + 'pokemon_species.csv').then(csv),
  get(POKEAPI + 'pokemon.csv').then(csv),
  get(POKEAPI + 'pokemon_species_names.csv').then(csv),
  get(POKEAPI + 'pokemon_types.csv').then(csv),
  get(POKEAPI + 'types.csv').then(csv),
  get(POKEAPI + 'pokemon_evolution.csv').then(csv),
  getFirst(COLLAB.map((base) => base + 'tracker.json')),
  getFirst(COLLAB.map((base) => base + 'credit_names.txt')),
]);
const tracker = JSON.parse(trackerText);
const idKey = (id) => id.replace(/\D/g, '') || id.trim();
const artists = new Map(
  creditText
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split('\t'))
    .filter((cells) => cells.length >= 2 && cells[0].trim())
    .map(([name, id]) => [idKey(id), name.trim()]),
);
const credits = (credit) =>
  [...new Set([credit?.primary, ...(credit?.secondary ?? [])].filter(Boolean).map((id) => artists.get(idKey(id))).filter(Boolean))].join(', ');

const typeName = new Map(typeRows.map((t) => [t.id, t.identifier]));
const typesOf = new Map();
for (const t of types) {
  const list = typesOf.get(t.pokemon_id) ?? [];
  list[Number(t.slot) - 1] = typeName.get(t.type_id);
  typesOf.set(t.pokemon_id, list);
}
const nameOf = new Map(names.filter((n) => Object.values(LANG).includes(n.local_language_id)).map((n) => [`${n.pokemon_species_id}/${n.local_language_id}`, n.name]));
const byId = new Map(species.map((s) => [s.id, s]));
const pokemonId = new Map(pokemon.map((p) => [p.identifier, p.id]));

/** Regional forms with a sprite: the Sprite Collab form folder, its region, types (the species' when PokeAPI has none) and credits. */
const formsOf = (s, node) =>
  Object.entries(node?.subgroups ?? {})
    .filter(([, f]) => REGIONS.includes(f.name) && drawn(f))
    .map(([key, f]) => {
      const shiny = f.subgroups?.['0001'];
      const credit = credits(f.sprite_credit);
      const shinyCredit = credits(shiny?.sprite_credit);
      const form = `${s.identifier}-${f.name.toLowerCase().replace('_', '-')}`;
      // Galarian Darmanitan is `darmanitan-galar-standard`, Paldean Tauros `tauros-paldea-combat-breed` and `tauros-paldea-blaze-breed` in PokeAPI
      const id = [form, `${form}-standard`, `${form}-combat-breed`, `${form}-breed`].map((p) => pokemonId.get(p)).find(Boolean);
      const own = (typesOf.get(id) ?? []).filter(Boolean);
      return {
        key,
        name: f.name.replace('_', ' '),
        types: own.length ? own : (typesOf.get(s.id) ?? []).filter(Boolean),
        shiny: drawn(shiny),
        credit,
        ...(shinyCredit && shinyCredit !== credit && { shinyCredit }),
      };
    });
/** A finished sprite, or an unfinished one that already walks and idles (all the lab needs). */
const drawn = (node) => (node?.sprite_complete ?? 0) > 0 || ['Idle', 'Walk'].every((anim) => anim in (node?.sprite_files ?? {}));
/** Level a species evolves at from its previous stage: its lowest level in the games, or for a stone, trade or
 * friendship evolution 16 levels after the previous one (20 when that one has no level either). */
const minLevel = new Map();
for (const e of evolutions) {
  const level = Number(e.minimum_level);
  if (level > 0) minLevel.set(e.evolved_species_id, Math.min(level, minLevel.get(e.evolved_species_id) ?? Infinity));
}
const evolveAt = (s) => {
  if (!s.evolves_from_species_id) return undefined;
  const parent = byId.get(s.evolves_from_species_id);
  return minLevel.get(s.id) ?? (parent.evolves_from_species_id ? evolveAt(parent) + 16 : 20);
};
const stageOf = (s) => (s.evolves_from_species_id ? stageOf(byId.get(s.evolves_from_species_id)) + 1 : 0);

const entries = species
  .filter((s) => gens.includes(Number(s.generation_id)))
  .map((s) => {
    const own = tracker[s.id.padStart(4, '0')];
    // an empty base folder next to a complete alternate form (Falinks' Brass, Gimmighoul's Roaming): draw that form
    const base = drawn(own) ? undefined : Object.entries(own?.subgroups ?? {}).find(([key, f]) => key !== '0000' && drawn(f) && !REGIONS.includes(f.name) && !/^(Mega|Gigantamax)/.test(f.name ?? ''));
    const node = base ? base[1] : own;
    const shiny = base ? node.subgroups?.['0001'] : node?.subgroups?.['0000']?.subgroups?.['0001'];
    const credit = credits(node?.sprite_credit);
    const shinyCredit = credits(shiny?.sprite_credit);
    const forms = formsOf(s, own);
    return {
      id: Number(s.id),
      name: nameOf.get(`${s.id}/${LANG.en}`) ?? s.identifier,
      fr: nameOf.get(`${s.id}/${LANG.fr}`) ?? nameOf.get(`${s.id}/${LANG.en}`) ?? s.identifier,
      es: nameOf.get(`${s.id}/${LANG.es}`) ?? nameOf.get(`${s.id}/${LANG.en}`) ?? s.identifier,
      types: (typesOf.get(s.id) ?? []).filter(Boolean),
      gen: Number(s.generation_id),
      chain: Number(s.evolution_chain_id),
      stage: stageOf(s),
      ...(s.evolves_from_species_id && { evolveAt: evolveAt(s) }),
      // PokeAPI does not flag Ultra Beasts and Paradox Pokémon as legendary; they are as rare in the games
      ...((s.is_legendary === '1' || ULTRA_BEASTS.has(Number(s.id)) || PARADOX.has(Number(s.id))) && { legendary: true }),
      ...(s.is_mythical === '1' && { mythical: true }),
      ...(s.is_baby === '1' && { baby: true }),
      sprite: drawn(node),
      shiny: drawn(shiny),
      credit,
      ...(shinyCredit && shinyCredit !== credit && { shinyCredit }),
      ...(forms.length && { forms }),
      ...(base && { base: base[0] }),
    };
  });

// last change of every sprite folder, by sprite key: the extension downloads a cached sprite again once it changed
const revs = {};
const stamp = (key, node) => {
  if (drawn(node) && node.sprite_modified) revs[key] = node.sprite_modified.slice(0, 16).replace(' ', 'T');
};
for (const e of entries) {
  const id = String(e.id).padStart(4, '0');
  const own = tracker[id];
  const folder = e.base ? `${id}/${e.base}` : id;
  const node = e.base ? own.subgroups[e.base] : own;
  stamp(folder, node);
  stamp(e.base ? `${folder}/0001` : `${id}/0000/0001`, e.base ? node.subgroups?.['0001'] : own?.subgroups?.['0000']?.subgroups?.['0001']);
  for (const f of e.forms ?? []) {
    stamp(`${id}/${f.key}`, own.subgroups[f.key]);
    stamp(`${id}/${f.key}/0001`, own.subgroups[f.key].subgroups?.['0001']);
  }
}

let kept = [];
try {
  kept = JSON.parse(await fs.readFile(out, 'utf8')).species.filter((e) => !gens.includes(e.gen));
} catch {}
const all = [...kept, ...entries].sort((a, b) => a.id - b.id);
await fs.mkdir(path.dirname(out), { recursive: true });
let keptRevs = {};
try {
  keptRevs = JSON.parse(await fs.readFile(revsOut, 'utf8'));
} catch {}
const rebuilt = new Set(entries.map((e) => e.id));
const allRevs = { ...Object.fromEntries(Object.entries(keptRevs).filter(([key]) => !rebuilt.has(Number(key.slice(0, 4))))), ...revs };
const sortedRevs = Object.fromEntries(Object.entries(allRevs).sort(([a], [b]) => a.localeCompare(b)));
await fs.writeFile(revsOut, JSON.stringify(sortedRevs, null, 2) + '\n');
await fs.writeFile(out, `{\n  "species": [\n${all.map((e) => `    ${JSON.stringify(e)}`).join(',\n')}\n  ]\n}\n`);
const missing = entries.filter((e) => !e.sprite).map((e) => e.name);
console.log(`${entries.length} species for generation ${gens.join(', ')}, ${all.length} in total.${missing.length ? ` No sprite: ${missing.join(', ')}` : ''}`);
await import('./build-credits.mjs');
