// clearance check with every lamp held on (__bulbs): each #tt-lamps lamp's box (SVG units, halo excluded) against the dials'
// outer circles (speedo/tach r 212, side gauges r 122), the side-gauge legends, the clock, the centre texts and each other.
// (the fuel lamp lights over the fuel gauge's own legend, so a legend sharing a lamp's centre is skipped)
// Prints one line per lamp with its smallest gap; "!!" marks a gap under 10 units (about half a lamp; 4 between lamps).
export default async ({ run, shotEl, wait, log }) => {
  await run('window.__bulbs = true'); await wait(600); await shotEl('bulbs');
  log(await run(`(() => {
    const svg = document.getElementById('cluster-svg'), M = svg.getScreenCTM().inverse();
    const box = e => { const r = e.getBoundingClientRect(), p = (x, y) => new DOMPoint(x, y).matrixTransform(M), a = p(r.left, r.top), b = p(r.right, r.bottom);
      return { x0: a.x, y0: a.y, x1: b.x, y1: b.y }; };
    const circ = [[330, 250, 212, 'speedo'], [870, 250, 212, 'tach'], [180, 357, 122, 'fuel gauge'], [1020, 357, 122, 'temp gauge'], [600, 96, 44, 'clock']];
    const circGap = (b, [cx, cy, r]) => Math.hypot(Math.max(b.x0 - cx, 0, cx - b.x1), Math.max(b.y0 - cy, 0, cy - b.y1)) - r;
    const boxGap = (a, b) => { const dx = Math.max(a.x0 - b.x1, b.x0 - a.x1, 0), dy = Math.max(a.y0 - b.y1, b.y0 - a.y1, 0); return dx || dy ? Math.hypot(dx, dy) : -1; };
    const lamps = [...document.querySelectorAll('#tt-lamps > g')].map(g => ({ g, b: box(g.lastElementChild) }));
    const named = [['#temp-txt', 'temp text'], ['#fuel-dial > g:last-of-type', 'fuel legend'], ['#temp-dial > g:last-of-type', 'temp legend']]
      .filter(([s]) => document.querySelector(s)).map(([s, n]) => ({ n, b: box(document.querySelector(s)) }));
    document.querySelectorAll('#cluster-svg text').forEach(t => { if (t.textContent.trim() === 'i' && t.getBoundingClientRect().width) named.push({ n: 'i', b: box(t) }); });
    return lamps.map(({ g, b }, i) => {
      const gaps = circ.map(c => [circGap(b, c), c[3]]).concat(named.filter(o => Math.hypot(o.b.x0 + o.b.x1 - b.x0 - b.x1, o.b.y0 + o.b.y1 - b.y0 - b.y1) > 8).map(o => [boxGap(b, o.b), o.n]),
        lamps.filter((_, j) => j !== i).map(o => [boxGap(b, o.b), 'lamp']));
      const [g0, n] = gaps.sort((p, q) => p[0] - q[0])[0];
      return (g0 < (n === 'lamp' ? 4 : 10) ? '!! ' : '   ') + g.getAttribute('transform').padEnd(40) + ' w' + (b.x1 - b.x0).toFixed(0) + ' min gap ' + g0.toFixed(1) + ' to ' + n;
    }).join('\\n');
  })()`));
};
