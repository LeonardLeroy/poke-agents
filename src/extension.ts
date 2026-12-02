import * as vscode from 'vscode';
import { LabViewProvider } from './host/view.ts';

export function activate(context: vscode.ExtensionContext): void {
  const view = new LabViewProvider(context.extensionUri);
  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(LabViewProvider.id, view, {
      webviewOptions: { retainContextWhenHidden: true },
    }),
    vscode.commands.registerCommand('pokemonAgents.show', () =>
      vscode.commands.executeCommand(`${LabViewProvider.id}.focus`),
    ),
  );
}

export function deactivate(): void {}
