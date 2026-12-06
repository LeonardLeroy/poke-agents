import fs from 'node:fs/promises';
import path from 'node:path';
import { parseAnimData, pickWanted, SPRITE_SOURCES, sheetNames, type SpriteInfo } from '../core/animdata.ts';

/** `0025`, `0025/0000/0001` (shiny), `0019/0001` (form) or `0019/0001/0001` (shiny form). */
const KEY = /^\d{4}(\/\d{4}){0,2}$/;

type Fetch = (url: string, init?: { signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer> }>;

/** A source slower than this is skipped for the next one. */
const SOURCE_TIMEOUT_MS = 15_000;

/** Downloads Sprite Collab animation data and sheets on demand and keeps them on disk. */
export class SpriteCache {
  readonly dir: string;
  private readonly fetcher: Fetch;
  private readonly loading = new Map<string, Promise<SpriteInfo>>();

  constructor(dir: string, fetcher: Fetch = fetch) {
    this.dir = dir;
    this.fetcher = fetcher;
  }

  folder(key: string): string {
    return path.join(this.dir, ...key.split('/'));
  }

  /** Animation data restricted to the animations whose sheet is available locally. */
  ensure(key: string): Promise<SpriteInfo> {
    if (!KEY.test(key)) return Promise.reject(new Error(`Invalid sprite key: ${key}`));
    let job = this.loading.get(key);
    if (!job) {
      job = this.load(key);
      // a folder left without any sheet is tried again next time
      const forget = () => this.loading.delete(key);
      job.then((info) => Object.keys(info.anims).length || forget(), forget);
      this.loading.set(key, job);
    }
    return job;
  }

  async clear(): Promise<void> {
    this.loading.clear();
    await fs.rm(this.dir, { recursive: true, force: true });
  }

  /** Bytes on disk, 0 when nothing was downloaded yet. */
  async size(): Promise<number> {
    let entries;
    try {
      entries = await fs.readdir(this.dir, { recursive: true, withFileTypes: true });
    } catch {
      return 0;
    }
    const sizes = await Promise.all(entries.filter((e) => e.isFile()).map((e) => fs.stat(path.join(e.parentPath, e.name)).then((s) => s.size, () => 0)));
    return sizes.reduce((a, b) => a + b, 0);
  }

  private async load(key: string): Promise<SpriteInfo> {
    const info = pickWanted(parseAnimData((await this.file(key, 'AnimData.xml')).toString('utf8')));
    const sheets = sheetNames(info);
    const results = await Promise.allSettled(sheets.map((name) => this.file(key, `${name}-Anim.png`)));
    const ok = new Set(sheets.filter((_, i) => results[i]!.status === 'fulfilled'));
    for (const [name, anim] of Object.entries(info.anims)) if (!ok.has(anim.source)) delete info.anims[name];
    return info;
  }

  private async file(key: string, name: string): Promise<Buffer> {
    const target = path.join(this.folder(key), name);
    try {
      return await fs.readFile(target);
    } catch {}
    const data = await this.download(`${key}/${name}`);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(`${target}.part`, data);
    await fs.rename(`${target}.part`, target);
    return data;
  }

  /** The first source that has the file wins; the last error is kept when none does. */
  private async download(file: string): Promise<Buffer> {
    let error: unknown;
    for (const source of SPRITE_SOURCES) {
      try {
        const res = await this.fetcher(source + file, { signal: AbortSignal.timeout(SOURCE_TIMEOUT_MS) });
        if (res.ok) return Buffer.from(await res.arrayBuffer());
        error = new Error(`${file}: HTTP ${res.status}`);
      } catch (e) {
        error = e;
      }
    }
    throw error;
  }
}
