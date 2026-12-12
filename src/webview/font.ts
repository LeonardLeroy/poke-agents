import { C, makeCanvas, Pix } from './pix.ts';

/**
 * 5x7 bitmap font with one descender row. Each glyph is 8 rows, each row a base-32 digit
 * whose 5 bits are the pixels from left (16) to right (1). Glyphs are proportional:
 * empty columns are trimmed.
 */
const GLYPHS: Record<string, string> = {
  A: 'ehhvhhh0', B: 'uhhuhhu0', C: 'ehggghe0', D: 'uhhhhhu0', E: 'vgguggv0', F: 'vgguggg0', G: 'ehgnhhf0',
  H: 'hhhvhhh0', I: 'e44444e0', J: '72222ic0', K: 'hikokih0', L: 'ggggggv0', M: 'hrllhhh0', N: 'hhpljhh0',
  O: 'ehhhhhe0', P: 'uhhuggg0', Q: 'ehhhlid0', R: 'uhhukih0', S: 'fgge11u0', T: 'v4444440', U: 'hhhhhhe0',
  V: 'hhhhha40', W: 'hhhllla0', X: 'hha4ahh0', Y: 'hha44440', Z: 'v1248gv0',
  a: '00e1fhf0', b: 'ggmphhu0', c: '00egghe0', d: '11djhhf0', e: '00ehvge0', f: '698s8880', g: '00fhhf1e',
  h: 'ggmphhh0', i: '40c444e0', j: '206222ic', k: 'ggikoki0', l: 'c44444e0', m: '00qllhh0', n: '00mphhh0',
  o: '00ehhhe0', p: '00uhhugg', q: '00fhhf11', r: '00mpggg0', s: '00ege1u0', t: '88s88960', u: '00hhhjd0',
  v: '00hhha40', w: '00hhlla0', x: '00ha4ah0', y: '00hhhf1e', z: '00v248v0',
  '0': 'ehjlphe0', '1': '4c4444e0', '2': 'eh1248v0', '3': 'v2421he0', '4': '26aiv220', '5': 'vgu11he0',
  '6': '68guhhe0', '7': 'v1248880', '8': 'ehhehhe0', '9': 'ehhf12c0',
  ' ': '00000000', '.': '00000cc0', ',': '00000c48', ':': '0cc0cc00', ';': '0cc0cc48', '!': '44444040', '?': 'eh124040',
  "'": 'c4800000', '"': 'aaa00000', '-': '000e0000', _: '000000v0', '+': '044v4400', '=': '00v0v000',
  '/': '11248gg0', '\\': 'gg842110', '(': '24888420', ')': '84222480', '[': 'e88888e0', ']': 'e22222e0',
  '<': '248g8420', '>': '84212480', '#': 'aavavaa0', '%': 'op248j30', '&': 'cik8lid0', '*': '04lel400',
  '@': 'eh1dlle0', $: '4fke5u40', '^': '4ah00000', '`': '84000000', '|': '44444440', '~': '008l2000',
  '{': '24484420', '}': '84424480', '…': '000000l0', '·': '00040000', '×': '0ha4ah00', '–': '000v0000',
  '—': '000v0000', 'é': '24ehvge0', 'è': '84ehvge0', 'ê': '4aehvge0', 'ë': 'a0ehvge0', 'à': '84e1fhf0',
  'â': '4ae1fhf0', 'ä': 'a0e1fhf0', 'ç': '00egghe4', 'î': '4ac444e0', 'ï': 'a0c444e0', 'ô': '4aehhhe0',
  'ö': 'a0ehhhe0', 'ù': '84hhhjd0', 'û': '4ahhhjd0', 'ü': 'a0hhhjd0', 'É': '24vgugv0', 'È': '84vgugv0',
  'À': '84ehvhh0', 'Ç': 'ehgghe48', '♀': 'ehhe4e40', '♂': '735ciic0',
};
const ALIASES: Record<string, string> = { '’': "'", '‘': "'", '“': '"', '”': '"' };

interface Glyph {
  /** One bit mask per row, the leftmost of `span` columns in the highest bit. */
  rows: number[];
  span: number;
  left: number;
  width: number;
}

/** Columns of a letter drawn from the system font: wide enough for Hangul, kana and CJK. */
const WIDE = 10;
/** Rows of such a letter: one more than the bitmap font, Hangul syllables need it to stay legible. */
const TALL = 9;

/**
 * A letter the bitmap font lacks (Hangul, kana, CJK…), drawn once from the system font at the
 * font's pixel size and kept as hard pixels, so it stays crisp like the rest of the text.
 */
function raster(ch: string): number[] | undefined {
  if (typeof document === 'undefined') return undefined;
  const [, ctx] = makeCanvas(WIDE, TALL);
  ctx.font = '9px sans-serif';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#000';
  ctx.fillText(ch, 0, 8);
  const data = ctx.getImageData(0, 0, WIDE, TALL).data;
  const rows: number[] = [];
  // a low threshold keeps the thin antialiased strokes of small CJK letters
  for (let y = 0; y < TALL; y++) {
    let row = 0;
    for (let x = 0; x < WIDE; x++) if (data[(y * WIDE + x) * 4 + 3]! >= 60) row |= 1 << (WIDE - 1 - x);
    rows.push(row);
  }
  return rows.some(Boolean) ? rows : undefined;
}

const cache = new Map<string, Glyph>();

function glyph(ch: string): Glyph {
  const key = ALIASES[ch] ?? ch;
  let g = cache.get(key);
  if (g) return g;
  // an accented Latin letter falls back on its base letter, any other script on the system font
  const code = GLYPHS[key] ?? GLYPHS[key.normalize('NFD')[0] ?? ''];
  const drawn = code ? undefined : raster(key);
  const span = drawn ? WIDE : 5;
  const rows = drawn ?? [...(code ?? GLYPHS['?']!)].map((d) => parseInt(d, 32));
  const bits = rows.reduce((a, r) => a | r, 0);
  const on = (col: number) => bits & (1 << (span - 1 - col));
  if (!bits) g = { rows, span, left: 0, width: 3 };
  else {
    let left = 0;
    while (!on(left)) left++;
    let right = span - 1;
    while (!on(right)) right--;
    g = { rows, span, left, width: right - left + 1 };
  }
  cache.set(key, g);
  return g;
}

export const LINE_HEIGHT = 9;

export function textWidth(text: string): number {
  let w = 0;
  for (const ch of text) w += glyph(ch).width + 1;
  return Math.max(0, w - 1);
}

/** Paints text with its top-left at (x, y). */
export function drawText(p: Pix, text: string, x: number, y: number, color: string): number {
  let cx = x;
  for (const ch of text) {
    const g = glyph(ch);
    g.rows.forEach((row, j) => {
      for (let i = 0; i < g.width; i++) if (row & (1 << (g.span - 1 - g.left - i))) p.px(cx + i, y + j, color);
    });
    cx += g.width + 1;
  }
  return cx - x - 1;
}

const labels = new Map<string, HTMLCanvasElement>();

/** Outlined text rendered once and cached, ready to blit every frame. */
export function label(text: string, color: string, outline: string = C.ink): HTMLCanvasElement {
  const key = `${text}\u0000${color}\u0000${outline}`;
  let c = labels.get(key);
  if (c) return c;
  const [canvas, ctx] = makeCanvas(textWidth(text) + 2, LINE_HEIGHT + 1);
  const p = new Pix(ctx);
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2], [0, 0], [2, 0], [0, 2], [2, 2]] as const) drawText(p, text, dx, dy, outline);
  drawText(p, text, 1, 1, color);
  if (labels.size > 400) labels.delete(labels.keys().next().value!);
  labels.set(key, canvas);
  return canvas;
}

/** 7x7 bubble icons, one per activity or emote. */
const ICON_ROWS: Record<string, { rows: string[]; pal: Record<string, string> }> = {
  book: { rows: ['kkkkkk.', 'kbbbbbk', 'kbwwwbk', 'kbbbbbk', 'kbwwwbk', 'kbbbbbk', 'kkkkkkk'], pal: { k: C.ink, b: C.b2, w: C.pa3 } },
  pencil: { rows: ['....kkk', '...kyrk', '..kyyk.', '.kyyk..', 'kwyk...', 'kkk....', '.......'], pal: { k: C.ink, y: C.y3, r: C.r3, w: C.w5 } },
  terminal: { rows: ['kkkkkkk', 'kmmmmmk', 'kgmmmmk', 'kmgmmmk', 'kgmmggk', 'kmmmmmk', 'kkkkkkk'], pal: { k: C.ink, m: C.s1, g: C.s4 } },
  magnifier: { rows: ['.kkk...', 'kbwbk..', 'kbbbk..', 'kbbbk..', '.kkkk..', '....kk.', '.....kk'], pal: { k: C.ink, b: C.b3, w: C.white } },
  globe: { rows: ['.kkkkk.', 'kbggbbk', 'kgggbgk', 'kbgggbk', 'kbbgbbk', 'kbbbbbk', '.kkkkk.'], pal: { k: C.ink, b: C.b3, g: C.g4 } },
  checklist: { rows: ['kkkkkkk', 'kwwwwwk', 'kgwkkwk', 'kwwwwwk', 'kgwkkwk', 'kwwwwwk', 'kkkkkkk'], pal: { k: C.ink, w: C.pa3, g: C.g3 } },
  ball: { rows: ['.kkkkk.', 'krrrrrk', 'krrkrrk', 'kkkwkkk', 'kwwkwwk', 'kwwwwwk', '.kkkkk.'], pal: { k: C.ink, r: C.r3, w: C.white } },
  split: { rows: ['kk...kk', 'kpk.kpk', '.kpkpk.', '..kpk..', '..kpk..', '..kpk..', '..kkk..'], pal: { k: C.ink, p: C.pk } },
  alert: { rows: ['..kkk..', '..krk..', '..krk..', '..krk..', '..kkk..', '..krk..', '..kkk..'], pal: { k: C.ink, r: C.r3 } },
  maybe: { rows: ['.kkkk..', 'kyyyyk.', 'kkk.yk.', '..kyyk.', '..kyk..', '..kkk..', '..kyk..'], pal: { k: C.ink, y: C.y3 } },
  sleep: { rows: ['....bbb', '.....b.', '....bbb', 'bbbb...', '...b...', '..b....', 'bbbb...'], pal: { b: C.b3 } },
  check: { rows: ['.......', '.....gg', '....gg.', 'g..gg..', 'gggg...', '.gg....', '.......'], pal: { g: C.g3 } },
  cross: { rows: ['r.....r', '.r...r.', '..r.r..', '...r...', '..r.r..', '.r...r.', 'r.....r'], pal: { r: C.r3 } },
  wrench: { rows: ['...kk.k', '...kmkk', '..kmmk.', '.kmk...', 'kmk....', 'kk.....', '.......'], pal: { k: C.ink, m: C.m4 } },
  heart: { rows: ['.kk.kk.', 'kppkppk', 'kpppppk', '.kpppk.', '..kpk..', '...k...', '.......'], pal: { k: C.r2, p: C.pk } },
  star: { rows: ['...k...', '..kyk..', 'kkyyykk', '.kyyyk.', '.kykyk.', 'kk...kk', '.......'], pal: { k: C.y1, y: C.y4 } },
  // held items
  scroll: { rows: ['.kkkkk.', 'kwwwwwk', '.opppo.', '.olllo.', '.opppo.', 'kwwwwwk', '.kkkkk.'], pal: { k: C.w1, w: C.pa1, o: C.pa0, p: C.pa3, l: C.m3 } },
  gear: { rows: ['.k.k.k.', 'kmmmmmk', '.mmkmm.', 'kmk.kmk', '.mmkmm.', 'kmmmmmk', '.k.k.k.'], pal: { k: C.m1, m: C.m4 } },
  potion: { rows: ['..ccc..', '..kwk..', '.kwwwk.', 'kwwwwwk', 'kgggggk', 'kgggggk', '.kkkkk.'], pal: { c: C.w4, k: C.ink, w: C.b4, g: C.g4 } },
  map: { rows: ['kkkkkkk', 'kgprprk', 'kggprpk', 'kpgrprk', 'kpggppk', 'kppggpk', 'kkkkkkk'], pal: { k: C.w2, p: C.pa2, g: C.g4, r: C.r3 } },
};

export type IconName = keyof typeof ICON_ROWS | 'dots';

/** A bare 7x7 icon, for the items Pokémon hold. */
export function drawIcon(p: Pix, x: number, y: number, icon: Exclude<IconName, 'dots'>): void {
  const def = ICON_ROWS[icon]!;
  p.map(x, y, def.rows, def.pal);
}

/** Speech bubble (13x13 with tail) holding an icon. `dots` animates with `t`. */
export function drawBubble(p: Pix, x: number, y: number, icon: IconName, t = 0): void {
  p.rect(x + 1, y, 11, 11, C.ink);
  p.rect(x, y + 1, 13, 9, C.ink);
  p.rect(x + 1, y + 1, 11, 9, C.pa3);
  p.h(x + 2, y + 9, 9, C.pa1);
  p.rect(x + 5, y + 11, 3, 1, C.ink);
  p.px(x + 6, y + 12, C.ink);
  p.px(x + 6, y + 11, C.pa3);
  if (icon === 'dots') {
    const n = Math.floor(t / 300) % 4;
    for (let i = 0; i < n; i++) p.rect(x + 3 + i * 3, y + 5, 2, 2, C.ink2);
    return;
  }
  const def = ICON_ROWS[icon]!;
  p.map(x + 3, y + 2, def.rows, def.pal);
}
