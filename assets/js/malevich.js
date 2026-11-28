// Animated homage to Kazimir Malevich, "Suprematist Composition: Airplane Flying" (1915).
// The 13 shapes were traced from a 1660x2000 scan. Each piece drifts on its own slow,
// non-repeating path, the formation surges gently along its flight axis, and a small
// constraint solver keeps every pair of pieces at least GAP apart (except the red bar
// that passes under the big yellow block, as in the painting).
(() => {
  const root = document.getElementById('malevich-shapes');
  if (!root) return;

  // ---- tuning ----
  const SPEED = 2.5;      // overall tempo
  const DRIFT = 1;        // per-piece wander
  const FORMATION = 1;    // surge of the whole formation along the flight axis
  const BREATH = 1;       // gaps widening/narrowing together
  const ROTATION = 1;     // small per-piece rotation
  const GAP = 12;         // minimum distance between pieces (viewBox units)

  // [color, corners], back to front.
  const SHAPES = [
    ['red',    [[483,371],[682,342],[686,357],[489,386]]],
    ['red',    [[395,448],[1219,378],[1223,419],[403,492]]],
    ['yellow', [[849,249],[1020,387],[627,880],[444,738]]],
    ['yellow', [[914,545],[972,588],[815,803],[753,755]]],
    ['yellow', [[989,601],[1103,686],[1003,826],[886,735]]],
    ['yellow', [[931,842],[1013,897],[974,954],[894,898]]],
    ['yellow', [[460,814],[608,925],[480,1113],[324,1003]]],
    ['yellow', [[298,1070],[415,1161],[354,1238],[236,1150]]],
    ['black',  [[749,819],[1127,1072],[713,1668],[357,1360]]],
    ['black',  [[1034,1244],[1236,1375],[986,1760],[786,1628]]],
    ['black',  [[1201,1500],[1365,1610],[1254,1776],[1090,1667]]],
    ['blue',   [[1190,1155],[1361,1263],[1338,1300],[1168,1192]]],
    ['blue',   [[258,1517],[584,1685],[548,1753],[224,1587]]],
  ];
  // The only pair allowed to overlap: long red bar (1) under the big yellow block (2).
  const OVERLAP_OK = new Set(['1-2']);

  const NS = 'http://www.w3.org/2000/svg';
  const U = (() => { const x = 0.63, y = -0.78, m = Math.hypot(x, y); return [x / m, y / m]; })();
  const CENTER = [830, 1000];

  // ---- separating-axis distance between convex quads ----
  const axesOf = P => P.map((p, i) => {
    const q = P[(i + 1) % P.length], ex = q[0] - p[0], ey = q[1] - p[1], m = Math.hypot(ex, ey);
    return [-ey / m, ex / m];
  });
  const proj = (P, n) => {
    let lo = Infinity, hi = -Infinity;
    for (const p of P) { const d = p[0] * n[0] + p[1] * n[1]; if (d < lo) lo = d; if (d > hi) hi = d; }
    return [lo, hi];
  };
  function separation(A, B) {
    let best = -Infinity, dir = null;
    for (const n of axesOf(A).concat(axesOf(B))) {
      const [a0, a1] = proj(A, n), [b0, b1] = proj(B, n);
      const s1 = b0 - a1, s2 = a0 - b1;
      if (s1 > best) { best = s1; dir = n; }
      if (s2 > best) { best = s2; dir = [-n[0], -n[1]]; }
    }
    return { s: best, dir };
  }

  let seed = 1234567;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const pieces = SHAPES.map(([color, pts]) => {
    const cx = pts.reduce((s, p) => s + p[0], 0) / 4;
    const cy = pts.reduce((s, p) => s + p[1], 0) / 4;
    const g = document.createElementNS(NS, 'g');
    const poly = document.createElementNS(NS, 'polygon');
    poly.setAttribute('points', pts.map(p => p.join(',')).join(' '));
    poly.setAttribute('class', `m-${color}`);
    g.appendChild(poly);
    root.appendChild(g);
    const area = Math.abs(pts.reduce((s, p, k) => {
      const q = pts[(k + 1) % 4]; return s + p[0] * q[1] - q[0] * p[1];
    }, 0)) / 2;
    const radius = Math.max(...pts.map(p => Math.hypot(p[0] - cx, p[1] - cy)));
    return {
      g, pts, cx, cy, area, radius,
      lightness: Math.min(1.6, Math.max(0.6, Math.sqrt(40000 / area))), // small pieces wander more
      along: ((cx - CENTER[0]) * U[0] + (cy - CENTER[1]) * U[1]) / 900,
      w: [0.11 + rand() * 0.07, 0.17 + rand() * 0.09, 0.07 + rand() * 0.05, 0.13 + rand() * 0.08],
      p: [rand() * 6.28, rand() * 6.28, rand() * 6.28, rand() * 6.28, rand() * 6.28],
      dx: 0, dy: 0, rot: 0, intro: 1, cur: null,
    };
  });

  const pairs = [];
  for (let i = 0; i < pieces.length; i++) for (let j = i + 1; j < pieces.length; j++)
    if (!OVERLAP_OK.has(`${i}-${j}`)) pairs.push({ a: pieces[i], b: pieces[j] });

  const place = s => {
    const c = Math.cos(s.rot * Math.PI / 180), n = Math.sin(s.rot * Math.PI / 180);
    s.cur = s.pts.map(([x, y]) => {
      const rx = x - s.cx, ry = y - s.cy;
      return [s.cx + rx * c - ry * n + s.dx, s.cy + rx * n + ry * c + s.dy];
    });
  };
  const shift = (s, ox, oy) => { s.dx += ox; s.dy += oy; for (const p of s.cur) { p[0] += ox; p[1] += oy; } };
  const easeOut = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

  function pose(t, introT) {
    const breath = 0.012 * BREATH * Math.sin(t * 0.21);
    for (const s of pieces) {
      const { w, p } = s;
      const amp = 9 * DRIFT * s.lightness;
      let dx = amp * (0.7 * Math.sin(t * w[0] + p[0]) + 0.3 * Math.sin(t * w[1] + p[1]));
      let dy = amp * (0.7 * Math.sin(t * w[2] + p[2]) + 0.3 * Math.sin(t * w[3] + p[3]));
      const surge = 18 * FORMATION * Math.sin(t * 0.16 - s.along * 1.4);
      dx += U[0] * surge + (s.cx - CENTER[0]) * breath;
      dy += U[1] * surge + (s.cy - CENTER[1]) * breath;
      s.rot = 0.7 * ROTATION * s.lightness * Math.sin(t * w[1] * 0.8 + p[4]);
      // intro: pieces fly in along the axis, rear pieces arriving last
      s.intro = easeOut((introT - 0.15 - (0.5 - s.along) * 0.5) / 1.6);
      const fly = (1 - s.intro) * 160;
      s.dx = dx - U[0] * fly; s.dy = dy - U[1] * fly;
      place(s);
    }
    // keep every pair at least GAP apart; heavier pieces yield less
    for (let iter = 0; iter < 24; iter++) {
      let moved = false;
      for (const { a, b } of pairs) {
        if (Math.hypot(a.cx + a.dx - b.cx - b.dx, a.cy + a.dy - b.cy - b.dy) > a.radius + b.radius + GAP + 60) continue;
        const { s, dir } = separation(a.cur, b.cur);
        if (s < GAP - 0.01) {
          const push = GAP - s, wa = b.area / (a.area + b.area), wb = 1 - wa;
          shift(a, -dir[0] * push * wa, -dir[1] * push * wa);
          shift(b,  dir[0] * push * wb,  dir[1] * push * wb);
          moved = true;
        }
      }
      if (!moved) break;
    }
    for (const s of pieces) {
      s.g.setAttribute('transform',
        `translate(${s.dx.toFixed(2)} ${s.dy.toFixed(2)}) rotate(${s.rot.toFixed(3)} ${s.cx} ${s.cy})`);
      s.g.style.opacity = s.intro.toFixed(3);
    }
  }

  // Reduced motion: draw the composition once, still.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { pose(0, 1e9); return; }

  // Only animate while the art is on screen (matters on mobile, where it sits below the text).
  let visible = true, running = false, t = 0, last = 0;
  const start = performance.now();
  function frame(now) {
    if (!visible) { running = false; return; }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now; t += dt * SPEED;
    pose(t, (now - start) / 1000);
    requestAnimationFrame(frame);
  }
  const run = () => { if (!running) { running = true; last = 0; requestAnimationFrame(frame); } };
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); })
      .observe(document.getElementById('malevich'));
  }
  run();
})();
