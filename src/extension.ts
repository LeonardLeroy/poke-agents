import path from 'node:path';
import * as vscode from 'vscode';
import { SpriteCache } from './host/sprites.ts';
import { LabViewProvider } from './host/view.ts';
import { SessionWatcher, type WatchOptions } from './host/watcher.ts';
import type { AgentView, SpawnEffect, ViewConfig, ViewMessage } from './shared/protocol.ts';

function watchOptions(): WatchOptions {
  const config = vscode.workspace.getConfiguration('pokemonAgents');
  return {
    roots: config.get<string[]>('sessionRoots', []),
    activeMs: Math.max(1, config.get<number>('activeMinutes', 20)) * 60_000,
    scope: config.get<'workspace' | 'all'>('scope', 'workspace'),
    workspaceFolders: (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath),
  };
}

function viewConfig(): ViewConfig {
  const config = vscode.workspace.getConfiguration('pokemonAgents');
  return { spawnEffect: config.get<SpawnEffect>('spawnEffect', 'split') };
}

export function activate(context: vscode.ExtensionContext): void {
  const sprites = new SpriteCache(path.join(context.globalStorageUri.fsPath, 'sprites'));
  let agents: AgentView[] = [];
  let sent = '';
  const publish = (force = false) => {
    const json = JSON.stringify(agents);
    if (!force && json === sent) return;
    sent = json;
    view.post({ type: 'agents', agents, now: Date.now() });
  };

  const sendSprite = (key: string) =>
    sprites.ensure(key).then(
      (info) => {
        const base = view.webview?.asWebviewUri(vscode.Uri.file(sprites.folder(key))).toString();
        view.post({ type: 'sprite', key, base, info });
      },
      (e: unknown) => view.post({ type: 'sprite', key, error: e instanceof Error ? e.message : String(e) }),
    );

  const onMessage = (m: ViewMessage) => {
    if (m.type === 'ready') {
      view.post({ type: 'config', config: viewConfig() });
      publish(true);
    } else if (m.type === 'sprite' && typeof m.key === 'string') void sendSprite(m.key);
    else if (m.type === 'open' && typeof m.path === 'string' && path.isAbsolute(m.path)) {
      void vscode.window.showTextDocument(vscode.Uri.file(m.path), { preview: true });
    }
  };

  const view = new LabViewProvider(context.extensionUri, onMessage, () => [vscode.Uri.file(sprites.dir)]);
  const watcher = new SessionWatcher(watchOptions, (next) => {
    agents = next;
    publish();
  });
  watcher.start();

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(LabViewProvider.id, view, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand('pokemonAgents.show', () =>
      vscode.commands.executeCommand(`${LabViewProvider.id}.focus`),
    ),
    vscode.commands.registerCommand('pokemonAgents.clearSpriteCache', async () => {
      await sprites.clear();
      void vscode.window.showInformationMessage('Pokémon sprite cache cleared. Sprites will download again when needed.');
    }),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration('pokemonAgents')) return;
      watcher.refresh();
      view.post({ type: 'config', config: viewConfig() });
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => watcher.refresh()),
    { dispose: () => watcher.dispose() },
  );
}

export function deactivate(): void {}
