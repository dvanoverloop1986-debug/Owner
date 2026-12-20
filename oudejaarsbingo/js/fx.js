/* Visuele effecten: vuurwerk, confetti, sterretjes */
const FX = (() => {
  const cv = document.getElementById('fx');
  const c = cv.getContext('2d');
  const W = 1920, H = 1080;
  let parts = [], rockets = [], running = false, showUntil = 0;
  const PALETTE = ['#ffd35c', '#ff4fa3', '#3fe0ff', '#2bea7a', '#ff7b3a', '#b388ff', '#ffffff'];
  const rnd = (a, b) => a + Math.random() * (b - a);

  function burst(x, y, color, count = 90, speed = 7) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, s = rnd(speed * 0.3, speed);
      parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(50, 90), max: 90, color: Math.random() < .2 ? '#fff' : color, size: rnd(2, 4), g: 0.08, drag: 0.975, type: 'spark' });
    }
    if (window.SFX && SFX.ready) SFX.firework();
  }
  function rocket(x) {
    rockets.push({ x: x ?? rnd(200, W - 200), y: H, vy: rnd(-17, -13), vx: rnd(-1.5, 1.5), color: PALETTE[Math.floor(Math.random() * PALETTE.length)] });
  }
  function confetti(n = 220) {
    for (let i = 0; i < n; i++) {
      parts.push({ x: rnd(0, W), y: rnd(-400, -10), vx: rnd(-2, 2), vy: rnd(2, 6), life: 400, max: 400, color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
        size: rnd(8, 16), rot: rnd(0, 6), vr: rnd(-.2, .2), g: 0.03, drag: 0.995, type: 'conf' });
    }
    start();
  }
  function popAt(x, y, color) { burst(x, y, color, 50, 9); start(); }
  function show(sec = 8) { showUntil = performance.now() + sec * 1000; start(); }
  function stop() { showUntil = 0; }
  function start() { if (!running) { running = true; requestAnimationFrame(loop); } }

  let lastRocket = 0;
  function loop(t) {
    c.clearRect(0, 0, W, H);
    if (t < showUntil && t - lastRocket > 350) { rocket(); if (Math.random() < .5) rocket(); lastRocket = t; }
    rockets = rockets.filter(r => {
      r.x += r.vx; r.y += r.vy; r.vy += 0.2;
      c.fillStyle = '#fff8d0'; c.beginPath(); c.arc(r.x, r.y, 3, 0, 7); c.fill();
      parts.push({ x: r.x, y: r.y, vx: rnd(-.5, .5), vy: rnd(0, 1), life: 20, max: 20, color: '#ffbf5c', size: 2, g: 0, drag: 1, type: 'spark' });
      if (r.vy >= -1) { burst(r.x, r.y, r.color, 110, rnd(6, 9)); return false; }
      return true;
    });
    c.globalCompositeOperation = 'lighter';
    parts = parts.filter(p => {
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy; p.life--;
      const a = Math.max(0, p.life / p.max);
      if (p.type === 'conf') {
        c.globalCompositeOperation = 'source-over';
        p.rot += p.vr; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillStyle = p.color;
        c.globalAlpha = Math.min(1, a * 3); c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2 * Math.abs(Math.cos(p.rot * 2)) + 2); c.restore();
        c.globalCompositeOperation = 'lighter';
      } else {
        c.globalAlpha = a; c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y, p.size * (0.5 + a), 0, 7); c.fill();
      }
      return p.life > 0 && p.y < H + 50;
    });
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    if (parts.length || rockets.length || t < showUntil) requestAnimationFrame(loop);
    else { running = false; c.clearRect(0, 0, W, H); }
  }

  /* Rustige sterretjes op de achtergrond */
  function sparkles() {
    const sc = document.getElementById('sparkles'), x = sc.getContext('2d');
    const stars = Array.from({ length: 90 }, () => ({ x: rnd(0, W), y: rnd(0, H), r: rnd(.5, 2.2), p: rnd(0, 6), s: rnd(.01, .04) }));
    (function draw() {
      x.clearRect(0, 0, W, H);
      stars.forEach(s => {
        s.p += s.s; const a = (Math.sin(s.p) + 1) / 2;
        x.globalAlpha = a * .8; x.fillStyle = a > .9 ? '#ffd35c' : '#fff';
        x.beginPath(); x.arc(s.x, s.y, s.r, 0, 7); x.fill();
      });
      requestAnimationFrame(draw);
    })();
  }
  return { burst: popAt, confetti, show, stop, rocket, sparkles };
})();
