// Writes CREDITS.md from data/pokedex.json: the artists of every Pokémon sprite.
// Run by build-roster.mjs, or alone with `node scripts/build-credits.mjs`.
import fs from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const { species } = JSON.parse(await fs.readFile(new URL('data/pokedex.json', root), 'utf8'));
const cell = (artists) => (artists || 'unknown').replaceAll('|', '\\|');
const row = (id, name, s) => `| ${String(id).padStart(3, '0')} | ${name} | ${cell(s.credit)} | ${s.shiny ? cell(s.shinyCredit ?? s.credit) : 'none'} |`;
const rows = species.flatMap((s) => [row(s.id, s.name, s), ...(s.forms ?? []).map((f) => row(s.id, `${s.name} (${f.name})`, f))]);

await fs.writeFile(
  new URL('CREDITS.md', root),
  `# Credits

## Pokémon sprites

The Pokémon sprites come from the [PMD Sprite Collab](https://github.com/PMDCollab/SpriteCollab) community project and are used under the [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) license. They are downloaded at runtime from the [poke-agents-sprites](https://github.com/LeonardLeroy/poke-agents-sprites) mirror (or Sprite Collab itself) and are not stored in this repository. Thanks to every artist who drew them:

| # | Pokémon | Sprite | Shiny sprite |
| --- | --- | --- | --- |
${rows.join('\n')}

## Lab scenery

The lab, its furniture and its effects are original procedural pixel art drawn by the extension code, under the MIT license of this repository.

## Trademarks

Pokémon and Pokémon character names are trademarks of Nintendo, Creatures Inc. and GAME FREAK inc. This project is not affiliated with or endorsed by them.
`,
);
console.log(`CREDITS.md: ${species.length} species.`);
