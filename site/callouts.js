// callouts.js: the numbers around a parts diagram. Each number stands clear of the part it names, with a line to it.
const NS = 'http://www.w3.org/2000/svg';

// Where the numbers go: pushed out from the middle of the drawing, then apart until none overlap. Pure, so it is tested.
export function place(points, area, size, reach = 54) {
  const half = size / 2,
    cx = points.reduce((n, p) => n + p.x, 0) / points.length,
    cy = points.reduce((n, p) => n + p.y, 0) / points.length;
  const inside = (p) => {
    p.x = Math.min(area.right - half, Math.max(area.left + half, p.x));
    p.y = Math.min(area.bottom - half, Math.max(area.top + half, p.y));
  };
  const spots = points.map((p, i) => {
    const a = Math.hypot(p.x - cx, p.y - cy) > 1 ? Math.atan2(p.y - cy, p.x - cx) : i * 2.4;
    return { x: p.x + Math.cos(a) * reach, y: p.y + Math.sin(a) * reach };
  });
  spots.forEach(inside);
  for (let round = 0; round < 200; round++) {
    let moved = false;
    for (let i = 0; i < spots.length; i++)
      for (let j = i + 1; j < spots.length; j++) {
        const [a, b] = [spots[i], spots[j]];
        let dx = b.x - a.x,
          dy = b.y - a.y,
          d = Math.hypot(dx, dy);
        if (d >= size) continue;
        if (d < 0.01) [dx, dy, d] = [Math.cos(i * 2.4 + j), Math.sin(i * 2.4 + j), 1];
        const push = (size - Math.min(d, size)) / 2 + 0.3;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
        inside(a);
        inside(b);
        moved = true;
      }
    if (!moved) break;
  }
  return spots;
}

const make = (tag, props) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) el.setAttribute(k, v);
  return el;
};

// The layer over the 3D. The list beside it says the same in words, so readers of the page skip this one.
export function callouts(onPick) {
  const svg = make('svg', { class: 'callouts', 'aria-hidden': 'true' });
  let marks = [];
  return {
    svg,
    set(items) {
      marks = items.map(({ n, part }) => {
        const g = make('g', { 'data-part': part }),
          line = make('line', {}),
          end = make('circle', { r: 2.5, class: 'end' }),
          dot = make('circle', { r: 14 }),
          text = make('text', { 'text-anchor': 'middle', dy: '0.35em' });
        text.textContent = n;
        g.append(line, end, dot, text);
        g.addEventListener('click', () => onPick(part));
        return { g, line, end, dot, text };
      });
      svg.replaceChildren(...marks.map((m) => m.g));
    },
    point(part) {
      for (const { g } of marks) g.classList.toggle('on', g.dataset.part === part);
    },
    draw(points, area) {
      if (points.length !== marks.length || !points.length) return;
      for (const [i, s] of place(points, area, 32).entries()) {
        const { line, end, dot, text } = marks[i],
          p = points[i];
        for (const [k, v] of Object.entries({ x1: s.x, y1: s.y, x2: p.x, y2: p.y })) line.setAttribute(k, v.toFixed(1));
        for (const [el, at] of [
          [end, p],
          [dot, s],
        ]) {
          el.setAttribute('cx', at.x.toFixed(1));
          el.setAttribute('cy', at.y.toFixed(1));
        }
        text.setAttribute('x', s.x.toFixed(1));
        text.setAttribute('y', s.y.toFixed(1));
      }
    },
  };
}
