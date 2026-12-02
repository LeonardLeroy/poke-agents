import './style.css';
import { connect } from './host.ts';
import { Lab } from './lab.ts';
import { TeamPanel } from './panel.ts';

const app = document.getElementById('app')!;
const stage = document.createElement('main');
const panel = new TeamPanel();
app.append(stage, panel.el);
const lab = new Lab(stage);
const hour = new URLSearchParams(location.search).get('hour');
if (hour !== null && Number.isFinite(Number(hour))) lab.hour = Number(hour);

const host = connect();
host.listen((m) => {
  if (m.type !== 'agents') return;
  panel.update(m.agents);
  lab.update(m.agents);
});
panel.update([]);
host.post({ type: 'ready' });
