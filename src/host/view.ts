import { randomBytes } from 'node:crypto';
import * as vscode from 'vscode';
import type { HostMessage, ViewMessage } from '../shared/protocol.ts';

/** Hosts the pixel lab webview in the bottom panel. */
export class LabViewProvider implements vscode.WebviewViewProvider {
  static readonly id = 'pokeAgents.lab';
  private view?: vscode.WebviewView;
  private readonly extensionUri: vscode.Uri;
  private readonly onMessage: (message: ViewMessage) => void;
  private readonly roots: () => vscode.Uri[];
  /** Locale code of the page, such as `fr`. */
  private readonly language: () => string;

  constructor(extensionUri: vscode.Uri, onMessage: (message: ViewMessage) => void, roots: () => vscode.Uri[] = () => [], language: () => string = () => vscode.env.language) {
    this.extensionUri = extensionUri;
    this.onMessage = onMessage;
    this.roots = roots;
    this.language = language;
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.onDidDispose(() => {
      if (this.view === view) this.view = undefined;
    });
    view.webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'dist'), ...this.roots()],
    };
    view.webview.onDidReceiveMessage((m: ViewMessage) => this.onMessage(m));
    view.webview.html = this.html(view.webview);
  }

  /** Builds the page again, for a new language; the webview then asks for everything as on its first load. */
  reload(): void {
    if (this.view) this.view.webview.html = this.html(this.view.webview);
  }

  get webview(): vscode.Webview | undefined {
    return this.view?.webview;
  }

  /** The lab is on screen. */
  get visible(): boolean {
    return this.view?.visible === true;
  }

  post(message: HostMessage): void {
    void this.view?.webview.postMessage(message);
  }

  private html(webview: vscode.Webview): string {
    const nonce = randomBytes(16).toString('hex');
    const asset = (file: string) => webview.asWebviewUri(vscode.Uri.joinPath(this.extensionUri, 'dist', file));
    const csp = [
      "default-src 'none'",
      `img-src ${webview.cspSource} data:`,
      `style-src ${webview.cspSource} 'unsafe-inline'`,
      `script-src 'nonce-${nonce}'`,
    ].join('; ');
    return `<!doctype html>
<html lang="${this.language().replace(/[^\w-]/g, '')}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="${asset('webview.css')}">
</head>
<body>
<div id="app"></div>
<script nonce="${nonce}" src="${asset('webview.js')}"></script>
</body>
</html>`;
  }
}
