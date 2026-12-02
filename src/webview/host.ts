import type { HostMessage, ViewMessage } from '../shared/protocol.ts';

interface Api {
  postMessage(message: unknown): void;
}

declare global {
  function acquireVsCodeApi(): Api;
  interface Window {
    /** Provided by the browser dev harness instead of the VS Code API. */
    mockHost?: Api;
  }
}

export interface Host {
  post(message: ViewMessage): void;
  listen(handler: (message: HostMessage) => void): void;
}

export function connect(): Host {
  const api: Api = typeof acquireVsCodeApi === 'function' ? acquireVsCodeApi() : (window.mockHost ?? { postMessage() {} });
  return {
    post: (message) => api.postMessage(message),
    listen: (handler) => window.addEventListener('message', (e: MessageEvent<HostMessage>) => handler(e.data)),
  };
}
