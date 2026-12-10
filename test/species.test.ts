import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { KINDS } from '../src/core/layout.ts';
import { evolveTo } from '../src/core/progress.ts';
import { findSpecies, matchSpecies, nocturnal, ofGenerations, ofTypes, pickSpecies, type Species, spriteKey, TYPE_FX, withForm } from '../src/core/species.ts';
import { cleanOverride } from '../src/shared/protocol.ts';

const sp = (id: number, chain: number, stage: number, extra: Partial<Species> = {}): Species => ({
  id, name: `S${id}`, fr: `S${id}`, es: `S${id}`, types: [], gen: 1, chain, stage, sprite: true, shiny: true, credit: 'A', ...extra,
});
const roster = [
  sp(1, 1, 0), sp(2, 1, 1), sp(3, 1, 2),
  sp(133, 67, 0), sp(134, 67, 1), sp(135, 67, 1), sp(136, 67, 1),
  sp(143, 72, 0),
  sp(150, 77, 0, { legendary: true }),
  sp(99, 50, 0, { sprite: false }),
];

test('orchestrators get the last stage of a family, never a species without sprite', () => {
  for (let seed = 1; seed < 400; seed++) {
    const s = pickSpecies(roster, seed * 2654435761)!;
    assert.notEqual(s.id, 99);
    assert.ok([3, 134, 135, 136, 143, 150].includes(s.id), `seed ${seed} gave ${s.id}`);
  }
});

test('evolving orchestrators start at the first stage of the same family', () => {
  for (let seed = 1; seed < 400; seed++) {
    const first = pickSpecies(roster, seed * 2654435761, undefined, 'family', true)!;
    assert.ok([1, 133, 143, 150].includes(first.id), `seed ${seed} gave ${first.id}`);
    assert.equal(first.chain, pickSpecies(roster, seed * 2654435761)!.chain);
  }
});

test('sub-agents in family mode step down the family', () => {
  const venusaur = roster[2]!;
  assert.equal(pickSpecies(roster, 7, venusaur)?.id, 2);
  assert.equal(pickSpecies(roster, 7, roster[1])?.id, 1);
  assert.equal(pickSpecies(roster, 7, roster[0])?.id, 1, 'first stage keeps its species');
  assert.equal(pickSpecies(roster, 7, roster[4])?.id, 133, 'branched evolutions share their base');
  assert.equal(pickSpecies(roster, 7, venusaur, 'parent')?.id, 3);
  assert.equal(pickSpecies([], 7), undefined);
});

test('legendary species are rare and sprite keys address shiny folders', () => {
  let rare = 0;
  for (let seed = 0; seed < 4800; seed++) if (pickSpecies(roster, seed)?.legendary) rare++;
  assert.ok(rare > 0 && rare <= 120, `${rare} legendary picks`);
  assert.equal(spriteKey(roster[0]!, false), '0001');
  assert.equal(spriteKey(roster[0]!, true), '0001/0000/0001');
  assert.equal(spriteKey(sp(5, 2, 0, { shiny: false }), true), '0005');
});

test('generations limit the automatic picks', () => {
  const pikachus = [sp(25, 10, 1), sp(26, 10, 2), sp(172, 10, 0, { gen: 2, baby: true })];
  const ids = (list: readonly Species[]) => list.map((s) => s.id);
  assert.deepEqual(ids(ofGenerations(pikachus, [])), [25, 26, 172]);
  assert.deepEqual(ids(ofGenerations(pikachus, [1])), [25, 26]);
  assert.deepEqual(ids(ofGenerations(pikachus, [3])), [25, 26, 172], 'a generation missing from the roster limits nothing');
});

test('types limit the automatic picks to Pokémon with any of them', () => {
  const dex = [sp(4, 2, 0, { types: ['fire'] }), sp(6, 2, 2, { types: ['fire', 'flying'] }), sp(147, 74, 0, { types: ['dragon'] }), sp(7, 3, 0, { types: ['water'] })];
  const ids = (list: readonly Species[]) => list.map((s) => s.id);
  assert.deepEqual(ids(ofTypes(dex, [])), [4, 6, 147, 7]);
  assert.deepEqual(ids(ofTypes(dex, ['fire'])), [4, 6]);
  assert.deepEqual(ids(ofTypes(dex, ['fire', 'dragon'])), [4, 6, 147]);
  assert.deepEqual(ids(ofTypes(dex, ['fairy'])), [4, 6, 147, 7], 'a type missing from the roster limits nothing');
  for (let seed = 1; seed < 200; seed++) assert.ok([6, 147].includes(pickSpecies(ofTypes(dex, ['fire', 'dragon']), seed)!.id));
});

test('babies are kept for sub-agents of sub-agents', () => {
  const pichu = sp(172, 10, 0, { baby: true });
  const pikachu = sp(25, 10, 1);
  const raichu = sp(26, 10, 2);
  const family = [pichu, pikachu, raichu];
  for (let seed = 1; seed < 200; seed++) {
    assert.notEqual(pickSpecies(family, seed, undefined, 'family', true)?.id, 172, 'orchestrators never start as a baby');
    assert.notEqual(pickSpecies(family, seed, pikachu, 'random')?.id, 172, 'nor do direct sub-agents');
  }
  assert.equal(pickSpecies(family, 7, raichu)?.id, 25, 'direct sub-agents step down one stage');
  assert.equal(pickSpecies(family, 7, pikachu)?.id, 25, 'but not to the baby');
  assert.equal(pickSpecies(family, 7, raichu, 'family', false, true)?.id, 172, 'sub-agents of sub-agents get the baby');
  assert.equal(pickSpecies(family, 7, pikachu, 'family', false, true)?.id, 172);
  assert.equal(pickSpecies(roster, 7, roster[2], 'family', false, true)?.id, 1, 'or the first stage of a family without one');
});

test('owls, ghosts and dark types stay up at night', () => {
  assert.ok(nocturnal(sp(164, 80, 1, { types: ['normal', 'flying'] })), 'Noctowl');
  assert.ok(nocturnal(sp(94, 40, 2, { types: ['ghost', 'poison'] })), 'Gengar');
  assert.ok(nocturnal(sp(197, 67, 1, { types: ['dark'] })), 'Umbreon');
  assert.ok(!nocturnal(sp(25, 10, 1, { types: ['electric'] })), 'Pikachu sleeps at night');
});

test('species are found by number or by name in either language', () => {
  const dex = [sp(25, 10, 1, { name: 'Pikachu', fr: 'Pikachu' }), sp(122, 61, 1, { name: 'Mr. Mime', fr: 'M. Mime' }), sp(29, 13, 0, { name: 'Nidoran♀', fr: 'Nidoran♀' }), sp(32, 14, 0, { name: 'Nidoran♂', fr: 'Nidoran♂' }), sp(142, 71, 0, { name: 'Aerodactyl', fr: 'Ptéra' })];
  assert.equal(findSpecies(dex, 25)?.id, 25);
  assert.equal(findSpecies(dex, '#025')?.id, 25);
  assert.equal(findSpecies(dex, 'mr mime')?.id, 122);
  assert.equal(findSpecies(dex, 'PTERA')?.id, 142, 'accents and case are ignored');
  assert.equal(findSpecies(dex, 'Nidoran♂')?.id, 32);
  assert.equal(findSpecies(dex, 'missingno'), undefined);
  assert.ok(matchSpecies(dex[4]!, 'pté') && matchSpecies(dex[4]!, 'aero') && matchSpecies(dex[0]!, '2') && !matchSpecies(dex[0]!, '3'));
});

test('every roster type has particles, and liked furniture exists in the lab', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const types = new Set((JSON.parse(read('../data/pokedex.json')).species as Species[]).flatMap((s) => s.types));
  for (const t of types) assert.ok(TYPE_FX[t], `no effect for ${t}`);
  const names = new Set(Object.values(KINDS).map((k) => k.name));
  for (const [t, { near, colors }] of Object.entries(TYPE_FX)) {
    assert.ok(colors.length && colors.every((c) => /^#[0-9a-f]{6}$/.test(c)), t);
    if (near) assert.ok(names.has(near), `${t} likes a missing piece: ${near}`);
  }
});

test('the roster holds generations I to III with their baby families', () => {
  const roster = JSON.parse(readFileSync(new URL('../data/pokedex.json', import.meta.url), 'utf8')).species as Species[];
  const count = (gen: number) => roster.filter((s) => s.gen === gen).length;
  assert.deepEqual([count(1), count(2), count(3)], [151, 100, 135]);
  assert.deepEqual(roster.filter((s) => s.gen <= 3).map((s) => s.id), Array.from({ length: 386 }, (_, i) => i + 1));
  assert.ok(roster.filter((s) => s.gen === 3).every((s) => s.sprite), 'every generation III species has a sprite');
  const family = (id: number) => roster.filter((s) => s.chain === findSpecies(roster, id)!.chain).map((s) => s.id);
  assert.deepEqual(family(183), [183, 184, 298], 'Azurill opens the Marill line');
  assert.deepEqual(family(202), [202, 360], 'Wynaut opens the Wobbuffet line');
  const wobbuffet = findSpecies(roster, 'Wobbuffet')!;
  assert.equal(pickSpecies(roster, 3, wobbuffet, 'family', false, true)?.id, 360, 'sub-agents of sub-agents get the baby');
  assert.equal(pickSpecies(roster, 3, wobbuffet)?.id, 202, 'direct sub-agents of a lone second stage stay as they are');
  assert.ok(roster.filter((s) => s.baby).every((s) => s.stage === 0));
  assert.ok(ofGenerations(roster, [3]).every((s) => s.gen === 3));
});

test('the roster holds generation IV with its baby families and cross generation evolutions', () => {
  const roster = JSON.parse(readFileSync(new URL('../data/pokedex.json', import.meta.url), 'utf8')).species as Species[];
  assert.equal(roster.filter((s) => s.gen === 4).length, 107);
  assert.deepEqual(roster.filter((s) => s.gen <= 4).map((s) => s.id), Array.from({ length: 493 }, (_, i) => i + 1));
  assert.ok(roster.filter((s) => s.gen === 4).every((s) => s.sprite), 'every generation IV species has a sprite');
  const family = (id: number) => roster.filter((s) => s.chain === findSpecies(roster, id)!.chain).map((s) => s.id);
  assert.deepEqual(family(143), [143, 446], 'Munchlax opens the Snorlax line');
  assert.deepEqual(family(113), [113, 242, 440], 'Happiny opens the Chansey line');
  assert.ok(family(122).includes(439) && family(185).includes(438) && family(358).includes(433) && family(315).includes(406) && family(226).includes(458));
  assert.ok(roster.filter((s) => s.baby).every((s) => s.stage === 0));
  const magnezone = findSpecies(roster, 'Magnezone')!;
  assert.deepEqual(family(81), [81, 82, 462]);
  const gen1 = ofGenerations(roster, [1]);
  assert.ok(gen1.every((s) => s.gen === 1), 'older generations never include Magnezone');
  assert.equal(pickSpecies(gen1.filter((s) => s.chain === magnezone.chain), 1, undefined, 'family')?.id, 82, 'the Magnet line stops at Magneton');
  assert.equal(pickSpecies(ofGenerations(roster, [1, 2, 3, 4]).filter((s) => s.chain === magnezone.chain), 1, undefined, 'family')?.id, 462);
  assert.ok(ofGenerations(roster, [4]).every((s) => s.gen === 4));
});

test('the roster holds generation V and leaves out the species with no sprite', () => {
  const roster = JSON.parse(readFileSync(new URL('../data/pokedex.json', import.meta.url), 'utf8')).species as Species[];
  assert.equal(roster.filter((s) => s.gen === 5).length, 156);
  assert.deepEqual(roster.filter((s) => s.gen <= 5).map((s) => s.id), Array.from({ length: 649 }, (_, i) => i + 1));
  const gen5 = ofGenerations(roster, [5]);
  assert.ok(gen5.every((s) => s.gen === 5));
  const missing = new Set(gen5.filter((s) => !s.sprite).map((s) => s.id));
  assert.ok(missing.has(520), 'Tranquill has no sprite yet');
  for (let seed = 0; seed < 2000; seed++) assert.ok(!missing.has(pickSpecies(gen5, seed)!.id), 'species with no sprite are never picked');
  assert.equal(pickSpecies(roster, 0, findSpecies(roster, 'Unfezant'))?.id, 519, 'Unfezant steps down to Pidove past Tranquill');
});

test('the roster holds generation VI and leaves out the species with no sprite', () => {
  const roster = JSON.parse(readFileSync(new URL('../data/pokedex.json', import.meta.url), 'utf8')).species as Species[];
  assert.equal(roster.filter((s) => s.gen === 6).length, 72);
  assert.deepEqual(roster.filter((s) => s.gen <= 6).map((s) => s.id), Array.from({ length: 721 }, (_, i) => i + 1));
  const gen6 = ofGenerations(roster, [6]);
  assert.ok(gen6.every((s) => s.gen === 6));
  const missing = new Set(gen6.filter((s) => !s.sprite).map((s) => s.id));
  assert.ok(missing.has(668) && missing.has(683), 'Pyroar and Aromatisse have no sprite yet');
  for (let seed = 0; seed < 2000; seed++) assert.ok(!missing.has(pickSpecies(gen6, seed)!.id), 'species with no sprite are never picked');
  const family = (id: number) => roster.filter((s) => s.chain === findSpecies(roster, id)!.chain).map((s) => s.id);
  assert.deepEqual(family(133), [133, 134, 135, 136, 196, 197, 470, 471, 700], 'Sylveon joins the Eevee family');
  assert.equal(pickSpecies(roster, 0, findSpecies(roster, 'Nymphali'))?.id, 133, 'Sylveon steps down to Eevee');
  const eevee = findSpecies(roster, 133)!;
  assert.ok(Array.from({ length: 16 }, (_, seed) => evolveTo(roster, eevee, 20, seed).id).includes(700), 'Eevee can evolve into Sylveon');
  assert.equal(evolveTo(roster, findSpecies(roster, 'Litleo')!, 35, 0).id, 667, 'Litleo stays while Pyroar has no sprite');
  assert.ok(['Clefairy', 'Jigglypuff', 'Mr. Mime', 'Togepi', 'Marill', 'Snubbull', 'Ralts', 'Mawile'].every((n) => findSpecies(roster, n)!.types.includes('fairy')), 'older species carry the Fairy type');
});

test('the roster holds generation VII with the alolan forms and leaves out the species with no sprite', () => {
  const roster = JSON.parse(readFileSync(new URL('../data/pokedex.json', import.meta.url), 'utf8')).species as Species[];
  assert.equal(roster.filter((s) => s.gen === 7).length, 88);
  const gen7 = ofGenerations(roster, [7]);
  assert.ok(gen7.every((s) => s.gen === 7));
  const missing = new Set(gen7.filter((s) => !s.sprite).map((s) => s.id));
  assert.ok(missing.has(732) && missing.has(735), 'Trumbeak and Gumshoos have no sprite yet');
  for (let seed = 0; seed < 2000; seed++) assert.ok(!missing.has(pickSpecies(gen7, seed)!.id), 'species with no sprite are never picked');
  assert.equal(findSpecies(roster, 'Type: Null')?.id, 772);
  assert.equal(findSpecies(roster, 'Brindibou')?.id, 722);
  assert.equal(pickSpecies(roster, 0, findSpecies(roster, 'Kommo-o'))?.id, 783, 'Kommo-o steps down to Hakamo-o');
  assert.equal(evolveTo(roster, findSpecies(roster, 'Pikipek')!, 30, 0).id, 731, 'Pikipek stays while Trumbeak has no sprite');
  const alolan = roster.filter((s) => s.forms?.some((f) => f.name === 'Alola')).map((s) => s.name);
  for (const name of ['Rattata', 'Raichu', 'Vulpix', 'Ninetales', 'Meowth', 'Marowak']) assert.ok(alolan.includes(name), `Alolan ${name}`);
  assert.ok(withForm(findSpecies(roster, 'Meowth')!, '0001').types.includes('dark'), 'Alolan Meowth is a dark type');
});

test('generation VIII night creatures stay up', () => {
  assert.ok([872, 873].every((id) => nocturnal(sp(id, 1, 0))), 'Snom, Frosmoth');
});

test('generation VII night creatures stay up', () => {
  assert.ok([722, 723, 755, 756].every((id) => nocturnal(sp(id, 1, 0))), 'Rowlet, Dartrix, Morelull, Shiinotic');
});

test('generation VI night creatures stay up', () => {
  assert.ok([714, 715].every((id) => nocturnal(sp(id, 1, 0))), 'Noibat, Noivern');
});

test('generation V night creatures stay up', () => {
  assert.ok([517, 518, 527, 528, 595, 596].every((id) => nocturnal(sp(id, 1, 0))), 'Munna, Musharna, Woobat, Swoobat, Joltik, Galvantula');
});

test('generation IV night creatures stay up', () => {
  assert.ok([401, 402, 431, 432, 488].every((id) => nocturnal(sp(id, 1, 0))), 'Kricketot, Kricketune, Glameow, Purugly, Cresselia');
});

test('generation III night creatures stay up', () => {
  assert.ok([313, 314, 331, 337].every((id) => nocturnal(sp(id, 1, 0))), 'Volbeat, Illumise, Cacnea, Lunatone');
});

test('overrides keep only valid fields', () => {
  assert.deepEqual(cleanOverride({ species: 25, shiny: true, nickname: '  Sparky  ', extra: 1 }), { species: 25, shiny: true, nickname: 'Sparky' });
  assert.deepEqual(cleanOverride({ species: 2.5, shiny: 'yes', nickname: 'x'.repeat(40) }), { nickname: 'x'.repeat(24) });
  assert.deepEqual(cleanOverride({ stopAt: 16 }), { stopAt: 16 }, 'a stopped evolution keeps its level');
  assert.equal(cleanOverride({ stopAt: 0 }), undefined);
  assert.equal(cleanOverride({ stopAt: 101 }), undefined);
  assert.equal(cleanOverride({ stopAt: 1.5 }), undefined);
  assert.equal(cleanOverride({ nickname: '   ' }), undefined);
  assert.equal(cleanOverride(null), undefined);
});

test('regional forms have their own sprite folders, types and shiny state', () => {
  const sandshrew = sp(27, 11, 0, { types: ['ground'], forms: [{ key: '0001', name: 'Alola', types: ['ice', 'steel'], shiny: false, credit: 'B' }] });
  const alola = withForm(sandshrew, '0001');
  assert.deepEqual([alola.form, alola.types, alola.shiny, alola.credit], ['0001', ['ice', 'steel'], false, 'B']);
  assert.equal(withForm(sandshrew, '0001'), alola, 'the same object every time, so the lab sees no change');
  assert.equal(withForm(sandshrew, '0009'), sandshrew, 'an unknown form is the usual one');
  assert.equal(withForm(sandshrew), sandshrew);
  assert.equal(spriteKey(alola, false), '0027/0001');
  assert.equal(spriteKey(alola, true), '0027/0001', 'no shiny sprite for this form');
  assert.equal(spriteKey(withForm(sp(37, 15, 0, { forms: [{ key: '0001', name: 'Alola', types: ['ice'], shiny: true, credit: 'C' }] }), '0001'), true), '0037/0001/0001');
});

test('overrides keep a form only with a species', () => {
  assert.deepEqual(cleanOverride({ species: 37, form: '0001' }), { species: 37, form: '0001' });
  assert.deepEqual(cleanOverride({ species: 37, form: '../x' }), { species: 37 });
  assert.equal(cleanOverride({ form: '0001' }), undefined);
});

test('the roster lists alolan forms with a sprite, automatic picks keep the usual forms', () => {
  const roster = JSON.parse(readFileSync(new URL('../data/pokedex.json', import.meta.url), 'utf8')).species as Species[];
  const vulpix = findSpecies(roster, 'Vulpix')!;
  assert.deepEqual(vulpix.forms?.map((f) => [f.key, f.name, f.types]), [['0001', 'Alola', ['ice']]]);
  assert.deepEqual(withForm(findSpecies(roster, 'Ninetales')!, '0001').types, ['ice', 'fairy']);
  assert.ok(roster.every((s) => (s.forms ?? []).every((f) => ['Alola', 'Galar', 'Hisui', 'Paldea', 'Paldea Blaze', 'Paldea Aqua'].includes(f.name) && /^\d{4}$/.test(f.key))), 'regional forms only');
  assert.equal(findSpecies(roster, 'Pikachu')!.forms, undefined, 'no cap or cosplay forms');
  for (let seed = 0; seed < 500; seed++) assert.equal(pickSpecies(roster, seed)!.form, undefined);
});

test('the roster holds generation VIII with the galarian and hisuian forms', () => {
  const roster = JSON.parse(readFileSync(new URL('../data/pokedex.json', import.meta.url), 'utf8')).species as Species[];
  assert.equal(roster.filter((s) => s.gen === 8).length, 96);
  assert.ok([888, 889, 890, 898].every((id) => roster[id - 1].legendary), 'Zacian, Zamazenta, Eternatus, Calyrex');
  assert.ok(roster[892].mythical, 'Zarude');
  assert.equal(findSpecies(roster, 'Ouistempo')?.id, 810);
  const meowth = findSpecies(roster, 'Meowth')!;
  assert.deepEqual(meowth.forms?.map((f) => [f.key, f.name]), [['0001', 'Alola'], ['0002', 'Galar']]);
  assert.deepEqual(withForm(meowth, '0002').types, ['steel']);
  assert.deepEqual(withForm(findSpecies(roster, 'Darmanitan')!, '0002').types, ['ice'], 'Galarian Darmanitan');
  assert.deepEqual(withForm(findSpecies(roster, 'Growlithe')!, '0001').types, ['fire', 'rock'], 'Hisuian Growlithe');
});

test('the roster holds generation IX with the paldean forms and leaves out the species with no sprite', () => {
  const roster = JSON.parse(readFileSync(new URL('../data/pokedex.json', import.meta.url), 'utf8')).species as Species[];
  assert.equal(roster.filter((s) => s.gen === 9).length, 120);
  assert.deepEqual(roster.map((s) => s.id), Array.from({ length: 1025 }, (_, i) => i + 1));
  assert.ok([1001, 1002, 1003, 1004, 1007, 1008, 1014, 1015, 1016, 1017, 1024].every((id) => roster[id - 1].legendary), 'Treasures of Ruin, Koraidon, Miraidon, Loyal Three, Ogerpon, Terapagos');
  assert.ok(roster[1024].mythical, 'Pecharunt');
  assert.equal(findSpecies(roster, 'Poussacha')?.id, 906);
  assert.deepEqual(roster[982].chain, roster[624].chain, 'Kingambit joins the Pawniard family');
  const gen9 = ofGenerations(roster, [9]);
  const missing = new Set(gen9.filter((s) => !s.sprite).map((s) => s.id));
  assert.ok(missing.has(1001) && !missing.has(917), 'Wo-Chien has no sprite yet; Tarountula walks with an unfinished one');
  assert.equal(roster[1007]!.base, '0001', 'Miraidon is drawn from its complete Low Power form');
  for (let seed = 0; seed < 2000; seed++) assert.ok(!missing.has(pickSpecies(gen9, seed)!.id), 'species with no sprite are never picked');
  assert.deepEqual(withForm(findSpecies(roster, 'Wooper')!, '0002').types, ['poison', 'ground'], 'Paldean Wooper');
  const tauros = findSpecies(roster, 'Tauros')!;
  assert.deepEqual(tauros.forms?.map((f) => [f.key, f.name, f.types]), [
    ['0001', 'Paldea', ['fighting']],
    ['0002', 'Paldea Blaze', ['fighting', 'fire']],
    ['0003', 'Paldea Aqua', ['fighting', 'water']],
  ]);
});

test('paradox pokemon are as rare as legendary pokemon', () => {
  const roster = JSON.parse(readFileSync(new URL('../data/pokedex.json', import.meta.url), 'utf8')).species as Species[];
  for (const id of [984, 985, 986, 987, 988, 989, 990, 991, 992, 993, 994, 995, 1005, 1006, 1009, 1010, 1020, 1021, 1022, 1023]) assert.ok(roster.find((s) => s.id === id)?.legendary, String(id));
});

test('ultra beasts are as rare as legendary pokemon', () => {
  const roster = JSON.parse(readFileSync(new URL('../data/pokedex.json', import.meta.url), 'utf8')).species as Species[];
  for (const id of [793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806]) assert.ok(roster.find((s) => s.id === id)?.legendary, String(id));
});

test('a species drawn from an alternate form folder uses it for both sprites', () => {
  const falinks = { id: 870, name: 'Falinks', types: ['fighting'], gen: 8, chain: 1, stage: 0, sprite: true, shiny: true, credit: 'x', base: '0002' } as Species;
  assert.equal(spriteKey(falinks, false), '0870/0002');
  assert.equal(spriteKey(falinks, true), '0870/0002/0001');
});

test('a Pokémon picked by hand evolves, one stage per level gained since the pick', () => {
  const dex = JSON.parse(readFileSync(new URL('../data/pokedex.json', import.meta.url), 'utf8')).species as Species[];
  const grow = (level: number, after: number) => evolveTo(dex, findSpecies(dex, 'Shinx')!, level, 0, after).name;
  assert.equal(grow(15, 0), 'Luxio', 'picked before 15, Luxio at 15 as in the games');
  assert.equal(grow(29, 3), 'Luxio');
  assert.equal(grow(30, 3), 'Luxray');
  assert.equal(grow(40, 40), 'Shinx', 'picked at 40, it stays as picked for now');
  assert.equal(grow(41, 40), 'Luxio');
  assert.equal(grow(42, 40), 'Luxray');
  assert.deepEqual(cleanOverride({ species: 403, pickedAt: 12 }), { species: 403, pickedAt: 12 });
  assert.deepEqual(cleanOverride({ pickedAt: 12 }), undefined, 'no pick level without a species');
});
