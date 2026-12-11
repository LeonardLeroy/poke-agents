import { randomBytes } from 'node:crypto';
import * as vscode from 'vscode';
import type { HostMessage, ViewMessage } from '../shared/protocol.ts';

/** Hosts the pixel lab webview in the bottom panel, or in an editor tab: one at a time, the other shows where it went. */
export class LabViewProvider implements vscode.WebviewViewProvider {
  static readonly id = 'pokeAgents.lab';
  static readonly tab = 'pokeAgents.labTab';
  private view?: vscode.WebviewView;
  /** The lab moved to an editor tab. */
  private panel?: vscode.WebviewPanel;
  private readonly extensionUri: vscode.Uri;
  private readonly onMessage: (message: ViewMessage) => void;
  private readonly roots: () => vscode.Uri[];
  /** Locale code of the page, such as `fr`. */
  private readonly language: () => string;
  /** Texts of the page left in the panel while the lab is in a tab, in the language of the lab. */
  private readonly texts: () => { moved: string; back: string };

  constructor(extensionUri: vscode.Uri, onMessage: (message: ViewMessage) => void, roots: () => vscode.Uri[] = () => [], language: () => string = () => vscode.env.language, texts = () => ({ moved: 'The lab is open in an editor tab.', back: 'Bring it back here' })) {
    this.extensionUri = extensionUri;
    this.onMessage = onMessage;
    this.roots = roots;
    this.language = language;
    this.texts = texts;
  }

  private setUp(webview: vscode.Webview): void {
    webview.options = {
      enableScripts: true,
      localResourceRoots: [vscode.Uri.joinPath(this.extensionUri, 'dist'), ...this.roots()],
    };
    webview.onDidReceiveMessage((m: ViewMessage) => this.onMessage(m));
  }

  resolveWebviewView(view: vscode.WebviewView): void {
    this.view = view;
    view.onDidDispose(() => {
      if (this.view === view) this.view = undefined;
    });
    this.setUp(view.webview);
    view.webview.html = this.panel ? this.moved(view.webview) : this.html(view.webview, 'panel');
  }

  /** Builds the page again, for a new language; the webview then asks for everything as on its first load. */
  reload(): void {
    if (this.panel) this.panel.webview.html = this.html(this.panel.webview, 'tab');
    if (this.view) this.view.webview.html = this.panel ? this.moved(this.view.webview) : this.html(this.view.webview, 'panel');
  }

  /** Moves the lab to an editor tab, or back to the panel from there. */
  move(): void {
    if (this.panel) this.dock();
    else this.openInTab();
  }

  /** Opens the lab in an editor tab, or brings its tab forward. */
  openInTab(): void {
    if (this.panel) return this.panel.reveal();
    const panel = vscode.window.createWebviewPanel(LabViewProvider.tab, 'Poke Agents', vscode.ViewColumn.Active, { retainContextWhenHidden: true });
    panel.iconPath = vscode.Uri.joinPath(this.extensionUri, 'media', 'panel.svg');
    this.panel = panel;
    this.setUp(panel.webview);
    panel.webview.html = this.html(panel.webview, 'tab');
    panel.onDidDispose(() => {
      if (this.panel !== panel) return;
      this.panel = undefined;
      if (this.view) this.view.webview.html = this.html(this.view.webview, 'panel');
    });
    if (this.view) this.view.webview.html = this.moved(this.view.webview);
  }

  /** Closes the editor tab: the lab comes back to the panel. */
  dock(): void {
    this.panel?.dispose();
    void vscode.commands.executeCommand(`${LabViewProvider.id}.focus`);
  }

  /** Brings the lab forward wherever it is. */
  async reveal(): Promise<void> {
    if (this.panel) this.panel.reveal();
    else await vscode.commands.executeCommand(`${LabViewProvider.id}.focus`);
  }

  get webview(): vscode.Webview | undefined {
    return (this.panel ?? this.view)?.webview;
  }

  /** The lab is on screen. */
  get visible(): boolean {
    return (this.panel ?? this.view)?.visible === true;
  }

  post(message: HostMessage): void {
    void (this.panel ?? this.view)?.webview.postMessage(message);
  }

  /** The page left in the panel while the lab is in an editor tab. */
  private moved(webview: vscode.Webview): string {
    const nonce = randomBytes(16).toString('hex');
    const { moved, back } = this.texts();
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    return `<!doctype html>
<html lang="${this.language().replace(/[^\w-]/g, '')}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}'">
<style>body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;height:100vh;margin:0;font:13px var(--vscode-font-family);color:var(--vscode-descriptionForeground)}button{font:inherit;padding:4px 12px;color:var(--vscode-button-foreground);background:var(--vscode-button-background);border:0;cursor:pointer}button:hover{background:var(--vscode-button-hoverBackground)}</style>
</head>
<body>
<p>${esc(moved)}</p>
<button id="back">${esc(back)}</button>
<script nonce="${nonce}">const api = acquireVsCodeApi(); document.getElementById('back').addEventListener('click', () => api.postMessage({ type: 'move' }));</script>
</body>
</html>`;
  }

  private html(webview: vscode.Webview, where: 'panel' | 'tab'): string {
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
<body data-where="${where}">
<div id="app"></div>
<script nonce="${nonce}" src="${asset('webview.js')}"></script>
</body>
</html>`;
  }
}
