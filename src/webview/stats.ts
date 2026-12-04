/** Σ panel: statistics of every session, the selected agent's first, exportable as JSON through the host. */
import type { SessionStats } from '../core/stats.ts';
import type { Activity } from '../shared/protocol.ts';
import { activityLabel, ago, count, el } from './panel.ts';
import { tr, trn } from '../core/i18n.ts';

/** The statistics are asked again this often while the panel is open. */
const REFRESH_MS = 2000;

export class StatsPanel {
  readonly el = el('div', 'picker');
  /** Asks the host for fresh statistics; they come back through `update`. */
  onRequest?: () => void;
  onExport?: () => void;
  private readonly closer = Object.assign(el('button', 'btn', '×'), { title: tr('Close'), type: 'button' });
  private readonly body = el('div', 'settings-body');
  private timer?: ReturnType<typeof setInterval>;
  /** Session shown first. */
  private first?: string;

  constructor() {
    this.el.hidden = true;
    const box = el('div', 'picker-box');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', tr('Session statistics'));
    const head = el('div', 'picker-head');
    head.append(el('h2', undefined, tr('Session statistics')), this.closer);
    const foot = el('div', 'picker-foot');
    const save = Object.assign(el('button', 'btn', tr('Export JSON')), { type: 'button', title: tr('Save the statistics of every session as JSON') });
    save.addEventListener('click', () => this.onExport?.());
    foot.append(save);
    box.append(head, this.body, foot);
    this.el.append(box);
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el || e.target === this.closer) this.close();
    });
  }

  open(sessionId?: string): void {
    this.first = sessionId;
    this.el.hidden = false;
    this.closer.focus();
    this.onRequest?.();
    clearInterval(this.timer);
    this.timer = setInterval(() => this.onRequest?.(), REFRESH_MS);
  }

  close(): void {
    this.el.hidden = true;
    clearInterval(this.timer);
  }

  update(sessions: SessionStats[]): void {
    if (this.el.hidden) return;
    const top = this.body.scrollTop;
    const ordered = [...sessions].sort((a, b) => Number(b.sessionId === this.first) - Number(a.sessionId === this.first));
    this.body.replaceChildren(...(ordered.length ? ordered.map(section) : [el('div', 'empty', tr('No session yet.'))]));
    this.body.scrollTop = top;
  }
}

function section(s: SessionStats): HTMLElement {
  const box = el('section', 'stats-session');
  const subs = s.subagents.finished + s.subagents.running;
  const facts = [
    s.model,
    ago(s.durationMs),
    trn(s.toolCalls, '{n} tool call', '{n} tool calls'),
    tr('{out} out · {context} context', { out: count(s.tokens.output), context: count(s.tokens.context) }),
    trn(s.errors, '{n} error', '{n} errors'),
    subs ? `${trn(subs, '{n} sub-agent', '{n} sub-agents')}: ${tr('{finished} finished, {running} running', { finished: s.subagents.finished, running: s.subagents.running })}` : tr('no sub-agent'),
  ];
  box.append(el('h3', undefined, s.title), el('div', 'dim', facts.filter(Boolean).join(' · ')));
  if (s.tools.length) box.append(el('h4', undefined, tr('Tools')), ...bars(s.tools.map((t) => [t.tool, t.count, String(t.count)])));
  if (s.activities.length) box.append(el('h4', undefined, tr('Time')), ...bars(s.activities.map((a) => [a.activity, a.ms, ago(a.ms)]), true));
  return box;
}

/** One row per entry: its name, a bar against the biggest one and its value. */
function bars(rows: [name: string, n: number, text: string][], activity = false): HTMLElement[] {
  const max = Math.max(1, ...rows.map(([, n]) => n));
  return rows.map(([name, n, text]) => {
    const row = el('div', activity ? `stats-row act-${name}` : 'stats-row');
    const bar = el('div', 'stats-bar');
    bar.append(el('span', 'badge'));
    bar.style.setProperty('--w', `${(100 * n) / max}%`);
    row.append(el('span', 'nm', activity ? activityLabel(name as Activity) : name), bar, el('span', 'dim', text));
    return row;
  });
}
