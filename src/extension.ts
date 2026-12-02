import path from 'node:path';
import * as vscode from 'vscode';
import { LabViewProvider } from './host/view.ts';
import { SessionWatcher, type WatchOptions } from './host/watcher.ts';
import type { AgentView, ViewMessage } from './shared/protocol.ts';

function watchOptions(): WatchOptions {
  const config = vscode.workspace.getConfiguration('pokemonAgents');
  return {
    roots: config.get<string[]>('sessionRoots', []),
    activeMs: Math.max(1, config.get<number>('activeMinutes', 20)) * 60_000,
    scope: config.get<'workspace' | 'all'>('scope', 'workspace'),
    workspaceFolders: (vscode.workspace.workspaceFolders ?? []).map((f) => f.uri.fsPath),
  };
}

export function activate(context: vscode.ExtensionContext): void {
  let agents: AgentView[] = [];
  let sent = '';
  const publish = (force = false) => {
    const json = JSON.stringify(agents);
    if (!force && json === sent) return;
    sent = json;
    view.post({ type: 'agents', agents, now: Date.now() });
  };

  const onMessage = (m: ViewMessage) => {
    if (m.type === 'ready') publish(true);
    else if (m.type === 'open' && typeof m.path === 'string' && path.isAbsolute(m.path)) {
      void vscode.window.showTextDocument(vscode.Uri.file(m.path), { preview: true });
    }
  };

  const view = new LabViewProvider(context.extensionUri, onMessage);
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
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('pokemonAgents')) watcher.refresh();
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => watcher.refresh()),
    { dispose: () => watcher.dispose() },
  );
}

export function deactivate(): void {}
