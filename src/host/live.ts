import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import * as vscode from 'vscode';
import { applyLive, type LiveItem, liveUpdates } from '../core/live.ts';
import type { AgentView, LiveAgent, LiveHostMessage, LiveViewMessage } from '../shared/protocol.ts';

/** How much of the end of a transcript fills the view when it opens. */
const BACKFILL = 256 * 1024;

export interface LiveTarget {
  id: string;
  name: string;
  key?: string;
  level?: number;
}

export interface LiveHost {
  extensionUri: vscode.Uri;
  /** Folders the webview may load files from, besides `dist`. */
  roots: () => vscode.Uri[];
  language: () => string;
  transcripts: (agentId: string) => { file: string; offset: number }[];
  sprite: (key: string) => Promise<{ folder: string; info: unknown }>;
  /** Host message in the user's language. */
  tr: (message: string, ...args: string[]) => string;
}

/** One editor tab showing, as it happens, what an agent reads, writes, runs and searches. */
export class LivePanel {
  private panel?: vscode.WebviewPanel;
  private target?: LiveTarget;
  private items: LiveItem[] = [];
  private agent?: AgentView;
  private ready = false;
  /** Lines that came while the backfill was read, played after it. */
  private pending?: string[];
  private readonly host: LiveHost;

  constructor(host: LiveHost) {
    this.host = host;
  }

  /** Follows an agent, in the open tab or a new one beside the editor. */
  async watch(target: LiveTarget, agents: AgentView[]): Promise<void> {
    const switched = this.target?.id !== target.id;
    this.target = target;
    this.agent = agents.find((a) => a.id === target.id);
    if (!this.panel) {
      this.ready = false;
      this.panel = vscode.window.createWebviewPanel('pokeAgents.live', target.name, { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true }, {
        enableScripts: true,
        retainContextWhenHidden: true,
        localResourceRoots: [vscode.Uri.joinPath(this.host.extensionUri, 'dist'), ...this.host.roots()],
      });
      this.panel.iconPath = vscode.Uri.joinPath(this.host.extensionUri, 'media', 'icon.png');
      this.panel.onDidDispose(() => {
        this.panel = undefined;
        this.target = undefined;
        this.pending = undefined;
        this.items = [];
      });
      this.panel.webview.onDidReceiveMessage((m: LiveViewMessage) => void this.onMessage(m));
      this.panel.webview.html = this.html(this.panel.webview);
    } else this.panel.reveal(undefined, true);
    this.panel.title = target.name;
    if (switched) {
      const pending: string[] = [];
      this.pending = pending;
      const items = await this.backfill(target.id).catch(() => []);
      if (this.pending !== pending) return; // another agent was picked meanwhile, or the tab closed
      this.pending = undefined;
      this.items = items;
      this.play(pending);
      if (this.ready) {
        this.post({ type: 'items', items: this.items, reset: true });
        this.postAgent();
      }
    }
  }

  /** The followed agent's Pokémon as the lab now shows it; another agent's is ignored. */
  look(target: LiveTarget): void {
    if (!this.panel || target.id !== this.target?.id) return;
    this.target = target;
    this.panel.title = target.name;
    if (this.ready) this.postAgent();
  }

  /** New transcript lines of any agent; only the followed one's reach the view. */
  lines(agentId: string, lines: string[]): void {
    if (!this.panel || agentId !== this.target?.id) return;
    if (this.pending) this.pending.push(...lines);
    else this.play(lines);
  }

  private play(lines: string[]): void {
    const changed = new Map<string, LiveItem>();
    for (const line of lines) {
      for (const u of liveUpdates(line)) {
        this.items = applyLive(this.items, u);
        const id = u.op === 'add' ? u.item.id : u.id;
        const item = this.items.find((i) => i.id === id);
        if (item) changed.set(id, item);
      }
    }
    if (changed.size && this.ready) this.post({ type: 'items', items: [...changed.values()] });
  }

  /** The agents of the last snapshot, for the status in the header. */
  agents(agents: AgentView[]): void {
    if (!this.panel || !this.target) return;
    const next = agents.find((a) => a.id === this.target?.id);
    if (JSON.stringify(this.live(next)) === JSON.stringify(this.live(this.agent))) return;
    this.agent = next;
    this.postAgent();
  }

  dispose(): void {
    this.panel?.dispose();
  }

  private live(a: AgentView | undefined): LiveAgent | undefined {
    const t = this.target;
    if (!t) return undefined;
    const base = { id: t.id, name: t.name, key: t.key, level: t.level };
    if (!a) return { ...base, activity: 'sleeping', maybeWaiting: false, gone: true };
    return { ...base, activity: a.activity, maybeWaiting: a.maybeWaiting, tool: a.tool, detail: a.detail };
  }

  private postAgent(): void {
    const agent = this.live(this.agent);
    if (agent) this.post({ type: 'agent', agent });
  }

  private post(m: LiveHostMessage): void {
    void this.panel?.webview.postMessage(m);
  }

  /** The steps of the end of the agent's newest transcript, read up to where the watcher is. */
  private async backfill(agentId: string): Promise<LiveItem[]> {
    const files = this.host.transcripts(agentId);
    const stats = await Promise.all(files.map((f) => fs.stat(f.file).then((s) => s.mtimeMs, () => 0)));
    const newest = files[stats.indexOf(Math.max(...stats))];
    if (!newest) return [];
    const from = Math.max(0, newest.offset - BACKFILL);
    let text = '';
    const handle = await fs.open(newest.file, 'r').catch(() => undefined);
    if (!handle) return [];
    try {
      const buf = Buffer.alloc(newest.offset - from);
      const { bytesRead } = await handle.read(buf, 0, buf.length, from);
      text = buf.subarray(0, bytesRead).toString('utf8');
    } finally {
      await handle.close();
    }
    // the first line may be cut, and the last one may still be written
    const lines = text.slice(0, text.lastIndexOf('\n') + 1).split('\n');
    if (from > 0) lines.shift();
    let items: LiveItem[] = [];
    for (const line of lines) for (const u of liveUpdates(line)) items = applyLive(items, u);
    return items;
  }

  private async onMessage(m: LiveViewMessage): Promise<void> {
    if (!m || typeof m !== 'object') return;
    if (m.type === 'ready') {
      this.ready = true;
      this.postAgent();
      this.post({ type: 'items', items: this.items, reset: true });
    } else if (m.type === 'sprite' && typeof m.key === 'string') {
      const key = m.key;
      try {
        const { folder, info } = await this.host.sprite(key);
        const base = this.panel?.webview.asWebviewUri(vscode.Uri.file(folder)).toString();
        this.post({ type: 'sprite', key, base, info } as LiveHostMessage);
      } catch (e) {
        this.post({ type: 'sprite', key, error: e instanceof Error ? e.message : String(e) });
      }
    } else if (m.type === 'open' && typeof m.path === 'string' && path.isAbsolute(m.path)) {
      const line = Number.isInteger(m.line) && (m.line as number) > 0 ? (m.line as number) - 1 : 0;
      const at = new vscode.Position(line, 0);
      try {
        await vscode.window.showTextDocument(vscode.Uri.file(m.path), { viewColumn: vscode.ViewColumn.One, preview: true, selection: new vscode.Range(at, at) });
      } catch {
        void vscode.window.showWarningMessage(this.host.tr('Poke Agents: cannot open {0}.', path.basename(m.path)));
      }
    } else if (m.type === 'url' && typeof m.url === 'string' && /^https?:\/\//i.test(m.url)) {
      void vscode.env.openExternal(vscode.Uri.parse(m.url));
    }
  }

  private html(webview: vscode.Webview): string {
    const nonce = randomBytes(16).toString('hex');
    const asset = (file: string) => webview.asWebviewUri(vscode.Uri.joinPath(this.host.extensionUri, 'dist', file));
    const csp = [
      "default-src 'none'",
      `img-src ${webview.cspSource} data:`,
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `script-src 'nonce-${nonce}'`,
    ].join('; ');
    return `<!doctype html>
<html lang="${this.host.language().replace(/[^\w-]/g, '')}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${asset('live.css')}">
</head>
<body>
<div id="app"></div>
<script nonce="${nonce}" src="${asset('live.js')}"></script>
</body>
</html>`;
  }
}
