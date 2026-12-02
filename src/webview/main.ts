import './style.css';

const app = document.getElementById('app')!;
const canvas = document.createElement('canvas');
app.append(canvas);
const ctx = canvas.getContext('2d')!;

function draw(): void {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(app.clientWidth * dpr);
  canvas.height = Math.floor(app.clientHeight * dpr);
  ctx.fillStyle = '#1b1b2a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

new ResizeObserver(draw).observe(app);
