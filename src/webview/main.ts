import './style.css';
import { connect } from './host.ts';
import { TeamPanel } from './panel.ts';

const app = document.getElementById('app')!;
const stage = document.createElement('main');
const canvas = document.createElement('canvas');
stage.append(canvas);
const panel = new TeamPanel();
app.append(stage, panel.el);
const ctx = canvas.getContext('2d')!;

function draw(): void {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(stage.clientWidth * dpr);
  canvas.height = Math.floor(stage.clientHeight * dpr);
  ctx.fillStyle = '#1b1b2a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
new ResizeObserver(draw).observe(stage);

const host = connect();
host.listen((m) => {
  if (m.type === 'agents') panel.update(m.agents);
});
panel.update([]);
host.post({ type: 'ready' });
