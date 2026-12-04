/** Timeline: one lane per agent, sub-agents under their parent, a bar per tool call colored by activity. */
import { layoutTimeline } from '../core/timeline.ts';
import type { AgentView } from '../shared/protocol.ts';
import { el } from './panel.ts';
import { tr } from '../core/i18n.ts';

/** Width of the lane names, kept in view while the lanes scroll sideways. */
const NAME_W = 150;

function duration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.floor(ms / 60_000)} min ${Math.round((ms % 60_000) / 1000)} s`;
}

const clock = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export class TimelineView {
  readonly el = el('div', 'picker');
  /** A lane name was clicked. */
  onSelect?: (id: string) => void;
  private readonly closer = Object.assign(el('button', 'btn', '×'), { title: tr('Close'), type: 'button' });
  private readonly scroll = el('div', 'tl-scroll');
  private agents: AgentView[] = [];
  private now = Date.now();
  private readonly name: (agent: AgentView) => string;

  constructor(name: (agent: AgentView) => string) {
    this.name = name;
    this.el.hidden = true;
    const box = el('div', 'picker-box timeline');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', tr('Timeline'));
    const head = el('div', 'picker-head');
    head.append(el('h2', undefined, tr('Timeline of tool calls')), this.closer);
    box.append(head, this.scroll);
    this.el.append(box);
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el || e.target === this.closer) this.close();
    });
  }

  open(): void {
    this.el.hidden = false;
    this.render();
    this.scroll.scrollLeft = this.scroll.scrollWidth;
    this.closer.focus();
  }

  close(): void {
    this.el.hidden = true;
  }

  update(agents: AgentView[], now: number): void {
    this.agents = agents;
    this.now = now;
    if (!this.el.hidden) this.render();
  }

  private render(): void {
    const s = this.scroll;
    // keeps following now while scrolled to the right end
    const atEnd = s.scrollLeft + s.clientWidth >= s.scrollWidth - 4;
    const tl = layoutTimeline(this.agents, this.now, Math.max(0, s.clientWidth - NAME_W - 8));
    if (!tl.lanes.length) {
      s.replaceChildren(el('p', 'empty dim', tr('No agents yet.')));
      return;
    }
    const axis = el('div', 'tl-row tl-axis');
    const ticks = el('div', 'tl-track');
    ticks.style.width = `${tl.width}px`;
    for (const tick of tl.ticks) {
      const label = el('span', 'tl-tick', clock(tick.t));
      label.style.left = `${tick.x}px`;
      ticks.append(label);
    }
    axis.append(el('span', 'tl-name'), ticks);
    const rows = tl.lanes.map(({ agent, level, bars }) => {
      const row = el('div', 'tl-row');
      const title = this.name(agent);
      const name = Object.assign(el('button', 'tl-name', title), { type: 'button', title: tr('Select {name}', { name: title }) });
      name.style.paddingLeft = `${4 + level * 10}px`;
      name.addEventListener('click', () => {
        this.onSelect?.(agent.id);
        this.close();
      });
      const track = el('div', 'tl-track');
      track.style.width = `${tl.width}px`;
      for (const { action, x, w, running } of bars) {
        const bar = el('span', `tl-bar act-${action.activity}${action.error ? ' error' : ''}${running ? ' running' : ''}`);
        bar.style.left = `${x}px`;
        bar.style.width = `${w}px`;
        const took = running ? tr('running for {time}', { time: duration(this.now - action.t) }) : action.ms !== undefined ? duration(action.ms) : tr('no result');
        bar.title = `${action.tool}${action.detail ? `: ${action.detail}` : ''}\n${clock(action.t)}, ${took}${action.error ? `, ${tr('failed')}` : ''}`;
        track.append(bar);
      }
      row.append(name, track);
      return row;
    });
    s.replaceChildren(axis, ...rows);
    if (atEnd) s.scrollLeft = s.scrollWidth;
  }
}
