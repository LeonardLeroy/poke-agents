import type { Activity, AgentView } from '../shared/protocol.ts';

export const ACTIVITY_LABEL: Record<Activity, string> = {
  idle: 'Idle',
  sleeping: 'Sleeping',
  thinking: 'Thinking',
  reading: 'Reading',
  writing: 'Writing',
  running: 'Running',
  searching: 'Searching',
  browsing: 'Browsing',
  planning: 'Planning',
  delegating: 'Delegating',
  waiting: 'Waiting for you',
  tooling: 'Using a tool',
  done: 'Done',
};

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

/** Children grouped under their parent, roots first. */
export function tree(agents: AgentView[]): { agent: AgentView; level: number }[] {
  const kids = new Map<string | undefined, AgentView[]>();
  const ids = new Set(agents.map((a) => a.id));
  for (const a of agents) {
    const parent = a.parentId && ids.has(a.parentId) ? a.parentId : undefined;
    kids.set(parent, [...(kids.get(parent) ?? []), a]);
  }
  const out: { agent: AgentView; level: number }[] = [];
  const walk = (parent: string | undefined, level: number) => {
    for (const a of (kids.get(parent) ?? []).sort((x, y) => x.startedAt - y.startedAt)) {
      out.push({ agent: a, level });
      walk(a.id, level + 1);
    }
  };
  walk(undefined, 0);
  return out;
}

/** Side panel listing every agent with its activity. */
export class TeamPanel {
  readonly el = el('aside', 'team');

  update(agents: AgentView[]): void {
    const rows = tree(agents).map(({ agent, level }) => {
      const row = el('div', `row act-${agent.activity}`);
      row.style.paddingLeft = `${8 + level * 14}px`;
      const top = el('div', 'row-top');
      top.append(el('span', 'name', agent.title), el('span', 'badge', agent.maybeWaiting ? 'Waiting?' : ACTIVITY_LABEL[agent.activity]));
      row.append(top);
      if (agent.detail) row.append(el('div', 'detail', `${agent.tool}: ${agent.detail}`));
      return row;
    });
    if (!rows.length) rows.push(el('div', 'empty', 'No active agent session. Start an agent in this workspace and it will show up here.'));
    this.el.replaceChildren(el('h2', undefined, 'Team'), ...rows);
  }
}
