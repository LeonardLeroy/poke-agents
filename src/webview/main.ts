import './style.css';
import pokedex from '../../data/pokedex.json';
import type { Species } from '../core/species.ts';
import { connect } from './host.ts';
import { Lab } from './lab.ts';
import { TeamPanel } from './panel.ts';
import { SpriteBank } from './sprites.ts';

const host = connect();
const bank = new SpriteBank((key) => host.post({ type: 'sprite', key }));
const app = document.getElementById('app')!;
const stage = document.createElement('main');
const panel = new TeamPanel();
app.append(stage, panel.el);
const lab = new Lab(stage, bank, pokedex.species as Species[]);
const hour = new URLSearchParams(location.search).get('hour');
if (hour !== null && Number.isFinite(Number(hour))) lab.hour = Number(hour);

host.listen((m) => {
  if (m.type === 'agents') {
    panel.update(m.agents);
    lab.update(m.agents);
  } else if (m.type === 'sprite') bank.receive(m);
  else if (m.type === 'config') lab.configure(m.config);
});
panel.update([]);
host.post({ type: 'ready' });
