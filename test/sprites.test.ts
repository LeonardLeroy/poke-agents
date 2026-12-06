import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { SPRITE_SOURCES } from '../src/core/animdata.ts';
import { SpriteCache } from '../src/host/sprites.ts';

const XML = `<AnimData><ShadowSize>1</ShadowSize><Anims>
<Anim><Name>Walk</Name><FrameWidth>32</FrameWidth><FrameHeight>40</FrameHeight><Durations><Duration>8</Duration></Durations></Anim>
<Anim><Name>Idle</Name><CopyOf>Walk</CopyOf></Anim>
<Anim><Name>Sleep</Name><FrameWidth>32</FrameWidth><FrameHeight>32</FrameHeight><Durations><Duration>30</Duration></Durations></Anim>
<Anim><Name>Twirl</Name><FrameWidth>32</FrameWidth><FrameHeight>32</FrameHeight><Durations><Duration>3</Duration></Durations></Anim>
</Anims></AnimData>`;

test('sprite cache downloads wanted sheets once and drops missing ones', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pokemon-sprites-'));
  const asked: string[] = [];
  const fetcher = async (url: string) => {
    asked.push(url.slice(SPRITE_SOURCES.find((s) => url.startsWith(s))!.length));
    const body = url.endsWith('.xml') ? XML : url.endsWith('Walk-Anim.png') ? 'png' : undefined;
    return { ok: body !== undefined, status: body ? 200 : 404, arrayBuffer: async () => new TextEncoder().encode(body ?? '').buffer as ArrayBuffer };
  };
  const cache = new SpriteCache(dir, fetcher);
  const info = await cache.ensure('0025/0000/0001');
  assert.deepEqual(Object.keys(info.anims).sort(), ['Idle', 'Walk']);
  assert.deepEqual(asked.sort(), ['0025/0000/0001/AnimData.xml', '0025/0000/0001/Sleep-Anim.png', '0025/0000/0001/Sleep-Anim.png', '0025/0000/0001/Walk-Anim.png'], 'a missing sheet is asked to every source');
  assert.equal(await fs.readFile(path.join(dir, '0025', '0000', '0001', 'Walk-Anim.png'), 'utf8'), 'png');

  asked.length = 0;
  await new SpriteCache(dir, fetcher).ensure('0025/0000/0001');
  assert.deepEqual(asked, ['0025/0000/0001/Sleep-Anim.png', '0025/0000/0001/Sleep-Anim.png'], 'cached files are not downloaded again');
  await assert.rejects(cache.ensure('../etc'), /Invalid sprite key/);
  await assert.rejects(cache.ensure('0019/0001/0001/0001'), /Invalid sprite key/);
  await new SpriteCache(dir, fetcher).ensure('0019/0001');
  assert.ok(asked.includes('0019/0001/AnimData.xml'), 'form folders are valid keys');

  assert.equal(await cache.size(), 2 * (XML.length + 3), 'two folders, each with its animation data and one sheet');
  await cache.clear();
  assert.equal(await cache.size(), 0);
});

test('a cached sprite loads without the network', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pokemon-sprites-'));
  await fs.mkdir(path.join(dir, '0001'));
  await fs.writeFile(path.join(dir, '0001', 'AnimData.xml'), XML);
  for (const sheet of ['Walk', 'Sleep', 'Twirl']) await fs.writeFile(path.join(dir, '0001', `${sheet}-Anim.png`), 'png');
  const offline = async (): Promise<never> => {
    throw new Error('offline');
  };
  const info = await new SpriteCache(dir, offline).ensure('0001');
  assert.deepEqual(Object.keys(info.anims).sort(), ['Idle', 'Sleep', 'Walk']);
  await fs.rm(dir, { recursive: true, force: true });
});

test('a mirror that is down or missing a file falls back to Sprite Collab', async () => {
  const [mirror, upstream] = SPRITE_SOURCES;
  for (const broken of ['down', '404'] as const) {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pokemon-sprites-'));
    const asked: string[] = [];
    const fetcher = async (url: string, init?: { signal?: AbortSignal }) => {
      asked.push(url);
      assert.ok(init?.signal, 'every request has a timeout');
      if (url.startsWith(mirror) && broken === 'down') throw new Error('mirror unreachable');
      if (url.startsWith(mirror)) return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
      const body = url.endsWith('.xml') ? XML : 'png';
      return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(body).buffer as ArrayBuffer };
    };
    const info = await new SpriteCache(dir, fetcher).ensure('0001');
    assert.deepEqual(Object.keys(info.anims).sort(), ['Idle', 'Sleep', 'Walk'], broken);
    assert.ok(asked.includes(`${upstream}0001/AnimData.xml`), broken);
    assert.equal(asked.filter((u) => u.startsWith(mirror)).length, asked.filter((u) => u.startsWith(upstream)).length, 'the mirror is always tried first');
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('a sprite changed upstream shows the cached copy at once and is refreshed in the background', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'pokemon-sprites-'));
  let version = 'v1';
  let online = true;
  const fetcher = async (url: string) => {
    if (!online) throw new Error('offline');
    const body = url.endsWith('.xml') ? XML : version;
    return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(body).buffer as ArrayBuffer };
  };
  const walk = () => fs.readFile(path.join(dir, '0001', 'Walk-Anim.png'), 'utf8');
  await new SpriteCache(dir, fetcher, { '0001': '2024-01-01T00:00' }).ensure('0001');
  version = 'v2';
  await new SpriteCache(dir, fetcher, { '0001': '2024-01-01T00:00' }).ensure('0001');
  assert.equal(await walk(), 'v1', 'unchanged revision: the cache is used');

  online = false;
  const offline = new SpriteCache(dir, fetcher, { '0001': '2025-06-01T00:00' });
  const info = await offline.ensure('0001');
  await offline.refreshing;
  assert.deepEqual(Object.keys(info.anims).sort(), ['Idle', 'Sleep', 'Walk'], 'offline, the old copy still loads');
  assert.equal(await walk(), 'v1');

  online = true;
  const cache = new SpriteCache(dir, fetcher, { '0001': '2025-06-01T00:00' });
  await cache.ensure('0001');
  assert.equal(await walk(), 'v1', 'the cached copy shows at once');
  await cache.refreshing;
  assert.equal(await walk(), 'v2', 'and the new revision replaces it for next time');
  version = 'v3';
  const next = new SpriteCache(dir, fetcher, { '0001': '2025-06-01T00:00' });
  await next.ensure('0001');
  await next.refreshing;
  assert.equal(await walk(), 'v2', 'up to date: nothing is downloaded again');
  await fs.rm(dir, { recursive: true, force: true });
});
