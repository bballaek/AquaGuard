(function (root) {
  'use strict';
  const api = {
    width: 420,
    height: 297,
    margin: 28,
    labelMargin: 78,
    axisDash: '6 1 1 1',
    linework: {
      technical: {outline: .35, edge: .22, detail: .13, texture: .09, axis: .13},
      patent: {outline: .24, edge: .15, detail: .10, texture: .065, axis: .1},
      service: {outline: .5, edge: .28, detail: .16, texture: 0, axis: .16}
    },
    linecap: role => role === 'axis' ? 'butt' : 'round',
    css: preset => Object.entries(api.linework[preset]).map(([role, width]) => `[data-line-role="${role}"]{stroke-width:${width};stroke-linecap:${api.linecap(role)}}`).join('')
      + `[data-line-role="axis"]{stroke-dasharray:${api.axisDash}}`,
    slug: name => name.toLowerCase().replace(/[^a-z0-9]+/g, '-')
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TechnicalSheet = api;
})(globalThis);

(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const ROLES = ['outline', 'edge', 'detail', 'texture', 'axis'];
  const RING_SEGMENTS = 144;

  const add = (a, b) => a.map((n, i) => n + b[i]);
  const sub = (a, b) => a.map((n, i) => n - b[i]);
  const dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => {
    const length = Math.hypot(...a);
    if (!length) throw Error('Zero direction');
    return a.map(n => n / length);
  };

  const finite = n => {
    if (!Number.isFinite(n)) throw Error('Expected a finite number');
    return n;
  };
  const positive = n => {
    finite(n);
    if (n <= 0) throw Error('Expected a positive number');
    return n;
  };
  const count = (n, min = 3, max = 512) => {
    if (!Number.isInteger(n) || n < min || n > max) throw Error(`Count must be ${min}–${max}`);
    return n;
  };
  const isPoint = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  const point3 = (v, what) => {
    if (!isPoint(v)) throw Error(`${what} needs three finite coordinates`);
    return v;
  };
  const lineRole = role => {
    if (!ROLES.includes(role)) throw Error(`Line role must be one of ${ROLES.join(', ')}`);
    return role;
  };

  function part(id, name, explosion = [0, 0, 0]) {
    if (!name || id === undefined || id === null || String(id) === '') throw Error('A part needs a stable ID and name');
    point3(explosion, 'An explosion');
    return {id: String(id), name, explosion, vertices: [], triangles: [], lines: []};
  }

  function line(p, a, b, role = 'edge') {
    point3(a, 'A line end');
    point3(b, 'A line end');
    lineRole(role);
    if (Math.hypot(...sub(a, b)) > 1e-9) p.lines.push({a: [...a], b: [...b], role});
  }

  function ringPoints(center, radius, u, v, {start = 0, end = TAU, tolerance = .008} = {}) {
    positive(radius);
    positive(tolerance);
    [...center, ...u, ...v, start, end].forEach(finite);
    if (Math.abs(dot(u, v)) > 1e-6 || Math.abs(Math.hypot(...u) - 1) > 1e-6 || Math.abs(Math.hypot(...v) - 1) > 1e-6) {
      throw Error('Circle axes must be orthonormal');
    }
    const step = 2 * Math.acos(Math.max(-1, 1 - Math.min(tolerance / radius, 1)));
    const segments = Math.max(1, Math.ceil(Math.abs(end - start) / step));
    if (segments > 8192) throw Error('Curve tolerance requires too many segments');
    return Array.from({length: segments + 1}, (_, i) => {
      const t = start + (end - start) * i / segments;
      return center.map((n, k) => n + radius * (u[k] * Math.cos(t) + v[k] * Math.sin(t)));
    });
  }

  function radialPoint(x, r, hex, t) {
    let radius = r;
    if (hex) {
      const local = ((t + Math.PI / 6) % (Math.PI / 3) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6;
      radius = r * Math.cos(Math.PI / 6) / Math.cos(local);
    }
    return [x, radius * Math.cos(t), radius * Math.sin(t)];
  }

  function ring(p, x, r, {role = 'edge', hex = false} = {}) {
    positive(r);
    for (let j = 0; j < RING_SEGMENTS; j++) {
      line(p, radialPoint(x, r, hex, TAU * j / RING_SEGMENTS), radialPoint(x, r, hex, TAU * (j + 1) / RING_SEGMENTS), role);
    }
    return p;
  }

  function lathe(p, profile, {axis = 'x', at, ...options} = {}) {
    return merge(p, transform(latheX(piece(), profile, options), {origin: at ?? [0, 0, 0], ...along(axis)}));
  }

  function latheX(p, profile, {segments = RING_SEGMENTS, start = 0, end = TAU, omitRings = [], creaseAngle, role = 'edge'} = {}) {
    count(segments, 12, 720);
    lineRole(role);
    cleanProfile(profile.map(([x, r]) => [x, r]));
    if (profile.some(([, r]) => r < 0)) throw Error('Negative radius');
    if (profile.some(point => point[2] === 'h') && segments % 12 !== 0) throw Error('Hex profiles need a segment count divisible by 12');
    if (!(end > start && end - start <= TAU + 1e-8)) throw Error('Invalid lathe arc');
    const crease = i => {
      if (creaseAngle === undefined) return true;
      const [a, b, c] = [-1, 0, 1].map(k => profile[(i + k + profile.length) % profile.length]);
      const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]];
      const cos = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
      return cos <= Math.cos(creaseAngle * Math.PI / 180);
    };

    const partial = end - start < TAU - 1e-8;
    const n = Math.ceil(segments * (end - start) / TAU);
    const cols = partial ? n + 1 : n;
    const offset = p.vertices.length;
    const idx = (i, j) => offset + i * cols + j;

    for (const [x, r, kind] of profile) {
      for (let j = 0; j < cols; j++) p.vertices.push(radialPoint(x, r, kind === 'h', start + (end - start) * j / n));
    }
    for (let i = 0; i < profile.length; i++) {
      const k = (i + 1) % profile.length;
      for (let j = 0; j < n; j++) {
        const q = partial ? j + 1 : (j + 1) % cols;
        const a = idx(i, j), b = idx(k, j), c = idx(k, q), d = idx(i, q);
        p.triangles.push([a, b, c], [a, c, d]);
        if (!omitRings.includes(i) && crease(i)) line(p, p.vertices[a], p.vertices[d], role);
      }
      if (profile[i][2] === 'h' && profile[k][2] === 'h') {
        for (let j = segments / 12; j < cols; j += segments / 6) line(p, p.vertices[idx(i, j)], p.vertices[idx(k, j)], role);
      }
    }
    if (partial) {
      for (const side of [0, cols - 1]) {
        for (let i = 1; i < profile.length - 1; i++) p.triangles.push([idx(0, side), idx(i, side), idx(i + 1, side)]);
        for (let i = 0; i < profile.length; i++) line(p, p.vertices[idx(i, side)], p.vertices[idx((i + 1) % profile.length, side)], role);
      }
    }
    return p;
  }

  function helix(p, {x0, x1, radius, pitch, phase = 0, hand = 1, role = 'detail'}) {
    positive(radius);
    positive(pitch);
    [x0, x1, phase].forEach(finite);
    if (x1 <= x0 || ![-1, 1].includes(hand)) throw Error('Invalid helix span or handedness');
    const n = Math.ceil((x1 - x0) / pitch * 96);
    if (n > 100000) throw Error('Helix is too dense');
    let previous;
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n;
      const t = phase + hand * (x - x0) * TAU / pitch;
      const point = [x, radius * Math.cos(t), radius * Math.sin(t)];
      if (previous) line(p, previous, point, role);
      previous = point;
    }
    return p;
  }

  function knurl(p, {x0, x1, radius, starts = 12, pitch = 48}) {
    count(starts, 3, 48);
    for (let i = 0; i < starts; i++) {
      for (const hand of [-1, 1]) helix(p, {x0, x1, radius, pitch, phase: TAU * i / starts, hand, role: 'texture'});
    }
    return p;
  }

  function spring(p, {x0, x1, radius, wire, turns = 8, stepsPerTurn = 128, wireSteps = 32}) {
    [radius, wire, turns].forEach(positive);
    [x0, x1].forEach(finite);
    count(stepsPerTurn, 24, 192);
    count(wireSteps, 6, 64);
    if (x1 <= x0 || wire >= radius || (x1 - x0) / turns <= 2 * wire) throw Error('Spring coils intersect');
    const steps = Math.ceil(turns * stepsPerTurn);
    if (steps > 10000) throw Error('Spring is too dense');
    const base = p.vertices.length;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps * TAU * turns;
      const x = x0 + (x1 - x0) * i / steps;
      const radial = [0, Math.cos(t), Math.sin(t)];
      const tangent = unit([(x1 - x0) / (TAU * turns), -radius * Math.sin(t), radius * Math.cos(t)]);
      const normal = cross(radial, tangent);
      const center = [x, radius * Math.cos(t), radius * Math.sin(t)];
      for (let j = 0; j < wireSteps; j++) {
        const a = TAU * j / wireSteps;
        p.vertices.push(center.map((n, k) => n + wire * (radial[k] * Math.cos(a) + normal[k] * Math.sin(a))));
      }
    }
    for (let i = 0; i < steps; i++) {
      for (let j = 0; j < wireSteps; j++) {
        const a = base + i * wireSteps + j, b = base + i * wireSteps + (j + 1) % wireSteps, c = b + wireSteps, d = a + wireSteps;
        p.triangles.push([a, b, c], [a, c, d]);
      }
    }
    for (const end of [0, steps]) {
      const center = p.vertices.length, t = end / steps * TAU * turns;
      p.vertices.push([x0 + (x1 - x0) * end / steps, radius * Math.cos(t), radius * Math.sin(t)]);
      for (let j = 0; j < wireSteps; j++) {
        const a = base + end * wireSteps + j, b = base + end * wireSteps + (j + 1) % wireSteps;
        p.triangles.push(end ? [center, a, b] : [center, b, a]);
        line(p, p.vertices[a], p.vertices[b], 'detail');
      }
    }
    return p;
  }

  function screw(p, {length = 10, radius = 1.5, headRadius = 3, headHeight = 2, pitch = .8} = {}) {
    [length, radius, headRadius, headHeight, pitch].forEach(positive);
    if (headRadius < radius || length <= pitch) throw Error('Invalid screw dimensions');
    lathe(p, [[0, radius], [length, radius], [length, headRadius], [length + headHeight, headRadius], [length + headHeight, 0], [0, 0]]);
    helix(p, {x0: pitch / 2, x1: length - pitch / 2, radius: radius + .004, pitch});
    line(p, [length + headHeight, -headRadius * .7, 0], [length + headHeight, headRadius * .7, 0], 'detail');
    return p;
  }

  function roundedRectangle(width, height, radius, {center = [0, 0], tolerance = .01} = {}) {
    positive(width);
    positive(height);
    positive(radius);
    positive(tolerance);
    center.forEach(finite);
    if (radius > Math.min(width, height) / 2) throw Error('Corner radius exceeds profile');
    const x = width / 2 - radius, y = height / 2 - radius;
    const corners = [[x, -y, -Math.PI / 2], [x, y, 0], [-x, y, Math.PI / 2], [-x, -y, Math.PI]];
    return corners.flatMap(([cx, cy, start]) =>
      ringPoints([cx, cy, 0], radius, [1, 0, 0], [0, 1, 0], {start, end: start + Math.PI / 2, tolerance}).map(p => [p[0] + center[0], p[1] + center[1]]));
  }

  function transform(p, {origin = [0, 0, 0], xAxis = [1, 0, 0], yAxis = [0, 1, 0], zAxis = [0, 0, 1]} = {}) {
    [origin, xAxis, yAxis, zAxis].forEach(v => point3(v, 'A frame vector'));
    const orthonormal = [xAxis, yAxis, zAxis].every(v => Math.abs(Math.hypot(...v) - 1) <= 1e-6) && Math.abs(dot(xAxis, yAxis)) <= 1e-6;
    if (!orthonormal || Math.hypot(...sub(cross(xAxis, yAxis), zAxis)) > 1e-6) throw Error('Frame axes must be right-handed and orthonormal');
    const rotate = v => origin.map((_, i) => v[0] * xAxis[i] + v[1] * yAxis[i] + v[2] * zAxis[i]);
    const place = v => add(origin, rotate(v));
    p.vertices = p.vertices.map(place);
    p.lines = p.lines.map(l => ({...l, a: place(l.a), b: place(l.b)}));
    p.explosion = rotate(p.explosion);
    return p;
  }

  function merge(target, source) {
    if (target === source) throw Error('Cannot merge a part into itself');
    if (source.explosion.some(n => n !== 0)) throw Error('Construction pieces must have zero explosion before merging');
    const base = target.vertices.length;
    for (const v of source.vertices) target.vertices.push([...v]);
    for (const f of source.triangles) target.triangles.push(f.map(i => base + i));
    for (const l of source.lines) target.lines.push({...l, a: [...l.a], b: [...l.b]});
    return target;
  }

  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const crosses = (a, b, c, d) => turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
  const inside = ([x, y], loop) => loop.reduce((hit, a, i) => {
    const b = loop[(i + 1) % loop.length];
    return (a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]) ? !hit : hit;
  }, false);

  function cleanProfile(profile) {
    if (!Array.isArray(profile) || profile.length < 3 || profile.length > 1024) throw Error('A profile needs 3–1024 points');
    for (const v of profile) {
      if (!Array.isArray(v) || v.length !== 2) throw Error('Profile points need two coordinates');
      v.forEach(finite);
    }
    const span = Math.max(...[0, 1].map(k => Math.max(...profile.map(p => p[k])) - Math.min(...profile.map(p => p[k]))));
    const epsilon = Math.max(span * 1e-10, 1e-12), areaTolerance = epsilon * span;
    const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= epsilon;
    const onSegment = (a, b, c) => Math.abs(turn(a, b, c)) <= areaTolerance
      && c[0] >= Math.min(a[0], b[0]) - epsilon && c[0] <= Math.max(a[0], b[0]) + epsilon
      && c[1] >= Math.min(a[1], b[1]) - epsilon && c[1] <= Math.max(a[1], b[1]) + epsilon;

    const points = profile.filter((v, i) => !i || !same(v, profile[i - 1])).map(v => [...v]);
    if (points.length > 1 && same(points[0], points.at(-1))) points.pop();
    for (let i = points.length - 1; i >= 0 && points.length > 3; i--) {
      const a = points[(i + points.length - 1) % points.length], b = points[i], c = points[(i + 1) % points.length];
      const forward = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) >= 0;
      if (Math.abs(turn(a, b, c)) <= areaTolerance && forward) points.splice(i, 1);
    }
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        if (j === i + 1 || (i === 0 && j === points.length - 1)) continue;
        const a = points[i], b = points[(i + 1) % points.length], c = points[j], d = points[(j + 1) % points.length];
        if (crosses(a, b, c, d) || onSegment(a, b, c) || onSegment(a, b, d) || onSegment(c, d, a) || onSegment(c, d, b)) {
          throw Error('Profile must not intersect itself');
        }
      }
    }
    const area = points.reduce((sum, a, i) => {
      const b = points[(i + 1) % points.length];
      return sum + a[0] * b[1] - b[0] * a[1];
    }, 0) / 2;
    if (points.length < 3 || Math.abs(area) <= areaTolerance) throw Error('Profile has no area');
    if (area < 0) points.reverse();
    return {points, areaTolerance};
  }

  function triangulate(points, order, areaTolerance) {
    const remaining = [...order], triangles = [];
    const same = (u, v) => points[u][0] === points[v][0] && points[u][1] === points[v][1];
    const inside = (a, b, c, v) => turn(points[a], points[b], points[v]) >= -areaTolerance
      && turn(points[b], points[c], points[v]) >= -areaTolerance
      && turn(points[c], points[a], points[v]) >= -areaTolerance;
    while (remaining.length > 3) {
      const neighbors = i => [remaining[(i + remaining.length - 1) % remaining.length], remaining[i], remaining[(i + 1) % remaining.length]];
      const ear = remaining.findIndex((_, i) => {
        const [a, b, c] = neighbors(i);
        return turn(points[a], points[b], points[c]) > areaTolerance
          && !remaining.some(v => !same(v, a) && !same(v, b) && !same(v, c) && inside(a, b, c, v));
      });
      if (ear < 0) throw Error('Could not triangulate extrusion profile');
      triangles.push(neighbors(ear));
      remaining.splice(ear, 1);
    }
    triangles.push([...remaining]);
    return triangles;
  }

  function bridgeHoles(points, outer, holes) {
    const edges = loop => loop.map((v, i) => [v, loop[(i + 1) % loop.length]]);
    const coordinates = loop => loop.map(v => points[v]);
    let merged = [...outer];
    const pending = [...holes].sort((h, k) => Math.max(...k.map(v => points[v][0])) - Math.max(...h.map(v => points[v][0])));
    while (pending.length) {
      const hole = pending.shift(), start = hole.reduce((m, v, i) => points[v][0] > points[hole[m]][0] ? i : m, 0), m = hole[start];
      const blockers = [...edges(merged), ...pending.flatMap(edges), ...edges(hole)];
      const others = [...merged, ...pending.flat(), ...hole];
      const enclosing = [hole, ...pending].map(coordinates);
      const clear = v => {
        const [ax, ay] = points[m], [bx, by] = points[v], length = Math.hypot(bx - ax, by - ay);
        const step = [ax + (bx - ax) * 1e-4, ay + (by - ay) * 1e-4];
        if (enclosing.some(loop => inside(step, loop))) return false;
        if (blockers.some(([e0, e1]) => e0 !== v && e1 !== v && e0 !== m && e1 !== m && crosses(points[m], points[v], points[e0], points[e1]))) return false;
        return !others.some(w => {
          if (w === v || w === m || (points[w][0] === bx && points[w][1] === by)) return false;
          const t = ((points[w][0] - ax) * (bx - ax) + (points[w][1] - ay) * (by - ay)) / (length * length);
          return t > 0 && t < 1 && Math.abs(turn(points[m], points[v], points[w])) / length < length * 1e-7;
        });
      };
      const visible = merged
        .map((v, i) => ({v, i, d: Math.hypot(points[v][0] - points[m][0], points[v][1] - points[m][1])}))
        .filter(({v}) => clear(v))
        .sort((x, y) => x.d - y.d)[0];
      if (!visible) throw Error('Could not connect a hole to the profile');
      const around = [...hole.slice(start), ...hole.slice(0, start), m];
      merged = [...merged.slice(0, visible.i + 1), ...around, visible.v, ...merged.slice(visible.i + 1)];
    }
    return merged;
  }

  function extrude(p, profile, {depth, holes = [], role = 'edge', creaseAngle = 25} = {}) {
    positive(depth);
    lineRole(role);
    finite(creaseAngle);
    if (creaseAngle < 0 || creaseAngle > 180) throw Error('Invalid crease angle');
    if (!Array.isArray(holes)) throw Error('Holes must be an array of profiles');
    const {points: outer, areaTolerance} = cleanProfile(profile);
    const loops = [outer, ...holes.map(h => {
      const points = cleanProfile(h).points.reverse();
      if (!points.every(point => inside(point, outer))) throw Error('Holes must sit inside the profile');
      return points;
    })];
    const points = loops.flat(), indexLoops = [];
    loops.reduce((offset, loop) => {
      indexLoops.push(loop.map((_, i) => offset + i));
      return offset + loop.length;
    }, 0);
    const order = indexLoops.length > 1 ? bridgeHoles(points, indexLoops[0], indexLoops.slice(1)) : indexLoops[0];
    const caps = triangulate(points, order, areaTolerance);

    const base = p.vertices.length, n = points.length;
    for (const z of [0, depth]) p.vertices.push(...points.map(([x, y]) => [x, y, z]));
    for (const [a, b, c] of caps) p.triangles.push([base + c, base + b, base + a], [base + n + a, base + n + b, base + n + c]);
    for (const loop of indexLoops) {
      const m = loop.length;
      for (let k = 0; k < m; k++) {
        const i = loop[k], j = loop[(k + 1) % m], a = base + i, b = base + j, c = base + n + j, d = base + n + i;
        p.triangles.push([a, b, c], [a, c, d]);
        line(p, p.vertices[a], p.vertices[b], role);
        line(p, p.vertices[d], p.vertices[c], role);
        const previous = points[loop[(k + m - 1) % m]], here = points[i], next = points[j];
        const u = unit([here[0] - previous[0], here[1] - previous[1], 0]), v = unit([next[0] - here[0], next[1] - here[1], 0]);
        if (dot(u, v) <= Math.cos(creaseAngle * Math.PI / 180)) line(p, p.vertices[a], p.vertices[d], role);
      }
    }
    return p;
  }

  function piece() {
    return part('piece', 'Construction piece');
  }

  const frame = (xAxis, yAxis, zAxis) => ({xAxis, yAxis, zAxis});
  const AXES = {x: frame([1, 0, 0], [0, 1, 0], [0, 0, 1]), y: frame([0, 1, 0], [0, 0, 1], [1, 0, 0]), z: frame([0, 0, 1], [1, 0, 0], [0, 1, 0])};
  const PLANES = {xy: AXES.x, xz: frame([1, 0, 0], [0, 0, 1], [0, -1, 0]), yz: AXES.y};

  function along(axis) {
    if (!AXES[axis]) throw Error('Axis must be x, y or z');
    return structuredClone(AXES[axis]);
  }

  function plane(name) {
    if (!PLANES[name]) throw Error('Plane must be xy, xz or yz');
    return structuredClone(PLANES[name]);
  }

  function box(p, [x0, y0, z0], [x1, y1, z1], {radius = 0, role = 'edge'} = {}) {
    [x0, y0, z0, x1, y1, z1].forEach(finite);
    if (!(x1 > x0 && y1 > y0 && z1 > z0)) throw Error('A box needs its second corner above the first on every axis');
    const profile = radius > 0
      ? roundedRectangle(x1 - x0, y1 - y0, radius, {center: [(x0 + x1) / 2, (y0 + y1) / 2]})
      : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    return merge(p, transform(extrude(piece(), profile, {depth: z1 - z0, role}), {origin: [0, 0, z0]}));
  }

  function ringAngles(width, height, radius, {corner = 12, side = 24} = {}) {
    [width, height].forEach(positive);
    finite(radius);
    count(corner, 1, 256);
    count(side, 1, 256);
    if (radius < 0 || radius > Math.min(width, height) / 2) throw Error('Corner radius exceeds profile');
    const cx = width / 2 - radius, cy = height / 2 - radius, angles = [];
    [[cx, cy], [-cx, cy], [-cx, -cy], [cx, -cy]].forEach(([x, y], q) => {
      for (let i = 0; i < corner; i++) {
        const t = (q + i / corner) * Math.PI / 2;
        angles.push(Math.atan2(y + radius * Math.sin(t), x + radius * Math.cos(t)));
      }
      const t = (q + 1) * Math.PI / 2, [nx, ny] = [[-cx, cy], [-cx, -cy], [cx, -cy], [cx, cy]][q];
      const a = [x + radius * Math.cos(t), y + radius * Math.sin(t)], b = [nx + radius * Math.cos(t), ny + radius * Math.sin(t)];
      for (let k = 0; k < side; k++) angles.push(Math.atan2(a[1] + (b[1] - a[1]) * k / side, a[0] + (b[0] - a[0]) * k / side));
    });
    return angles.filter((t, i) => i === 0 || Math.abs(t - angles[i - 1]) > 1e-12);
  }

  function roundedRing(width, height, radius, {z = 0, center = [0, 0], angles = ringAngles(width, height, radius)} = {}) {
    [width, height].forEach(positive);
    [radius, z, ...center].forEach(finite);
    if (radius < 0 || radius > Math.min(width, height) / 2) throw Error('Corner radius exceeds profile');
    const qx = width / 2 - radius, qy = height / 2 - radius;
    return angles.map(t => {
      const c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t));
      let d = Math.min(width / 2 / c, height / 2 / s);
      if (c * d > qx && s * d > qy) {
        const b = c * qx + s * qy;
        d = b + Math.sqrt(Math.max(0, b * b - qx * qx - qy * qy + radius * radius));
      }
      return [center[0] + d * Math.cos(t), center[1] + d * Math.sin(t), z];
    });
  }

  function circle(p, center, radius, normal, {role = 'edge', segments = RING_SEGMENTS} = {}) {
    positive(radius);
    count(segments, 3, 4096);
    const k = unit(normal), helper = Math.abs(k[0]) < .9 ? [1, 0, 0] : [0, 1, 0];
    const u = unit(cross(k, helper)), v = cross(k, u);
    const points = Array.from({length: segments}, (_, i) => center.map((c, j) => c + radius * (u[j] * Math.cos(TAU * i / segments) + v[j] * Math.sin(TAU * i / segments))));
    return polyline(p, points, {closed: true, role});
  }

  function sweep(p, path, section, {closed = false, caps = !closed, lines = closed ? 'none' : 'ends', role = 'edge'} = {}) {
    if (!Array.isArray(path) || path.length < (closed ? 3 : 2)) throw Error('A sweep path needs at least two points, or three when closed');
    if (!Array.isArray(section) || section.length < 3) throw Error('A sweep section needs at least three points');
    path.forEach(v => point3(v, 'A sweep path point'));
    section.forEach(v => {
      if (!Array.isArray(v) || v.length !== 2) throw Error('Sweep section points need two coordinates');
      v.forEach(finite);
    });
    const n = path.length, at = i => path[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
    const tangents = path.map((_, i) => unit(sub(at(i + 1), at(i - 1))));
    const transport = (u, from, to) => {
      const axis = cross(from, to), s2 = dot(axis, axis), c = dot(from, to);
      let turned = u;
      if (s2 >= 1e-18) {
        const w = cross(axis, u), d = dot(axis, u);
        turned = u.map((k, i) => k * c + w[i] + axis[i] * d * (1 - c) / s2);
      }
      return unit(sub(turned, to.map(k => k * dot(turned, to))));
    };
    const frames = [unit(cross(tangents[0], Math.abs(tangents[0][2]) < .9 ? [0, 0, 1] : [1, 0, 0]))];
    for (let i = 1; i < n; i++) frames.push(transport(frames[i - 1], tangents[i - 1], tangents[i]));
    let twist = 0;
    if (closed) {
      const back = transport(frames[n - 1], tangents[n - 1], tangents[0]), t = tangents[0];
      twist = Math.atan2(dot(cross(back, frames[0]), t), dot(back, frames[0]));
    }
    const rings = path.map((point, i) => {
      const t = tangents[i], angle = twist * i / n, w = cross(t, frames[i]);
      const uu = frames[i].map((k, j) => k * Math.cos(angle) + w[j] * Math.sin(angle)), vv = cross(t, uu);
      return section.map(([a, b]) => point.map((c, k) => c + a * uu[k] + b * vv[k]));
    });
    return loft(p, rings, {cyclic: closed, caps: !closed && caps, lines, role});
  }

  function polyline(p, points, {closed = false, role = 'edge'} = {}) {
    if (!Array.isArray(points) || points.length < 2) throw Error('A polyline needs at least two points');
    const n = closed ? points.length : points.length - 1;
    for (let i = 0; i < n; i++) line(p, points[i], points[(i + 1) % points.length], role);
    return p;
  }

  function loft(p, rings, {cyclic = false, caps = !cyclic, lines = 'all', role = 'edge'} = {}) {
    lineRole(role);
    if (!Array.isArray(rings) || rings.length < (cyclic ? 3 : 2)) throw Error('A loft needs at least two rings, or three when cyclic');
    const n = rings[0].length;
    count(n, 3, 4096);
    for (const ring of rings) {
      if (!Array.isArray(ring) || ring.length !== n) throw Error('Loft rings need equal point counts');
      ring.forEach(v => point3(v, 'A loft point'));
    }
    const base = p.vertices.length, first = p.triangles.length;
    rings.forEach(ring => p.vertices.push(...ring.map(v => [...v])));
    const idx = (i, j) => base + i * n + (j % n);
    const bands = cyclic ? rings.length : rings.length - 1;
    for (let i = 0; i < bands; i++) {
      const k = (i + 1) % rings.length;
      for (let j = 0; j < n; j++) p.triangles.push([idx(i, j), idx(i, j + 1), idx(k, j + 1)], [idx(i, j), idx(k, j + 1), idx(k, j)]);
    }
    if (caps && !cyclic) {
      for (const [i, flip] of [[0, true], [rings.length - 1, false]]) {
        const c = p.vertices.push([0, 1, 2].map(k => rings[i].reduce((sum, v) => sum + v[k], 0) / n)) - 1;
        for (let j = 0; j < n; j++) p.triangles.push(flip ? [c, idx(i, j + 1), idx(i, j)] : [c, idx(i, j), idx(i, j + 1)]);
      }
    }
    if (cyclic || caps) {
      const faces = p.triangles.slice(first);
      const volume = faces.reduce((sum, [a, b, c]) => sum + dot(p.vertices[a], cross(p.vertices[b], p.vertices[c])), 0);
      if (volume < 0) for (let f = first; f < p.triangles.length; f++) p.triangles[f].reverse();
    }
    if (!['all', 'ends', 'none'].includes(lines)) throw Error('Loft lines must be all, ends or none');
    rings.forEach((ring, i) => {
      if (lines === 'all' || (lines === 'ends' && (i === 0 || i === rings.length - 1))) polyline(p, ring, {closed: true, role});
    });
    return p;
  }

  const api = {TAU, ROLES, lineRole, isPoint, point3, add, sub, dot, cross, unit, part, line, ringPoints, ring, lathe, helix, knurl, spring, screw, roundedRectangle, extrude, loft, polyline, transform, merge, piece, along, plane, box, circle, sweep, ringAngles, roundedRing};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TechnicalGeometry = api;
})(globalThis);

(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const G = node ? require('./geometry.js') : root.TechnicalGeometry;
  const SHEET = node ? require('./sheet.js') : root.TechnicalSheet;
  const {add, sub, dot, cross, ROLES} = G;

  function createCamera({azimuth = -135, elevation = Math.asin(1 / Math.sqrt(3)) * 180 / Math.PI, roll = 16} = {}) {
    if (![azimuth, elevation, roll].every(Number.isFinite) || Math.abs(elevation) > 90) throw Error('Invalid camera angles');
    const a = azimuth * Math.PI / 180, e = elevation * Math.PI / 180, r = roll * Math.PI / 180;
    const direction = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)];
    const right = [-Math.sin(a), Math.cos(a), 0], up = cross(direction, right);
    return {
      direction,
      project: p => {
        const x = dot(p, right), y = -dot(p, up);
        return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r), dot(p, direction)];
      }
    };
  }
  const defaultCamera = createCamera();
  const project = (point, camera) => (camera ? createCamera(camera) : defaultCamera).project(point);

  const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
  const round = n => Number(n.toFixed(3));
  const rank = line => ROLES.indexOf(line.role);
  const shift = (part, amount) => part.explosion.map(n => n * amount);

  function contours(part, direction) {
    const edges = new Map();
    for (const f of part.triangles) {
      const ab = sub(part.vertices[f[1]], part.vertices[f[0]]), ac = sub(part.vertices[f[2]], part.vertices[f[0]]), n = cross(ab, ac);
      const length = Math.hypot(...n), flat = length <= Math.hypot(...ab) * Math.hypot(...ac) * 1e-12;
      for (let j = 0; j < 3; j++) {
        const a = f[j], b = f[(j + 1) % 3], key = a < b ? `${a}:${b}` : `${b}:${a}`;
        if (!edges.has(key)) edges.set(key, {a, b, uses: 0, signs: []});
        const edge = edges.get(key);
        edge.uses++;
        if (!flat) edge.signs.push(dot(n, direction) / length);
      }
    }
    return [...edges.values()].filter(e => {
      if (!e.signs.length) return false;
      if (e.uses === 1) return true;
      const low = Math.min(...e.signs), high = Math.max(...e.signs);
      return low <= 1e-8 && high >= -1e-8 && (low < -1e-8 || high > 1e-8);
    });
  }

  const SNAP = .02;
  function snapEnds(segments) {
    const cell = n => Math.floor(n / SNAP), grid = new Map(), alias = new Map();
    for (const key of new Set(segments.flat())) {
      const [x, y] = key.split(' ').map(Number);
      let match;
      for (let i = -1; i <= 1 && !match; i++) {
        for (let j = -1; j <= 1 && !match; j++) {
          match = grid.get(`${cell(x) + i},${cell(y) + j}`)?.find(p => Math.hypot(p.x - x, p.y - y) <= SNAP)?.key;
        }
      }
      if (!match) {
        const home = `${cell(x)},${cell(y)}`;
        if (!grid.has(home)) grid.set(home, []);
        grid.get(home).push({x, y, key});
      }
      alias.set(key, match ?? key);
    }
    return segments.map(([a, b]) => [alias.get(a), alias.get(b)]).filter(([a, b]) => a !== b);
  }

  function runsOf(lines) {
    const segments = snapEnds(lines), ends = new Map(), used = new Uint8Array(segments.length);
    segments.forEach(([a, b], i) => {
      for (const end of [a, b]) {
        if (!ends.has(end)) ends.set(end, []);
        ends.get(end).push(i);
      }
    });
    const extend = (from, add) => {
      for (let tail = from; ;) {
        const next = ends.get(tail).find(i => !used[i]);
        if (next === undefined) return;
        used[next] = 1;
        const [a, b] = segments[next];
        tail = a === tail ? b : a;
        add(tail);
      }
    };
    const runs = [];
    segments.forEach(([a, b], i) => {
      if (used[i]) return;
      used[i] = 1;
      const points = [a, b];
      extend(b, end => points.push(end));
      extend(a, end => points.unshift(end));
      runs.push(points);
    });
    return runs;
  }

  const chain = lines => runsOf(lines).map(smoothPath).join('');

  const SMOOTH_TURN = Math.cos(35 * Math.PI / 180);
  const toPoint = key => key.split(' ').map(Number);
  const turn = (u, v) => (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v));
  function smoothPath(keys) {
    const points = keys.map(toPoint), n = points.length;
    const closed = n > 3 && keys[0] === keys[n - 1];
    const tangent = i => {
      let prev = i - 1, next = i + 1;
      if (i === 0 || i === n - 1) {
        if (!closed) return null;
        prev = n - 2;
        next = 1;
      }
      const p = points[i], u = [p[0] - points[prev][0], p[1] - points[prev][1]], v = [points[next][0] - p[0], points[next][1] - p[1]];
      if (turn(u, v) < SMOOTH_TURN) return null;
      const t = [u[0] + v[0], u[1] + v[1]], lt = Math.hypot(...t);
      return {direction: [t[0] / lt, t[1] / lt], handle: Math.min(Math.hypot(...u), Math.hypot(...v)) / 3};
    };
    const tangents = points.map((_, i) => tangent(i));
    let d = 'M' + keys[0];
    for (let i = 1; i < n; i++) {
      const start = tangents[i - 1], end = tangents[i];
      if (!start && !end) {
        d += 'L' + keys[i];
        continue;
      }
      const a = points[i - 1], b = points[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const chord = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const [out, outHandle] = start ? [start.direction, start.handle] : [chord, length / 3];
      const [into, intoHandle] = end ? [end.direction, end.handle] : [chord, length / 3];
      d += `C${round(a[0] + out[0] * outHandle)} ${round(a[1] + out[1] * outHandle)} ${round(b[0] - into[0] * intoHandle)} ${round(b[1] - into[1] * intoHandle)} ${keys[i]}`;
    }
    return d;
  }

  function carryOutlines(paths) {
    const ends = [];
    for (const run of runsOf(paths.get('outline'))) {
      if (run[0] === run[run.length - 1]) continue;
      for (const [end, before] of [[run[0], run[1]], [run[run.length - 1], run[run.length - 2]]]) {
        const p = toPoint(end), q = toPoint(before);
        ends.push({at: p, arriving: [p[0] - q[0], p[1] - q[1]]});
      }
    }
    const reach = points => {
      const p = points[0], leaving = [points[1][0] - p[0], points[1][1] - p[1]];
      if (!ends.some(e => Math.hypot(e.at[0] - p[0], e.at[1] - p[1]) <= SNAP && turn(e.arriving, leaving) >= SMOOTH_TURN)) return 0;
      let i = 1;
      while (i < points.length - 1 && turn([points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]], [points[i + 1][0] - points[i][0], points[i + 1][1] - points[i][1]]) >= SMOOTH_TURN) i++;
      return i;
    };
    const pairs = keys => keys.slice(1).map((key, i) => [keys[i], key]);
    const carried = [], kept = [];
    for (const run of runsOf(paths.get('edge'))) {
      const points = run.map(toPoint), last = run.length - 1;
      if (run[0] === run[last]) {
        kept.push(...pairs(run));
        continue;
      }
      const head = reach(points), tail = last - reach([...points].reverse());
      if (!head && tail === last) {
        kept.push(...pairs(run));
      } else if (head >= tail) {
        carried.push(...pairs(run));
      } else {
        carried.push(...pairs(run.slice(0, head + 1)), ...pairs(run.slice(tail)));
        kept.push(...pairs(run.slice(head, tail + 1)));
      }
    }
    paths.set('outline', [...paths.get('outline'), ...carried]);
    if (kept.length) paths.set('edge', kept);
    else paths.delete('edge');
  }

  function checkPart(p) {
    if (p.triangles.some(f => f.length !== 3 || f.some(i => !Number.isInteger(i) || i < 0 || i >= p.vertices.length))) {
      throw Error(`Part ${p.id} has a triangle that references a missing vertex`);
    }
    if (!p.vertices.every(G.isPoint) || !p.lines.every(l => G.isPoint(l.a) && G.isPoint(l.b))) {
      throw Error(`Part ${p.id} has a point without three finite coordinates`);
    }
  }

  function fit(scenes, marginX = SHEET.margin) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const extend = ([x, y]) => {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    };
    for (const {meshes, trails} of scenes) {
      for (const mesh of meshes) {
        mesh.points.forEach(extend);
        for (const l of mesh.lines) [l.a, l.b].forEach(extend);
      }
      for (const t of trails) [t.a, t.b].forEach(extend);
    }
    if (![minX, minY, maxX, maxY].every(Number.isFinite)) throw Error('Drawing geometry must contain finite vertices');
    const scale = Math.min((SHEET.width - marginX * 2) / (maxX - minX || 1), (SHEET.height - SHEET.margin * 2) / (maxY - minY || 1));
    const bounds = {width: (maxX - minX) * scale, height: (maxY - minY) * scale};
    bounds.x = (SHEET.width - bounds.width) / 2;
    bounds.y = (SHEET.height - bounds.height) / 2;
    return {scale, bounds, offset: [bounds.x - minX * scale, bounds.y - minY * scale]};
  }

  function occluder(meshes, paper, depthTolerance) {
    const triangles = [], cells = new Map(), cellSize = 1.5;
    const cell = n => Math.floor(n / cellSize);
    for (const mesh of meshes) {
      if (mesh.part.transparent) continue;
      const points = mesh.points.map(paper);
      for (const face of mesh.part.triangles) {
        const [a, b, c] = face.map(i => points[i]);
        const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
        const span = Math.max((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, (b[0] - c[0]) ** 2 + (b[1] - c[1]) ** 2, (c[0] - a[0]) ** 2 + (c[1] - a[1]) ** 2);
        if (Math.abs(den) <= span * 1e-9) continue;
        const id = triangles.push({part: mesh.part, a, b, c, den}) - 1;
        for (let x = cell(Math.min(a[0], b[0], c[0])); x <= cell(Math.max(a[0], b[0], c[0])); x++) {
          for (let y = cell(Math.min(a[1], b[1], c[1])); y <= cell(Math.max(a[1], b[1], c[1])); y++) {
            const key = x + ',' + y;
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key).push(id);
          }
        }
      }
    }
    const under = (p, visit) => {
      for (const id of cells.get(cell(p[0]) + ',' + cell(p[1])) || []) {
        const {part, a, b, c, den} = triangles[id];
        const u = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / den;
        if (u < -.000001 || u > 1.000001) continue;
        const v = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / den;
        if (v < -.000001 || u + v > 1.000001) continue;
        if (visit(part, u * a[2] + v * b[2] + (1 - u - v) * c[2])) return true;
      }
      return false;
    };
    return {
      visible: p => !under(p, (_, depth) => depth > p[2] + depthTolerance),
      front: p => {
        let best = null;
        under(p, (part, depth) => {
          if (!best || depth > best.depth) best = {part, depth};
        });
        return best;
      }
    };
  }

  function inker({paper, scale, visible, sample}) {
    const point = p => `${round(p[0])} ${round(p[1])}`;
    return (lines, collect) => {
      const paths = new Map(), seen = new Set();
      for (const {a: from, b: to, role} of lines.sort((a, b) => rank(a) - rank(b))) {
        const a = paper(from), b = paper(to);
        const key = [a, b].map(q => point(q) + ' ' + round(q[2] * scale)).sort().join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / sample));
        let run = null, previous = null;
        const edge = (shown, hidden) => {
          for (let n = 0; n < 8; n++) {
            const middle = shown.map((v, k) => (v + hidden[k]) / 2);
            if (visible(middle)) shown = middle;
            else hidden = middle;
          }
          return shown;
        };
        const keep = (start, end) => {
          const ends = [point(start), point(end)];
          if (ends[0] === ends[1]) return;
          collect?.push(start, end);
          if (!paths.has(role)) paths.set(role, []);
          paths.get(role).push(ends);
        };
        for (let i = 0; i <= steps; i++) {
          const at = a.map((n, k) => n + (b[k] - n) * i / steps);
          if (visible(at)) {
            run ??= previous ? edge(at, previous) : at;
          } else if (run !== null) {
            keep(run, edge(previous, at));
            run = null;
          }
          previous = at;
        }
        if (run !== null) keep(run, previous);
      }
      if (paths.has('outline') && paths.has('edge')) carryOutlines(paths);
      return [...paths].map(([role, segments]) => `<path data-line-role="${role}" fill="none" d="${chain(segments)}"/>`).join('');
    };
  }

  const FILL_CELL = 1.5;
  const boxOf = ([a, b, c]) => [Math.min(a[0], b[0], c[0]), Math.min(a[1], b[1], c[1]), Math.max(a[0], b[0], c[0]), Math.max(a[1], b[1], c[1])];
  const cellsOf = box => {
    const keys = [];
    for (let x = Math.floor(box[0] / FILL_CELL); x <= Math.floor(box[2] / FILL_CELL); x++) {
      for (let y = Math.floor(box[1] / FILL_CELL); y <= Math.floor(box[3] / FILL_CELL); y++) keys.push(x + ',' + y);
    }
    return keys;
  };

  function shellFacing(part) {
    const vertex = i => part.vertices[i].map(n => n.toFixed(6)).join(), parent = part.triangles.map((_, f) => f), owners = new Map();
    const find = f => {
      while (parent[f] !== f) f = parent[f] = parent[parent[f]];
      return f;
    };
    const edges = part.triangles.map(face => {
      const keys = face.map(vertex);
      return keys.map((k, j) => [k, keys[(j + 1) % 3]].sort().join('|'));
    });
    edges.forEach((list, f) => list.forEach(edge => {
      if (owners.has(edge)) parent[find(f)] = find(owners.get(edge));
      else owners.set(edge, f);
    }));
    const shells = new Map();
    part.triangles.forEach((face, f) => {
      const root = find(f);
      if (!shells.has(root)) shells.set(root, {volume: 0, uses: new Map()});
      const shell = shells.get(root), [a, b, c] = face.map(i => part.vertices[i]);
      shell.volume += dot(a, cross(b, c));
      for (const edge of edges[f]) shell.uses.set(edge, (shell.uses.get(edge) || 0) + 1);
    });
    for (const shell of shells.values()) {
      shell.sign = [...shell.uses.values()].every(n => n % 2 === 0) ? Math.sign(shell.volume) : 0;
    }
    return part.triangles.map((_, f) => shells.get(find(f)).sign);
  }

  function paintGroups(parts, behind) {
    const index = new Map(), low = new Map(), stack = [], groups = [];
    const ahead = part => parts.filter(other => behind.get(other)?.has(part));
    const connect = part => {
      index.set(part, index.size);
      low.set(part, index.get(part));
      stack.push(part);
      for (const next of ahead(part)) {
        if (!index.has(next)) {
          connect(next);
          low.set(part, Math.min(low.get(part), low.get(next)));
        } else if (stack.includes(next)) {
          low.set(part, Math.min(low.get(part), index.get(next)));
        }
      }
      if (low.get(part) === index.get(part)) {
        const group = [];
        for (let member; member !== part;) group.push(member = stack.pop());
        groups.push(group);
      }
    };
    parts.forEach(part => index.has(part) || connect(part));
    return groups.reverse();
  }

  function sliceCycle(faces, seen) {
    const pieces = [];
    const split = corners => {
      const lengths = [0, 1, 2].map(j => Math.hypot(corners[(j + 1) % 3][0] - corners[j][0], corners[(j + 1) % 3][1] - corners[j][1]));
      const j = lengths.indexOf(Math.max(...lengths));
      if (lengths[j] <= 3) return [corners];
      const a = corners[j], b = corners[(j + 1) % 3], c = corners[(j + 2) % 3], m = a.map((n, k) => (n + b[k]) / 2);
      return [...split([a, m, c]), ...split([m, b, c])];
    };
    for (const {part, corners: whole, shows} of faces) {
      if (shows === 2) {
        pieces.push({part, source: {whole, count: 1}, corners: whole, box: boxOf(whole), depth: Infinity});
        continue;
      }
      const all = split(whole), source = {whole, count: all.length};
      for (const corners of all) {
        if (seen(corners, part)) pieces.push({part, source, corners, box: boxOf(corners), depth: (corners[0][2] + corners[1][2] + corners[2][2]) / 3});
      }
    }
    const overlaps = (p, q) => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];
    const covered = (run, piece) => cellsOf(piece.box).some(k => run.cells.get(k)?.some(box => overlaps(box, piece.box)));
    const result = [];
    for (const piece of pieces.sort((p, q) => p.depth - q.depth)) {
      let run;
      for (let i = result.length - 1; i >= 0 && !run; i--) {
        if (result[i].part === piece.part) run = result[i];
        else if (covered(result[i], piece)) break;
      }
      if (!run) result.push(run = {part: piece.part, pieces: [], cells: new Map(), box: [...piece.box]});
      run.pieces.push(piece);
      for (const k of cellsOf(piece.box)) {
        if (!run.cells.has(k)) run.cells.set(k, []);
        run.cells.get(k).push(piece.box);
      }
      run.box = [Math.min(run.box[0], piece.box[0]), Math.min(run.box[1], piece.box[1]), Math.max(run.box[2], piece.box[2]), Math.max(run.box[3], piece.box[3])];
    }
    return result.map((run, index) => {
      const counts = new Map(), drawn = new Set(), triangles = [];
      for (const {source} of run.pieces) counts.set(source, (counts.get(source) || 0) + 1);
      for (const {source, corners} of run.pieces) {
        if (drawn.has(source)) continue;
        if (counts.get(source) === source.count) {
          drawn.add(source);
          triangles.push(source.whole);
        } else {
          triangles.push(corners);
        }
      }
      const covers = new Set(result.slice(0, index).filter(r => r.part !== run.part && overlaps(r.box, run.box)).map(r => r.part));
      return {part: run.part, triangles, covers: [...covers]};
    });
  }

  function outlinePath(triangles) {
    const point = p => `${Number(p[0].toFixed(2))} ${Number(p[1].toFixed(2))}`;
    const edges = new Map();
    for (const corners of triangles) {
      const keys = corners.map(point);
      for (let j = 0; j < 3; j++) {
        const from = keys[j], to = keys[(j + 1) % 3];
        if (from === to) continue;
        const back = to + '|' + from;
        if (edges.get(back)) edges.set(back, edges.get(back) - 1);
        else edges.set(from + '|' + to, (edges.get(from + '|' + to) || 0) + 1);
      }
    }
    const outgoing = new Map();
    for (const [edge, count] of edges) {
      const [from, to] = edge.split('|');
      if (!outgoing.has(from)) outgoing.set(from, []);
      for (let n = 0; n < count; n++) outgoing.get(from).push(to);
    }
    let d = '';
    for (const [start, targets] of outgoing) {
      while (targets.length) {
        const loop = [start];
        for (let at = outgoing.get(start).pop(); at !== start; at = outgoing.get(at).pop()) loop.push(at);
        const corners = loop.map(k => k.split(' ').map(Number)).filter((p, i, all) => {
          const a = all[(i + all.length - 1) % all.length], b = all[(i + 1) % all.length];
          const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
          return span === 0 || Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) / span > .004;
        });
        const area = corners.reduce((sum, p, i) => sum + p[0] * corners[(i + 1) % corners.length][1] - corners[(i + 1) % corners.length][0] * p[1], 0);
        if (corners.length > 2 && Math.abs(area) > 1e-4) d += 'M' + corners.map(p => p.join(' ')).join('L') + 'Z';
      }
    }
    return d;
  }

  function filler(meshes, paper, front, tolerance) {
    const candidates = [];
    for (const {part, points: projected} of meshes) {
      if (part.transparent) continue;
      const points = projected.map(paper), signs = shellFacing(part);
      part.triangles.forEach((face, f) => {
        const [a, b, c] = face.map(i => points[i]);
        const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
        if (Math.abs(area) <= 1e-7) return;
        if (area * signs[f] <= 0) candidates.push({part, corners: area > 0 ? [a, b, c] : [a, c, b]});
      });
    }
    const behind = new Map();
    const relate = (back, ahead) => {
      if (!behind.has(ahead)) behind.set(ahead, new Set());
      behind.get(ahead).add(back);
    };
    const seen = ([a, b, c], part) => {
      const steps = Math.min(24, Math.ceil(Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - a[0], c[1] - a[1])) / 1.5));
      let shown = 0, hidden = false;
      for (let i = 0; i <= steps; i++) {
        for (let j = 0; i + j <= steps; j++) {
          const u = (i + 1 / 3) / (steps + 1), v = (j + 1 / 3) / (steps + 1);
          const p = [0, 1, 2].map(k => a[k] + u * (b[k] - a[k]) + v * (c[k] - a[k])), top = front(p);
          if (!top || top.depth <= p[2] + tolerance) {
            shown = 1;
          } else {
            hidden = true;
            if (top.part !== part) relate(part, top.part);
          }
        }
      }
      return shown && !hidden ? 2 : shown;
    };
    const shown = candidates.filter(face => (face.shows = seen(face.corners, face.part)));
    const outside = (part, group) => [...(behind.get(part) || [])].filter(other => !group.includes(other));
    const runs = paintGroups([...new Set(shown.map(f => f.part))], behind).flatMap(group => {
      if (group.length === 1) {
        const [part] = group;
        return [{part, triangles: shown.filter(f => f.part === part).map(f => f.corners), covers: outside(part, group)}];
      }
      return sliceCycle(shown.filter(f => group.includes(f.part)), seen).map(run => ({...run, covers: [...run.covers, ...outside(run.part, group)]}));
    });
    return runs.map(run => {
      const d = outlinePath(run.triangles);
      const covers = run.covers.filter(part => part !== run.part).map(part => part.id).join(' ');
      return d && `<path data-fill="${escape(run.part.id)}" data-covers="${escape(covers)}" fill="none" d="${d}"/>`;
    }).join('');
  }

  function annotator(anchors, bounds, ink) {
    const GAP = 8, SIZE = 4.5, top = SHEET.margin, bottom = SHEET.height - SHEET.margin, middle = bounds.x + bounds.width / 2;
    const sides = [anchors.filter(a => a.center < middle), anchors.filter(a => a.center >= middle)];
    let markup = '';
    sides.forEach((list, side) => {
      list.sort((p, q) => p.point[1] - q.point[1]);
      const ys = list.map(a => Math.min(bottom, Math.max(top, a.point[1])));
      for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + GAP);
      const overflow = Math.max(0, (ys[ys.length - 1] ?? 0) - bottom);
      for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i] - overflow, i < ys.length - 1 ? ys[i + 1] - GAP : Infinity);
      const direction = side ? 1 : -1;
      list.forEach(({id, point: [x, y], name}, i) => {
        const edge = reach(ink, ys[i] - SIZE, ys[i] + SIZE, side, x);
        const column = edge + direction * 16, elbow = column - direction * 5;
        markup += `<g data-item="${escape(id)}" data-name="${escape(name)}">`
          + `<path data-line-role="detail" fill="none" d="M${round(x)} ${round(y)}L${round(elbow)} ${round(ys[i])}L${round(column)} ${round(ys[i])}"/>`
          + `<circle data-ink-fill="" cx="${round(x)}" cy="${round(y)}" r=".6"/>`
          + `<text data-ink-fill="" data-annotation="" x="${round(column + direction * 1.5)}" y="${round(ys[i] + SIZE * .35)}" font-size="${SIZE}" text-anchor="${side ? 'start' : 'end'}">${escape(name.toUpperCase())}</text></g>`;
      });
    });
    return markup && `<g data-annotations="">${markup}</g>`;
  }

  // Ink arrives as segment end pairs, so a long edge passing the label's
  // height has no point near it; clip each segment to the band instead.
  function reach(ink, low, high, side, from) {
    let far = from;
    for (let k = 0; k < ink.length; k += 2) {
      const [a, b] = [ink[k], ink[k + 1]], dy = b[1] - a[1];
      const [t0, t1] = dy ? [(low - a[1]) / dy, (high - a[1]) / dy].sort((m, n) => m - n) : a[1] >= low && a[1] <= high ? [0, 1] : [1, 0];
      const lo = Math.max(0, t0), hi = Math.min(1, t1);
      if (lo > hi) continue;
      for (const t of [lo, hi]) {
        const x = a[0] + (b[0] - a[0]) * t;
        far = side ? Math.max(far, x) : Math.min(far, x);
      }
    }
    return far;
  }

  function anchorOf(part, points, middle) {
    if (!points.length) return null;
    const within = (axis, low, high) => {
      const sorted = points.map(p => p[axis]).sort((a, b) => a - b), at = q => sorted[Math.floor(q * (sorted.length - 1))];
      return p => p[axis] >= at(low) && p[axis] <= at(high);
    };
    const inX = within(0, .1, .9), inY = within(1, .25, .75);
    const band = points.filter(p => inX(p) && inY(p));
    const pool = band.length ? band : points, center = pool.reduce((sum, p) => sum + p[0], 0) / pool.length;
    const point = pool.reduce((best, p) => (center < middle ? p[0] < best[0] : p[0] > best[0]) ? p : best);
    return {id: part.id, name: part.name, point, center};
  }

  /** A fit that does not change with the camera, so a turning model keeps its size. */
  function sphereFit(parts, amount, view) {
    const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
    const points = parts.flatMap(part => {
      const offset = shift(part, amount);
      return part.vertices.map(v => add(v, offset));
    });
    for (const p of points) for (let i = 0; i < 3; i++) {
      low[i] = Math.min(low[i], p[i]);
      high[i] = Math.max(high[i], p[i]);
    }
    const centre = low.map((n, i) => (n + high[i]) / 2);
    const radius = points.reduce((r, p) => Math.max(r, Math.hypot(...sub(p, centre))), 1);
    const scale = (SHEET.height - SHEET.margin * 2) / (radius * 2);
    const [x, y] = view.project(centre);
    const offset = [SHEET.width / 2 - x * scale, SHEET.height / 2 - y * scale];
    return {scale, offset, bounds: {width: radius * 2 * scale, height: radius * 2 * scale, x: SHEET.width / 2 - radius * scale, y: SHEET.height / 2 - radius * scale}};
  }

  function render(parts, {explosion = 1, isolated = null, sample = .045, camera, fitExplosion = explosion, trails = [], fill = false, annotate = false, labels = annotate, steady = false} = {}) {
    for (const [name, value] of [['Explosion', explosion], ['Fit explosion', fitExplosion]]) {
      if (!Number.isFinite(value) || value < 0 || value > 2) throw Error(name + ' must be 0–2');
    }
    if (!Number.isFinite(sample) || sample < .01 || sample > .2) throw Error('Invalid paper-space sampling');
    if (!Array.isArray(trails)) throw Error('Trails must be an array');
    const view = camera ? createCamera(camera) : defaultCamera;
    const shown = isolated === null ? parts : parts.filter(p => p.id === String(isolated));
    if (!shown.length) throw Error('Unknown part');
    shown.forEach(checkPart);

    const byId = new Map(parts.map(p => [p.id, p]));
    const trailEnd = (point, id, amount) => {
      G.point3(point, 'A trail end');
      if (id === undefined || id === null) return point;
      if (!byId.has(String(id))) throw Error(`Trail refers to unknown part ${id}`);
      return add(point, shift(byId.get(String(id)), amount));
    };
    const scene = amount => ({
      meshes: shown.map(part => {
        const offset = shift(part, amount), place = v => view.project(add(v, offset));
        return {part, points: part.vertices.map(place), lines: part.lines.map(l => ({role: l.role, a: place(l.a), b: place(l.b)}))};
      }),
      trails: isolated === null ? trails.map(t => {
        const a = trailEnd(t.a, t.from, amount), b = trailEnd(t.b, t.to, amount);
        return {role: G.lineRole(t.role ?? 'axis'), a: view.project(a), b: view.project(b), collapsed: Math.hypot(...sub(a, b)) <= 1e-9};
      }) : []
    });

    const current = scene(explosion);
    const {scale, bounds, offset} = steady
      ? sphereFit(shown, fitExplosion, view)
      : fit(fitExplosion === explosion ? [current] : [current, scene(fitExplosion)], SHEET.margin);
    const paper = p => [offset[0] + p[0] * scale, offset[1] + p[1] * scale, p[2]];
    const {visible, front} = occluder(current.meshes, paper, .01 / scale);
    const ink = inker({paper, scale, sample, visible});

    const inked = [];
    const groups = current.meshes.map(({part, points, lines}) => {
      const outlines = contours(part, view.direction).map(({a, b}) => ({a: points[a], b: points[b], role: 'outline'}));
      const id = `part-${escape(part.id)}-${escape(SHEET.slug(part.name))}`, collected = [];
      inked.push([part, collected]);
      return `<g id="${id}" data-item="${escape(part.id)}" data-name="${escape(part.name)}"><title>${escape(part.name)}</title>${ink([...lines, ...outlines], collected)}</g>`;
    });
    const fillInk = fill ? filler(current.meshes, paper, front, .01 / scale) : '';
    if (fillInk) groups.unshift(`<g data-fills="">${fillInk}</g>`);
    const trailInk = ink(current.trails.filter(t => !t.collapsed));
    if (trailInk) groups.push(`<g data-trails="">${trailInk}</g>`);
    if (annotate && labels) groups.push(annotator(inked.map(([part, points]) => anchorOf(part, points, bounds.x + bounds.width / 2)).filter(Boolean), bounds, inked.flatMap(([, points]) => points)));
    return {markup: groups.join(''), bounds, scale, offset};
  }

  const api = {SHEET, createCamera, project, render};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.TechnicalProjection = api;
})(globalThis);

self.DrawingModels ??= {};
self.DrawingModels.lamp = (parameters, options) => {
  const G = TechnicalGeometry;
  const stemLength = parameters.stemLength;
  const armAngle = parameters.armAngle;
  const shadeTilt = parameters.shadeTilt;
  if (!Number.isFinite(stemLength) || stemLength < 90 || stemLength > 160) throw Error('Stem length must be 90–160 mm');
  if (!Number.isFinite(armAngle) || armAngle < 8 || armAngle > 55) throw Error('Arm angle must be 8–55°');
  if (!Number.isFinite(shadeTilt) || shadeTilt < -20 || shadeTilt > 35) throw Error('Shade tilt must be -20–35°');

  const baseHeight = 14;
  const jointRadius = 11;
  const jointLength = 22;
  const armLength = 86;
  const shadeDepth = 38;
  const arm = rad(armAngle);
  const shade = rad(armAngle + shadeTilt);
  const jointCenter = [0, 0, baseHeight + stemLength];
  const armDir = [Math.cos(arm), 0, Math.sin(arm)];
  const shadeDir = [Math.cos(shade), 0, Math.sin(shade)];
  const armOrigin = add(jointCenter, scale(armDir, jointRadius - 3));
  const shadeOrigin = add(armOrigin, scale(armDir, armLength - 6));

  const base = G.part('base', 'Base');
  G.lathe(base, [[0, 0], [0, 42], [4, 42], [7, 36], [baseHeight, 36], [baseHeight, 0]], {axis: 'z', creaseAngle: 25});
  base.explosion = [0, 0, -42];

  const stem = G.part('stem', 'Stem');
  G.lathe(stem, [[0, 0], [0, 6], [stemLength + 3, 6], [stemLength + 3, 0]], {axis: 'z', at: [0, 0, baseHeight - 3], creaseAngle: 25});
  stem.explosion = [0, 0, 28];

  const joint = G.part('joint', 'Joint');
  G.lathe(joint, [[0, 0], [0, jointRadius], [jointLength, jointRadius], [jointLength, 0]], {
    axis: 'y',
    at: [0, -jointLength / 2, jointCenter[2]],
    creaseAngle: 25,
  });
  joint.explosion = [0, 0, 72];

  const armPart = turned('arm', 'Arm', [[0, 0], [0, 4.5], [armLength, 4.5], [armLength, 0]], armOrigin, armDir);
  armPart.explosion = add(scale(armDir, 56), [0, 16, 18]);

  const bulb = turned('bulb', 'Bulb', [[0, 0], [1, 5], [8, 7.5], [15, 5], [16, 0]], add(shadeOrigin, scale(shadeDir, 10)), shadeDir);
  bulb.transparent = true;
  bulb.explosion = add(scale(shadeDir, 96), [0, -18, 24]);

  const shadePart = turned('shade', 'Shade', [[0, 15], [shadeDepth, 31], [shadeDepth, 27], [1.5, 12]], shadeOrigin, shadeDir);
  shadePart.explosion = add(scale(shadeDir, 148), [0, 22, 36]);

  return TechnicalProjection.render([shadePart, bulb, armPart, joint, stem, base], {
    ...options,
    camera: {azimuth: -48, elevation: 18, roll: 0},
  });

  function turned(id, name, profile, origin, direction) {
    const piece = G.piece();
    G.lathe(piece, profile, {creaseAngle: 25});
    G.transform(piece, {origin, ...frame(direction)});
    const item = G.part(id, name);
    G.merge(item, piece);
    return item;
  }

  function frame(direction) {
    const xAxis = unit(direction);
    const yAxis = [0, 1, 0];
    const zAxis = cross(xAxis, yAxis);
    return {xAxis, yAxis, zAxis};
  }

  function rad(degrees) {
    return degrees * Math.PI / 180;
  }

  function unit(v) {
    const length = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / length, v[1] / length, v[2] / length];
  }

  function scale(v, k) {
    return [v[0] * k, v[1] * k, v[2] * k];
  }

  function add(a, b) {
    return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  }

  function cross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
};

self.DrawingModels ??= {};
self.DrawingModels['arduino-uno-r3'] = (parameters, options) => {
  const G = TechnicalGeometry;
  const parts = [];
  const camera = {azimuth: -135, elevation: 32, roll: 0};
  const boardWidth = 68.58, boardHeight = 53.34, boardThickness = 1.6;
  const board = G.part('pcb', 'PCB', [0, 0, 0]);
  const outline = [
    [1, 0], [65.04, 0], [66.04, 1], [66.04, 2.54], [68.58, 5.08], [68.58, 37.846],
    [66.04, 40.386], [66.04, 51.816], [64.516, 53.34], [1, 53.34], [0, 52.34], [0, 1],
  ];
  // CAD through-drills; overlapping DC-jack hits form three routed slots.
  const drillProfiles = [[[64.44,35.56],[64.494519,35.14589],[64.654359,34.76],[64.908629,34.428629],[65.24,34.174359],[65.62589,34.014519],[66.04,33.96],[66.45411,34.014519],[66.84,34.174359],[67.171371,34.428629],[67.425641,34.76],[67.585481,35.14589],[67.64,35.56],[67.585481,35.97411],[67.425641,36.36],[67.171371,36.691371],[66.84,36.945641],[66.45411,37.105481],[66.04,37.16],[65.62589,37.105481],[65.24,36.945641],[64.908629,36.691371],[64.654359,36.36],[64.494519,35.97411]],[[64.44,7.62],[64.494519,7.20589],[64.654359,6.82],[64.908629,6.488629],[65.24,6.234359],[65.62589,6.074519],[66.04,6.02],[66.45411,6.074519],[66.84,6.234359],[67.171371,6.488629],[67.425641,6.82],[67.585481,7.20589],[67.64,7.62],[67.585481,8.03411],[67.425641,8.42],[67.171371,8.751371],[66.84,9.005641],[66.45411,9.165481],[66.04,9.22],[65.62589,9.165481],[65.24,9.005641],[64.908629,8.751371],[64.654359,8.42],[64.494519,8.03411]],[[13.64,50.8],[13.694519,50.38589],[13.854359,50.0],[14.108629,49.668629],[14.44,49.414359],[14.82589,49.254519],[15.24,49.2],[15.65411,49.254519],[16.04,49.414359],[16.371371,49.668629],[16.625641,50.0],[16.785481,50.38589],[16.84,50.8],[16.785481,51.21411],[16.625641,51.6],[16.371371,51.931371],[16.04,52.185641],[15.65411,52.345481],[15.24,52.4],[14.82589,52.345481],[14.44,52.185641],[14.108629,51.931371],[13.854359,51.6],[13.694519,51.21411]],[[12.37,2.54],[12.424519,2.12589],[12.584359,1.74],[12.838629,1.408629],[13.17,1.154359],[13.55589,0.994519],[13.97,0.94],[14.38411,0.994519],[14.77,1.154359],[15.101371,1.408629],[15.355641,1.74],[15.515481,2.12589],[15.57,2.54],[15.515481,2.95411],[15.355641,3.34],[15.101371,3.671371],[14.77,3.925641],[14.38411,4.085481],[13.97,4.14],[13.55589,4.085481],[13.17,3.925641],[12.838629,3.671371],[12.584359,3.34],[12.424519,2.95411]],[[62.44,20.193],[62.454482,20.083002],[62.496939,19.9805],[62.56448,19.89248],[62.6525,19.824939],[62.755002,19.782482],[62.865,19.768],[62.974998,19.782482],[63.0775,19.824939],[63.16552,19.89248],[63.233061,19.9805],[63.275518,20.083002],[63.29,20.193],[63.275518,20.302998],[63.233061,20.4055],[63.16552,20.49352],[63.0775,20.561061],[62.974998,20.603518],[62.865,20.618],[62.755002,20.603518],[62.6525,20.561061],[62.56448,20.49352],[62.496939,20.4055],[62.454482,20.302998]],[[59.9,20.193],[59.914482,20.083002],[59.956939,19.9805],[60.02448,19.89248],[60.1125,19.824939],[60.215002,19.782482],[60.325,19.768],[60.434998,19.782482],[60.5375,19.824939],[60.62552,19.89248],[60.693061,19.9805],[60.735518,20.083002],[60.75,20.193],[60.735518,20.302998],[60.693061,20.4055],[60.62552,20.49352],[60.5375,20.561061],[60.434998,20.603518],[60.325,20.618],[60.215002,20.603518],[60.1125,20.561061],[60.02448,20.49352],[59.956939,20.4055],[59.914482,20.302998]],[[57.36,20.193],[57.374482,20.083002],[57.416939,19.9805],[57.48448,19.89248],[57.5725,19.824939],[57.675002,19.782482],[57.785,19.768],[57.894998,19.782482],[57.9975,19.824939],[58.08552,19.89248],[58.153061,19.9805],[58.195518,20.083002],[58.21,20.193],[58.195518,20.302998],[58.153061,20.4055],[58.08552,20.49352],[57.9975,20.561061],[57.894998,20.603518],[57.785,20.618],[57.675002,20.603518],[57.5725,20.561061],[57.48448,20.49352],[57.416939,20.4055],[57.374482,20.302998]],[[54.82,20.193],[54.834482,20.083002],[54.876939,19.9805],[54.94448,19.89248],[55.0325,19.824939],[55.135002,19.782482],[55.245,19.768],[55.354998,19.782482],[55.4575,19.824939],[55.54552,19.89248],[55.613061,19.9805],[55.655518,20.083002],[55.67,20.193],[55.655518,20.302998],[55.613061,20.4055],[55.54552,20.49352],[55.4575,20.561061],[55.354998,20.603518],[55.245,20.618],[55.135002,20.603518],[55.0325,20.561061],[54.94448,20.49352],[54.876939,20.4055],[54.834482,20.302998]],[[52.28,20.193],[52.294482,20.083002],[52.336939,19.9805],[52.40448,19.89248],[52.4925,19.824939],[52.595002,19.782482],[52.705,19.768],[52.814998,19.782482],[52.9175,19.824939],[53.00552,19.89248],[53.073061,19.9805],[53.115518,20.083002],[53.13,20.193],[53.115518,20.302998],[53.073061,20.4055],[53.00552,20.49352],[52.9175,20.561061],[52.814998,20.603518],[52.705,20.618],[52.595002,20.603518],[52.4925,20.561061],[52.40448,20.49352],[52.336939,20.4055],[52.294482,20.302998]],[[49.74,20.193],[49.754482,20.083002],[49.796939,19.9805],[49.86448,19.89248],[49.9525,19.824939],[50.055002,19.782482],[50.165,19.768],[50.274998,19.782482],[50.3775,19.824939],[50.46552,19.89248],[50.533061,19.9805],[50.575518,20.083002],[50.59,20.193],[50.575518,20.302998],[50.533061,20.4055],[50.46552,20.49352],[50.3775,20.561061],[50.274998,20.603518],[50.165,20.618],[50.055002,20.603518],[49.9525,20.561061],[49.86448,20.49352],[49.796939,20.4055],[49.754482,20.302998]],[[47.2,20.193],[47.214482,20.083002],[47.256939,19.9805],[47.32448,19.89248],[47.4125,19.824939],[47.515002,19.782482],[47.625,19.768],[47.734998,19.782482],[47.8375,19.824939],[47.92552,19.89248],[47.993061,19.9805],[48.035518,20.083002],[48.05,20.193],[48.035518,20.302998],[47.993061,20.4055],[47.92552,20.49352],[47.8375,20.561061],[47.734998,20.603518],[47.625,20.618],[47.515002,20.603518],[47.4125,20.561061],[47.32448,20.49352],[47.256939,20.4055],[47.214482,20.302998]],[[44.66,20.193],[44.674482,20.083002],[44.716939,19.9805],[44.78448,19.89248],[44.8725,19.824939],[44.975002,19.782482],[45.085,19.768],[45.194998,19.782482],[45.2975,19.824939],[45.38552,19.89248],[45.453061,19.9805],[45.495518,20.083002],[45.51,20.193],[45.495518,20.302998],[45.453061,20.4055],[45.38552,20.49352],[45.2975,20.561061],[45.194998,20.603518],[45.085,20.618],[44.975002,20.603518],[44.8725,20.561061],[44.78448,20.49352],[44.716939,20.4055],[44.674482,20.302998]],[[42.12,20.193],[42.134482,20.083002],[42.176939,19.9805],[42.24448,19.89248],[42.3325,19.824939],[42.435002,19.782482],[42.545,19.768],[42.654998,19.782482],[42.7575,19.824939],[42.84552,19.89248],[42.913061,19.9805],[42.955518,20.083002],[42.97,20.193],[42.955518,20.302998],[42.913061,20.4055],[42.84552,20.49352],[42.7575,20.561061],[42.654998,20.603518],[42.545,20.618],[42.435002,20.603518],[42.3325,20.561061],[42.24448,20.49352],[42.176939,20.4055],[42.134482,20.302998]],[[39.58,20.193],[39.594482,20.083002],[39.636939,19.9805],[39.70448,19.89248],[39.7925,19.824939],[39.895002,19.782482],[40.005,19.768],[40.114998,19.782482],[40.2175,19.824939],[40.30552,19.89248],[40.373061,19.9805],[40.415518,20.083002],[40.43,20.193],[40.415518,20.302998],[40.373061,20.4055],[40.30552,20.49352],[40.2175,20.561061],[40.114998,20.603518],[40.005,20.618],[39.895002,20.603518],[39.7925,20.561061],[39.70448,20.49352],[39.636939,20.4055],[39.594482,20.302998]],[[37.04,20.193],[37.054482,20.083002],[37.096939,19.9805],[37.16448,19.89248],[37.2525,19.824939],[37.355002,19.782482],[37.465,19.768],[37.574998,19.782482],[37.6775,19.824939],[37.76552,19.89248],[37.833061,19.9805],[37.875518,20.083002],[37.89,20.193],[37.875518,20.302998],[37.833061,20.4055],[37.76552,20.49352],[37.6775,20.561061],[37.574998,20.603518],[37.465,20.618],[37.355002,20.603518],[37.2525,20.561061],[37.16448,20.49352],[37.096939,20.4055],[37.054482,20.302998]],[[34.5,20.193],[34.514482,20.083002],[34.556939,19.9805],[34.62448,19.89248],[34.7125,19.824939],[34.815002,19.782482],[34.925,19.768],[35.034998,19.782482],[35.1375,19.824939],[35.22552,19.89248],[35.293061,19.9805],[35.335518,20.083002],[35.35,20.193],[35.335518,20.302998],[35.293061,20.4055],[35.22552,20.49352],[35.1375,20.561061],[35.034998,20.603518],[34.925,20.618],[34.815002,20.603518],[34.7125,20.561061],[34.62448,20.49352],[34.556939,20.4055],[34.514482,20.302998]],[[31.96,20.193],[31.974482,20.083002],[32.016939,19.9805],[32.08448,19.89248],[32.1725,19.824939],[32.275002,19.782482],[32.385,19.768],[32.494998,19.782482],[32.5975,19.824939],[32.68552,19.89248],[32.753061,19.9805],[32.795518,20.083002],[32.81,20.193],[32.795518,20.302998],[32.753061,20.4055],[32.68552,20.49352],[32.5975,20.561061],[32.494998,20.603518],[32.385,20.618],[32.275002,20.603518],[32.1725,20.561061],[32.08448,20.49352],[32.016939,20.4055],[31.974482,20.302998]],[[29.42,20.193],[29.434482,20.083002],[29.476939,19.9805],[29.54448,19.89248],[29.6325,19.824939],[29.735002,19.782482],[29.845,19.768],[29.954998,19.782482],[30.0575,19.824939],[30.14552,19.89248],[30.213061,19.9805],[30.255518,20.083002],[30.27,20.193],[30.255518,20.302998],[30.213061,20.4055],[30.14552,20.49352],[30.0575,20.561061],[29.954998,20.603518],[29.845,20.618],[29.735002,20.603518],[29.6325,20.561061],[29.54448,20.49352],[29.476939,20.4055],[29.434482,20.302998]],[[29.42,12.573],[29.434482,12.463002],[29.476939,12.3605],[29.54448,12.27248],[29.6325,12.204939],[29.735002,12.162482],[29.845,12.148],[29.954998,12.162482],[30.0575,12.204939],[30.14552,12.27248],[30.213061,12.3605],[30.255518,12.463002],[30.27,12.573],[30.255518,12.682998],[30.213061,12.7855],[30.14552,12.87352],[30.0575,12.941061],[29.954998,12.983518],[29.845,12.998],[29.735002,12.983518],[29.6325,12.941061],[29.54448,12.87352],[29.476939,12.7855],[29.434482,12.682998]],[[31.96,12.573],[31.974482,12.463002],[32.016939,12.3605],[32.08448,12.27248],[32.1725,12.204939],[32.275002,12.162482],[32.385,12.148],[32.494998,12.162482],[32.5975,12.204939],[32.68552,12.27248],[32.753061,12.3605],[32.795518,12.463002],[32.81,12.573],[32.795518,12.682998],[32.753061,12.7855],[32.68552,12.87352],[32.5975,12.941061],[32.494998,12.983518],[32.385,12.998],[32.275002,12.983518],[32.1725,12.941061],[32.08448,12.87352],[32.016939,12.7855],[31.974482,12.682998]],[[34.5,12.573],[34.514482,12.463002],[34.556939,12.3605],[34.62448,12.27248],[34.7125,12.204939],[34.815002,12.162482],[34.925,12.148],[35.034998,12.162482],[35.1375,12.204939],[35.22552,12.27248],[35.293061,12.3605],[35.335518,12.463002],[35.35,12.573],[35.335518,12.682998],[35.293061,12.7855],[35.22552,12.87352],[35.1375,12.941061],[35.034998,12.983518],[34.925,12.998],[34.815002,12.983518],[34.7125,12.941061],[34.62448,12.87352],[34.556939,12.7855],[34.514482,12.682998]],[[37.04,12.573],[37.054482,12.463002],[37.096939,12.3605],[37.16448,12.27248],[37.2525,12.204939],[37.355002,12.162482],[37.465,12.148],[37.574998,12.162482],[37.6775,12.204939],[37.76552,12.27248],[37.833061,12.3605],[37.875518,12.463002],[37.89,12.573],[37.875518,12.682998],[37.833061,12.7855],[37.76552,12.87352],[37.6775,12.941061],[37.574998,12.983518],[37.465,12.998],[37.355002,12.983518],[37.2525,12.941061],[37.16448,12.87352],[37.096939,12.7855],[37.054482,12.682998]],[[39.58,12.573],[39.594482,12.463002],[39.636939,12.3605],[39.70448,12.27248],[39.7925,12.204939],[39.895002,12.162482],[40.005,12.148],[40.114998,12.162482],[40.2175,12.204939],[40.30552,12.27248],[40.373061,12.3605],[40.415518,12.463002],[40.43,12.573],[40.415518,12.682998],[40.373061,12.7855],[40.30552,12.87352],[40.2175,12.941061],[40.114998,12.983518],[40.005,12.998],[39.895002,12.983518],[39.7925,12.941061],[39.70448,12.87352],[39.636939,12.7855],[39.594482,12.682998]],[[42.12,12.573],[42.134482,12.463002],[42.176939,12.3605],[42.24448,12.27248],[42.3325,12.204939],[42.435002,12.162482],[42.545,12.148],[42.654998,12.162482],[42.7575,12.204939],[42.84552,12.27248],[42.913061,12.3605],[42.955518,12.463002],[42.97,12.573],[42.955518,12.682998],[42.913061,12.7855],[42.84552,12.87352],[42.7575,12.941061],[42.654998,12.983518],[42.545,12.998],[42.435002,12.983518],[42.3325,12.941061],[42.24448,12.87352],[42.176939,12.7855],[42.134482,12.682998]],[[44.66,12.573],[44.674482,12.463002],[44.716939,12.3605],[44.78448,12.27248],[44.8725,12.204939],[44.975002,12.162482],[45.085,12.148],[45.194998,12.162482],[45.2975,12.204939],[45.38552,12.27248],[45.453061,12.3605],[45.495518,12.463002],[45.51,12.573],[45.495518,12.682998],[45.453061,12.7855],[45.38552,12.87352],[45.2975,12.941061],[45.194998,12.983518],[45.085,12.998],[44.975002,12.983518],[44.8725,12.941061],[44.78448,12.87352],[44.716939,12.7855],[44.674482,12.682998]],[[47.2,12.573],[47.214482,12.463002],[47.256939,12.3605],[47.32448,12.27248],[47.4125,12.204939],[47.515002,12.162482],[47.625,12.148],[47.734998,12.162482],[47.8375,12.204939],[47.92552,12.27248],[47.993061,12.3605],[48.035518,12.463002],[48.05,12.573],[48.035518,12.682998],[47.993061,12.7855],[47.92552,12.87352],[47.8375,12.941061],[47.734998,12.983518],[47.625,12.998],[47.515002,12.983518],[47.4125,12.941061],[47.32448,12.87352],[47.256939,12.7855],[47.214482,12.682998]],[[49.74,12.573],[49.754482,12.463002],[49.796939,12.3605],[49.86448,12.27248],[49.9525,12.204939],[50.055002,12.162482],[50.165,12.148],[50.274998,12.162482],[50.3775,12.204939],[50.46552,12.27248],[50.533061,12.3605],[50.575518,12.463002],[50.59,12.573],[50.575518,12.682998],[50.533061,12.7855],[50.46552,12.87352],[50.3775,12.941061],[50.274998,12.983518],[50.165,12.998],[50.055002,12.983518],[49.9525,12.941061],[49.86448,12.87352],[49.796939,12.7855],[49.754482,12.682998]],[[52.28,12.573],[52.294482,12.463002],[52.336939,12.3605],[52.40448,12.27248],[52.4925,12.204939],[52.595002,12.162482],[52.705,12.148],[52.814998,12.162482],[52.9175,12.204939],[53.00552,12.27248],[53.073061,12.3605],[53.115518,12.463002],[53.13,12.573],[53.115518,12.682998],[53.073061,12.7855],[53.00552,12.87352],[52.9175,12.941061],[52.814998,12.983518],[52.705,12.998],[52.595002,12.983518],[52.4925,12.941061],[52.40448,12.87352],[52.336939,12.7855],[52.294482,12.682998]],[[54.82,12.573],[54.834482,12.463002],[54.876939,12.3605],[54.94448,12.27248],[55.0325,12.204939],[55.135002,12.162482],[55.245,12.148],[55.354998,12.162482],[55.4575,12.204939],[55.54552,12.27248],[55.613061,12.3605],[55.655518,12.463002],[55.67,12.573],[55.655518,12.682998],[55.613061,12.7855],[55.54552,12.87352],[55.4575,12.941061],[55.354998,12.983518],[55.245,12.998],[55.135002,12.983518],[55.0325,12.941061],[54.94448,12.87352],[54.876939,12.7855],[54.834482,12.682998]],[[57.36,12.573],[57.374482,12.463002],[57.416939,12.3605],[57.48448,12.27248],[57.5725,12.204939],[57.675002,12.162482],[57.785,12.148],[57.894998,12.162482],[57.9975,12.204939],[58.08552,12.27248],[58.153061,12.3605],[58.195518,12.463002],[58.21,12.573],[58.195518,12.682998],[58.153061,12.7855],[58.08552,12.87352],[57.9975,12.941061],[57.894998,12.983518],[57.785,12.998],[57.675002,12.983518],[57.5725,12.941061],[57.48448,12.87352],[57.416939,12.7855],[57.374482,12.682998]],[[59.9,12.573],[59.914482,12.463002],[59.956939,12.3605],[60.02448,12.27248],[60.1125,12.204939],[60.215002,12.162482],[60.325,12.148],[60.434998,12.162482],[60.5375,12.204939],[60.62552,12.27248],[60.693061,12.3605],[60.735518,12.463002],[60.75,12.573],[60.735518,12.682998],[60.693061,12.7855],[60.62552,12.87352],[60.5375,12.941061],[60.434998,12.983518],[60.325,12.998],[60.215002,12.983518],[60.1125,12.941061],[60.02448,12.87352],[59.956939,12.7855],[59.914482,12.682998]],[[62.44,12.573],[62.454482,12.463002],[62.496939,12.3605],[62.56448,12.27248],[62.6525,12.204939],[62.755002,12.162482],[62.865,12.148],[62.974998,12.162482],[63.0775,12.204939],[63.16552,12.27248],[63.233061,12.3605],[63.275518,12.463002],[63.29,12.573],[63.275518,12.682998],[63.233061,12.7855],[63.16552,12.87352],[63.0775,12.941061],[62.974998,12.983518],[62.865,12.998],[62.755002,12.983518],[62.6525,12.941061],[62.56448,12.87352],[62.496939,12.7855],[62.454482,12.682998]],[[63.152,30.48],[63.168185,30.357061],[63.215638,30.2425],[63.291124,30.144124],[63.3895,30.068638],[63.504061,30.021185],[63.627,30.005],[63.749939,30.021185],[63.8645,30.068638],[63.962876,30.144124],[64.038362,30.2425],[64.085815,30.357061],[64.102,30.48],[64.085815,30.602939],[64.038362,30.7175],[63.962876,30.815876],[63.8645,30.891362],[63.749939,30.938815],[63.627,30.955],[63.504061,30.938815],[63.3895,30.891362],[63.291124,30.815876],[63.215638,30.7175],[63.168185,30.602939]],[[65.692,30.48],[65.708185,30.357061],[65.755638,30.2425],[65.831124,30.144124],[65.9295,30.068638],[66.044061,30.021185],[66.167,30.005],[66.289939,30.021185],[66.4045,30.068638],[66.502876,30.144124],[66.578362,30.2425],[66.625815,30.357061],[66.642,30.48],[66.625815,30.602939],[66.578362,30.7175],[66.502876,30.815876],[66.4045,30.891362],[66.289939,30.938815],[66.167,30.955],[66.044061,30.938815],[65.9295,30.891362],[65.831124,30.815876],[65.755638,30.7175],[65.708185,30.602939]],[[63.152,27.94],[63.168185,27.817061],[63.215638,27.7025],[63.291124,27.604124],[63.3895,27.528638],[63.504061,27.481185],[63.627,27.465],[63.749939,27.481185],[63.8645,27.528638],[63.962876,27.604124],[64.038362,27.7025],[64.085815,27.817061],[64.102,27.94],[64.085815,28.062939],[64.038362,28.1775],[63.962876,28.275876],[63.8645,28.351362],[63.749939,28.398815],[63.627,28.415],[63.504061,28.398815],[63.3895,28.351362],[63.291124,28.275876],[63.215638,28.1775],[63.168185,28.062939]],[[65.692,27.94],[65.708185,27.817061],[65.755638,27.7025],[65.831124,27.604124],[65.9295,27.528638],[66.044061,27.481185],[66.167,27.465],[66.289939,27.481185],[66.4045,27.528638],[66.502876,27.604124],[66.578362,27.7025],[66.625815,27.817061],[66.642,27.94],[66.625815,28.062939],[66.578362,28.1775],[66.502876,28.275876],[66.4045,28.351362],[66.289939,28.398815],[66.167,28.415],[66.044061,28.398815],[65.9295,28.351362],[65.831124,28.275876],[65.755638,28.1775],[65.708185,28.062939]],[[63.152,25.4],[63.168185,25.277061],[63.215638,25.1625],[63.291124,25.064124],[63.3895,24.988638],[63.504061,24.941185],[63.627,24.925],[63.749939,24.941185],[63.8645,24.988638],[63.962876,25.064124],[64.038362,25.1625],[64.085815,25.277061],[64.102,25.4],[64.085815,25.522939],[64.038362,25.6375],[63.962876,25.735876],[63.8645,25.811362],[63.749939,25.858815],[63.627,25.875],[63.504061,25.858815],[63.3895,25.811362],[63.291124,25.735876],[63.215638,25.6375],[63.168185,25.522939]],[[65.692,25.4],[65.708185,25.277061],[65.755638,25.1625],[65.831124,25.064124],[65.9295,24.988638],[66.044061,24.941185],[66.167,24.925],[66.289939,24.941185],[66.4045,24.988638],[66.502876,25.064124],[66.578362,25.1625],[66.625815,25.277061],[66.642,25.4],[66.625815,25.522939],[66.578362,25.6375],[66.502876,25.735876],[66.4045,25.811362],[66.289939,25.858815],[66.167,25.875],[66.044061,25.858815],[65.9295,25.811362],[65.831124,25.735876],[65.755638,25.6375],[65.708185,25.522939]],[[63.075,50.8],[63.089482,50.690002],[63.131939,50.5875],[63.19948,50.49948],[63.2875,50.431939],[63.390002,50.389482],[63.5,50.375],[63.609998,50.389482],[63.7125,50.431939],[63.80052,50.49948],[63.868061,50.5875],[63.910518,50.690002],[63.925,50.8],[63.910518,50.909998],[63.868061,51.0125],[63.80052,51.10052],[63.7125,51.168061],[63.609998,51.210518],[63.5,51.225],[63.390002,51.210518],[63.2875,51.168061],[63.19948,51.10052],[63.131939,51.0125],[63.089482,50.909998]],[[60.535,50.8],[60.549482,50.690002],[60.591939,50.5875],[60.65948,50.49948],[60.7475,50.431939],[60.850002,50.389482],[60.96,50.375],[61.069998,50.389482],[61.1725,50.431939],[61.26052,50.49948],[61.328061,50.5875],[61.370518,50.690002],[61.385,50.8],[61.370518,50.909998],[61.328061,51.0125],[61.26052,51.10052],[61.1725,51.168061],[61.069998,51.210518],[60.96,51.225],[60.850002,51.210518],[60.7475,51.168061],[60.65948,51.10052],[60.591939,51.0125],[60.549482,50.909998]],[[57.995,50.8],[58.009482,50.690002],[58.051939,50.5875],[58.11948,50.49948],[58.2075,50.431939],[58.310002,50.389482],[58.42,50.375],[58.529998,50.389482],[58.6325,50.431939],[58.72052,50.49948],[58.788061,50.5875],[58.830518,50.690002],[58.845,50.8],[58.830518,50.909998],[58.788061,51.0125],[58.72052,51.10052],[58.6325,51.168061],[58.529998,51.210518],[58.42,51.225],[58.310002,51.210518],[58.2075,51.168061],[58.11948,51.10052],[58.051939,51.0125],[58.009482,50.909998]],[[55.455,50.8],[55.469482,50.690002],[55.511939,50.5875],[55.57948,50.49948],[55.6675,50.431939],[55.770002,50.389482],[55.88,50.375],[55.989998,50.389482],[56.0925,50.431939],[56.18052,50.49948],[56.248061,50.5875],[56.290518,50.690002],[56.305,50.8],[56.290518,50.909998],[56.248061,51.0125],[56.18052,51.10052],[56.0925,51.168061],[55.989998,51.210518],[55.88,51.225],[55.770002,51.210518],[55.6675,51.168061],[55.57948,51.10052],[55.511939,51.0125],[55.469482,50.909998]],[[52.915,50.8],[52.929482,50.690002],[52.971939,50.5875],[53.03948,50.49948],[53.1275,50.431939],[53.230002,50.389482],[53.34,50.375],[53.449998,50.389482],[53.5525,50.431939],[53.64052,50.49948],[53.708061,50.5875],[53.750518,50.690002],[53.765,50.8],[53.750518,50.909998],[53.708061,51.0125],[53.64052,51.10052],[53.5525,51.168061],[53.449998,51.210518],[53.34,51.225],[53.230002,51.210518],[53.1275,51.168061],[53.03948,51.10052],[52.971939,51.0125],[52.929482,50.909998]],[[50.375,50.8],[50.389482,50.690002],[50.431939,50.5875],[50.49948,50.49948],[50.5875,50.431939],[50.690002,50.389482],[50.8,50.375],[50.909998,50.389482],[51.0125,50.431939],[51.10052,50.49948],[51.168061,50.5875],[51.210518,50.690002],[51.225,50.8],[51.210518,50.909998],[51.168061,51.0125],[51.10052,51.10052],[51.0125,51.168061],[50.909998,51.210518],[50.8,51.225],[50.690002,51.210518],[50.5875,51.168061],[50.49948,51.10052],[50.431939,51.0125],[50.389482,50.909998]],[[47.835,50.8],[47.849482,50.690002],[47.891939,50.5875],[47.95948,50.49948],[48.0475,50.431939],[48.150002,50.389482],[48.26,50.375],[48.369998,50.389482],[48.4725,50.431939],[48.56052,50.49948],[48.628061,50.5875],[48.670518,50.690002],[48.685,50.8],[48.670518,50.909998],[48.628061,51.0125],[48.56052,51.10052],[48.4725,51.168061],[48.369998,51.210518],[48.26,51.225],[48.150002,51.210518],[48.0475,51.168061],[47.95948,51.10052],[47.891939,51.0125],[47.849482,50.909998]],[[45.295,50.8],[45.309482,50.690002],[45.351939,50.5875],[45.41948,50.49948],[45.5075,50.431939],[45.610002,50.389482],[45.72,50.375],[45.829998,50.389482],[45.9325,50.431939],[46.02052,50.49948],[46.088061,50.5875],[46.130518,50.690002],[46.145,50.8],[46.130518,50.909998],[46.088061,51.0125],[46.02052,51.10052],[45.9325,51.168061],[45.829998,51.210518],[45.72,51.225],[45.610002,51.210518],[45.5075,51.168061],[45.41948,51.10052],[45.351939,51.0125],[45.309482,50.909998]],[[41.231,50.8],[41.245482,50.690002],[41.287939,50.5875],[41.35548,50.49948],[41.4435,50.431939],[41.546002,50.389482],[41.656,50.375],[41.765998,50.389482],[41.8685,50.431939],[41.95652,50.49948],[42.024061,50.5875],[42.066518,50.690002],[42.081,50.8],[42.066518,50.909998],[42.024061,51.0125],[41.95652,51.10052],[41.8685,51.168061],[41.765998,51.210518],[41.656,51.225],[41.546002,51.210518],[41.4435,51.168061],[41.35548,51.10052],[41.287939,51.0125],[41.245482,50.909998]],[[38.691,50.8],[38.705482,50.690002],[38.747939,50.5875],[38.81548,50.49948],[38.9035,50.431939],[39.006002,50.389482],[39.116,50.375],[39.225998,50.389482],[39.3285,50.431939],[39.41652,50.49948],[39.484061,50.5875],[39.526518,50.690002],[39.541,50.8],[39.526518,50.909998],[39.484061,51.0125],[39.41652,51.10052],[39.3285,51.168061],[39.225998,51.210518],[39.116,51.225],[39.006002,51.210518],[38.9035,51.168061],[38.81548,51.10052],[38.747939,51.0125],[38.705482,50.909998]],[[36.151,50.8],[36.165482,50.690002],[36.207939,50.5875],[36.27548,50.49948],[36.3635,50.431939],[36.466002,50.389482],[36.576,50.375],[36.685998,50.389482],[36.7885,50.431939],[36.87652,50.49948],[36.944061,50.5875],[36.986518,50.690002],[37.001,50.8],[36.986518,50.909998],[36.944061,51.0125],[36.87652,51.10052],[36.7885,51.168061],[36.685998,51.210518],[36.576,51.225],[36.466002,51.210518],[36.3635,51.168061],[36.27548,51.10052],[36.207939,51.0125],[36.165482,50.909998]],[[33.611,50.8],[33.625482,50.690002],[33.667939,50.5875],[33.73548,50.49948],[33.8235,50.431939],[33.926002,50.389482],[34.036,50.375],[34.145998,50.389482],[34.2485,50.431939],[34.33652,50.49948],[34.404061,50.5875],[34.446518,50.690002],[34.461,50.8],[34.446518,50.909998],[34.404061,51.0125],[34.33652,51.10052],[34.2485,51.168061],[34.145998,51.210518],[34.036,51.225],[33.926002,51.210518],[33.8235,51.168061],[33.73548,51.10052],[33.667939,51.0125],[33.625482,50.909998]],[[31.071,50.8],[31.085482,50.690002],[31.127939,50.5875],[31.19548,50.49948],[31.2835,50.431939],[31.386002,50.389482],[31.496,50.375],[31.605998,50.389482],[31.7085,50.431939],[31.79652,50.49948],[31.864061,50.5875],[31.906518,50.690002],[31.921,50.8],[31.906518,50.909998],[31.864061,51.0125],[31.79652,51.10052],[31.7085,51.168061],[31.605998,51.210518],[31.496,51.225],[31.386002,51.210518],[31.2835,51.168061],[31.19548,51.10052],[31.127939,51.0125],[31.085482,50.909998]],[[28.531,50.8],[28.545482,50.690002],[28.587939,50.5875],[28.65548,50.49948],[28.7435,50.431939],[28.846002,50.389482],[28.956,50.375],[29.065998,50.389482],[29.1685,50.431939],[29.25652,50.49948],[29.324061,50.5875],[29.366518,50.690002],[29.381,50.8],[29.366518,50.909998],[29.324061,51.0125],[29.25652,51.10052],[29.1685,51.168061],[29.065998,51.210518],[28.956,51.225],[28.846002,51.210518],[28.7435,51.168061],[28.65548,51.10052],[28.587939,51.0125],[28.545482,50.909998]],[[25.991,50.8],[26.005482,50.690002],[26.047939,50.5875],[26.11548,50.49948],[26.2035,50.431939],[26.306002,50.389482],[26.416,50.375],[26.525998,50.389482],[26.6285,50.431939],[26.71652,50.49948],[26.784061,50.5875],[26.826518,50.690002],[26.841,50.8],[26.826518,50.909998],[26.784061,51.0125],[26.71652,51.10052],[26.6285,51.168061],[26.525998,51.210518],[26.416,51.225],[26.306002,51.210518],[26.2035,51.168061],[26.11548,51.10052],[26.047939,51.0125],[26.005482,50.909998]],[[23.451,50.8],[23.465482,50.690002],[23.507939,50.5875],[23.57548,50.49948],[23.6635,50.431939],[23.766002,50.389482],[23.876,50.375],[23.985998,50.389482],[24.0885,50.431939],[24.17652,50.49948],[24.244061,50.5875],[24.286518,50.690002],[24.301,50.8],[24.286518,50.909998],[24.244061,51.0125],[24.17652,51.10052],[24.0885,51.168061],[23.985998,51.210518],[23.876,51.225],[23.766002,51.210518],[23.6635,51.168061],[23.57548,51.10052],[23.507939,51.0125],[23.465482,50.909998]],[[20.911,50.8],[20.925482,50.690002],[20.967939,50.5875],[21.03548,50.49948],[21.1235,50.431939],[21.226002,50.389482],[21.336,50.375],[21.445998,50.389482],[21.5485,50.431939],[21.63652,50.49948],[21.704061,50.5875],[21.746518,50.690002],[21.761,50.8],[21.746518,50.909998],[21.704061,51.0125],[21.63652,51.10052],[21.5485,51.168061],[21.445998,51.210518],[21.336,51.225],[21.226002,51.210518],[21.1235,51.168061],[21.03548,51.10052],[20.967939,51.0125],[20.925482,50.909998]],[[18.371,50.8],[18.385482,50.690002],[18.427939,50.5875],[18.49548,50.49948],[18.5835,50.431939],[18.686002,50.389482],[18.796,50.375],[18.905998,50.389482],[19.0085,50.431939],[19.09652,50.49948],[19.164061,50.5875],[19.206518,50.690002],[19.221,50.8],[19.206518,50.909998],[19.164061,51.0125],[19.09652,51.10052],[19.0085,51.168061],[18.905998,51.210518],[18.796,51.225],[18.686002,51.210518],[18.5835,51.168061],[18.49548,51.10052],[18.427939,51.0125],[18.385482,50.909998]],[[50.375,2.54],[50.389482,2.430002],[50.431939,2.3275],[50.49948,2.23948],[50.5875,2.171939],[50.690002,2.129482],[50.8,2.115],[50.909998,2.129482],[51.0125,2.171939],[51.10052,2.23948],[51.168061,2.3275],[51.210518,2.430002],[51.225,2.54],[51.210518,2.649998],[51.168061,2.7525],[51.10052,2.84052],[51.0125,2.908061],[50.909998,2.950518],[50.8,2.965],[50.690002,2.950518],[50.5875,2.908061],[50.49948,2.84052],[50.431939,2.7525],[50.389482,2.649998]],[[52.915,2.54],[52.929482,2.430002],[52.971939,2.3275],[53.03948,2.23948],[53.1275,2.171939],[53.230002,2.129482],[53.34,2.115],[53.449998,2.129482],[53.5525,2.171939],[53.64052,2.23948],[53.708061,2.3275],[53.750518,2.430002],[53.765,2.54],[53.750518,2.649998],[53.708061,2.7525],[53.64052,2.84052],[53.5525,2.908061],[53.449998,2.950518],[53.34,2.965],[53.230002,2.950518],[53.1275,2.908061],[53.03948,2.84052],[52.971939,2.7525],[52.929482,2.649998]],[[55.455,2.54],[55.469482,2.430002],[55.511939,2.3275],[55.57948,2.23948],[55.6675,2.171939],[55.770002,2.129482],[55.88,2.115],[55.989998,2.129482],[56.0925,2.171939],[56.18052,2.23948],[56.248061,2.3275],[56.290518,2.430002],[56.305,2.54],[56.290518,2.649998],[56.248061,2.7525],[56.18052,2.84052],[56.0925,2.908061],[55.989998,2.950518],[55.88,2.965],[55.770002,2.950518],[55.6675,2.908061],[55.57948,2.84052],[55.511939,2.7525],[55.469482,2.649998]],[[57.995,2.54],[58.009482,2.430002],[58.051939,2.3275],[58.11948,2.23948],[58.2075,2.171939],[58.310002,2.129482],[58.42,2.115],[58.529998,2.129482],[58.6325,2.171939],[58.72052,2.23948],[58.788061,2.3275],[58.830518,2.430002],[58.845,2.54],[58.830518,2.649998],[58.788061,2.7525],[58.72052,2.84052],[58.6325,2.908061],[58.529998,2.950518],[58.42,2.965],[58.310002,2.950518],[58.2075,2.908061],[58.11948,2.84052],[58.051939,2.7525],[58.009482,2.649998]],[[60.535,2.54],[60.549482,2.430002],[60.591939,2.3275],[60.65948,2.23948],[60.7475,2.171939],[60.850002,2.129482],[60.96,2.115],[61.069998,2.129482],[61.1725,2.171939],[61.26052,2.23948],[61.328061,2.3275],[61.370518,2.430002],[61.385,2.54],[61.370518,2.649998],[61.328061,2.7525],[61.26052,2.84052],[61.1725,2.908061],[61.069998,2.950518],[60.96,2.965],[60.850002,2.950518],[60.7475,2.908061],[60.65948,2.84052],[60.591939,2.7525],[60.549482,2.649998]],[[63.075,2.54],[63.089482,2.430002],[63.131939,2.3275],[63.19948,2.23948],[63.2875,2.171939],[63.390002,2.129482],[63.5,2.115],[63.609998,2.129482],[63.7125,2.171939],[63.80052,2.23948],[63.868061,2.3275],[63.910518,2.430002],[63.925,2.54],[63.910518,2.649998],[63.868061,2.7525],[63.80052,2.84052],[63.7125,2.908061],[63.609998,2.950518],[63.5,2.965],[63.390002,2.950518],[63.2875,2.908061],[63.19948,2.84052],[63.131939,2.7525],[63.089482,2.649998]],[[7.2748,3.302],[7.296948,3.133768],[7.361883,2.977],[7.465181,2.842381],[7.5998,2.739083],[7.756568,2.674148],[7.9248,2.652],[9.4488,2.652],[9.617032,2.674148],[9.7738,2.739083],[9.908419,2.842381],[10.011717,2.977],[10.076652,3.133768],[10.0988,3.302],[10.076652,3.470232],[10.011717,3.627],[9.908419,3.761619],[9.7738,3.864917],[9.617032,3.929852],[9.4488,3.952],[7.9248,3.952],[7.756568,3.929852],[7.5998,3.864917],[7.465181,3.761619],[7.361883,3.627],[7.296948,3.470232]],[[11.034,7.5438],[11.056148,7.375568],[11.121083,7.2188],[11.224381,7.084181],[11.359,6.980883],[11.515768,6.915948],[11.684,6.8938],[11.852232,6.915948],[12.009,6.980883],[12.143619,7.084181],[12.246917,7.2188],[12.311852,7.375568],[12.334,7.5438],[12.334,9.0678],[12.311852,9.236032],[12.246917,9.3928],[12.143619,9.527419],[12.009,9.630717],[11.852232,9.695652],[11.684,9.7178],[11.515768,9.695652],[11.359,9.630717],[11.224381,9.527419],[11.121083,9.3928],[11.056148,9.236032],[11.034,9.0678]],[[5.0396,7.5438],[5.061748,7.375568],[5.126683,7.2188],[5.229981,7.084181],[5.3646,6.980883],[5.521368,6.915948],[5.6896,6.8938],[5.857832,6.915948],[6.0146,6.980883],[6.149219,7.084181],[6.252517,7.2188],[6.317452,7.375568],[6.3396,7.5438],[6.3396,9.0678],[6.317452,9.236032],[6.252517,9.3928],[6.149219,9.527419],[6.0146,9.630717],[5.857832,9.695652],[5.6896,9.7178],[5.521368,9.695652],[5.3646,9.630717],[5.229981,9.527419],[5.126683,9.3928],[5.061748,9.236032],[5.0396,9.0678]],[[8.045,36.85],[8.061185,36.727061],[8.108638,36.6125],[8.184124,36.514124],[8.2825,36.438638],[8.397061,36.391185],[8.52,36.375],[8.642939,36.391185],[8.7575,36.438638],[8.855876,36.514124],[8.931362,36.6125],[8.978815,36.727061],[8.995,36.85],[8.978815,36.972939],[8.931362,37.0875],[8.855876,37.185876],[8.7575,37.261362],[8.642939,37.308815],[8.52,37.325],[8.397061,37.308815],[8.2825,37.261362],[8.184124,37.185876],[8.108638,37.0875],[8.061185,36.972939]],[[8.045,39.35],[8.061185,39.227061],[8.108638,39.1125],[8.184124,39.014124],[8.2825,38.938638],[8.397061,38.891185],[8.52,38.875],[8.642939,38.891185],[8.7575,38.938638],[8.855876,39.014124],[8.931362,39.1125],[8.978815,39.227061],[8.995,39.35],[8.978815,39.472939],[8.931362,39.5875],[8.855876,39.685876],[8.7575,39.761362],[8.642939,39.808815],[8.52,39.825],[8.397061,39.808815],[8.2825,39.761362],[8.184124,39.685876],[8.108638,39.5875],[8.061185,39.472939]],[[6.045,39.35],[6.061185,39.227061],[6.108638,39.1125],[6.184124,39.014124],[6.2825,38.938638],[6.397061,38.891185],[6.52,38.875],[6.642939,38.891185],[6.7575,38.938638],[6.855876,39.014124],[6.931362,39.1125],[6.978815,39.227061],[6.995,39.35],[6.978815,39.472939],[6.931362,39.5875],[6.855876,39.685876],[6.7575,39.761362],[6.642939,39.808815],[6.52,39.825],[6.397061,39.808815],[6.2825,39.761362],[6.184124,39.685876],[6.108638,39.5875],[6.061185,39.472939]],[[6.045,36.85],[6.061185,36.727061],[6.108638,36.6125],[6.184124,36.514124],[6.2825,36.438638],[6.397061,36.391185],[6.52,36.375],[6.642939,36.391185],[6.7575,36.438638],[6.855876,36.514124],[6.931362,36.6125],[6.978815,36.727061],[6.995,36.85],[6.978815,36.972939],[6.931362,37.0875],[6.855876,37.185876],[6.7575,37.261362],[6.642939,37.308815],[6.52,37.325],[6.397061,37.308815],[6.2825,37.261362],[6.184124,37.185876],[6.108638,37.0875],[6.061185,36.972939]],[[2.71,44.1],[2.747482,43.815299],[2.857372,43.55],[3.032183,43.322183],[3.26,43.147372],[3.525299,43.037482],[3.81,43.0],[4.094701,43.037482],[4.36,43.147372],[4.587817,43.322183],[4.762628,43.55],[4.872518,43.815299],[4.91,44.1],[4.872518,44.384701],[4.762628,44.65],[4.587817,44.877817],[4.36,45.052628],[4.094701,45.162518],[3.81,45.2],[3.525299,45.162518],[3.26,45.052628],[3.032183,44.877817],[2.857372,44.65],[2.747482,44.384701]],[[2.71,32.1],[2.747482,31.815299],[2.857372,31.55],[3.032183,31.322183],[3.26,31.147372],[3.525299,31.037482],[3.81,31.0],[4.094701,31.037482],[4.36,31.147372],[4.587817,31.322183],[4.762628,31.55],[4.872518,31.815299],[4.91,32.1],[4.872518,32.384701],[4.762628,32.65],[4.587817,32.877817],[4.36,33.052628],[4.094701,33.162518],[3.81,33.2],[3.525299,33.162518],[3.26,33.052628],[3.032183,32.877817],[2.857372,32.65],[2.747482,32.384701]],[[20.353,47.498],[20.369185,47.375061],[20.416638,47.2605],[20.492124,47.162124],[20.5905,47.086638],[20.705061,47.039185],[20.828,47.023],[20.950939,47.039185],[21.0655,47.086638],[21.163876,47.162124],[21.239362,47.2605],[21.286815,47.375061],[21.303,47.498],[21.286815,47.620939],[21.239362,47.7355],[21.163876,47.833876],[21.0655,47.909362],[20.950939,47.956815],[20.828,47.973],[20.705061,47.956815],[20.5905,47.909362],[20.492124,47.833876],[20.416638,47.7355],[20.369185,47.620939]],[[20.353,44.958],[20.369185,44.835061],[20.416638,44.7205],[20.492124,44.622124],[20.5905,44.546638],[20.705061,44.499185],[20.828,44.483],[20.950939,44.499185],[21.0655,44.546638],[21.163876,44.622124],[21.239362,44.7205],[21.286815,44.835061],[21.303,44.958],[21.286815,45.080939],[21.239362,45.1955],[21.163876,45.293876],[21.0655,45.369362],[20.950939,45.416815],[20.828,45.433],[20.705061,45.416815],[20.5905,45.369362],[20.492124,45.293876],[20.416638,45.1955],[20.369185,45.080939]],[[17.813,47.498],[17.829185,47.375061],[17.876638,47.2605],[17.952124,47.162124],[18.0505,47.086638],[18.165061,47.039185],[18.288,47.023],[18.410939,47.039185],[18.5255,47.086638],[18.623876,47.162124],[18.699362,47.2605],[18.746815,47.375061],[18.763,47.498],[18.746815,47.620939],[18.699362,47.7355],[18.623876,47.833876],[18.5255,47.909362],[18.410939,47.956815],[18.288,47.973],[18.165061,47.956815],[18.0505,47.909362],[17.952124,47.833876],[17.876638,47.7355],[17.829185,47.620939]],[[17.813,44.958],[17.829185,44.835061],[17.876638,44.7205],[17.952124,44.622124],[18.0505,44.546638],[18.165061,44.499185],[18.288,44.483],[18.410939,44.499185],[18.5255,44.546638],[18.623876,44.622124],[18.699362,44.7205],[18.746815,44.835061],[18.763,44.958],[18.746815,45.080939],[18.699362,45.1955],[18.623876,45.293876],[18.5255,45.369362],[18.410939,45.416815],[18.288,45.433],[18.165061,45.416815],[18.0505,45.369362],[17.952124,45.293876],[17.876638,45.1955],[17.829185,45.080939]],[[15.273,47.498],[15.289185,47.375061],[15.336638,47.2605],[15.412124,47.162124],[15.5105,47.086638],[15.625061,47.039185],[15.748,47.023],[15.870939,47.039185],[15.9855,47.086638],[16.083876,47.162124],[16.159362,47.2605],[16.206815,47.375061],[16.223,47.498],[16.206815,47.620939],[16.159362,47.7355],[16.083876,47.833876],[15.9855,47.909362],[15.870939,47.956815],[15.748,47.973],[15.625061,47.956815],[15.5105,47.909362],[15.412124,47.833876],[15.336638,47.7355],[15.289185,47.620939]],[[15.273,44.958],[15.289185,44.835061],[15.336638,44.7205],[15.412124,44.622124],[15.5105,44.546638],[15.625061,44.499185],[15.748,44.483],[15.870939,44.499185],[15.9855,44.546638],[16.083876,44.622124],[16.159362,44.7205],[16.206815,44.835061],[16.223,44.958],[16.206815,45.080939],[16.159362,45.1955],[16.083876,45.293876],[15.9855,45.369362],[15.870939,45.416815],[15.748,45.433],[15.625061,45.416815],[15.5105,45.369362],[15.412124,45.293876],[15.336638,45.1955],[15.289185,45.080939]],[[27.515,2.54],[27.529482,2.430002],[27.571939,2.3275],[27.63948,2.23948],[27.7275,2.171939],[27.830002,2.129482],[27.94,2.115],[28.049998,2.129482],[28.1525,2.171939],[28.24052,2.23948],[28.308061,2.3275],[28.350518,2.430002],[28.365,2.54],[28.350518,2.649998],[28.308061,2.7525],[28.24052,2.84052],[28.1525,2.908061],[28.049998,2.950518],[27.94,2.965],[27.830002,2.950518],[27.7275,2.908061],[27.63948,2.84052],[27.571939,2.7525],[27.529482,2.649998]],[[30.055,2.54],[30.069482,2.430002],[30.111939,2.3275],[30.17948,2.23948],[30.2675,2.171939],[30.370002,2.129482],[30.48,2.115],[30.589998,2.129482],[30.6925,2.171939],[30.78052,2.23948],[30.848061,2.3275],[30.890518,2.430002],[30.905,2.54],[30.890518,2.649998],[30.848061,2.7525],[30.78052,2.84052],[30.6925,2.908061],[30.589998,2.950518],[30.48,2.965],[30.370002,2.950518],[30.2675,2.908061],[30.17948,2.84052],[30.111939,2.7525],[30.069482,2.649998]],[[32.595,2.54],[32.609482,2.430002],[32.651939,2.3275],[32.71948,2.23948],[32.8075,2.171939],[32.910002,2.129482],[33.02,2.115],[33.129998,2.129482],[33.2325,2.171939],[33.32052,2.23948],[33.388061,2.3275],[33.430518,2.430002],[33.445,2.54],[33.430518,2.649998],[33.388061,2.7525],[33.32052,2.84052],[33.2325,2.908061],[33.129998,2.950518],[33.02,2.965],[32.910002,2.950518],[32.8075,2.908061],[32.71948,2.84052],[32.651939,2.7525],[32.609482,2.649998]],[[35.135,2.54],[35.149482,2.430002],[35.191939,2.3275],[35.25948,2.23948],[35.3475,2.171939],[35.450002,2.129482],[35.56,2.115],[35.669998,2.129482],[35.7725,2.171939],[35.86052,2.23948],[35.928061,2.3275],[35.970518,2.430002],[35.985,2.54],[35.970518,2.649998],[35.928061,2.7525],[35.86052,2.84052],[35.7725,2.908061],[35.669998,2.950518],[35.56,2.965],[35.450002,2.950518],[35.3475,2.908061],[35.25948,2.84052],[35.191939,2.7525],[35.149482,2.649998]],[[37.675,2.54],[37.689482,2.430002],[37.731939,2.3275],[37.79948,2.23948],[37.8875,2.171939],[37.990002,2.129482],[38.1,2.115],[38.209998,2.129482],[38.3125,2.171939],[38.40052,2.23948],[38.468061,2.3275],[38.510518,2.430002],[38.525,2.54],[38.510518,2.649998],[38.468061,2.7525],[38.40052,2.84052],[38.3125,2.908061],[38.209998,2.950518],[38.1,2.965],[37.990002,2.950518],[37.8875,2.908061],[37.79948,2.84052],[37.731939,2.7525],[37.689482,2.649998]],[[40.215,2.54],[40.229482,2.430002],[40.271939,2.3275],[40.33948,2.23948],[40.4275,2.171939],[40.530002,2.129482],[40.64,2.115],[40.749998,2.129482],[40.8525,2.171939],[40.94052,2.23948],[41.008061,2.3275],[41.050518,2.430002],[41.065,2.54],[41.050518,2.649998],[41.008061,2.7525],[40.94052,2.84052],[40.8525,2.908061],[40.749998,2.950518],[40.64,2.965],[40.530002,2.950518],[40.4275,2.908061],[40.33948,2.84052],[40.271939,2.7525],[40.229482,2.649998]],[[42.755,2.54],[42.769482,2.430002],[42.811939,2.3275],[42.87948,2.23948],[42.9675,2.171939],[43.070002,2.129482],[43.18,2.115],[43.289998,2.129482],[43.3925,2.171939],[43.48052,2.23948],[43.548061,2.3275],[43.590518,2.430002],[43.605,2.54],[43.590518,2.649998],[43.548061,2.7525],[43.48052,2.84052],[43.3925,2.908061],[43.289998,2.950518],[43.18,2.965],[43.070002,2.950518],[42.9675,2.908061],[42.87948,2.84052],[42.811939,2.7525],[42.769482,2.649998]],[[45.295,2.54],[45.309482,2.430002],[45.351939,2.3275],[45.41948,2.23948],[45.5075,2.171939],[45.610002,2.129482],[45.72,2.115],[45.829998,2.129482],[45.9325,2.171939],[46.02052,2.23948],[46.088061,2.3275],[46.130518,2.430002],[46.145,2.54],[46.130518,2.649998],[46.088061,2.7525],[46.02052,2.84052],[45.9325,2.908061],[45.829998,2.950518],[45.72,2.965],[45.610002,2.950518],[45.5075,2.908061],[45.41948,2.84052],[45.351939,2.7525],[45.309482,2.649998]],[[21.038,26.162],[21.052482,26.052002],[21.094939,25.9495],[21.16248,25.86148],[21.2505,25.793939],[21.353002,25.751482],[21.463,25.737],[21.572998,25.751482],[21.6755,25.793939],[21.76352,25.86148],[21.831061,25.9495],[21.873518,26.052002],[21.888,26.162],[21.873518,26.271998],[21.831061,26.3745],[21.76352,26.46252],[21.6755,26.530061],[21.572998,26.572518],[21.463,26.587],[21.353002,26.572518],[21.2505,26.530061],[21.16248,26.46252],[21.094939,26.3745],[21.052482,26.271998]],[[15.958,26.162],[15.972482,26.052002],[16.014939,25.9495],[16.08248,25.86148],[16.1705,25.793939],[16.273002,25.751482],[16.383,25.737],[16.492998,25.751482],[16.5955,25.793939],[16.68352,25.86148],[16.751061,25.9495],[16.793518,26.052002],[16.808,26.162],[16.793518,26.271998],[16.751061,26.3745],[16.68352,26.46252],[16.5955,26.530061],[16.492998,26.572518],[16.383,26.587],[16.273002,26.572518],[16.1705,26.530061],[16.08248,26.46252],[16.014939,26.3745],[15.972482,26.271998]]];
  G.merge(board, G.extrude(G.piece(), outline, {
    depth: boardThickness,
    holes: drillProfiles,
    role: 'outline',
  }));
  const mountingHoles = [[66.04, 35.56], [66.04, 7.62], [15.24, 50.8], [13.97, 2.54]];
  for (const [x, y] of mountingHoles) G.circle(board, [x, y, boardThickness + .02], 1.7, [0, 0, 1], {segments: 24, role: 'detail'});
  parts.push(board);

  function boxPart(id, name, x, y, width, height, z, depth, lift, radius = .35) {
    const item = G.part(id, name, [0, 0, lift]);
    G.box(item, [x, y, z], [x + width, y + height, z + depth], {radius});
    return item;
  }

  function pinRow(item, centerX, centerY, count, pitch, housingDepth = 8.5) {
    const first = centerX - (count - 1) * pitch / 2;
    const x0 = first - 1.27, x1 = first + (count - 1) * pitch + 1.27;
    // Hollow socket banks: two rails and one divider per contact (breakboard proportions).
    const topZ = 2.1 + housingDepth;
    G.box(item, [x0, centerY - 1.27, 2.1], [x1, centerY - .72, topZ], {radius: .12});
    G.box(item, [x0, centerY + .72, 2.1], [x1, centerY + 1.27, topZ], {radius: .12});
    G.box(item, [x0, centerY - .72, 2.1], [x1, centerY + .72, 2.8], {radius: .12});
    for (let i = 0; i <= count; i++) {
      const divider = x0 + i * pitch;
      const left = Math.max(x0, divider - .22), right = Math.min(x1, divider + .22);
      G.box(item, [left, centerY - .72, 2.8], [right, centerY + .72, topZ], {radius: .08});
    }
    for (let i = 0; i < count; i++) {
      const x = first + i * pitch;
      G.box(item, [x - .24, centerY - .24, -.7], [x + .24, centerY + .24, 2.3], {radius: .1, role: 'detail'});
      G.line(item, [x, centerY, -.7], [x, centerY, .2], 'detail');
      G.circle(board, [x, centerY, boardThickness + .03], .82, [0, 0, 1], {segments: 12, role: 'detail'});
    }
  }

  const digital = G.part('digital-headers', 'Digital pin headers', [0, 0, 18]);
  pinRow(digital, 30.226, 50.8, 10, 2.54);
  pinRow(digital, 54.61, 50.8, 8, 2.54);
  parts.push(digital);

  const powerHeader = G.part('power-header', 'Power header', [0, 0, 10]);
  pinRow(powerHeader, 36.83, 2.54, 8, 2.54);
  parts.push(powerHeader);

  const analogHeader = G.part('analog-header', 'Analog header', [0, 0, 10]);
  pinRow(analogHeader, 57.15, 2.54, 6, 2.54);
  parts.push(analogHeader);

  const usb = G.part('usb-b', 'USB-B port', [-18, 0, 14]);
  // Folded metal shell, open at the -X face, with an insulated tongue.
  G.box(usb, [-5.9,32.2,2.1], [9.1,44,2.5], {radius:.12});
  G.box(usb, [-5.9,32.2,10.3], [9.1,44,10.7], {radius:.12});
  G.box(usb, [-5.9,32.2,2.5], [9.1,32.6,10.3], {radius:.12});
  G.box(usb, [-5.9,43.6,2.5], [9.1,44,10.3], {radius:.12});
  G.box(usb, [8.7,32.6,2.5], [9.1,43.6,10.3], {radius:.12});
  G.box(usb, [-3.8,35.1,4.9], [8.7,41.1,7.2], {radius:.3});
  for (const y of [36.2,39.9]) {
    G.box(usb, [-4.0,y,7.21], [1.5,y+.55,7.38], {radius:.08,role:'detail'});
    G.box(usb, [-4.0,y,4.72], [1.5,y+.55,4.89], {radius:.08,role:'detail'});
  }
  const usbPins = G.part('usb-pins', 'USB-B contacts & tabs', [-18, 0, 6]);
  function terminal(item, x, y, width, depth, top, bottom) {
    const ring = (z, scale = 1) => [[x-width*scale/2,y-depth*scale/2,z],[x+width*scale/2,y-depth*scale/2,z],[x+width*scale/2,y+depth*scale/2,z],[x-width*scale/2,y+depth*scale/2,z]];
    G.loft(item, [ring(bottom,.65),ring(bottom+.3),ring(top)], {lines:'ends',role:'edge'});
  }
  // Four signal/power leads at the PN61729 footprint drill centers.
  for (const [x,y] of [[8.52,36.85],[8.52,39.35],[6.52,39.35],[6.52,36.85]]) {
    terminal(usbPins,x,y,.5,.5,4.95,-2.1);
  }
  // Two folded shield-retention tabs, centered in the 2.2 mm mounting holes.
  for (const y of [32.1,44.1]) {
    terminal(usbPins,3.81,y,.45,1.6,2.45,-2.3);
    G.box(usbPins,[2.9,y-.85,2.35],[4.72,y+.85,2.65],{radius:.08,role:'detail'});
  }
  parts.push(usb, usbPins);

  const jack = G.part('power-jack', 'DC power jack', [-18, 0, 15]);
  G.box(jack, [4.4,2.0,2.0], [10.4,15.5,9.5], {radius:1.2});
  // Annular front barrel leaves the bore open around the 2.1 mm center contact.
  G.lathe(jack, [[0,4.1],[3.1,4.1],[3.1,2.8],[0,2.8]], {axis:'x',at:[1.3,8.7,5.8],segments:48,creaseAngle:25});
  G.lathe(jack, [[0,0],[0,1.05],[4.2,1.05],[4.2,0]], {axis:'x',at:[1.4,8.7,5.8],segments:32,creaseAngle:25});
  const jackPins = G.part('power-jack-pins', 'DC jack terminals', [-18, 0, 7]);
  // Three blade terminals in the three routed DC-21MM slots, not nine pins.
  terminal(jackPins,8.6868,3.302,2.2,.45,2.25,-2.5);
  terminal(jackPins,5.6896,8.3058,.45,2.2,2.25,-2.5);
  terminal(jackPins,11.684,8.3058,.45,2.2,2.25,-2.5);
  // The outer switched terminal bends outward from the rear housing edge.
  G.box(jackPins,[10.15,7.2058,2.1],[11.909,9.4058,2.45],{radius:.08,role:'detail'});
  parts.push(jack, jackPins);

  // 28-pin DIP Socket seated on PCB under ATmega328P-PU
  const dipSocket = G.part('dip-socket', '28-pin DIP socket', [0, 0, 17]);
  {
    const outer = G.roundedRectangle(36.6, 10.16, 0.25, {center: [46.355, 16.383], tolerance: 0.04});
    const inner = G.roundedRectangle(32.0, 4.6, 0.15, {center: [46.355, 16.383], tolerance: 0.04});
    const sock = G.extrude(G.piece(), outer, {depth: 2.6, holes: [inner]});
    G.transform(sock, {origin: [0, 0, 1.8]});
    G.merge(dipSocket, sock);
    for (let i = 0; i < 14; i++) {
      const x = 29.845 + i * 2.54;
      for (const y of [12.573, 20.193]) {
        G.box(dipSocket, [x - .28, y - .15, -.7], [x + .28, y + .15, 2.0], {radius: .05, role: 'detail'});
      }
    }
    parts.push(dipSocket);
  }

  const cpu = G.part('atmega328p', 'ATmega328P-PU', [0, 0, 31]);
  G.box(cpu, [28.2, 12.75, 4.5], [64.51, 20.01, 7.6], {radius: 1.0});
  G.circle(cpu, [30.1, 17.9, 7.62], .7, [0, 0, 1], {segments: 16, role: 'detail'});
  for (let i = 0; i < 14; i++) {
    const x = 29.845 + i * 2.54;
    for (const y of [12.573, 20.193]) {
      const shoulderY = y === 12.573 ? y + .18 : y - .18;
      G.box(cpu, [x - .36, y - .12, 2.5], [x + .36, y + .12, 4.7], {radius: .06, role: 'detail'});
      G.box(cpu, [x - .38, Math.min(y, shoulderY), 4.5], [x + .38, Math.max(y, shoulderY), 4.9], {radius: .06, role: 'detail'});
    }
  }
  parts.push(cpu);

  const usbMcu = G.part('atmega16u2', 'ATmega16U2 USB MCU', [0, 0, 20]);
  G.box(usbMcu, [17.439, 32.171, 2.0], [22.439, 37.171, 3.45], {radius: .35});
  G.circle(usbMcu, [18.3, 36.3, 3.47], .25, [0, 0, 1], {segments: 12, role: 'detail'});
  for (let i = 0; i < 8; i++) {
    const offset = -1.75 + i * .5;
    for (const edge of [32.171, 37.171]) {
      const dy = edge < 35 ? -.32 : .32;
      G.box(usbMcu, [19.939 + offset - .11, edge + dy - .22, 1.85], [19.939 + offset + .11, edge + dy + .22, 2.15], {radius: .02, role: 'detail'});
    }
    for (const edge of [17.439, 22.439]) {
      const dx = edge < 20 ? -.32 : .32;
      G.box(usbMcu, [edge + dx - .22, 34.671 + offset - .11, 1.85], [edge + dx + .22, 34.671 + offset + .11, 2.15], {radius: .02, role: 'detail'});
    }
  }
  parts.push(usbMcu);

  const reset = boxPart('reset-button', 'Reset button', 3.25, 47.2, 5.95, 4.4, 2.0, 2.0, 20, .55);
  G.lathe(reset, [[0, 0], [0, 1.35], [.75, 1.35], [.75, 0]], {axis: 'z', at: [6.22, 49.4, 4.0], segments: 24, creaseAngle: 25});
  for (const sx of [3.1, 9.35]) for (const sy of [47.9, 50.9]) {
    G.box(reset, [sx - .3, sy - .4, 1.8], [sx + .3, sy + .4, 2.3], {radius: .04, role: 'detail'});
  }
  parts.push(reset);

  const icsp = G.part('icsp-headers', 'ICSP headers (×2)', [0, 0, 18]);
  const icspPins = G.part('icsp-pins', 'ICSP metal pins', [0, 0, 10]);
  function icspPin(x, y) {
    // 0.64 mm square post, continuous through the housing, with a tapered insertion tip.
    const ring = (z, half) => [[x-half,y-half,z],[x+half,y-half,z],[x+half,y+half,z],[x-half,y+half,z]];
    G.loft(icspPins, [ring(-.7,.32), ring(9.2,.32), ring(9.7,.16)], {lines:'ends',role:'edge'});
  }

  G.box(icsp, [14.478, 43.688, 2.1], [22.098, 48.768, 5.0], {radius: .35});
  for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
    const x = 15.748 + col * 2.54, y = 44.958 + row * 2.54;
    icspPin(x, y);
    G.circle(board, [x, y, boardThickness + .04], .75, [0, 0, 1], {segments: 12, role: 'detail'});
  }
  G.box(icsp, [62.357, 24.13, 2.1], [67.437, 31.75, 5.0], {radius: .35});
  for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) {
    const x = 63.627 + col * 2.54, y = 25.4 + row * 2.54;
    icspPin(x, y);
    G.circle(board, [x, y, boardThickness + .04], .75, [0, 0, 1], {segments: 12, role: 'detail'});
  }
  parts.push(icsp, icspPins);

  const clocks = G.part('clocks', '16 MHz crystals', [0, 0, 14]);
  {
    // HC49S 16 MHz oval crystal (stadium profile) + ceramic resonator
    const xtal = G.extrude(G.piece(), G.roundedRectangle(6.86, 4.58, 2.25, {center: [18.923, 26.162], tolerance: 0.04}), {depth: 1.7});
    G.transform(xtal, {origin: [0, 0, 2.0]});
    G.merge(clocks, xtal);
    G.box(clocks, [39.675, 24.092, 2.0], [42.875, 25.692, 3.0], {radius: .35});
    parts.push(clocks);
  }

  const capacitors = G.part('capacitors', 'Electrolytic caps (47 uF)', [0, 0, 11]);
  for (const [x, y] of [[25.527, 9.144], [18.415, 9.144]]) {
    G.lathe(capacitors, [[0, 0], [0, 3.25], [6.4, 3.25], [6.4, 0]], {axis: 'z', at: [x, y, 1.8], creaseAngle: 25});
    G.circle(capacitors, [x, y, 8.2], 3.25, [0, 0, 1], {segments: 20, role: 'detail'});
  }
  parts.push(capacitors);

  const surfaceParts = G.part('smd-components', 'Regulator, polyfuse & SMDs', [0, 0, 9]);
  const smd = (x, y, w = 1.6, h = .8, z = 2.0, depth = .7) => {
    G.box(surfaceParts, [x - w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z + depth], {radius: .12, role: 'detail'});
  };
  for (const [x, y] of [[18.415,15.367],[12.065,29.845],[25.527,15.367],[27.94,44.45],[27.94,29.845],[45.72,22.86],[27.94,31.496],[12.7,41.91],[16.002,29.591],[44.323,10.541],[22.225,29.591],[41.275,22.733],[19.05,29.591],[6.35,24.0],[8.128,26.543],[12.827,36.83],[58.42,33.782],[58.42,36.576],[27.94,34.29],[27.94,36.576],[21.59,2.794],[59.436,27.94],[13.081,46.228],[7.62,45.085],[39.116,8.128]]) smd(x, y);
  // NCP1117 SOT-223 regulator with tab & 3 leads at [7.747, 17.399]
  G.box(surfaceParts, [7.747 - 3.28, 17.399 - 1.78, 2.0], [7.747 + 3.28, 17.399 + 1.78, 3.45], {radius: .2, role: 'detail'});
  G.box(surfaceParts, [7.747 - 1.5, 17.399 + 1.7, 1.95], [7.747 + 1.5, 17.399 + 2.9, 2.3], {radius: .05, role: 'detail'});
  for (const lx of [-2.3, 0, 2.3]) G.box(surfaceParts, [7.747 + lx - .35, 17.399 - 2.8, 1.95], [7.747 + lx + .35, 17.399 - 1.7, 2.25], {radius: .04, role: 'detail'});
  for (const [x, y, w, h] of [[27.94,23.876,3.1,1.5],[27.94,39.37,3.1,1.5],[19.05,20.32,3.25,3.25],[21.971,15.24,2.84,1.62]]) {
    G.box(surfaceParts, [x - w / 2, y - h / 2, 2.0], [x + w / 2, y + h / 2, 3.2], {radius: .2, role: 'detail'});
  }
  parts.push(surfaceParts);

  const trails = [
    { a: [3.81, 38.1, 1.6], b: [3.81, 38.1, 1.6], from: 'usb-b', to: 'pcb' },
    { a: [8.69, 8.31, 1.6], b: [8.69, 8.31, 1.6], from: 'power-jack', to: 'pcb' },
    { a: [6.22, 49.4, 1.6], b: [6.22, 49.4, 1.6], from: 'reset-button', to: 'pcb' },
    { a: [19.94, 34.67, 1.6], b: [19.94, 34.67, 1.6], from: 'atmega16u2', to: 'pcb' },
    { a: [46.36, 16.38, 4.4], b: [46.36, 16.38, 1.6], from: 'atmega328p', to: 'pcb' },
    { a: [25.53, 9.14, 1.6], b: [25.53, 9.14, 1.6], from: 'capacitors', to: 'pcb' },
    { a: [18.29, 46.23, 1.6], b: [18.29, 46.23, 1.6], from: 'icsp-headers', to: 'pcb' },
    { a: [64.9, 27.94, 1.6], b: [64.9, 27.94, 1.6], from: 'icsp-headers', to: 'pcb' },
    { a: [30.23, 50.8, 1.6], b: [30.23, 50.8, 1.6], from: 'digital-headers', to: 'pcb' },
    { a: [36.83, 2.54, 1.6], b: [36.83, 2.54, 1.6], from: 'power-header', to: 'pcb' },
    { a: [57.15, 2.54, 1.6], b: [57.15, 2.54, 1.6], from: 'analog-header', to: 'pcb' },
  ];

  const result = TechnicalProjection.render(parts, {
    ...options,
    camera,
    trails,
  });

  const label = (text, x, y, z, size, deg = 0, weight = 600) => {
    const p = TechnicalProjection.project([x, y, z], camera);
    const o = TechnicalProjection.project([0, 0, 0], camera);
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const u = TechnicalProjection.project([c, s, 0], camera);
    const v = TechnicalProjection.project([s, -c, 0], camera);
    const a = (u[0] - o[0]) * result.scale;
    const b = (u[1] - o[1]) * result.scale;
    const cc = (v[0] - o[0]) * result.scale;
    const d = (v[1] - o[1]) * result.scale;
    const tx = result.offset[0] + p[0] * result.scale;
    const ty = result.offset[1] + p[1] * result.scale;
    return `<text data-surface-text="" data-ink-fill="" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-weight="${weight}" font-size="${size}" fill="#303030" transform="matrix(${a} ${b} ${cc} ${d} ${tx} ${ty})">${text}</text>`;
  };

  const boardSilk =
    label('UNO', 50.0, 40.5, boardThickness + 0.03, 4.0, 0, 700) +
    label('ARDUINO', 50.0, 35.5, boardThickness + 0.03, 1.7, 0, 600) +
    label('DIGITAL (PWM~)', 43.0, 47.2, boardThickness + 0.03, 1.15, 0, 600);

  const cpuZ = 7.6 + (options.explosion ?? 1) * 31 + 0.03;
  const cpuSilk = label('ATMEGA328P-PU', 46.36, 16.38, cpuZ, 1.55, 0, 600);

  result.markup = result.markup
    .replace(/(<g id="[^"]+" data-item="pcb"[^>]*>)(.*?)(<\/g>)/s, (_, open, body, close) => open + body + boardSilk + close)
    .replace(/(<g id="[^"]+" data-item="atmega328p"[^>]*>)(.*?)(<\/g>)/s, (_, open, body, close) => open + body + cpuSilk + close);

  return result;
};

self.DrawingModels.esp32 = (parameters, options) => {
  const G = TechnicalGeometry;
  const parts = [];
  const TAU = Math.PI * 2;
  const camera = { azimuth: -125, elevation: 32, roll: 0 };

  const W = 27.94;
  const H = 48.26;
  const PCB_H = 1.60;
  const TOP_Z = PCB_H + 0.02;
  const PIN_X = 11.43; // 22.86 mm row spacing

  const make = (id, name, explosion = [0, 0, 0]) => {
    const p = G.part(`esp-${id}`, name, explosion);
    parts.push(p);
    return p;
  };

  const circle = (cx, cy, r, n = 16) =>
    Array.from({ length: n }, (_, i) => [
      cx + r * Math.cos((i * TAU) / n),
      cy + r * Math.sin((i * TAU) / n),
    ]);

  const plate = (target, profile, z, depth, holes = [], creaseAngle = 25, role = 'edge') => {
    const piece = G.extrude(G.piece(), profile, { depth, holes, creaseAngle, role });
    G.transform(piece, { origin: [0, 0, z] });
    G.merge(target, piece);
  };

  const smd = (target, x, y, z, w, d, h) =>
    G.box(target, [x - w / 2, y - d / 2, z], [x + w / 2, y + d / 2, z + h], { radius: Math.min(0.05, h / 4) });

  // 1. Carrier PCB (27.94 x 48.26 x 1.60 mm)
  const board = make('board', 'Carrier PCB (27.94 × 48.26 mm)', [0, 0, 0]);
  {
    const holes = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 19; i++) {
        holes.push(circle(side * PIN_X, 22.86 - i * 2.54, 0.48, 16));
      }
    }
    // 4 USB-C shell retention slots at bottom center
    for (const sx of [-4.25, 4.25]) {
      for (const sy of [-22.8, -18.1]) {
        holes.push(G.roundedRectangle(0.5, 1.2, 0.25, { center: [sx, sy], tolerance: 0.03 }));
      }
    }
    plate(board, G.roundedRectangle(W, H, 0.65, { tolerance: 0.06 }), 0, PCB_H, holes, 25, 'outline');

    // Pin pads (square pad on top pin 3V3 / GND, circular pads on remaining 18 pins)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 19; i++) {
        const py = 22.86 - i * 2.54;
        if (i === 0) {
          G.polyline(
            board,
            [
              [side * PIN_X - 0.8, py - 0.8, TOP_Z],
              [side * PIN_X + 0.8, py - 0.8, TOP_Z],
              [side * PIN_X + 0.8, py + 0.8, TOP_Z],
              [side * PIN_X - 0.8, py + 0.8, TOP_Z],
            ],
            { closed: true, role: 'detail' }
          );
        } else {
          G.circle(board, [side * PIN_X, py, TOP_Z], 0.78, [0, 0, 1], { segments: 16, role: 'detail' });
        }
      }
    }
    // Silkscreen module outline on PCB top
    G.polyline(
      board,
      [
        [-9.1, 4.9, TOP_Z],
        [9.1, 4.9, TOP_Z],
        [9.1, 23.9, TOP_Z],
        [-9.1, 23.9, TOP_Z],
      ],
      { closed: true, role: 'detail' }
    );
  }

  // 2. 38 Header Pins (22.86 mm spacing, drop cleanly below PCB along -Z)
  const headers = make('headers', '38 header pins (22.86 mm pitch)', [0, 0, -30]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 19; i++) {
      const x = side * PIN_X;
      const y = 22.86 - i * 2.54;
      G.box(headers, [x - 1.22, y - 1.22, -2.54], [x + 1.22, y + 1.22, 0.0], { radius: 0.16 });
      const ring = (z, r) => [
        [x - r, y - r, z],
        [x + r, y - r, z],
        [x + r, y + r, z],
        [x - r, y + r, z],
      ];
      G.loft(headers, [ring(-8.6, 0.16), ring(-8.0, 0.31), ring(2.9, 0.31)], { lines: 'ends' });
    }
  }

  // 3. WROOM-32 Module PCB (18.0 x 25.5 mm, 6.34 mm antenna overhang -> 54.60 mm total)
  const MOD_Z = TOP_Z + 0.04;
  const MOD_Y0 = 4.97;
  const MOD_Y1 = 30.47; // 24.13 + 6.34 = 30.47 (total 54.60 mm)
  const MOD_H = 0.80;
  const MOD_TOP = MOD_Z + MOD_H + 0.02;

  const mod = make('module', 'WROOM-32 module PCB', [0, 0, 20]);
  {
    plate(mod, G.roundedRectangle(18.0, 25.5, 0.3, { center: [0, (MOD_Y0 + MOD_Y1) / 2], tolerance: 0.04 }), MOD_Z, MOD_H);
    // PCB meander antenna in overhanging region (y = 24.7..29.9)
    const ant = [
      [-7.0, 24.7], [-7.0, 29.5], [-4.6, 29.5], [-4.6, 25.6], [-2.2, 25.6],
      [-2.2, 29.5], [0.2, 29.5], [0.2, 25.6], [2.6, 25.6], [2.6, 29.5],
      [5.0, 29.5], [5.0, 25.6], [7.0, 25.6], [7.0, 29.5],
    ];
    for (let i = 1; i < ant.length; i++) {
      G.line(mod, [ant[i - 1][0], ant[i - 1][1], MOD_TOP], [ant[i][0], ant[i][1], MOD_TOP], 'edge');
    }
    // 38 castellated edge pads (14 left, 14 right, 10 bottom)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 14; i++) {
        smd(mod, side * 8.5, 7.1 + i * 1.27, MOD_Z + 0.3, 1.05, 0.85, 0.52);
      }
    }
    for (let i = 0; i < 10; i++) {
      smd(mod, -5.715 + i * 1.27, MOD_Y0 + 0.5, MOD_Z + 0.3, 0.85, 1.05, 0.52);
    }
  }

  // 4. WROOM-32 RF Shield & Internal Silicon
  const SHIELD_Y = 14.55;
  const shield = make('shield', 'WROOM-32 RF shield', [0, 0, 50]);
  {
    const sw = 17.8;
    const sd = 19.0;
    const wall = 0.24;
    const sz = MOD_TOP + 0.02;
    const sh = 2.25;
    // Open-bottom hollow RF shield can
    const outer = G.roundedRectangle(sw, sd, 0.15, { center: [0, SHIELD_Y], tolerance: 0.04 });
    const inner = G.roundedRectangle(sw - 2 * wall, sd - 2 * wall, 0.1, { center: [0, SHIELD_Y], tolerance: 0.04 });
    plate(shield, outer, sz, sh - wall, [inner]);
    plate(shield, outer, sz + sh - wall, wall);
  }

  const cpu = make('cpu', 'ESP32 processor', [0, 0, 32]);
  {
    const cx = -1.6;
    const cy = 13.6;
    smd(cpu, cx, cy, MOD_TOP, 6.0, 6.0, 0.9);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 12; i++) {
        const off = (i - 5.5) * 0.45;
        smd(cpu, cx + off, cy + s * 3.05, MOD_TOP, 0.26, 0.45, 0.24);
        smd(cpu, cx + s * 3.05, cy + off, MOD_TOP, 0.45, 0.26, 0.24);
      }
    }
    G.circle(cpu, [cx - 2.3, cy - 2.3, MOD_TOP + 0.91], 0.28, [0, 0, 1], { segments: 12, role: 'detail' });
  }

  const flash = make('flash', 'SPI flash memory', [0, 0, 29]);
  {
    const fx = 4.6;
    const fy = 10.6;
    smd(flash, fx, fy, MOD_TOP, 3.5, 4.4, 0.85);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        smd(flash, fx + s * 2.05, fy - 1.45 + i * 0.96, MOD_TOP, 0.75, 0.42, 0.24);
      }
    }
  }

  const crystal = make('crystal', '40 MHz crystal', [0, 0, 33]);
  smd(crystal, 3.7, 19.6, MOD_TOP, 3.2, 2.5, 0.85);

  const rf = make('rf', 'Module RF passives', [0, 0, 25]);
  for (let i = 0; i < 10; i++) {
    smd(rf, -6.5 + (i % 3) * 1.45, 18.0 + Math.floor(i / 3) * 1.8, MOD_TOP, 0.6, 0.9, 0.45);
  }
  for (let i = 0; i < 6; i++) {
    smd(rf, 1.8 + (i % 3) * 1.5, 16.0 + Math.floor(i / 3) * 1.6, MOD_TOP, 0.6, 0.9, 0.45);
  }

  // 5. Lower Carrier Components (matching uploaded layout cleanly)
  const usb = make('usb', 'USB-C connector', [0, -15, 9]);
  {
    const piece = G.piece();
    const roof = [[-2.865, -24.3], [2.865, -24.3], [2.865, -17.0], [-2.865, -17.0]];
    const windows = [-1.7, 1.7].map((x) => [[x - 0.48, -19.7], [x + 0.48, -19.7], [x + 0.48, -19.1], [x - 0.48, -19.1]]);
    plate(piece, roof, 4.13, 0.22, windows);
    plate(piece, roof, 1.15, 0.22);
    for (const side of [-1, 1]) {
      G.lathe(piece, [[0, 1.6], [7.3, 1.6], [7.3, 1.38], [0, 1.38]], {
        axis: 'y',
        at: [side * 2.865, -24.3, 2.75],
        start: side === 1 ? 0 : Math.PI,
        end: side === 1 ? Math.PI : TAU,
        segments: 48,
        creaseAngle: 25,
      });
    }
    G.box(piece, [-3.2, -18.4, 1.4], [3.2, -17.1, 3.8], { radius: 0.1 });
    G.box(piece, [-3.1, -23.65, 2.48], [3.1, -17.9, 2.98], { radius: 0.12 });
    for (let i = 0; i < 12; i++) {
      const x = (i - 5.5) * 0.5;
      for (const z of [2.40, 2.99]) G.box(piece, [x - 0.09, -23.1, z], [x + 0.09, -20.7, z + 0.07], { radius: 0.025, role: 'detail' });
      G.box(piece, [x - 0.09, -17.2, 0.85], [x + 0.09, -16.45, 1.12], { radius: 0.025, role: 'detail' });
    }
    for (const x of [-4.25, 4.25]) {
      for (const y of [-22.8, -18.1]) {
        G.box(piece, [x - 0.12, y - 0.4, 0.5], [x + 0.12, y + 0.4, 2.9], { radius: 0.04, role: 'detail' });
      }
    }
    G.transform(piece, { origin: [0, 0, 0.5] });
    G.merge(usb, piece);
  }

  // BOOT (left x = -6.8) and RST(EN) (right x = +6.8) buttons per uploaded image
  for (const [id, name, bx] of [
    ['boot', 'BOOT button', -6.8],
    ['reset', 'RST (EN) button', 6.8],
  ]) {
    const button = make(id, name, [0, 0, 14]);
    const by = -20.2;
    G.box(button, [bx - 1.75, by - 1.35, TOP_Z], [bx + 1.75, by + 1.35, TOP_Z + 1.05], { radius: 0.16 });
    G.lathe(button, [[0, 0], [0, 0.88], [0.65, 0.88], [0.65, 0]], {
      axis: 'z',
      at: [bx, by, TOP_Z + 1.05],
      segments: 28,
      creaseAngle: 25,
    });
    for (const s of [-1, 1]) {
      G.box(button, [bx + s * 1.9 - 0.22, by - 0.65, TOP_Z], [bx + s * 1.9 + 0.22, by + 0.65, TOP_Z + 0.28], { radius: 0.04, role: 'detail' });
    }
  }

  const bridge = make('bridge', 'CP2102N USB bridge', [0, 0, 15]);
  {
    const bx = 5.4;
    const by = -9.6;
    smd(bridge, bx, by, TOP_Z, 4.2, 4.2, 0.8);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const off = (i - 3) * 0.52;
        smd(bridge, bx + s * 2.3, by + off, TOP_Z, 0.55, 0.24, 0.24);
        smd(bridge, bx + off, by + s * 2.3, TOP_Z, 0.24, 0.55, 0.24);
      }
    }
    G.circle(bridge, [bx - 1.5, by + 1.5, TOP_Z + 0.81], 0.24, [0, 0, 1], { segments: 12, role: 'detail' });
  }

  const power = make('power', 'AMS1117 3.3 V regulator', [0, 0, 14]);
  {
    const px = -4.2;
    const py = -1.6;
    smd(power, px, py, TOP_Z, 3.5, 6.3, 1.5);
    smd(power, px - 2.3, py, TOP_Z, 1.8, 3.0, 0.35);
    for (let i = -1; i <= 1; i++) {
      smd(power, px + 2.3, py + i * 2.1, TOP_Z, 1.6, 0.85, 0.32);
    }
  }

  const led = make('led', 'RGB & status LED', [0, 0, 14]);
  smd(led, 0.0, -7.8, TOP_Z, 2.2, 1.6, 0.75);
  smd(led, -6.6, -13.8, TOP_Z, 1.0, 1.65, 0.65);

  const smdParts = make('smd', 'Diodes, caps & resistors', [0, 0, 9]);
  const passiveList = [
    [-7.4, -0.5, 1.5, 1.0, 0.55],
    [-7.4, -2.5, 1.5, 1.0, 0.55],
    [1.8, -0.8, 2.4, 1.6, 0.95],
    [1.8, -3.2, 2.4, 1.6, 0.95],
    [4.8, -3.2, 1.5, 1.0, 0.55],
    [6.8, -3.2, 1.5, 1.0, 0.55],
    [8.8, -3.2, 1.5, 1.0, 0.55],
    [-5.8, -8.2, 2.4, 1.6, 0.95],
    [-4.2, -13.8, 1.4, 2.0, 0.75],
    [-2.0, -13.8, 1.4, 2.0, 0.75],
    [-6.8, -17.2, 1.4, 0.8, 0.45],
    [6.8, -17.2, 1.4, 0.8, 0.45],
    [0.0, -15.4, 1.6, 0.9, 0.50],
  ];
  for (const [sx, sy, sw, sd, sh] of passiveList) {
    smd(smdParts, sx, sy, TOP_Z, sw, sd, sh);
  }

  const trails = [
    { a: [0, SHIELD_Y, MOD_TOP], b: [0, SHIELD_Y, MOD_TOP], from: 'esp-shield', to: 'esp-module' },
    { a: [-1.6, 13.6, MOD_TOP], b: [-1.6, 13.6, MOD_TOP], from: 'esp-cpu', to: 'esp-module' },
    { a: [4.6, 10.6, MOD_TOP], b: [4.6, 10.6, MOD_TOP], from: 'esp-flash', to: 'esp-module' },
    { a: [3.7, 19.6, MOD_TOP], b: [3.7, 19.6, MOD_TOP], from: 'esp-crystal', to: 'esp-module' },
    { a: [0, 14.5, TOP_Z], b: [0, 14.5, TOP_Z], from: 'esp-module', to: 'esp-board' },
    { a: [0, -20.6, TOP_Z], b: [0, -20.6, TOP_Z], from: 'esp-usb', to: 'esp-board' },
    { a: [-6.8, -20.2, TOP_Z], b: [-6.8, -20.2, TOP_Z], from: 'esp-boot', to: 'esp-board' },
    { a: [6.8, -20.2, TOP_Z], b: [6.8, -20.2, TOP_Z], from: 'esp-reset', to: 'esp-board' },
    { a: [5.4, -9.6, TOP_Z], b: [5.4, -9.6, TOP_Z], from: 'esp-bridge', to: 'esp-board' },
    { a: [-4.2, -1.6, TOP_Z], b: [-4.2, -1.6, TOP_Z], from: 'esp-power', to: 'esp-board' },
    { a: [-PIN_X, 22.86, 0], b: [-PIN_X, 22.86, 0], from: 'esp-headers', to: 'esp-board' },
    { a: [PIN_X, -22.86, 0], b: [PIN_X, -22.86, 0], from: 'esp-headers', to: 'esp-board' },
  ];

  const result = TechnicalProjection.render(parts, { ...options, camera, trails });

  // Surface silkscreen labels (PCB + RF Shield)
  const label = (text, x, y, z, size, deg = 0, weight = 600) => {
    const p = TechnicalProjection.project([x, y, z], camera);
    const o = TechnicalProjection.project([0, 0, 0], camera);
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const u = TechnicalProjection.project([c, s, 0], camera);
    const v = TechnicalProjection.project([s, -c, 0], camera);
    const a = (u[0] - o[0]) * result.scale;
    const b = (u[1] - o[1]) * result.scale;
    const cc = (v[0] - o[0]) * result.scale;
    const d = (v[1] - o[1]) * result.scale;
    const tx = result.offset[0] + p[0] * result.scale;
    const ty = result.offset[1] + p[1] * result.scale;
    return `<text data-surface-text="" data-ink-fill="" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-weight="${weight}" font-size="${size}" fill="#303030" transform="matrix(${a} ${b} ${cc} ${d} ${tx} ${ty})">${text}</text>`;
  };

  const boardSilk =
    label('BOOT', -7.2, -15.6, TOP_Z + 0.01, 0.85, 0, 700) +
    label('RST(EN)', 7.6, -15.6, TOP_Z + 0.01, 0.82, 0, 700) +
    label('RGB', 1.2, -5.8, TOP_Z + 0.01, 0.85, 0, 700) +
    label('3V3', -13.1, 22.86, TOP_Z + 0.01, 0.65, 90, 600) +
    label('5V', -13.1, -22.86, TOP_Z + 0.01, 0.65, 90, 600) +
    label('GND', 13.1, 22.86, TOP_Z + 0.01, 0.65, 90, 600);

  const shieldZ = MOD_TOP + 0.02 + 2.25 + (options.explosion ?? 1) * 50 + 0.02;
  const shieldSilk =
    label('ESP-WROOM-32', 0, SHIELD_Y + 1.4, shieldZ, 1.35, 0, 700) +
    label('Wi-Fi + BLE', 0, SHIELD_Y - 1.2, shieldZ, 0.95, 0, 500);

  result.markup = result.markup
    .replace(/(<g id="[^"]+" data-item="esp-board"[^>]*>)(.*?)(<\/g>)/s, (_, open, body, close) => open + body + boardSilk + close)
    .replace(/(<g id="[^"]+" data-item="esp-shield"[^>]*>)(.*?)(<\/g>)/s, (_, open, body, close) => open + body + shieldSilk + close);

  return result;
};

self.DrawingModels.srf04 = (parameters, options) => {
  const G = TechnicalGeometry;
  const parts = [];
  const camera = { azimuth: -125, elevation: 32, roll: 0 };

  const part = (id, name, explosion = [0, 0, 0]) => {
    const p = G.part(`srf04-${id}`, name, explosion);
    parts.push(p);
    return p;
  };

  const box = (p, w, h, d, [x, y, z], r = 0.05) =>
    G.box(p, [x - w / 2, y - d / 2, z - h / 2], [x + w / 2, y + d / 2, z + h / 2], {
      radius: Math.min(r, w / 3, d / 3),
    });

  const ring = (p, x, z, outer, inner, height) =>
    G.lathe(p, [[0, outer], [height, outer], [height, inner], [0, inner]], {
      axis: 'z',
      at: [x, 0, z],
      segments: 64,
      creaseAngle: 25,
    });

  const disc = (p, x, z, r, height) =>
    G.lathe(p, [[0, 0], [0, r], [height, r], [height, 0]], {
      axis: 'z',
      at: [x, 0, z],
      segments: 64,
      creaseAngle: 25,
    });

  // 1. Carrier PCB (43 x 20 x 1.15 mm)
  const board = part('board', 'SRF04 circuit board (43 × 20 mm)', [0, 0, 0]);
  const drill = [[-18.5, 7.5, 1.6], [18.5, -7.5, 1.6]];
  for (const x of [-11, 11]) {
    for (const y of [-5, 5]) drill.push([x, y, 0.51]);
  }
  for (let i = 0; i < 5; i++) drill.push([(i - 2) * 2.54, -8.4, 0.46]);

  const holes = drill.map(([x, y, r]) =>
    Array.from({ length: 24 }, (_, i) => [
      x + r * Math.cos((i * Math.PI) / 12),
      y + r * Math.sin((i * Math.PI) / 12),
    ])
  );
  const plate = G.extrude(G.piece(), G.roundedRectangle(43, 20, 0.65, { tolerance: 0.05 }), {
    depth: 1.15,
    holes,
    role: 'outline',
  });
  G.transform(plate, { origin: [0, 0, -0.575] });
  G.merge(board, plate);

  for (const [x, y, r] of drill) {
    G.circle(board, [x, y, 0.6], r + 0.3, [0, 0, 1], { segments: 24, role: 'detail' });
  }

  // 2. Ultrasonic Transducers (Coaxial +Z stack: bases -> piezo cones -> cans)
  const txcase = part('txcase', 'Transmitter can & mesh (400ST160)', [0, 0, 31]);
  const rxcase = part('rxcase', 'Receiver can & mesh (400SR160)', [0, 0, 31]);
  const txpiezo = part('txpiezo', 'Transmitting piezo & cone', [0, 0, 17]);
  const rxpiezo = part('rxpiezo', 'Receiving piezo & cone', [0, 0, 17]);
  const bases = part('bases', 'Transducer bases & leads', [0, 0, 6]);

  for (const [x, can, piezo] of [[-11, txcase, txpiezo], [11, rxcase, rxpiezo]]) {
    // Open cylindrical aluminum shell with rolled front lip
    G.lathe(
      can,
      [[1.2, 8.1], [12.9, 8.1], [13.45, 8.1], [13.45, 6.575], [12.9, 6.575], [12.9, 7.5], [1.2, 7.5]],
      { axis: 'z', at: [x, 0, 0], segments: 80, creaseAngle: 25 }
    );
    // Woven acoustic wire mesh screen
    for (let j = -12; j <= 12; j++) {
      const d = j * 0.5;
      const len = Math.sqrt(6.55 ** 2 - d * d);
      G.line(can, [x - len, d, 13.15], [x + len, d, 13.15], 'texture');
      G.line(can, [x + d, -len, 13.23], [x + d, len, 13.23], 'texture');
    }
    // Insulating plastic base & transducer lead pins
    disc(bases, x, 1.225, 7.49, 0.85);
    ring(bases, x, 2.075, 3.85, 3.55, 1.65);
    for (const y of [-5, 5]) {
      G.lathe(bases, [[0, 0], [0, 0.5], [3.9, 0.5], [3.9, 0]], {
        axis: 'z',
        at: [x, y, -1.7],
        segments: 20,
        creaseAngle: 25,
      });
      G.line(bases, [x, y, 2.2], [x - Math.sign(y) * 3.7, 0, 3.7], 'detail');
    }
    // Piezo ceramic disc + acoustic resonator cone
    disc(piezo, x, 3.68, 5.15, 0.08);
    G.lathe(piezo, [[3.72, 0.45], [6.5, 4.1], [6.59, 4.1], [3.83, 0.43]], {
      axis: 'z',
      at: [x, 0, 0],
      segments: 64,
      creaseAngle: 25,
    });
  }

  // 3. Underside ICs, Passives & 5-Pin Header (Coaxial -Z drop)
  const passives = part('passives', 'Charge-pump & filter passives', [0, 0, -14]);
  const locations = [
    [-8, 7], [-5, 7], [7, 7], [11, 7], [-8, 3], [-6, -0.2], [7, -1],
    [9, -4], [12, -6], [-8, -6], [3, -7], [17, -6], [17, 6], [-17, -6], [-17, 6],
  ];
  for (const [x, y] of locations) {
    box(passives, 1.3, 0.8, 0.65, [x, y, -0.95], 0.04);
    for (const side of [-1, 1]) box(passives, 0.32, 0.83, 0.67, [x + side * 0.75, y, -0.95], 0.01);
  }
  for (const [x, y] of [[-5, 4], [8, 3]]) {
    box(passives, 2.4, 3.2, 1.25, [x, y, -1.3], 0.1);
  }

  const sop = (p, x, y, w, l, pins) => {
    box(p, w, 0.9, l, [x, y, -1.6], 0.09);
    for (const side of [-1, 1]) {
      for (let i = 0; i < pins / 2; i++) {
        box(p, 0.75, 0.2, 0.34, [x + side * (w / 2 + 0.23), y + (i - (pins / 2 - 1) / 2) * 1.27, -1.31], 0.025);
      }
    }
  };

  const driver = part('driver', 'ST232CD line driver', [0, 0, -21]);
  sop(driver, -16, 0, 3.9, 10, 16);

  const receiver = part('receiver', 'LMC6032 & LP311 amplifier', [0, 0, -21]);
  sop(receiver, 3, 4, 3.9, 4.9, 8);
  sop(receiver, 16, 0, 3.9, 4.9, 8);

  const controller = part('controller', 'PIC12C508 controller', [0, 0, -24]);
  sop(controller, -1, -4.3, 3.9, 4.9, 8);

  const header = part('header', 'Five-pin interface (2.54 mm)', [0, 0, -29]);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 2.54;
    box(header, 2.54, 2.1, 2.54, [x, -8.4, -1.625], 0.06);
    const y = -8.4;
    const ringAt = (z, r) => [[x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z]];
    G.loft(header, [ringAt(-6.2, 0.15), ringAt(-5.9, 0.3), ringAt(0.6, 0.3)], { lines: 'ends' });
  }

  const trails = [
    { a: [-11, 0, 12.9], b: [-11, 0, 0.6], from: 'srf04-txcase', to: 'srf04-board' },
    { a: [11, 0, 12.9], b: [11, 0, 0.6], from: 'srf04-rxcase', to: 'srf04-board' },
    { a: [-16, 0, -0.6], b: [-16, 0, -0.6], from: 'srf04-driver', to: 'srf04-board' },
    { a: [-1, -4.3, -0.6], b: [-1, -4.3, -0.6], from: 'srf04-controller', to: 'srf04-board' },
    { a: [16, 0, -0.6], b: [16, 0, -0.6], from: 'srf04-receiver', to: 'srf04-board' },
    { a: [-5.08, -8.4, -0.6], b: [-5.08, -8.4, -0.6], from: 'srf04-header', to: 'srf04-board' },
    { a: [5.08, -8.4, -0.6], b: [5.08, -8.4, -0.6], from: 'srf04-header', to: 'srf04-board' },
  ];

  const result = TechnicalProjection.render(parts, { ...options, camera, trails });

  // Top PCB silkscreen labels
  const label = (text, x, y, size, deg = 0, weight = 600) => {
    const p = TechnicalProjection.project([x, y, 0.61], camera);
    const o = TechnicalProjection.project([0, 0, 0], camera);
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const u = TechnicalProjection.project([c, s, 0], camera);
    const v = TechnicalProjection.project([s, -c, 0], camera);
    const a = (u[0] - o[0]) * result.scale;
    const b = (u[1] - o[1]) * result.scale;
    const cc = (v[0] - o[0]) * result.scale;
    const d = (v[1] - o[1]) * result.scale;
    const tx = result.offset[0] + p[0] * result.scale;
    const ty = result.offset[1] + p[1] * result.scale;
    return `<text data-surface-text="" data-ink-fill="" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-weight="${weight}" font-size="${size}" fill="#303030" transform="matrix(${a} ${b} ${cc} ${d} ${tx} ${ty})">${text}</text>`;
  };

  const silk =
    label('SRF04', 0, -3.8, 1.5, 0, 700) +
    label('T', -19.2, -5.8, 1.3, 0, 700) +
    label('R', 14.2, -8.2, 1.3, 0, 700) +
    label('VCC', -5.08, -6.6, 0.72, 90, 600) +
    label('TRIG', -2.54, -6.6, 0.72, 90, 600) +
    label('ECHO', 0, -6.6, 0.72, 90, 600) +
    label('N/C', 2.54, -6.6, 0.72, 90, 600) +
    label('GND', 5.08, -6.6, 0.72, 90, 600);

  result.markup = result.markup.replace(
    /(<g id="[^"]+" data-item="srf04-board"[^>]*>)(.*?)(<\/g>)/s,
    (_, open, body, close) => open + body + silk + close
  );

  return result;
};

self.DrawingModels.stepper = (parameters, options) => {
  const G = TechnicalGeometry;
  const parts = [];
  const TAU = Math.PI * 2;
  const camera = { azimuth: -125, elevation: 28, roll: 0 };

  const part = (id, name, explosion = [0, 0, 0]) => {
    const p = G.part(`stepper-${id}`, name, explosion);
    parts.push(p);
    return p;
  };
  const circle = (r, x = 0, y = 0, n = 40) =>
    Array.from({ length: n }, (_, i) => [x + r * Math.cos((i * TAU) / n), y + r * Math.sin((i * TAU) / n)]);
  const extrude = (p, profile, depth, z, holes = []) =>
    G.merge(p, G.transform(G.extrude(G.piece(), profile, { depth, holes }), { origin: [0, 0, z] }));
  const ring = (p, ro, ri, h, z, x = 0, y = 0) =>
    G.lathe(p, [[0, ro], [h, ro], [h, ri], [0, ri]], { axis: 'z', at: [x, y, z], segments: 48, creaseAngle: 25 });
  const cylinder = (p, r, h, z, x = 0, y = 0) =>
    G.lathe(p, [[0, 0], [0, r], [h, r], [h, 0]], { axis: 'z', at: [x, y, z], segments: 32, creaseAngle: 25 });
  const box = (p, w, d, h, [x, y, z], r = 0.05) =>
    G.box(p, [x - w / 2, y - d / 2, z - h / 2], [x + w / 2, y + d / 2, z + h / 2], {
      radius: Math.min(r, w / 3, d / 3, h / 3),
    });
  const rotate = (p, a) =>
    G.transform(p, {
      xAxis: [Math.cos(a), Math.sin(a), 0],
      yAxis: [-Math.sin(a), Math.cos(a), 0],
      zAxis: [0, 0, 1],
    });

  const corners = [[-17.6, -17.6], [-17.6, 17.6], [17.6, -17.6], [17.6, 17.6]];

  // 1. Front & Rear End Bells (Coaxial +Z / -Z)
  const front = part('front', 'Front end bell', [0, 0, 114]);
  const rear = part('rear', 'Rear end bell', [0, 0, -54]);
  function bell(p, z, isFront) {
    const mounts = isFront ? [-15.5, 15.5].flatMap((x) => [-15.5, 15.5].map((y) => [x, y])) : corners;
    extrude(p, G.roundedRectangle(42, 42, 3.4, { tolerance: 0.08 }), 2.3, z, [
      circle(6.5),
      ...mounts.map(([x, y]) => circle(1.5, x, y, 24)),
    ]);
    const wallZ = isFront ? z - 3.7 : z + 2.3;
    extrude(p, G.roundedRectangle(42, 42, 3.4, { tolerance: 0.08 }), 3.7, wallZ, [
      G.roundedRectangle(37.8, 37.8, 2.4, { tolerance: 0.08 }),
    ]);
    ring(p, 8.4, 6.5, 3.7, wallZ);
    for (const [x, y] of corners) ring(p, 2.4, 1.5, 3.7, wallZ, x, y);
    if (isFront) ring(p, 11, 2.55, 2, z + 2.3);
  }
  bell(rear, 0, false);
  bell(front, 37.7, true);

  // 2. Laminated Stator (Datum [0, 0, 0]) & Phase A / B Coils (-X / +X)
  const stator = part('stator', 'Eight-pole laminated stator', [0, 0, 0]);
  extrude(stator, G.roundedRectangle(42, 42, 3.4, { tolerance: 0.08 }), 28, 6, [
    circle(19.3, 0, 0, 64),
    ...corners.map(([x, y]) => circle(1.5, x, y, 20)),
  ]);
  // Surface bands explain the laminated stack without overlapping solid sheets.
  const outline = G.roundedRectangle(42.02, 42.02, 3.4, { tolerance: 0.1 });
  for (let z = 6.5; z < 34; z += 1.4) {
    G.polyline(stator, outline.map(([x, y]) => [x, y, z]), { closed: true, role: 'texture' });
  }

  const phasea = part('phasea', 'Phase A windings', [68, 0, 0]);
  const phaseb = part('phaseb', 'Phase B windings', [-68, 0, 0]);
  const section = Array.from({ length: 6 }, (_, i) => [0.16 * Math.cos((i * TAU) / 6), 0.16 * Math.sin((i * TAU) / 6)]);
  function coil(target, angle) {
    const piece = G.piece();
    // Eight illustrative turns per pole: count is reduced for drawing legibility.
    for (let turn = 0; turn < 8; turn++) {
      const radial = 14.5 + turn * 0.48;
      const path = [];
      for (const [cy, cz, start] of [
        [1.4, 14.0, 0],
        [-1.4, 14.0, Math.PI / 2],
        [-1.4, -14.0, Math.PI],
        [1.4, -14.0, Math.PI * 1.5],
      ]) {
        for (let j = 0; j < 4; j++) {
          const a = start + (j * Math.PI) / 8;
          path.push([radial, cy + 1.25 * Math.cos(a), 20 + cz + 1.25 * Math.sin(a)]);
        }
      }
      G.sweep(piece, path, section, { closed: true, lines: 'none', role: 'detail' });
    }
    rotate(piece, angle);
    G.merge(target, piece);
  }
  for (let i = 0; i < 8; i++) {
    const angle = (i * TAU) / 8;
    const pole = G.piece();
    G.box(pole, [13.4, -1.9, 6], [19.3, 1.9, 34], { radius: 0.08 });
    const shoe = [];
    for (let j = 0; j <= 12; j++) {
      const a = ((-18 + j * 3) * Math.PI) / 180;
      shoe.push([14.3 * Math.cos(a), 14.3 * Math.sin(a)]);
    }
    for (let j = 12; j >= 0; j--) {
      const a = ((-18 + j * 3) * Math.PI) / 180;
      shoe.push([13.2 * Math.cos(a), 13.2 * Math.sin(a)]);
    }
    extrude(pole, shoe, 28, 6);
    for (let j = -2; j <= 2; j++) {
      const tooth = G.piece();
      G.box(tooth, [12.5, -0.325, 6], [13.2, 0.325, 34], { radius: 0.015 });
      rotate(tooth, (j * 7.2 * Math.PI) / 180);
      G.merge(pole, tooth);
    }
    rotate(pole, angle);
    G.merge(stator, pole);
    coil(i % 2 ? phaseb : phasea, angle);
  }

  // 3. Hybrid Rotor Cups, Axial Magnet & Output Shaft (Coaxial +Z stack)
  const north = part('rotorNorth', 'North rotor cup', [0, 0, 74]);
  const magnet = part('magnet', 'Axial permanent magnet', [0, 0, 60]);
  const south = part('rotorSouth', 'South rotor cup', [0, 0, 46]);
  function rotor(p, z, offset) {
    const profile = [];
    for (let i = 0; i < 50; i++) {
      for (const [fraction, r] of [
        [0, 11.45],
        [0.16, 11.45],
        [0.19, 12.25],
        [0.66, 12.25],
        [0.69, 11.45],
      ]) {
        const a = ((i + fraction) * TAU) / 50 + offset;
        profile.push([r * Math.cos(a), r * Math.sin(a)]);
      }
    }
    extrude(p, profile, 10.5, z, [circle(2.5, 0, 0, 32)]);
  }
  rotor(south, 8.5, Math.PI / 50);
  rotor(north, 21, 0);
  ring(south, 9.6, 2.5, 0.4, 8.1);
  ring(north, 9.6, 2.5, 0.4, 31.5);
  ring(magnet, 10.9, 2.5, 2, 19);

  const shaft = part('shaft', 'D-flat output shaft', [0, 0, 162]);
  cylinder(shaft, 2.5, 40, 0);
  const flat = [];
  const aFlat = Math.acos(1.9 / 2.5);
  for (let i = 0; i <= 48; i++) {
    const t = aFlat + ((TAU - 2 * aFlat) * i) / 48;
    flat.push([2.5 * Math.cos(t), 2.5 * Math.sin(t)]);
  }
  extrude(shaft, flat, 24, 40);

  // 4. Front & Rear Ball Bearings, Corner Fasteners & 4-Wire JST Connector
  const buildBearing = (target, z) => {
    ring(target, 6.5, 5.55, 3.6, z);
    ring(target, 3.5, 2.5, 3.6, z);
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const profile = [];
      for (let j = 0; j <= 10; j++) {
        const t = (j * Math.PI) / 10;
        profile.push([1.05 - 1.05 * Math.cos(t), 1.05 * Math.sin(t)]);
      }
      G.lathe(target, profile, {
        axis: 'z',
        at: [4.55 * Math.cos(a), 4.55 * Math.sin(a), z + 0.75],
        segments: 16,
        creaseAngle: 30,
      });
    }
    ring(target, 5.6, 3.5, 0.18, z + 0.5);
    ring(target, 5.6, 3.5, 0.18, z + 3.1);
  };
  const rearBearing = part('rear-bearing', 'Rear ball bearing', [0, 0, -30]);
  const frontBearing = part('front-bearing', 'Front ball bearing', [0, 0, 86]);
  buildBearing(rearBearing, 2.3);
  buildBearing(frontBearing, 34.1);

  const fasteners = part('fasteners', 'Four through fasteners', [0, 0, -102]);
  for (const [x, y] of corners) {
    cylinder(fasteners, 1.2, 36, 1, x, y);
    cylinder(fasteners, 2.25, 1.5, 0, x, y);
    G.line(fasteners, [x - 1.3, y, 0.01], [x + 1.3, y, 0.01], 'detail');
    G.line(fasteners, [x, y - 1.3, 0.01], [x, y + 1.3, 0.01], 'detail');
  }

  // Front-right (-Y) rear-bell connector socket so leads remain visible in both views
  const connector = part('connector', 'Four-wire winding connector', [0, -24, -54]);
  box(connector, 10, 0.6, 5, [0, -21.0, 4.8], 0.1);
  for (const side of [-1, 1]) box(connector, 0.7, 5, 5, [side * 5.05, -23.5, 4.8], 0.1);
  box(connector, 10.8, 5.6, 0.6, [0, -23.25, 2.6], 0.1);
  box(connector, 10.8, 5.6, 0.6, [0, -23.25, 7.0], 0.1);
  for (let i = 0; i < 4; i++) {
    const px = (i - 1.5) * 2.2;
    box(connector, 0.6, 4.2, 0.6, [px, -23.0, 4.8], 0.04);
    G.line(connector, [px, -20.7, 4.8], [px, -18.0, 7.5], 'detail');
  }

  const trails = [
    { a: [0, 0, 0], b: [0, 0, 40], from: 'stepper-shaft', to: 'stepper-front' },
    { a: [0, 0, 39], b: [0, 0, 37.7], from: 'stepper-front', to: 'stepper-front-bearing' },
    { a: [0, 0, 34.1], b: [0, 0, 31.9], from: 'stepper-front-bearing', to: 'stepper-rotorNorth' },
    { a: [0, 0, 21], b: [0, 0, 21], from: 'stepper-rotorNorth', to: 'stepper-magnet' },
    { a: [0, 0, 19], b: [0, 0, 19], from: 'stepper-magnet', to: 'stepper-rotorSouth' },
    { a: [0, 0, 8.1], b: [0, 0, 6], from: 'stepper-rotorSouth', to: 'stepper-stator' },
    { a: [0, 0, 6], b: [0, 0, 5.9], from: 'stepper-stator', to: 'stepper-rear-bearing' },
    { a: [0, 0, 2.3], b: [0, 0, 2.3], from: 'stepper-rear-bearing', to: 'stepper-rear' },
    { a: [17.6, -17.6, 37], b: [17.6, -17.6, 6], from: 'stepper-fasteners', to: 'stepper-rear' },
    { a: [-17.6, -17.6, 37], b: [-17.6, -17.6, 6], from: 'stepper-fasteners', to: 'stepper-rear' },
    { a: [14.5, 0, 20], b: [14.5, 0, 20], from: 'stepper-phasea', to: 'stepper-stator' },
    { a: [-14.5, 0, 20], b: [-14.5, 0, 20], from: 'stepper-phaseb', to: 'stepper-stator' },
    { a: [0, -20.7, 4.8], b: [0, -21.0, 4.8], from: 'stepper-connector', to: 'stepper-rear' },
  ];

  return TechnicalProjection.render(parts, { ...options, camera, trails, sample: 0.07 });
};

self.DrawingModels['xiao-esp32-c3'] = (parameters, options) => {
  const G = TechnicalGeometry;
  const parts = [];
  const TAU = Math.PI * 2;
  const camera = { azimuth: -125, elevation: 38, roll: 0 };

  const make = (id, name, shift = [0, 0, 0]) => {
    const p = G.part(`xiao-${id}`, name, shift);
    parts.push(p);
    return p;
  };
  const box = (p, a, b, r = 0.05) => G.box(p, a, b, { radius: r });
  const disk = (p, x, y, z, r, h) =>
    G.lathe(p, [[0, 0], [0, r], [h, r], [h, 0]], { axis: 'z', at: [x, y, z], segments: 32, creaseAngle: 25 });
  const ring = (p, x, y, z, outer, inner, h) =>
    G.lathe(p, [[0, outer], [h, outer], [h, inner], [0, inner]], { axis: 'z', at: [x, y, z], segments: 40, creaseAngle: 25 });
  const circle = (x, y, r, n = 24) =>
    Array.from({ length: n }, (_, i) => [x + r * Math.cos((i * TAU) / n), y + r * Math.sin((i * TAU) / n)]);
  const plate = (p, profile, z, h, holes = []) =>
    G.merge(p, G.transform(G.extrude(G.piece(), profile, { depth: h, holes }), { origin: [0, 0, z] }));

  // 1. Carrier PCB (20.955 × 17.78 × 1.0 mm) & Castellated Edge Pads
  const rows = Array.from({ length: 7 }, (_, i) => -7.55646 + i * 2.54);
  const width = 17.78;
  const length = 20.955;
  const radius = 1.905044;
  const outline = [];
  const arc = (cx, cy, r, start, end, n = 12) => {
    for (let i = 0; i <= n; i++) {
      const a = start + ((end - start) * i) / n;
      outline.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  outline.push([-width / 2 + radius, -length / 2], [width / 2 - radius, -length / 2]);
  arc(width / 2 - radius, -length / 2 + radius, radius, -Math.PI / 2, 0);
  for (const y of rows) {
    outline.push([width / 2, y - 0.3175]);
    arc(width / 2, y, 0.3175, -Math.PI / 2, -Math.PI * 1.5, 10);
  }
  outline.push([width / 2, length / 2 - radius]);
  arc(width / 2 - radius, length / 2 - radius, radius, 0, Math.PI / 2);
  outline.push([-width / 2 + radius, length / 2]);
  arc(-width / 2 + radius, length / 2 - radius, radius, Math.PI / 2, Math.PI);
  for (const y of [...rows].reverse()) {
    outline.push([-width / 2, y + 0.3175]);
    arc(-width / 2, y, 0.3175, Math.PI / 2, -Math.PI / 2, 10);
  }
  outline.push([-width / 2, -length / 2 + radius]);
  arc(-width / 2 + radius, -length / 2 + radius, radius, Math.PI, Math.PI * 1.5);

  const board = make('pcb', 'XIAO ESP32-C3 PCB (20.96 × 17.78 mm)', [0, 0, 0]);
  const shieldSlots = [[-6.223, 5.39754], [6.223, 5.39754]];
  const usbSlots = [[-4.25, -9.5], [4.25, -9.5], [-4.25, -4.8], [4.25, -4.8]];
  const holes = [];
  for (const side of [-1, 1]) {
    for (const y of rows) holes.push(circle(side * 7.62, y, 0.375));
  }
  for (const x of [-4.445, 4.445]) holes.push(circle(x, 8.95354, 0.35));
  for (const [x, y] of shieldSlots) {
    holes.push(G.roundedRectangle(0.50802, 1.27001, 0.254, { center: [x, y], tolerance: 0.02 }));
  }
  for (const [x, y] of usbSlots) {
    holes.push(G.roundedRectangle(0.5, 1.2, 0.25, { center: [x, y], tolerance: 0.02 }));
  }
  plate(board, outline, 0, 1, holes);
  // The supplied STEP and photos do not establish silicon placement beneath the RF cover.
  G.polyline(
    board,
    [[-6.4, -3.85, 1.02], [6.4, -3.85, 1.02], [6.4, 6.9, 1.02], [-6.4, 6.9, 1.02]],
    { closed: true, role: 'detail' }
  );

  const contacts = make('castellations', '14 castellated I/O contacts', [0, 0, 0]);
  function padShape(side, y) {
    const p = [[7.615, y - 0.765], [8.89, y - 0.765], [8.89, y - 0.3175]];
    for (let i = 0; i <= 10; i++) {
      const a = -Math.PI / 2 - (i * Math.PI) / 10;
      p.push([8.89 + 0.3175 * Math.cos(a), y + 0.3175 * Math.sin(a)]);
    }
    p.push([8.89, y + 0.765], [7.615, y + 0.765]);
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 12;
      p.push([7.615 + 0.765 * Math.cos(a), y + 0.765 * Math.sin(a)]);
    }
    return side === 1 ? p : p.map(([px, py]) => [-px, py]).reverse();
  }
  for (const side of [-1, 1]) {
    for (const y of rows) {
      const shape = padShape(side, y);
      const bore = circle(side * 7.62, y, 0.375);
      plate(contacts, shape, 1.006, 0.018, [bore]);
      plate(contacts, shape, -0.024, 0.018, [bore]);
    }
  }

  // 2. RF Shield Cover (Coaxial +Z lift clear of rear hardware & passives)
  const SHIELD_Z = 21;
  const shield = make('shield', 'ESP32-C3 module RF cover', [0, 0, SHIELD_Z]);
  const moduleY = 1.53255;
  const outer = G.roundedRectangle(12.6, 10.6, 0.18, { center: [0, moduleY], tolerance: 0.04 });
  const inner = G.roundedRectangle(12.2, 10.2, 0.12, { center: [0, moduleY], tolerance: 0.04 });
  plate(shield, outer, 1.05, 1.7, [inner]);
  plate(shield, outer, 2.75, 0.25);
  for (const [x, y] of shieldSlots) {
    box(shield, [x - 0.09, y - 0.35, -0.45], [x + 0.09, y + 0.35, 1.12], 0.04);
  }

  // 3. USB-C Receptacle Sub-Assembly (Coaxial +Z tabs, -Y sliding tongue/shell)
  const usb = make('usb-shell', 'USB-C metal shell', [0, -21.5, 4.5]);
  const tongue = make('usb-tongue', 'USB-C tongue and contacts', [0, -12.5, 4.5]);
  const tabs = make('usb-tabs', 'USB-C retention tabs', [0, 0, 4.5]);
  const roof = [[-2.865, -11], [2.865, -11], [2.865, -3.7], [-2.865, -3.7]];
  const windows = [-1.7, 1.7].map((x) => [
    [x - 0.48, -6.4],
    [x + 0.48, -6.4],
    [x + 0.48, -5.8],
    [x - 0.48, -5.8],
  ]);
  plate(usb, roof, 4.13, 0.22, windows);
  plate(usb, roof, 1.15, 0.22);
  for (const side of [-1, 1]) {
    G.lathe(usb, [[0, 1.6], [7.3, 1.6], [7.3, 1.38], [0, 1.38]], {
      axis: 'y',
      at: [side * 2.865, -11, 2.75],
      start: side === 1 ? 0 : Math.PI,
      end: side === 1 ? Math.PI : TAU,
      segments: 64,
      creaseAngle: 25,
    });
  }
  box(tongue, [-3.2, -5.1, 1.4], [3.2, -3.8, 3.8], 0.1);
  box(tongue, [-3.1, -10.35, 2.48], [3.1, -4.6, 2.98], 0.12);
  for (let i = 0; i < 12; i++) {
    const x = (i - 5.5) * 0.5;
    box(tongue, [x - 0.09, -9.8, 2.99], [x + 0.09, -7.4, 3.06], 0.025);
    box(tongue, [x - 0.09, -9.8, 2.4], [x + 0.09, -7.4, 2.47], 0.025);
    box(tabs, [x - 0.09, -3.9, 0.85], [x + 0.09, -3.15, 1.12], 0.025);
  }
  for (const [x, y] of usbSlots) {
    box(tabs, [x - 0.1, y - 0.4, -0.45], [x + 0.1, y + 0.4, 2.9], 0.04);
  }

  // 4. Rear Edge Hardware (BOOT, U.FL Antenna, RESET) — Coaxial +Z lift
  const REAR_SHIFT = [0, 0, 5];
  const boot = make('boot', 'BOOT button', REAR_SHIFT);
  const reset = make('reset', 'RESET button', REAR_SHIFT);
  for (const [x, p] of [[-4.445, boot], [4.445, reset]]) {
    box(p, [x - 1.75, 7.4, 1.08], [x + 1.75, 10.1, 2.05], 0.16);
    disk(p, x, 8.75, 2.05, 0.88, 0.6);
    for (const side of [-1, 1]) {
      box(p, [x + side * 1.9 - 0.22, 8.1, 1.025], [x + side * 1.9 + 0.22, 9.4, 1.3], 0.04);
    }
  }
  const antenna = make('antenna', 'U.FL antenna connector', REAR_SHIFT);
  box(antenna, [-1.35, 7.5, 1.05], [1.35, 10.2, 1.35], 0.14);
  ring(antenna, 0, 8.85, 1.35, 1.1, 0.82, 1.05);
  disk(antenna, 0, 8.85, 1.35, 0.2, 0.82);
  for (const side of [-1, 1]) {
    box(antenna, [side * 1.35 - 0.2, 8.1, 1.02], [side * 1.35 + 0.2, 9.6, 1.25], 0.04);
  }

  // 5. Underside Test/Battery Pads (-Z drop) & Top SMD Passives / Charge LED (+Z lift)
  const underside = make('bottom-pads', 'Battery and underside test pads', [0, 0, -16]);
  for (const x of [-1.3, 1.3]) {
    for (const y of [-8.6, -6.3, -4.0]) disk(underside, x, y, -0.03, 0.58, 0.025);
  }
  for (const y of [-1.0, 1.0]) {
    plate(underside, G.roundedRectangle(1.6, 1.15, 0.18, { center: [4.4, y] }), -0.03, 0.025);
  }
  plate(underside, G.roundedRectangle(2.7, 2.7, 0.05, { center: [-3.0, 2.0] }), -0.03, 0.025);
  for (const [x, y] of [...shieldSlots, ...usbSlots]) {
    plate(
      underside,
      G.roundedRectangle(1, 1.7, 0.45, { center: [x, y] }),
      -0.032,
      0.025,
      [G.roundedRectangle(0.5, 1.2, 0.25, { center: [x, y] })]
    );
  }

  const passives = make('passives', 'Charge LED and passives', [0, 0, 3.5]);
  for (const [x, y, w, d] of [
    [6.0, -8.6, 0.8, 0.6],
    [-2.7, 8.2, 0.65, 0.45],
    [2.5, 8.2, 0.65, 0.45],
    [-2.5, 9.5, 0.6, 0.4],
    [2.6, 9.5, 0.6, 0.4],
  ]) {
    box(passives, [x - w / 2, y - d / 2, 1.04], [x + w / 2, y + d / 2, 1.4], 0.04);
  }

  const trails = [
    { a: [-6.223, 5.39754, 1.05], b: [-6.223, 5.39754, 1.0], from: 'xiao-shield', to: 'xiao-pcb' },
    { a: [6.223, 5.39754, 1.05], b: [6.223, 5.39754, 1.0], from: 'xiao-shield', to: 'xiao-pcb' },
    { a: [0, -7.3, 2.75], b: [0, -7.3, 2.7], from: 'xiao-usb-shell', to: 'xiao-usb-tongue' },
    { a: [0, -7.3, 2.7], b: [0, -7.3, 1.1], from: 'xiao-usb-tongue', to: 'xiao-usb-tabs' },
    { a: [-4.25, -9.5, 1.0], b: [-4.25, -9.5, 1.0], from: 'xiao-usb-tabs', to: 'xiao-pcb' },
    { a: [4.25, -9.5, 1.0], b: [4.25, -9.5, 1.0], from: 'xiao-usb-tabs', to: 'xiao-pcb' },
    { a: [-4.445, 8.75, 1.08], b: [-4.445, 8.95354, 1.0], from: 'xiao-boot', to: 'xiao-pcb' },
    { a: [0, 8.85, 1.05], b: [0, 8.85, 1.0], from: 'xiao-antenna', to: 'xiao-pcb' },
    { a: [4.445, 8.75, 1.08], b: [4.445, 8.95354, 1.0], from: 'xiao-reset', to: 'xiao-pcb' },
    { a: [6.0, -8.6, 1.04], b: [6.0, -8.6, 1.0], from: 'xiao-passives', to: 'xiao-pcb' },
    { a: [-1.3, -8.6, -0.02], b: [-1.3, -8.6, 0.0], from: 'xiao-bottom-pads', to: 'xiao-pcb' },
    { a: [4.25, -9.5, -0.02], b: [4.25, -9.5, 0.0], from: 'xiao-bottom-pads', to: 'xiao-pcb' },
  ];

  const result = TechnicalProjection.render(parts, { ...options, camera, trails });

  const surfaceText = (text, x, y, z, size, anchor = 'middle', weight = 600, inkFill = true) => {
    const p = TechnicalProjection.project([x, y, z], camera);
    const o = TechnicalProjection.project([0, 0, 0], camera);
    const u = TechnicalProjection.project([1, 0, 0], camera);
    const v = TechnicalProjection.project([0, -1, 0], camera);
    const a = (u[0] - o[0]) * result.scale;
    const b = (u[1] - o[1]) * result.scale;
    const c = (v[0] - o[0]) * result.scale;
    const d = (v[1] - o[1]) * result.scale;
    const tx = result.offset[0] + p[0] * result.scale;
    const ty = result.offset[1] + p[1] * result.scale;
    const inkAttr = inkFill ? ' data-ink-fill="" fill="#303030"' : ' fill="#e6e8eb"';
    return `<text data-surface-text=""${inkAttr} text-anchor="${anchor}" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-weight="${weight}" font-size="${size}" transform="matrix(${a} ${b} ${c} ${d} ${tx} ${ty})">${text}</text>`;
  };

  // RF Shield top markings (follows shield Z explosion, supports dark mode via data-ink-fill)
  const shieldZ = 3.015 + (options.explosion ?? 1) * SHIELD_Z;
  const shieldPrint =
    surfaceText('seeed studio', 0, 3.0, shieldZ, 1.15) +
    surfaceText('XIAO ESP32-C3', 0, 0.75, shieldZ, 0.85);
  result.markup = result.markup.replace(
    /(<g id="[^"]+" data-item="xiao-shield"[^>]*>)(.*?)(<\/g>)/s,
    (_, open, body, close) => open + body + shieldPrint + close
  );

  // Top PCB pinout silkscreen outside shield footprint (left -X: 5V..7, right +X: 0..6)
  // Note: in assembled view, +X (0..6) and B/R sit behind the 2 mm tall RF shield wall,
  // so they are shown once the cover begins separating so PCB <text> does not paint over the shield.
  const leftLabels = ['5V', 'G', '3V3', '10', '9', '8', '7'];
  const rightLabels = ['0', '1', '2', '3', '4', '5', '6'];
  const explodedEnough = (options.explosion ?? 1) > 0.25;
  let pcbSilk = '';
  for (let i = 0; i < 7; i++) {
    pcbSilk += surfaceText(leftLabels[i], -6.62, rows[i], 1.025, 0.35, 'middle', 600, false);
    if (explodedEnough) {
      pcbSilk += surfaceText(rightLabels[i], 6.58, rows[i], 1.025, 0.44, 'middle', 600, false);
    }
  }
  if (explodedEnough) {
    pcbSilk +=
      surfaceText('B', -4.445, 7.14, 1.025, 0.44, 'middle', 700, false) +
      surfaceText('R', 4.445, 7.14, 1.025, 0.44, 'middle', 700, false);
  }
  result.markup = result.markup.replace(
    /(<g id="[^"]+" data-item="xiao-pcb"[^>]*>)(.*?)(<\/g>)/s,
    (_, open, body, close) => open + body + pcbSilk + close
  );

  return result;
};

self.DrawingModels ??= {};
self.DrawingModels['microbit-v2'] = (parameters, options) => {
  const G = TechnicalGeometry;
  const parts = [];
  const TAU = Math.PI * 2;
  const camera = { azimuth: -126, elevation: 34, roll: 0 };

  const W = 51.60;
  const H = 42.00;
  const PCB_H = 1.60;
  const TOP_Z = PCB_H + 0.02;
  const BOT_Z = -0.02;

  const make = (id, name, explosion = [0, 0, 0]) => {
    const p = G.part(`mb-${id}`, name, explosion);
    parts.push(p);
    return p;
  };

  const rotZ = (deg, origin = [0, 0, 0]) => {
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return {
      origin,
      xAxis: [c, s, 0],
      yAxis: [-s, c, 0],
      zAxis: [0, 0, 1],
    };
  };

  const circle = (cx, cy, r, n = 28) =>
    Array.from({ length: n }, (_, i) => [
      cx + r * Math.cos((i * TAU) / n),
      cy + r * Math.sin((i * TAU) / n),
    ]);

  const rect = (cx, cy, w, h) => [
    [cx - w / 2, cy - h / 2],
    [cx + w / 2, cy - h / 2],
    [cx + w / 2, cy + h / 2],
    [cx - w / 2, cy + h / 2],
  ];

  const plate = (target, profile, z, depth, holes = [], role = 'edge') => {
    const piece = G.extrude(G.piece(), profile, { depth, holes, role });
    G.transform(piece, { origin: [0, 0, z] });
    G.merge(target, piece);
  };

  const placePiece = (target, piece, deg, origin) => {
    G.transform(piece, rotZ(deg, origin));
    G.merge(target, piece);
  };

  const smdChip = (target, x, y, z, w, d, h, deg, pinsPerSide = 0, pinSpan = 0, pinLen = 0.28, pinW = 0.22) => {
    const piece = G.piece();
    G.box(piece, [-w / 2, -d / 2, 0.08], [w / 2, d / 2, h], { radius: Math.min(0.12, w / 8) });
    if (pinsPerSide > 0) {
      const pitch = pinsPerSide > 1 ? pinSpan / (pinsPerSide - 1) : 0;
      for (let i = 0; i < pinsPerSide; i++) {
        const off = pinsPerSide > 1 ? -pinSpan / 2 + i * pitch : 0;
        for (const s of [-1, 1]) {
          G.box(piece, [off - pinW / 2, s * (d / 2 + pinLen * 0.35) - pinLen / 2, 0], [off + pinW / 2, s * (d / 2 + pinLen * 0.35) + pinLen / 2, 0.24], { radius: 0.02, role: 'detail' });
          G.box(piece, [s * (w / 2 + pinLen * 0.35) - pinLen / 2, off - pinW / 2, 0], [s * (w / 2 + pinLen * 0.35) + pinLen / 2, off + pinW / 2, 0.24], { radius: 0.02, role: 'detail' });
        }
      }
    }
    G.circle(piece, [-w / 2 + 0.65, d / 2 - 0.65, h + 0.01], 0.22, [0, 0, 1], { segments: 12, role: 'detail' });
    placePiece(target, piece, deg, [x, y, z]);
  };

  const passive = (target, x, y, z, w, d, h, deg = 0) => {
    const piece = G.piece();
    G.box(piece, [-w / 2, -d / 2, 0], [w / 2, d / 2, h], { radius: Math.min(0.05, h / 4) });
    const cap = Math.min(0.24, w * 0.22);
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -w / 2 : w / 2 - cap;
      G.line(piece, [x0, -d / 2, h + 0.005], [x0, d / 2, h + 0.005], 'detail');
    }
    placePiece(target, piece, deg, [x, y, z]);
  };

  const sot3 = (target, x, y, z, w, d, h, deg = 0) => {
    const piece = G.piece();
    G.box(piece, [-w / 2, -d / 2, 0.05], [w / 2, d / 2, h], { radius: 0.06 });
    G.box(piece, [-0.18, d / 2 - 0.05, 0], [0.18, d / 2 + 0.26, 0.18], { radius: 0.02, role: 'detail' });
    for (const lx of [-w * 0.3, w * 0.3]) {
      G.box(piece, [lx - 0.16, -d / 2 - 0.26, 0], [lx + 0.16, -d / 2 + 0.05, 0.18], { radius: 0.02, role: 'detail' });
    }
    placePiece(target, piece, deg, [x, y, z]);
  };

  // 1. PCB V2.21 (51.60 x 42.00 x 1.60 mm) — Back side faces +Z
  const pcb = make('pcb', 'PCB V2.21 (51.6 × 42 mm)', [0, 0, 0]);
  const hw = W / 2;
  const hh = H / 2;
  const rTop = 3.8;
  const rBot = 2.4;

  const outline = [];
  const arcPts = (cx, cy, r, a0, a1, n = 14) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((a1 - a0) * i) / n;
      outline.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
  };
  const notchCenters = [-16.51, -5.715, 5.715, 16.51];
  outline.push([-hw + rBot, -hh]);
  for (const nx of notchCenters) {
    outline.push([nx - 2.3, -hh], [nx - 1.5, -hh + 0.65], [nx + 1.5, -hh + 0.65], [nx + 2.3, -hh]);
  }
  outline.push([hw - rBot, -hh]);
  arcPts(hw - rBot, -hh + rBot, rBot, -Math.PI / 2, 0, 10);
  outline.push([hw, hh - rTop]);
  arcPts(hw - rTop, hh - rTop, rTop, 0, Math.PI / 2, 14);
  outline.push([-hw + rTop, hh]);
  arcPts(-hw + rTop, hh - rTop, rTop, Math.PI / 2, Math.PI, 14);
  outline.push([-hw, -hh + rBot]);
  arcPts(-hw + rBot, -hh + rBot, rBot, Math.PI, Math.PI * 1.5, 10);

  const ringXs = [-21.59, -11.43, 0, 11.43, 21.59];
  const ringY = -14.14;
  const micHole = [-8.0, 10.5];
  const holes = [
    ...ringXs.map((rx) => circle(rx, ringY, 2.0, 28)),
    circle(-24.26, -0.04, 0.55, 16),
    circle(24.26, -0.04, 0.55, 16),
    circle(-3.0, 15.2, 0.45, 14),
    circle(3.0, 15.2, 0.45, 14),
    circle(micHole[0], micHole[1], 0.42, 14),
    G.roundedRectangle(0.65, 1.15, 0.32, { center: [-4.3, 18.4], tolerance: 0.04 }),
    G.roundedRectangle(0.65, 1.15, 0.32, { center: [4.3, 18.4], tolerance: 0.04 }),
  ];

  G.merge(pcb, G.extrude(G.piece(), outline, { depth: PCB_H, holes, role: 'outline' }));

  // Back BLE PCB trace antenna (top-left) + USB/Touch/Test-point markings
  const antennaPts = [
    [-21.2, 11.2, TOP_Z], [-21.2, 14.5, TOP_Z], [-18.6, 14.5, TOP_Z],
    [-18.6, 12.2, TOP_Z], [-16.6, 12.2, TOP_Z], [-16.6, 15.4, TOP_Z],
    [-14.2, 15.4, TOP_Z], [-14.2, 13.0, TOP_Z],
  ];
  for (let i = 1; i < antennaPts.length; i++) {
    G.line(pcb, antennaPts[i - 1], antennaPts[i], 'detail');
  }
  const silkLeaders = [
    [[-12.2, 15.0], [-10.0, 15.0], [-8.8, 13.5]],
    [[-12.2, 13.4], [-9.6, 13.4]],
    [[3.5, 13.2], [5.8, 13.2], [7.2, 15.5]],
    [[11.0, 13.2], [13.5, 13.2], [15.5, 15.0]],
    [[-8.5, -10.8], [-3.2, -10.8], [-1.5, -5.2]],
    [[-8.5, -13.6], [-4.5, -13.6], [-2.5, -15.0]],
  ];
  for (const poly of silkLeaders) {
    for (let i = 1; i < poly.length; i++) {
      G.line(pcb, [...poly[i - 1], TOP_Z], [...poly[i], TOP_Z], 'detail');
    }
  }
  const testPoints = [
    [1.8, 14.2], [4.2, 14.8], [6.6, 13.0], [8.8, 13.6], [19.2, 9.8],
    [22.4, 5.2], [7.8, 1.5], [9.4, 0.2], [15.5, -2.2], [16.8, -5.0],
    [3.8, -3.5], [2.4, -5.2], [22.5, -6.5], [20.6, -10.2],
  ];
  for (const [tx, ty] of testPoints) {
    G.circle(pcb, [tx, ty, TOP_Z], 0.35, [0, 0, 1], { segments: 12, role: 'detail' });
  }
  // Silkscreen framing boxes for main ICs and acoustic port circle
  G.circle(pcb, [micHole[0], micHole[1], TOP_Z], 0.72, [0, 0, 1], { segments: 14, role: 'detail' });

  // 2. Edge connector & ENIG gold pads
  const edgePads = make('edge-pads', 'Edge connector & gold pads', [0, 0, 0]);
  for (const rx of ringXs) {
    const padOuter = circle(rx, ringY, 3.15, 28);
    const padInner = circle(rx, ringY, 2.00, 28);
    plate(edgePads, padOuter, PCB_H + 0.008, 0.03, [padInner]);
    G.circle(edgePads, [rx, ringY, PCB_H + 0.04], 2.55, [0, 0, 1], { segments: 24, role: 'detail' });
  }
  const fingerBanks = [-16.51, -5.715, 5.715, 16.51];
  for (const bx of fingerBanks) {
    for (let i = 0; i < 4; i++) {
      const fx = bx - 1.95 + i * 1.3;
      const finger = G.roundedRectangle(0.86, 4.4, 0.16, { center: [fx, -17.95], tolerance: 0.04 });
      plate(edgePads, finger, PCB_H + 0.008, 0.025);
    }
  }

  // 3. Main Silicon & Sensors (Back face +Z)
  const nrf52833 = make('nrf52833', 'nRF52833 BLE MCU (U2)', [0, 0, 21]);
  smdChip(nrf52833, -13.2, 2.5, TOP_Z, 7.0, 7.0, 0.85, 45, 14, 5.6, 0.32, 0.22);

  const nrf52820 = make('nrf52820', 'nRF52820 USB MCU (U5)', [0, 0, 21]);
  smdChip(nrf52820, 12.4, 3.0, TOP_Z, 5.0, 5.0, 0.85, 45, 10, 4.0, 0.30, 0.22);

  const lsm303agr = make('lsm303agr', 'LSM303AGR motion sensor (U6)', [0, 0, 17]);
  smdChip(lsm303agr, -18.0, -9.6, TOP_Z, 2.2, 2.2, 1.0, 0, 3, 1.3, 0.22, 0.24);

  const mic = make('microphone', 'SPU0410LR5H microphone (U4)', [0, 0, 23]);
  {
    const piece = G.piece();
    G.box(piece, [-1.88, -1.48, 0], [1.88, 1.48, 0.25], { radius: 0.08 });
    G.box(piece, [-1.72, -1.32, 0.25], [1.72, 1.32, 1.10], { radius: 0.14 });
    G.circle(piece, [0.95, 0, 1.11], 0.32, [0, 0, 1], { segments: 14, role: 'detail' });
    placePiece(mic, piece, 45, [micHole[0], micHole[1], TOP_Z]);
  }

  // 4. Speaker (MLT-8530, SP1 — 8.5 x 8.5 x 3.0 mm)
  const speaker = make('speaker', 'MLT-8530 speaker (SP1)', [0, 0, 29]);
  {
    const piece = G.piece();
    G.box(piece, [-4.25, -4.25, 0.05], [4.25, 4.25, 3.00], { radius: 0.45 });
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        G.box(piece, [sx * 3.7 - 0.8, sy * 3.7 - 0.8, 0], [sx * 3.7 + 0.8, sy * 3.7 + 0.8, 0.22], { radius: 0.06, role: 'detail' });
      }
    }
    G.lathe(piece, [[0, 1.85], [0.22, 1.85], [0.22, 1.1], [0, 1.1]], { axis: 'z', at: [0, 0, 2.82], segments: 32, creaseAngle: 25 });
    G.circle(piece, [0, 0, 3.02], 2.9, [0, 0, 1], { segments: 36, role: 'detail' });
    placePiece(speaker, piece, 45, [-0.5, 1.2, TOP_Z]);
  }

  // 5. Micro-USB Type-AB Port (J3)
  const usb = make('usb', 'Micro-USB Type-AB port (J3)', [0, 5, 27]);
  {
    const piece = G.piece();
    // Hollow metal shell (open at +Y board edge), roof latch windows, tongue and 5 contacts
    const uw = 7.5;
    const ud = 5.0;
    const uh = 2.55;
    G.box(piece, [-uw / 2, -ud / 2, 0], [uw / 2, ud / 2, 0.22], { radius: 0.06 });
    const roofPlate = G.extrude(G.piece(), rect(0, 0, uw, ud), {
      depth: 0.22,
      holes: [rect(-1.7, 0.3, 1.1, 0.75), rect(1.7, 0.3, 1.1, 0.75)],
    });
    G.transform(roofPlate, { origin: [0, 0, uh - 0.22] });
    G.merge(piece, roofPlate);
    G.box(piece, [-uw / 2, -ud / 2, 0.22], [-uw / 2 + 0.24, ud / 2, uh - 0.22], { radius: 0.04 });
    G.box(piece, [uw / 2 - 0.24, -ud / 2, 0.22], [uw / 2, ud / 2, uh - 0.22], { radius: 0.04 });
    G.box(piece, [-uw / 2 + 0.24, -ud / 2, 0.22], [uw / 2 - 0.24, -ud / 2 + 0.24, uh - 0.22], { radius: 0.04 });
    // Insulated tongue + 5 gold contacts
    G.box(piece, [-2.3, -1.9, 1.0], [2.3, 1.9, 1.45], { radius: 0.08 });
    for (let i = -2; i <= 2; i++) {
      G.box(piece, [i * 0.65 - 0.14, -2.7, 0.02], [i * 0.65 + 0.14, -1.9, 0.22], { radius: 0.02, role: 'detail' });
      G.box(piece, [i * 0.65 - 0.12, -0.5, 1.46], [i * 0.65 + 0.12, 1.7, 1.54], { radius: 0.02, role: 'detail' });
    }
    // 4 retention solder tabs
    for (const sx of [-1, 1]) {
      for (const sy of [-1.4, 1.3]) {
        G.box(piece, [sx * (uw / 2 + 0.25) - 0.25, sy - 0.45, 0], [sx * (uw / 2 + 0.25) + 0.25, sy + 0.45, 0.25], { radius: 0.03, role: 'detail' });
      }
    }
    placePiece(usb, piece, 0, [-0.5, 18.8, TOP_Z]);
  }

  // 6. Battery JST 2-Pin Connector (J2 — 5.50 mm rear profile height)
  const batteryJst = make('battery-jst', 'Battery JST 2-pin port (J2)', [0, 0, 29]);
  {
    const jw = 7.8;
    const jd = 6.2;
    const jh = 5.50;
    const wall = 0.85;
    // Open U-shaped shrouded housing facing +Y
    const piece2 = G.piece();
    G.box(piece2, [-jw / 2, -jd / 2, 0], [jw / 2, jd / 2, wall], { radius: 0.12 });
    G.box(piece2, [-jw / 2, -jd / 2, wall], [-jw / 2 + wall, jd / 2, jh], { radius: 0.1 });
    G.box(piece2, [jw / 2 - wall, -jd / 2, wall], [jw / 2, jd / 2, jh], { radius: 0.1 });
    G.box(piece2, [-jw / 2 + wall, -jd / 2, wall], [jw / 2 - wall, -jd / 2 + wall, jh], { radius: 0.1 });
    G.box(piece2, [-jw / 2 + wall, -jd / 2 + wall, jh - wall], [jw / 2 - wall, jd / 2, jh], { radius: 0.1 });
    // Polarizing ribs on rear wall face
    for (const rx of [-1.6, 1.6]) {
      G.box(piece2, [rx - 0.28, -jd / 2 - 0.12, 1.6], [rx + 0.28, -jd / 2, jh - 0.5], { radius: 0.04, role: 'detail' });
    }
    // Two internal 2.0 mm pitch square pins + SMT solder tails
    for (const px of [-1.0, 1.0]) {
      G.box(piece2, [px - 0.25, -jd / 2 - 0.65, 0], [px + 0.25, -jd / 2 + 0.2, 0.28], { radius: 0.03, role: 'detail' });
      G.box(piece2, [px - 0.25, -jd / 2 + wall, 2.3], [px + 0.25, jd / 2 - 0.5, 2.8], { radius: 0.04, role: 'detail' });
    }
    // Two side solder mounting flanges
    for (const sx of [-1, 1]) {
      G.box(piece2, [sx * (jw / 2 + 0.35) - 0.35, -1.2, 0], [sx * (jw / 2 + 0.35) + 0.35, 1.2, 0.3], { radius: 0.04, role: 'detail' });
    }
    placePiece(batteryJst, piece2, 0, [17.5, 17.8, TOP_Z]);
  }

  // 7. Reset Tactile Switch (SW3)
  const resetSw = make('reset-switch', 'Reset switch (SW3)', [0, 0, 26]);
  {
    const piece = G.piece();
    G.box(piece, [-2.6, -1.8, 0.06], [2.6, 1.8, 1.35], { radius: 0.14 });
    G.lathe(piece, [[0, 0], [0, 1.05], [0.75, 1.05], [0.75, 0]], { axis: 'z', at: [0, 0, 1.35], segments: 28, creaseAngle: 25 });
    for (const sx of [-1, 1]) {
      for (const sy of [-1.2, 1.2]) {
        G.box(piece, [sx * 2.8 - 0.28, sy - 0.35, 0], [sx * 2.8 + 0.28, sy + 0.35, 0.26], { radius: 0.03, role: 'detail' });
      }
    }
    placePiece(resetSw, piece, 0, [7.6, 18.2, TOP_Z]);
  }

  // 8. 32 MHz Crystals (X1, X2 — 3.2 x 2.5 x 0.6 mm 4-Pad)
  const crystals = make('crystals', '32 MHz crystals (X1, X2)', [0, 0, 10]);
  for (const [cx, cy, deg] of [[-19.5, -2.5, 45], [16.5, 9.5, 45]]) {
    const piece = G.piece();
    G.box(piece, [-1.6, -1.25, 0], [1.6, 1.25, 0.22], { radius: 0.08 });
    G.box(piece, [-1.42, -1.08, 0.22], [1.42, 1.08, 0.60], { radius: 0.12 });
    placePiece(crystals, piece, deg, [cx, cy, TOP_Z]);
  }

  // 9. Status & Power LEDs (D61 Yellow 0603, D70 Red side-view)
  const statusLeds = make('status-leds', 'Status & power LEDs (D61, D70)', [0, 0, 14]);
  passive(statusLeds, 4.6, 15.6, TOP_Z, 1.6, 0.8, 0.65, 0);
  passive(statusLeds, 2.8, 17.0, TOP_Z, 2.0, 1.0, 1.05, 90);

  // 10. Power LDO Regulator, Diodes & Transistors (U3, D1–D74, T1–T7)
  const powerProt = make('power-protection', '3.3 V LDO, diodes & transistors (U3)', [0, 0, 13]);
  // U3: NCP114BMX330TCG 3.3V LDO (1.0 x 1.0 x 0.55 mm)
  smdChip(powerProt, 14.8, 11.8, TOP_Z, 1.2, 1.2, 0.55, 0, 2, 0.6, 0.18, 0.2);
  // D51, D57, D59 Schottky diodes near JST/USB power
  passive(powerProt, 11.4, 15.6, TOP_Z, 2.2, 1.2, 0.95, 90);
  passive(powerProt, 13.8, 14.8, TOP_Z, 2.2, 1.2, 0.95, 90);
  passive(powerProt, -6.2, 16.5, TOP_Z, 2.2, 1.2, 0.95, 0);
  // D62 ESD protection & D71-D74 TVS diodes + D1, D5
  smdChip(powerProt, -4.4, 15.2, TOP_Z, 1.6, 1.2, 0.55, 0, 3, 0.9, 0.18, 0.18);
  for (const [dx, dy, deg] of [[-7.6, 15.2, 0], [-7.6, 16.8, 0], [18.8, 11.8, 90], [20.4, 11.8, 90], [10.8, 10.5, 0], [1.8, 10.2, 90]]) {
    passive(powerProt, dx, dy, TOP_Z, 1.0, 0.6, 0.45, deg);
  }
  // T1-T5, T7 transistors & MOSFET (kept clear of SPEAKER silkscreen)
  for (const [tx, ty, deg] of [[18.2, 3.8, 0], [18.2, 1.2, 180], [4.2, 4.6, 90], [-5.2, 4.8, 270], [-14.2, -5.8, 0], [-21.0, -6.6, 180]]) {
    sot3(powerProt, tx, ty, TOP_Z, 1.6, 1.1, 0.68, deg);
  }

  // 11. Passives (Inductors L1–L7, Capacitors C1–C59, Resistors R1–R63)
  const passives = make('passives', 'Inductors, caps & resistors', [0, 0, 8]);
  // L5 CMC (1210) & L1/L2 (0603) & L3/L7 RF inductors (0402)
  passive(passives, -2.5, 13.8, TOP_Z, 3.2, 2.5, 1.45, 0);
  passive(passives, 9.2, 9.2, TOP_Z, 1.6, 0.8, 0.80, 90);
  passive(passives, 15.6, 7.6, TOP_Z, 1.6, 0.8, 0.80, 0);
  passive(passives, -17.2, 8.8, TOP_Z, 1.0, 0.5, 0.50, 45);
  passive(passives, -18.6, 7.6, TOP_Z, 1.0, 0.5, 0.50, 45);
  // Bulk 0603/0805 capacitors & resistors (C21, C39, R59, R16)
  passive(passives, -13.0, 9.6, TOP_Z, 1.6, 0.8, 0.80, 0);
  passive(passives, 20.5, 6.2, TOP_Z, 1.6, 0.8, 0.80, 90);
  passive(passives, -22.2, 4.5, TOP_Z, 2.0, 1.25, 0.60, 0);
  // Representative 0402 decoupling & bias clusters (kept clear of silkscreen text)
  const passiveCoords = [
    [-19.8, 5.2, 45], [-19.0, 6.0, 45], [-17.4, -5.2, 45], [-16.2, -6.4, 45],
    [-8.6, -2.6, 45], [-7.4, -1.4, 45], [-9.4, 7.2, 45], [-11.8, -4.6, 45],
    [-14.6, 7.6, 45], [-15.6, 8.6, 45], [-5.2, 9.6, 45], [-4.2, 10.6, 45],
    [6.6, 6.8, 45], [7.6, 7.8, 45], [8.8, -1.8, 45], [9.8, -2.8, 45],
    [15.6, -0.8, 45], [16.6, 0.2, 45], [17.4, -2.2, 90], [18.8, -2.2, 90],
    [6.6, 11.2, 0], [8.2, 11.2, 0], [11.8, 11.6, 90], [12.8, 11.6, 90],
    [4.4, 1.2, 0], [5.8, 1.2, 0], [6.6, -1.2, 90], [7.6, -1.2, 90],
    [-15.2, -8.4, 90], [-13.8, -8.4, 90], [-21.4, -10.4, 0], [-21.4, -8.8, 0],
    [-12.2, -7.0, 0], [-16.0, -11.4, 0], [12.6, -4.0, 0], [14.2, -4.0, 0],
    [14.2, -5.4, 0], [15.8, -5.4, 0], [17.2, -5.4, 0], [12.6, -5.4, 0],
  ];
  for (const [px, py, deg] of passiveCoords) {
    passive(passives, px, py, TOP_Z, 1.0, 0.5, 0.42, deg);
  }

  // 12. Front-side components (face -Z, explode downward -Z cleanly clear of PCB)
  const ledMatrix = make('led-matrix', '5×5 LED matrix (D2–D50)', [0, 0, -29]);
  const ledXs = [-8.0, -4.0, 0.0, 4.0, 8.0];
  const ledYs = [-9.0, -5.0, -1.0, 3.0, 7.0];
  for (const lx of ledXs) {
    for (const ly of ledYs) {
      G.box(ledMatrix, [lx - 0.4, ly - 0.8, BOT_Z - 0.35], [lx + 0.4, ly + 0.8, BOT_Z], { radius: 0.04 });
      G.lathe(ledMatrix, [[0, 0], [0, 0.36], [0.32, 0.36], [0.46, 0.22], [0.46, 0]], {
        axis: 'z',
        at: [lx, ly, BOT_Z - 0.82],
        segments: 16,
        creaseAngle: 25,
      });
    }
  }

  const frontButtons = make('front-buttons', 'Buttons A & B (SW1, SW2)', [0, 0, -26]);
  // CAD: Button A & B at x = ±19.94, y = -0.04, 4.55 mm forward protrusion (-Z)
  for (const bx of [-19.94, 19.94]) {
    const by = -0.04;
    G.box(frontButtons, [bx - 3.0, by - 3.0, BOT_Z - 2.6], [bx + 3.0, by + 3.0, BOT_Z], { radius: 0.2 });
    G.lathe(frontButtons, [[0, 0], [0, 1.65], [1.95, 1.65], [1.95, 0]], {
      axis: 'z',
      at: [bx, by, BOT_Z - 4.55],
      segments: 28,
      creaseAngle: 25,
    });
    for (const sx of [-1, 1]) {
      for (const sy of [-1.8, 1.8]) {
        G.box(frontButtons, [bx + sx * 3.15 - 0.3, by + sy - 0.4, BOT_Z - 0.45], [bx + sx * 3.15 + 0.3, by + sy + 0.4, BOT_Z], { radius: 0.04, role: 'detail' });
      }
    }
  }

  const trails = [
    { a: [-0.5, 1.2, TOP_Z], b: [-0.5, 1.2, TOP_Z], from: 'mb-speaker', to: 'mb-pcb' },
    { a: [-13.2, 2.5, TOP_Z], b: [-13.2, 2.5, TOP_Z], from: 'mb-nrf52833', to: 'mb-pcb' },
    { a: [12.4, 3.0, TOP_Z], b: [12.4, 3.0, TOP_Z], from: 'mb-nrf52820', to: 'mb-pcb' },
    { a: [-18.0, -9.6, TOP_Z], b: [-18.0, -9.6, TOP_Z], from: 'mb-lsm303agr', to: 'mb-pcb' },
    { a: [micHole[0], micHole[1], TOP_Z], b: [micHole[0], micHole[1], TOP_Z], from: 'mb-microphone', to: 'mb-pcb' },
    { a: [-0.5, 18.8, TOP_Z], b: [-0.5, 18.8, TOP_Z], from: 'mb-usb', to: 'mb-pcb' },
    { a: [17.5, 17.8, TOP_Z], b: [17.5, 17.8, TOP_Z], from: 'mb-battery-jst', to: 'mb-pcb' },
    { a: [7.6, 18.2, TOP_Z], b: [7.6, 18.2, TOP_Z], from: 'mb-reset-switch', to: 'mb-pcb' },
    { a: [-19.94, -0.04, BOT_Z], b: [-19.94, -0.04, BOT_Z], from: 'mb-front-buttons', to: 'mb-pcb' },
    { a: [19.94, -0.04, BOT_Z], b: [19.94, -0.04, BOT_Z], from: 'mb-front-buttons', to: 'mb-pcb' },
    { a: [0, -1.0, BOT_Z], b: [0, -1.0, BOT_Z], from: 'mb-led-matrix', to: 'mb-pcb' },
  ];

  const result = TechnicalProjection.render(parts, { ...options, camera, trails });

  // Plane-projected silkscreen labels on the PCB back face
  const silk = (text, x, y, size, deg = 0, weight = 600) => {
    const p = TechnicalProjection.project([x, y, TOP_Z + 0.015], camera);
    const o = TechnicalProjection.project([0, 0, 0], camera);
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    const u = TechnicalProjection.project([c, s, 0], camera);
    const v = TechnicalProjection.project([s, -c, 0], camera);
    const a = (u[0] - o[0]) * result.scale;
    const b = (u[1] - o[1]) * result.scale;
    const cc = (v[0] - o[0]) * result.scale;
    const d = (v[1] - o[1]) * result.scale;
    const tx = result.offset[0] + p[0] * result.scale;
    const ty = result.offset[1] + p[1] * result.scale;
    return `<text data-surface-text="" data-ink-fill="" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-weight="${weight}" font-size="${size}" fill="#303030" transform="matrix(${a} ${b} ${cc} ${d} ${tx} ${ty})">${text}</text>`;
  };

  const silkscreen =
    silk('micro:bit', 7.2, -9.2, 2.3, 0, 700) +
    silk('BBC', 7.2, -4.4, 1.5, 0, 700) +
    silk('V2', 20.6, -9.5, 1.5, 0, 700) +
    silk('FCC ID: 2AKFPMB0200', -19.8, 16.0, 0.9, 32, 500) +
    silk('BLE ANTENNA', -13.0, 14.0, 0.72, 0, 600) +
    silk('USB', -12.6, 16.8, 0.75, 0, 600) +
    silk('SPEAKER', -11.5, -10.8, 0.85, 0, 600) +
    silk('3V', 23.6, 17.2, 1.1, 0, 700);

  result.markup = result.markup.replace(
    /(<g id="[^"]+" data-item="mb-pcb"[^>]*>)(.*?)(<\/g>)/s,
    (_, open, body, close) => open + body + silkscreen + close
  );

  return result;
};

self.DrawingModels ??= {};
self.DrawingModels.sg90 = (parameters, options) => {
  const G = TechnicalGeometry;
  const parts = [];
  const TAU = Math.PI * 2;
  const camera = { azimuth: -124, elevation: 28, roll: 0 };

  const hornAngle = parameters?.hornAngle ?? 0;
  if (!Number.isFinite(hornAngle) || hornAngle < -90 || hornAngle > 90) {
    throw Error('Servo angle must be -90 to 90 degrees');
  }

  const W = 22.5;
  const D = 11.8;
  const X_OUT = -5.35;
  const X_MOTOR = 6.6;
  const PIN1 = [3.3, 1.8];
  const PIN2 = [0.45, 0];

  const make = (id, name, explosion = [0, 0, 0]) => {
    const p = G.part(`sg90-${id}`, name, explosion);
    parts.push(p);
    return p;
  };

  const circle = (cx, cy, r, n = 28) =>
    Array.from({ length: n }, (_, i) => [
      cx + r * Math.cos((i * TAU) / n),
      cy + r * Math.sin((i * TAU) / n),
    ]);

  const plate = (target, profile, z, depth, holes = [], creaseAngle = 25, role = 'edge') => {
    const piece = G.extrude(G.piece(), profile, { depth, holes, creaseAngle, role });
    G.transform(piece, { origin: [0, 0, z] });
    G.merge(target, piece);
  };

  const rotAround = (piece, cx, cy, deg) => {
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    // Rotate around (cx, cy, 0) in Z
    const dx = cx - (c * cx - s * cy);
    const dy = cy - (s * cx + c * cy);
    G.transform(piece, {
      origin: [dx, dy, 0],
      xAxis: [c, s, 0],
      yAxis: [-s, c, 0],
      zAxis: [0, 0, 1],
    });
  };

  const gearOutline = (cx, cy, teeth, rPitch, addendum, dedendum, phase = 0) => {
    const pts = [];
    const da = TAU / teeth;
    const rRoot = rPitch - dedendum;
    const rTip = rPitch + addendum;
    for (let i = 0; i < teeth; i++) {
      const a = phase + i * da;
      for (const [ang, rad] of [
        [a - 0.36 * da, rRoot],
        [a - 0.17 * da, rTip],
        [a + 0.17 * da, rTip],
        [a + 0.36 * da, rRoot],
      ]) {
        pts.push([cx + rad * Math.cos(ang), cy + rad * Math.sin(ang)]);
      }
    }
    return pts;
  };

  const spurGear = (target, cx, cy, z, h, teeth, rPitch, addendum, dedendum, boreR = 0.78, phase = 0) => {
    const out = gearOutline(cx, cy, teeth, rPitch, addendum, dedendum, phase);
    const holes = boreR > 0 ? [circle(cx, cy, boreR, 20)] : [];
    plate(target, out, z, h, holes, 12);
    G.circle(target, [cx, cy, z + h + 0.01], rPitch - dedendum * 1.15, [0, 0, 1], { segments: 32, role: 'detail' });
  };

  const bossLobeProfile = (inset = 0) => {
    const rBoss = 5.9 - inset;
    const rLobe = 2.5 - inset;
    const theta = Math.asin(rLobe / rBoss);
    const pts = [];
    const nBoss = 36;
    for (let i = 0; i <= nBoss; i++) {
      const a = theta + ((TAU - 2 * theta) * i) / nBoss;
      pts.push([X_OUT + rBoss * Math.cos(a), rBoss * Math.sin(a)]);
    }
    const nLobe = 20;
    for (let i = 0; i <= nLobe; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / nLobe;
      pts.push([0.15 + rLobe * Math.cos(a), rLobe * Math.sin(a)]);
    }
    return pts;
  };

  // 1. Horn screw (M2) & Servo horn (32 mm double arm)
  const hornScrew = make('horn-screw', 'Horn screw (M2)', [0, 0, 58]);
  {
    const flipped = G.piece();
    G.screw(flipped, { length: 4.4, radius: 0.72, headRadius: 1.55, headHeight: 0.9, pitch: 0.55 });
    G.transform(flipped, {
      origin: [X_OUT, 0, 30.35],
      xAxis: [0, 0, -1],
      yAxis: [0, 1, 0],
      zAxis: [1, 0, 0],
    });
    G.merge(hornScrew, flipped);
  }

  const horn = make('horn', 'Servo horn (32 mm)', [0, 0, 50]);
  {
    const piece = G.piece();
    // Tapered 32 mm double arm profile + center hub collar
    const rTip = 1.65;
    const rMid = 3.6;
    const armPts = [];
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 + (Math.PI * i) / 12;
      armPts.push([14.35 + rTip * Math.cos(a), rTip * Math.sin(a)]);
    }
    armPts.push([3.2, 2.7], [0, rMid], [-3.2, 2.7]);
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI / 2 + (Math.PI * i) / 12;
      armPts.push([-14.35 + rTip * Math.cos(a), rTip * Math.sin(a)]);
    }
    armPts.push([-3.2, -2.7], [0, -rMid], [3.2, -2.7]);
    const armWorld = armPts.map(([px, py]) => [X_OUT + px, py]);
    const linkHoles = [];
    for (const d of [-14.0, -11.7, -9.4, -7.1, -4.8, 4.8, 7.1, 9.4, 11.7, 14.0]) {
      linkHoles.push(circle(X_OUT + d, 0, 0.5, 14));
    }
    linkHoles.push(circle(X_OUT, 0, 1.0, 18));
    plate(piece, armWorld, 28.4, 1.4, linkHoles, 25);
    // Center stepped spline boss below arm
    plate(piece, circle(X_OUT, 0, 3.6, 36), 26.8, 1.6, [circle(X_OUT, 0, 2.35, 28)], 25);
    // Upper counterbore ring
    G.circle(piece, [X_OUT, 0, 29.82], 2.1, [0, 0, 1], { segments: 28, role: 'detail' });
    rotAround(piece, X_OUT, 0, hornAngle);
    G.merge(horn, piece);
  }

  // 2. Top Gearbox Cover (z = 20.5 to 26.7)
  const topCase = make('top-case', 'Top gearbox cover', [0, 0, 39]);
  {
    const outerRect = G.roundedRectangle(W, D, 0.35, { tolerance: 0.04 });
    const innerRect = G.roundedRectangle(W - 1.6, D - 1.6, 0.25, { tolerance: 0.04 });
    // Lower skirt wall (20.5 to 22.0)
    plate(topCase, outerRect, 20.5, 1.5, [innerRect], 25);
    // Top deck with boss opening (22.0 to 22.7)
    const deckHole = bossLobeProfile(0.75);
    plate(topCase, outerRect, 22.0, 0.7, [deckHole], 25);
    // Raised Ø11.8 boss + 5.0 mm lobe wall (22.7 to 25.9)
    const bossOuter = bossLobeProfile(0);
    const bossInner = bossLobeProfile(0.75);
    plate(topCase, bossOuter, 22.7, 3.2, [bossInner], 25);
    // Top cap roof with Ø4.85 output shaft bore (25.9 to 26.7)
    plate(topCase, bossOuter, 25.9, 0.8, [circle(X_OUT, 0, 2.48, 32)], 25);
    // Subtle collar rim around output bore
    G.circle(topCase, [X_OUT, 0, 26.72], 3.1, [0, 0, 1], { segments: 32, role: 'detail' });
  }

  // 3. Internal 4-Stage Gear Train & Dowel Pins (fits inside z = 20.5..25.8)
  const outputGear = make('output-gear', 'Output gear & 20T spline', [0, 0, 25]);
  {
    const piece = G.piece();
    // Main 34-tooth output spur gear (R_pitch = 4.45 mm, z = 23.0..24.6)
    spurGear(piece, X_OUT, 0, 23.0, 1.6, 34, 4.45, 0.25, 0.28, 0.9);
    // Upper bearing shoulder (24.6..26.7)
    plate(piece, circle(X_OUT, 0, 2.38, 32), 24.6, 2.1, [circle(X_OUT, 0, 0.85, 18)], 25);
    // 20-tooth splined output shaft (Ø4.6 mm, z = 26.7..30.2) with Ø1.7 center bore
    const spline = gearOutline(X_OUT, 0, 20, 2.22, 0.12, 0.14);
    plate(piece, spline, 26.7, 3.5, [circle(X_OUT, 0, 0.85, 18)], 10);
    // Lower potentiometer drive collar + mechanical stop tab
    plate(piece, circle(X_OUT, 0, 2.2, 24), 21.6, 1.4, [circle(X_OUT, 0, 1.2, 16)], 25);
    G.box(piece, [X_OUT + 2.0, -0.7, 22.2], [X_OUT + 3.8, 0.7, 23.0], { radius: 0.08, role: 'detail' });
    rotAround(piece, X_OUT, 0, hornAngle);
    G.merge(outputGear, piece);
  }

  const gear2 = make('gear-2', 'Compound gear 2 (20T/11T)', [0, 0, 18]);
  {
    // Lower large wheel fits inside main deck (z = 21.4..22.4); upper pinion fits inside lobe (z = 22.4..24.6)
    spurGear(gear2, PIN2[0], PIN2[1], 21.4, 1.0, 20, 2.30, 0.20, 0.22, 0.78);
    spurGear(gear2, PIN2[0], PIN2[1], 22.4, 2.2, 11, 1.35, 0.22, 0.24, 0.78, 0.15);
  }

  const gear1 = make('gear-1', 'Compound gear 1 (24T/10T)', [0, 0, 11]);
  {
    // Fits completely under main deck ceiling (z = 20.6..22.2)
    spurGear(gear1, PIN1[0], PIN1[1], 20.6, 0.9, 24, 2.70, 0.20, 0.22, 0.78);
    spurGear(gear1, PIN1[0], PIN1[1], 21.5, 1.0, 10, 1.10, 0.20, 0.22, 0.78, 0.2);
  }

  const pins = make('pins', 'Gearbox dowel pins (×2)', [0, 0, 14]);
  for (const [px, py] of [PIN1, PIN2]) {
    G.lathe(pins, [[0, 0], [0, 0.72], [4.2, 0.72], [4.2, 0]], {
      axis: 'z',
      at: [px, py, 20.2],
      segments: 20,
      creaseAngle: 25,
    });
  }

  const pinion = make('pinion', 'Motor pinion (10T)', [0, 0, 6]);
  {
    spurGear(pinion, X_MOTOR, 0, 20.6, 1.2, 10, 1.10, 0.20, 0.22, 0.52);
  }

  // 4. Main Housing & Mounting Ears (Anchor: z = 4.2 to 20.5)
  const midCase = make('mid-case', 'Main housing & mounting ears', [0, 0, 0]);
  {
    const outerRect = G.roundedRectangle(W, D, 0.35, { tolerance: 0.04 });
    const innerRect = G.roundedRectangle(W - 2.0, D - 2.0, 0.25, { tolerance: 0.04 });
    // Main hollow walls (z = 4.2..19.5)
    plate(midCase, outerRect, 4.2, 15.3, [innerRect], 25, 'outline');
    // Internal upper gearbox deck floor with shaft bores (z = 19.5..20.5)
    plate(
      midCase,
      outerRect,
      19.5,
      1.0,
      [
        circle(X_OUT, 0, 2.4, 28),
        circle(X_MOTOR, 0, 1.6, 20),
        circle(PIN1[0], PIN1[1], 0.8, 16),
        circle(PIN2[0], PIN2[1], 0.8, 16),
      ],
      25
    );
    // Mounting ears at z = 15.9..18.4 (4.7 mm overhang each side, Ø2.0 keyhole slot)
    for (const side of [-1, 1]) {
      const earX0 = side * (W / 2 - 0.1);
      const earX1 = side * (W / 2 + 4.7);
      const hx = side * 13.75; // 27.5 mm center-to-center
      const slotHalf = 0.65; // 1.3 mm slot
      const rH = 1.0; // Ø2.0 mm hole
      const pts = [];
      const xStart = Math.min(earX0, earX1);
      const xEnd = Math.max(earX0, earX1);
      if (side === 1) {
        pts.push([earX0, -D / 2], [earX1, -D / 2], [earX1, -slotHalf], [hx + 0.76, -slotHalf]);
        for (let i = 0; i <= 16; i++) {
          const a = -0.71 + ((TAU - 2 * 0.71) * -i) / 16;
          pts.push([hx + rH * Math.cos(a), rH * Math.sin(a)]);
        }
        pts.push([hx + 0.76, slotHalf], [earX1, slotHalf], [earX1, D / 2], [earX0, D / 2]);
      } else {
        pts.push([earX0, D / 2], [earX1, D / 2], [earX1, slotHalf], [hx - 0.76, slotHalf]);
        for (let i = 0; i <= 16; i++) {
          const a = Math.PI - 0.71 + ((TAU - 2 * 0.71) * -i) / 16;
          pts.push([hx + rH * Math.cos(a), rH * Math.sin(a)]);
        }
        pts.push([hx - 0.76, -slotHalf], [earX1, -slotHalf], [earX1, -D / 2], [earX0, -D / 2]);
      }
      plate(midCase, pts, 15.9, 2.5, [], 25);
      // Side vertical rib below mounting ear (seen in isometric CAD)
      const rx0 = side === 1 ? W / 2 : -W / 2 - 0.7;
      G.box(midCase, [rx0, -0.7, 13.4], [rx0 + 0.7, 0.7, 15.9], { radius: 0.08, role: 'detail' });
    }
  }

  // 5. Internal Electrics (drop cleanly below mid-case along -Z)
  const motor = make('motor', 'Brushed DC motor', [0, 0, -24]);
  {
    // Miniature flat-sided brushed DC motor at x = +6.6, y = 0, z = 6.8..19.2
    const motorProf = [];
    const rm = 4.8;
    const flatY = 4.2;
    const th = Math.asin(flatY / rm);
    for (let i = 0; i <= 12; i++) {
      const a = -th + ((2 * th) * i) / 12;
      motorProf.push([X_MOTOR + rm * Math.cos(a), rm * Math.sin(a)]);
    }
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI - th + ((2 * th) * i) / 12;
      motorProf.push([X_MOTOR + rm * Math.cos(a), rm * Math.sin(a)]);
    }
    plate(motor, motorProf, 7.2, 11.8, [], 25);
    // Plastic brush endbell + copper terminals at bottom (z = 6.0..7.2)
    plate(motor, motorProf.map(([px, py]) => [X_MOTOR + (px - X_MOTOR) * 0.96, py * 0.96]), 6.0, 1.2, [], 25);
    for (const ty of [-2.4, 2.4]) {
      G.box(motor, [X_MOTOR - 0.5, ty - 0.25, 4.8], [X_MOTOR + 0.5, ty + 0.25, 6.0], { radius: 0.03, role: 'detail' });
    }
    // Top bearing boss + motor shaft extending up into pinion
    G.lathe(motor, [[0, 0], [0, 1.6], [0.8, 1.6], [0.8, 0.5], [3.6, 0.5], [3.6, 0]], {
      axis: 'z',
      at: [X_MOTOR, 0, 19.0],
      segments: 24,
      creaseAngle: 25,
    });
  }

  const pot = make('potentiometer', 'Feedback potentiometer', [0, 0, -25]);
  {
    // Coaxial under output shaft (x = -5.35, y = 0, z = 11.5..18.5)
    G.lathe(pot, [[0, 0], [0, 4.0], [3.2, 4.0], [3.2, 2.2], [4.2, 2.2], [4.2, 1.15], [7.8, 1.15], [7.8, 0]], {
      axis: 'z',
      at: [X_OUT, 0, 11.5],
      segments: 32,
      creaseAngle: 25,
    });
    // 3 solder leads down to control PCB
    for (const lx of [-2.2, 0, 2.2]) {
      G.box(pot, [X_OUT + lx - 0.22, -3.5, 6.0], [X_OUT + lx + 0.22, -3.1, 11.6], { radius: 0.03, role: 'detail' });
    }
  }

  const pcb = make('pcb', 'Control PCB & driver IC', [0, 0, -35]);
  {
    const pw = 17.6;
    const pd = 9.0;
    plate(pcb, G.roundedRectangle(pw, pd, 0.4, { tolerance: 0.04 }), 5.0, 1.0, [], 25);
    // Servo controller SOIC-8 IC + H-bridge components on top
    G.box(pcb, [-1.5, -2.0, 6.0], [2.5, 2.0, 7.1], { radius: 0.08 });
    for (let i = 0; i < 4; i++) {
      const lx = -0.9 + i * 0.95;
      for (const sy of [-1, 1]) {
        G.box(pcb, [lx - 0.16, sy * 2.35 - 0.35, 6.0], [lx + 0.16, sy * 2.35 + 0.35, 6.25], { radius: 0.02, role: 'detail' });
      }
    }
    // SMD capacitors/resistors
    for (const [cx, cy] of [[-4.8, 1.8], [-4.8, -1.5], [4.6, 2.0], [4.6, -1.6]]) {
      G.box(pcb, [cx - 0.8, cy - 0.45, 6.0], [cx + 0.8, cy + 0.45, 6.55], { radius: 0.04 });
    }
    // Cable solder pads at -X end
    for (const py of [-1.8, 0, 1.8]) {
      G.circle(pcb, [-7.5, py, 6.02], 0.55, [0, 0, 1], { segments: 12, role: 'detail' });
    }
  }

  // 6. 3-Wire Servo Cable & 3-Pin Dupont Connector
  const cable = make('cable', '3-wire cable & Dupont plug', [0, 0, -35]);
  {
    // 3-wire ribbon sweeping out from -X PCB edge through bottom strain relief to Dupont plug
    const path = [
      [-8.5, 0, 5.2],
      [-11.8, 0, 3.6],
      [-18.5, -1.4, 3.2],
      [-26.0, -3.0, 3.0],
      [-33.0, -3.5, 3.0],
    ];
    for (const off of [-1.05, 0, 1.05]) {
      const pWire = path.map(([wx, wy, wz]) => [wx, wy + off, wz]);
      const sec = Array.from({ length: 12 }, (_, i) => [0.46 * Math.cos((i * TAU) / 12), 0.46 * Math.sin((i * TAU) / 12)]);
      G.sweep(cable, pWire, sec, { closed: false, lines: 'ends' });
    }
    // 3-pin female 2.54 mm Dupont plug housing
    const px0 = -45.5;
    const py0 = -3.5;
    const pz0 = 1.75;
    G.box(cable, [px0, py0 - 3.8, pz0], [-33.0, py0 + 3.8, pz0 + 2.5], { radius: 0.14 });
    // 3 recessed contact latch windows on top face
    for (const ky of [-2.4, 0, 2.4]) {
      G.box(cable, [px0 + 3.2, py0 + ky - 0.6, pz0 + 2.45], [px0 + 6.4, py0 + ky + 0.6, pz0 + 2.55], { radius: 0.04, role: 'detail' });
    }
  }

  // 7. Bottom Cover & 4 Case Screws
  const bottomCase = make('bottom-case', 'Bottom cover', [0, 0, -47]);
  {
    const outerRect = G.roundedRectangle(W, D, 0.35, { tolerance: 0.04 });
    const innerRect = G.roundedRectangle(W - 2.0, D - 2.0, 0.25, { tolerance: 0.04 });
    // Hollow lower wall (z = 0.8..4.2)
    plate(bottomCase, outerRect, 0.8, 3.4, [innerRect], 25);
    // Solid bottom plate with 4 corner screw bores (z = 0..0.8)
    const cornerHoles = [
      [-9.5, -4.2], [-9.5, 4.2], [9.5, -4.2], [9.5, 4.2],
    ].map(([hx, hy]) => circle(hx, hy, 0.85, 16));
    plate(bottomCase, outerRect, 0.0, 0.8, cornerHoles, 25, 'outline');
    // Cable exit strain-relief slot collar on -X wall aligned with cable exit
    G.box(bottomCase, [-W / 2 - 0.8, -2.2, 2.6], [-W / 2, 2.2, 4.6], { radius: 0.12 });
  }

  const caseScrews = make('case-screws', 'Case screws (×4)', [0, 0, -61]);
  for (const [sx, sy] of [[-9.5, -4.2], [-9.5, 4.2], [9.5, -4.2], [9.5, 4.2]]) {
    const sc = G.piece();
    G.screw(sc, { length: 12.0, radius: 0.68, headRadius: 1.3, headHeight: 0.85, pitch: 0.6 });
    G.transform(sc, { origin: [sx, sy, 0.0], ...G.along('z') });
    G.merge(caseScrews, sc);
  }

  const trails = [
    { a: [X_OUT, 0, 30.2], b: [X_OUT, 0, 29.8], from: 'sg90-horn-screw', to: 'sg90-horn' },
    { a: [X_OUT, 0, 26.8], b: [X_OUT, 0, 26.7], from: 'sg90-horn', to: 'sg90-top-case' },
    { a: [X_OUT, 0, 26.7], b: [X_OUT, 0, 20.5], from: 'sg90-output-gear', to: 'sg90-mid-case' },
    { a: [PIN2[0], PIN2[1], 23.8], b: [PIN2[0], PIN2[1], 20.5], from: 'sg90-gear-2', to: 'sg90-mid-case' },
    { a: [PIN1[0], PIN1[1], 22.2], b: [PIN1[0], PIN1[1], 20.5], from: 'sg90-gear-1', to: 'sg90-mid-case' },
    { a: [X_MOTOR, 0, 20.6], b: [X_MOTOR, 0, 19.5], from: 'sg90-pinion', to: 'sg90-mid-case' },
    { a: [X_MOTOR, 0, 19.0], b: [X_MOTOR, 0, 19.0], from: 'sg90-motor', to: 'sg90-mid-case' },
    { a: [X_OUT, 0, 18.5], b: [X_OUT, 0, 19.5], from: 'sg90-potentiometer', to: 'sg90-mid-case' },
    { a: [-9.5, -4.2, 0], b: [-9.5, -4.2, 4.2], from: 'sg90-case-screws', to: 'sg90-mid-case' },
    { a: [9.5, -4.2, 0], b: [9.5, -4.2, 4.2], from: 'sg90-case-screws', to: 'sg90-mid-case' },
  ];

  const result = TechnicalProjection.render(parts, { ...options, camera, trails });

  // Plane-projected "SG90" label on the front -Y face of mid-case
  const pLabel = TechnicalProjection.project([0, -D / 2 - 0.02, 10.5], camera);
  const o = TechnicalProjection.project([0, 0, 0], camera);
  const u = TechnicalProjection.project([1, 0, 0], camera);
  const v = TechnicalProjection.project([0, 0, -1], camera);
  const a = (u[0] - o[0]) * result.scale;
  const b = (u[1] - o[1]) * result.scale;
  const c = (v[0] - o[0]) * result.scale;
  const d = (v[1] - o[1]) * result.scale;
  const tx = result.offset[0] + pLabel[0] * result.scale;
  const ty = result.offset[1] + pLabel[1] * result.scale;
  const labelSvg = `<text data-surface-text="" data-ink-fill="" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="3.4" fill="#303030" transform="matrix(${a} ${b} ${c} ${d} ${tx} ${ty})">SG90</text>`;

  result.markup = result.markup.replace(
    /(<g id="[^"]+" data-item="sg90-mid-case"[^>]*>)(.*?)(<\/g>)/s,
    (_, open, body, close) => open + body + labelSvg + close
  );

  return result;
};

self.DrawingModels['hc-sr501'] = (parameters, options) => {
  const G = TechnicalGeometry;
  const parts = [];
  const TAU = Math.PI * 2;
  const camera = { azimuth: -125, elevation: 32, roll: 0 };

  const part = (id, name, explosion = [0, 0, 0]) => {
    const p = G.part(`hcsr501-${id}`, name, explosion);
    parts.push(p);
    return p;
  };
  const box = (p, w, d, h, [x, y, z], r = 0.05, role = 'edge') =>
    G.box(p, [x - w / 2, y - d / 2, z - h / 2], [x + w / 2, y + d / 2, z + h / 2], {
      radius: Math.min(r, w / 3, d / 3, h / 3),
      role,
    });
  const circle = (r, x = 0, y = 0, n = 24) =>
    Array.from({ length: n }, (_, i) => [x + r * Math.cos((i * TAU) / n), y + r * Math.sin((i * TAU) / n)]);
  const extrude = (p, profile, depth, z, holes = [], role = 'edge') =>
    G.merge(p, G.transform(G.extrude(G.piece(), profile, { depth, holes, role }), { origin: [0, 0, z] }));
  const cyl = (p, r, h, x, y, z, segments = 32) =>
    G.lathe(p, [[0, 0], [0, r], [h, r], [h, 0]], { axis: 'z', at: [x, y, z], segments, creaseAngle: 25 });
  const ring = (p, ro, ri, h, x, y, z, segments = 36) =>
    G.lathe(p, [[0, ro], [h, ro], [h, ri], [0, ri]], { axis: 'z', at: [x, y, z], segments, creaseAngle: 25 });

  // 1. Carrier PCB (32 × 24 × 1.2 mm, 27.5 mm mounting pitch)
  const board = part('pcb', 'Carrier PCB (32 × 24 mm)', [0, 0, 0]);
  const mountHoles = [[-13.75, 0, 1.0], [13.75, 0, 1.0]];
  const pirLeadHoles = [[-1.6, -0.9, 0.4], [1.6, -0.9, 0.4], [0, 1.8, 0.4]];
  const headerBores = [-2.54, 0, 2.54].map((x) => [x, 9.6, 0.45]);
  const jumperBores = [4.0, 6.54, 9.08].map((y) => [-13.5, y, 0.45]);

  const allDrills = [...mountHoles, ...pirLeadHoles, ...headerBores, ...jumperBores];
  const pcbProfile = G.roundedRectangle(32, 24, 0.6, { tolerance: 0.05 });
  extrude(
    board,
    pcbProfile,
    1.2,
    -0.6,
    allDrills.map(([x, y, r]) => circle(r, x, y, 24)),
    'outline'
  );
  for (const [x, y, r] of allDrills) {
    G.circle(board, [x, y, 0.62], r + 0.35, [0, 0, 1], { segments: 24, role: 'detail' });
    G.circle(board, [x, y, -0.62], r + 0.35, [0, 0, 1], { segments: 24, role: 'detail' });
  }
  // Silkscreen footprint outline for 23 × 23 mm lens holder on top PCB
  G.polyline(
    board,
    [[-11.5, -11.5, 0.62], [11.5, -11.5, 0.62], [11.5, 11.5, 0.62], [-11.5, 11.5, 0.62]],
    { closed: true, role: 'detail' }
  );

  // 2. Top Optical & Pyroelectric Assembly (+Z Coaxial Stack)
  // 2a. RE200B Dual-Element Pyroelectric IR Sensor
  const pir = part('pir', 'RE200B pyroelectric IR sensor', [0, 0, 14]);
  cyl(pir, 4.1, 4.0, 0, 0, 1.4, 48); // TO-5 steel can
  ring(pir, 4.5, 4.1, 0.55, 0, 0, 1.4, 48); // lower crimping flange
  box(pir, 4.4, 3.2, 0.25, [0, 0, 5.45], 0.04, 'detail'); // silicon IR optical filter window
  // 3 through-hole leads (D / S / G)
  for (const [lx, ly] of pirLeadHoles) {
    cyl(pir, 0.24, 2.0, lx, ly, -0.6, 12);
  }

  // 2b. Square Fresnel Lens Retaining Collar (23 × 23 mm)
  const collar = part('fresnel-base', 'Fresnel lens retaining collar', [0, 0, 32]);
  extrude(collar, G.roundedRectangle(23, 23, 0.8, { tolerance: 0.06 }), 2.2, 0.6, [circle(10.85, 0, 0, 48)]);
  ring(collar, 11.4, 10.65, 2.0, 0, 0, 2.8, 48);

  // 2c. Multi-Faceted Hemispherical Fresnel Dome (R = 10.8 mm)
  const dome = part('fresnel-dome', 'Faceted Fresnel dome lens', [0, 0, 46]);
  const domeBaseZ = 4.6;
  const R = 10.8;
  // Stepped 12-faceted dome profile
  const domeProfile = [];
  const rings = 6;
  for (let i = 0; i <= rings; i++) {
    const phi = (i / rings) * (Math.PI / 2);
    domeProfile.push([R * Math.sin(phi), R * Math.cos(phi)]);
  }
  for (let i = rings; i >= 0; i--) {
    const phi = (i / rings) * (Math.PI / 2);
    domeProfile.push([(R - 0.55) * Math.sin(phi), (R - 0.55) * Math.cos(phi)]);
  }
  G.lathe(dome, domeProfile, { axis: 'z', at: [0, 0, domeBaseZ], segments: 12, creaseAngle: 5 });
  // Radial & concentric Fresnel facet ribs on outer surface
  for (let k = 0; k < 12; k++) {
    const a = (k * TAU) / 12;
    const ribPts = [];
    for (let i = 1; i <= rings; i++) {
      const phi = (i / rings) * (Math.PI / 2);
      const rad = (R + 0.03) * Math.cos(phi);
      const z = domeBaseZ + (R + 0.03) * Math.sin(phi);
      ribPts.push([rad * Math.cos(a), rad * Math.sin(a), z]);
    }
    G.polyline(dome, ribPts, { closed: false, role: 'texture' });
  }
  for (let i = 1; i < rings; i++) {
    const phi = (i / rings) * (Math.PI / 2);
    const rad = (R + 0.03) * Math.cos(phi);
    const z = domeBaseZ + (R + 0.03) * Math.sin(phi);
    G.circle(dome, [0, 0, z], rad, [0, 0, 1], { segments: 12, role: 'texture' });
  }

  // 3. Underside Electronics Stack (-Z Coaxial Drop)
  // 3a. Protection Diode, Electrolytic/Ceramic Caps & SMD Resistors
  const passives = part('passives', 'Protection diode, caps & SMDs', [0, 0, -18]);
  // Reverse-polarity SMD diode (M7) near VCC input
  box(passives, 4.4, 2.5, 2.0, [7.2, 7.6, -1.6], 0.12);
  for (const sx of [-1, 1]) box(passives, 0.55, 1.5, 0.3, [7.2 + sx * 2.25, 7.6, -0.75], 0.03);
  // Radial filter capacitor
  cyl(passives, 2.1, 4.6, 8.2, 2.8, -5.2, 24);
  // SMD resistors & ceramic decoupling capacitors around BISS0001
  const smds = [
    [-7.5, -1.8], [-7.5, 0.4], [-5.2, 4.8], [-2.5, 6.2],
    [2.8, 6.2], [6.2, -1.8], [6.2, 0.4], [0, -4.6],
  ];
  for (const [sx, sy] of smds) {
    box(passives, 1.5, 0.85, 0.65, [sx, sy, -0.95], 0.04);
    for (const side of [-1, 1]) box(passives, 0.35, 0.88, 0.67, [sx + side * 0.85, sy, -0.95], 0.01);
  }

  // 3b. BISS0001 PIR Controller IC (SOIC-16) & 7133-1 3.3V LDO Regulator (SOT-89)
  const ic = part('ic', 'BISS0001 IC & 7133 regulator', [0, 0, -26]);
  // BISS0001 SOIC-16 centered at [0, 1.0]
  box(ic, 9.9, 3.9, 1.4, [0, 1.0, -1.35], 0.09);
  for (let i = 0; i < 8; i++) {
    const px = (i - 3.5) * 1.27;
    for (const side of [-1, 1]) {
      box(ic, 0.42, 0.9, 0.25, [px, 1.0 + side * 2.35, -0.82], 0.02);
    }
  }
  // 7133-1 SOT-89 LDO at [-7.8, 4.2]
  box(ic, 4.5, 2.5, 1.45, [-7.8, 4.2, -1.35], 0.08);
  box(ic, 1.7, 1.0, 0.4, [-7.8, 5.7, -0.82], 0.02);
  for (const lx of [-1.5, 0, 1.5]) box(ic, 0.5, 1.1, 0.28, [-7.8 + lx, 2.5, -0.82], 0.02);

  // 3c. Dual Rotary Trimpots (Sx Sensitivity & Tx Time Delay along -Y edge with side dials)
  const pots = part('pots', 'Sensitivity & time-delay trimpots', [0, 0, -28]);
  for (const px of [-4.8, 4.8]) {
    box(pots, 6.8, 6.6, 4.6, [px, -7.8, -2.9], 0.22);
    // Outward (-Y) rotary dial disc & cross-head (+) slot matching dimensional profile
    const dial = G.piece();
    G.lathe(dial, [[0, 0], [0, 2.15], [-0.55, 2.15], [-0.55, 0]], {
      axis: 'y',
      at: [px, -11.1, -2.9],
      start: 0,
      end: TAU,
      segments: 32,
      creaseAngle: 25,
    });
    // Cross (+) slot on -Y dial face (-Y goes outward to -11.65)
    box(dial, 2.6, 0.25, 0.55, [px, -11.62, -2.9], 0.02, 'detail');
    box(dial, 0.55, 0.25, 2.6, [px, -11.62, -2.9], 0.02, 'detail');
    G.merge(pots, dial);
    // 3 solder leads upward into PCB
    for (const lx of [-2.0, 0, 2.0]) {
      cyl(pots, 0.22, 1.0, px + lx, -6.2, -0.6, 12);
    }
  }

  // 3d. Trigger Mode 3-Pin Jumper (H / L) with Shorting Cap (-X corner)
  const jumper = part('jumper', 'Trigger mode jumper (H / L)', [0, 0, -27]);
  box(jumper, 2.5, 7.6, 2.2, [-13.5, 6.54, -1.7], 0.08);
  for (const jy of [4.0, 6.54, 9.08]) {
    box(jumper, 0.64, 0.64, 8.2, [-13.5, jy, -3.5], 0.04);
  }
  // Removable shorting cap bridging bottom two pins (H position)
  box(jumper, 2.4, 4.9, 5.2, [-13.5, 5.27, -5.0], 0.14);

  // 3e. 3-Pin Interface Header (VCC / OUT / GND along +Y edge)
  const header = part('header', '3-pin header (VCC / OUT / GND)', [0, 0, -49]);
  for (let i = 0; i < 3; i++) {
    const hx = (i - 1) * 2.54;
    box(header, 2.54, 2.4, 2.5, [hx, 9.6, -1.85], 0.08);
    const ringAt = (z, r) => [
      [hx - r, 9.6 - r, z],
      [hx + r, 9.6 - r, z],
      [hx + r, 9.6 + r, z],
      [hx - r, 9.6 + r, z],
    ];
    G.loft(header, [ringAt(-8.6, 0.16), ringAt(-8.2, 0.32), ringAt(0.2, 0.32)], { lines: 'ends' });
  }

  const trails = [
    { a: [0, 0, 4.6], b: [0, 0, 4.8], from: 'hcsr501-fresnel-dome', to: 'hcsr501-fresnel-base' },
    { a: [0, 0, 0.6], b: [0, 0, 5.4], from: 'hcsr501-fresnel-base', to: 'hcsr501-pir' },
    { a: [0, 0, -0.6], b: [0, 0, 0.6], from: 'hcsr501-pir', to: 'hcsr501-pcb' },
    { a: [8.2, 2.8, -0.6], b: [8.2, 2.8, -0.6], from: 'hcsr501-passives', to: 'hcsr501-pcb' },
    { a: [0, 1.0, -0.65], b: [0, 1.0, -0.6], from: 'hcsr501-ic', to: 'hcsr501-pcb' },
    { a: [-4.8, -7.8, -0.6], b: [-4.8, -7.8, -0.6], from: 'hcsr501-pots', to: 'hcsr501-pcb' },
    { a: [4.8, -7.8, -0.6], b: [4.8, -7.8, -0.6], from: 'hcsr501-pots', to: 'hcsr501-pcb' },
    { a: [-13.5, 6.54, -0.6], b: [-13.5, 6.54, -0.6], from: 'hcsr501-jumper', to: 'hcsr501-pcb' },
    { a: [-2.54, 9.6, -0.6], b: [-2.54, 9.6, -0.6], from: 'hcsr501-header', to: 'hcsr501-pcb' },
    { a: [2.54, 9.6, -0.6], b: [2.54, 9.6, -0.6], from: 'hcsr501-header', to: 'hcsr501-pcb' },
  ];

  const result = TechnicalProjection.render(parts, { ...options, camera, trails });

  // Top PCB Silkscreen Labels (placed on unobstructed outer PCB wings / corners)
  const label = (text, x, y, size, deg = 0, weight = 600) => {
    const p = TechnicalProjection.project([x, y, 0.63], camera);
    const o = TechnicalProjection.project([0, 0, 0], camera);
    const rad = (deg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const u = TechnicalProjection.project([c, s, 0], camera);
    const v = TechnicalProjection.project([s, -c, 0], camera);
    const a = (u[0] - o[0]) * result.scale;
    const b = (u[1] - o[1]) * result.scale;
    const cc = (v[0] - o[0]) * result.scale;
    const d = (v[1] - o[1]) * result.scale;
    const tx = result.offset[0] + p[0] * result.scale;
    const ty = result.offset[1] + p[1] * result.scale;
    return `<text data-surface-text="" data-ink-fill="" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-weight="${weight}" font-size="${size}" fill="#303030" transform="matrix(${a} ${b} ${cc} ${d} ${tx} ${ty})">${text}</text>`;
  };

  const explodedEnough = (options.explosion ?? 1) > 0.25;
  let silk =
    label('HC-SR501', -13.75, -7.2, 0.95, -90, 700) +
    label('H', -12.1, 4.0, 0.72, 0, 600) +
    label('L', -12.1, 9.08, 0.72, 0, 600);
  if (explodedEnough) {
    silk +=
      label('Sx', -4.8, -10.3, 0.85, 0, 600) +
      label('Tx', 4.8, -10.3, 0.85, 0, 600) +
      label('VCC', -2.54, 7.6, 0.65, 90, 600) +
      label('OUT', 0, 7.6, 0.65, 90, 600) +
      label('GND', 2.54, 7.6, 0.65, 90, 600);
  }

  result.markup = result.markup.replace(
    /(<g id="[^"]+" data-item="hcsr501-pcb"[^>]*>)(.*?)(<\/g>)/s,
    (_, open, body, close) => open + body + silk + close
  );

  return result;
};

self.DrawingModels['clicker-it'] = (parameters, options) => {
  const G = TechnicalGeometry;
  const parts = [];
  const TAU = Math.PI * 2;
  const camera = { azimuth: -125, elevation: 32, roll: 0 };

  const part = (id, name, explosion = [0, 0, 0]) => {
    const p = G.part(`clicker-${id}`, name, explosion);
    parts.push(p);
    return p;
  };
  const box = (p, w, d, h, [x, y, z], r = 0.05) =>
    G.box(p, [x - w / 2, y - d / 2, z - h / 2], [x + w / 2, y + d / 2, z + h / 2], {
      radius: Math.min(r, w / 3, d / 3, h / 3),
    });
  const circle = (r, x = 0, y = 0, n = 28) =>
    Array.from({ length: n }, (_, i) => [x + r * Math.cos((i * TAU) / n), y + r * Math.sin((i * TAU) / n)]);
  const extrude = (p, profile, depth, z, holes = []) =>
    G.merge(p, G.transform(G.extrude(G.piece(), profile, { depth, holes }), { origin: [0, 0, z] }));
  const cyl = (p, r, h, x, y, z, segments = 28) =>
    G.lathe(p, [[0, 0], [0, r], [h, r], [h, 0]], { axis: 'z', at: [x, y, z], segments, creaseAngle: 25 });

  // 1. Keycap ("IT") — 1u tapered rounded-square shell
  const KEYCAP_Z = 44;
  const keycap = part('keycap', 'Keycap ("IT")', [0, 0, KEYCAP_Z]);
  const capRing = (size, r, z, segs = 8) => {
    const h = size / 2 - r;
    const pts = [];
    for (const [cx, cy, a0] of [[h, h, 0], [-h, h, Math.PI / 2], [-h, -h, Math.PI], [h, -h, Math.PI * 1.5]]) {
      for (let i = 0; i <= segs; i++) {
        const a = a0 + (i * (Math.PI / 2)) / segs;
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a), z]);
      }
    }
    return pts;
  };
  G.loft(
    keycap,
    [
      capRing(18.0, 2.0, 11.4),
      capRing(17.6, 1.9, 11.8),
      capRing(14.2, 1.6, 18.6),
      capRing(13.4, 1.4, 19.6),
    ],
    { lines: 'ends' }
  );

  // 2. Top Housing — flange, tapered rounded-corner shroud & flat pierced top bezel
  const top = part('top-housing', 'Top housing', [0, 0, 30]);
  extrude(top, G.roundedRectangle(15.6, 15.6, 0.8, { tolerance: 0.05 }), 1.2, 5.0, [
    G.roundedRectangle(9.2, 9.2, 0.4, { tolerance: 0.05 }),
  ]);
  G.loft(top, [capRing(13.8, 0.7, 6.2, 6), capRing(10.6, 0.5, 10.4, 6)], { lines: 'ends' });
  extrude(top, G.roundedRectangle(10.6, 10.6, 0.5, { tolerance: 0.05 }), 0.8, 10.4, [
    G.roundedRectangle(5.6, 5.6, 0.25, { tolerance: 0.05 }),
  ]);

  // 3. MX Cross Stem — plunger slider, side rails & cruciform post
  const stem = part('stem', 'Cross stem', [0, 0, 15]);
  box(stem, 7.2, 6.2, 4.6, [0, 0, 6.8], 0.16);
  for (const sx of [-1, 1]) {
    box(stem, 0.7, 1.5, 4.4, [sx * 3.85, 0, 6.8], 0.08);
  }
  box(stem, 4.0, 1.15, 4.0, [0, 0, 11.1], 0.04);
  box(stem, 1.25, 4.0, 4.0, [0, 0, 11.1], 0.04);
  cyl(stem, 1.15, 2.2, 0, 0, 2.3, 20);

  // 4. Coil Spring — 8.5-turn helical compression spring
  const spring = part('spring', 'Coil spring', [0, 0, 4]);
  const helixPts = [];
  const turns = 8.5;
  const steps = Math.round(turns * 24);
  const springR = 2.15;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * TAU;
    helixPts.push([springR * Math.cos(a), springR * Math.sin(a), 1.6 + t * 6.6]);
  }
  const wireSec = Array.from({ length: 8 }, (_, i) => [
    0.18 * Math.cos((i * TAU) / 8),
    0.18 * Math.sin((i * TAU) / 8),
  ]);
  G.sweep(spring, helixPts, wireSec, { closed: false, lines: 'ends' });

  // 5. Contact Leaves — stationary blade + arched spring actuator leaf + solder pins
  const leaves = part('leaves', 'Contact leaves', [0, 0, -7]);
  box(leaves, 2.6, 0.28, 4.2, [-1.4, 3.6, 3.6], 0.04);
  box(leaves, 0.75, 0.35, 3.8, [-1.4, 3.6, -0.3], 0.03);
  box(leaves, 2.4, 0.24, 3.0, [1.4, 3.6, 2.9], 0.04);
  G.lathe(leaves, [[0, 0], [0, 1.2], [0.24, 1.2], [0.24, 0]], {
    axis: 'y',
    at: [1.4, 3.48, 4.4],
    start: -Math.PI / 2,
    end: Math.PI / 2,
    segments: 20,
    creaseAngle: 25,
  });
  box(leaves, 0.75, 0.35, 3.8, [1.4, 3.6, -0.3], 0.03);

  // 6. Bottom Housing — open base cup, internal spring post & mounting pegs
  const bottom = part('bottom-housing', 'Bottom housing', [0, 0, -23]);
  const baseOuter = G.roundedRectangle(15.6, 15.6, 0.8, { tolerance: 0.05 });
  const baseCavity = G.roundedRectangle(13.4, 13.4, 0.5, { tolerance: 0.05 });
  extrude(bottom, baseOuter, 1.0, 0.0);
  extrude(bottom, baseOuter, 4.0, 1.0, [baseCavity]);
  cyl(bottom, 1.35, 2.6, 0, 0, 1.0, 24);
  cyl(bottom, 1.85, 3.0, 0, 0, -3.0, 24);
  for (const sx of [-5.08, 5.08]) {
    cyl(bottom, 0.8, 2.2, sx, 0, -2.2, 16);
  }

  const trails = [
    { a: [0, 0, 11.4], b: [0, 0, 11.2], from: 'clicker-keycap', to: 'clicker-top-housing' },
    { a: [0, 0, 11.2], b: [0, 0, 13.1], from: 'clicker-top-housing', to: 'clicker-stem' },
    { a: [0, 0, 2.3], b: [0, 0, 8.2], from: 'clicker-stem', to: 'clicker-spring' },
    { a: [0, 0, 1.6], b: [0, 0, 3.6], from: 'clicker-spring', to: 'clicker-bottom-housing' },
    { a: [-1.4, 3.6, 1.5], b: [-1.4, 3.6, 1.0], from: 'clicker-leaves', to: 'clicker-bottom-housing' },
    { a: [1.4, 3.6, 1.5], b: [1.4, 3.6, 1.0], from: 'clicker-leaves', to: 'clicker-bottom-housing' },
  ];

  const result = TechnicalProjection.render(parts, { ...options, camera, trails });

  // Top "IT" legend on keycap plateau (tracks keycap Z explosion)
  const capZ = 19.62 + (options.explosion ?? 1) * KEYCAP_Z;
  const p = TechnicalProjection.project([0, 0, capZ], camera);
  const o = TechnicalProjection.project([0, 0, 0], camera);
  const u = TechnicalProjection.project([1, 0, 0], camera);
  const v = TechnicalProjection.project([0, -1, 0], camera);
  const a = (u[0] - o[0]) * result.scale;
  const b = (u[1] - o[1]) * result.scale;
  const c = (v[0] - o[0]) * result.scale;
  const d = (v[1] - o[1]) * result.scale;
  const tx = result.offset[0] + p[0] * result.scale;
  const ty = result.offset[1] + p[1] * result.scale;
  const legend = `<text data-surface-text="" data-ink-fill="" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-weight="700" font-size="5.2" fill="#303030" transform="matrix(${a} ${b} ${c} ${d} ${tx} ${ty})">IT</text>`;

  result.markup = result.markup.replace(
    /(<g id="[^"]+" data-item="clicker-keycap"[^>]*>)(.*?)(<\/g>)/s,
    (_, open, body, close) => open + body + legend + close
  );

  return result;
};

self.onmessage = ({data}) => {
  const {request, id, parameters, explosion, fitExplosion, isolated, fill, annotate, labels, view, steady, sample, draft} = data;
  try {
    const model = self.DrawingModels[id];
    if (!model) throw Error('Unknown drawing model');
    self.postMessage({request, result: model(parameters, {explosion, fitExplosion, isolated, fill, annotate, labels, view, steady, sample, draft})});
  } catch (error) {
    self.postMessage({request, error: error.message});
  }
};

/* project models */
// AquaGuard V2. Dimensions follow build.py of the 1:2 booth model (mm, z up).
self.DrawingModels ??= {};

// Straight-on views for the viewer's buttons. Front looks along +y.
const STRAIGHT_VIEWS = {
  top: {azimuth: -90, elevation: 90},
  front: {azimuth: -90, elevation: 0},
  bottom: {azimuth: -90, elevation: -90},
  left: {azimuth: 180, elevation: 0},
  right: {azimuth: 0, elevation: 0}
};
// "azimuth,elevation" is a camera the viewer was dragged to.
const cameraFor = (view, fallback) => {
  const [azimuth, elevation] = String(view).split(',').map(Number);
  const dragged = Number.isFinite(azimuth) && Number.isFinite(elevation) ? {azimuth, elevation} : null;
  return {...(dragged ?? STRAIGHT_VIEWS[view] ?? fallback), roll: 0};
};
self.DrawingModels['aquaguard-v2'] = (_parameters, options) => {
  const G = TechnicalGeometry;
  // While a drag turns the model, fewer facets and no fine detail keep it moving.
  const draft = Boolean(options.draft);
  const parts = [];
  const make = (id, name, explosion) => {
    const part = G.part(id, name, explosion);
    parts.push(part);
    return part;
  };
  const R = 70;
  const add = (a, b, k = 1) => a.map((n, i) => n + b[i] * k);
  const disc = (r, n = 24) => Array.from({length: draft ? 6 : n}, (_, i) => [r * Math.cos(i * 2 * Math.PI / (draft ? 6 : n)), r * Math.sin(i * 2 * Math.PI / (draft ? 6 : n))]);
  const rod = (part, a, b, r, role = 'edge') => G.sweep(part, [a, b], disc(r), {role});
  const turn = (part, x, y, profile, options = {}) => G.lathe(part, profile, {axis: 'z', at: [x, y, 0], creaseAngle: 25, ...options, segments: draft ? 24 : options.segments ?? 72});
  /** An open basket: two hoops and upright bars, so what is inside stays visible. */
  const basket = (part, x, y, z0, z1, r, bars) => {
    for (const z of [z0, (z0 + z1) / 2, z1]) turn(part, x, y, [[z - 1, r], [z - 1, r - 1.2], [z + 1, r - 1.2], [z + 1, r]]);
    for (let i = 0; i < bars; i += draft ? 2 : 1) {
      const t = (i + 0.5) * 2 * Math.PI / bars;
      const at = [x + (r - 0.6) * Math.cos(t), y + (r - 0.6) * Math.sin(t)];
      rod(part, [...at, z0], [...at, z1], 0.7, 'detail');
    }
  };

  const shell = [];
  for (let z = 0; z <= 66; z += draft ? 11 : 3) shell.push([z, Math.sqrt(R * R - z * z)]);
  shell.push([R, 0]);
  const inner = [];
  for (let z = 66; z >= 0; z -= draft ? 11 : 3) inner.push([z, Math.sqrt((R - 3) ** 2 - Math.min(z, R - 3) ** 2)]);
  const hemisphere = shell.concat(inner);

  const lid = make('lid', 'Top hemisphere', [0, 0, 190]);
  turn(lid, 0, 0, hemisphere, {segments: 144, creaseAngle: 40, role: 'outline'});
  turn(lid, 0, 0, [[0, 77.5], [0, 69], [3, 69], [3, 77.5]], {segments: 144});
  for (const x of [-30, 30]) for (const y of [-22.5, 22.5]) {
    rod(lid, [x, y, 60], [x, y, 74], 2.1);
    rod(lid, [x, y, 74], [x, y, 76], 1.25, 'detail');
  }

  const panel = make('solar-panel', '10 W solar panel', [0, 0, 240]);
  G.box(panel, [-67.5, -50, 74], [67.5, 50, 76.5], {role: 'outline'});
  for (let k = 1; k < 6; k++) G.line(panel, [-67.5 + 22.5 * k, -47, 76.6], [-67.5 + 22.5 * k, 47, 76.6], 'detail');
  for (let k = 1; k < 4; k++) G.line(panel, [-65, -50 + 25 * k, 76.6], [65, -50 + 25 * k, 76.6], 'detail');

  const hull = make('hull', 'Bottom hemisphere', [0, 0, 0]);
  turn(hull, 0, 0, hemisphere.map(([z, r]) => [-z, r]), {segments: 144, creaseAngle: 40, role: 'outline'});
  turn(hull, 0, 0, [[-3, 77.5], [-3, 69], [0, 69], [0, 77.5]], {segments: 144});
  turn(hull, 0, 0, [[-75, 0], [-75, 8], [-66, 8], [-66, 0]]);

  // Inside the hollow float. The ledge carries the tray; rings show the depth of the bowl.
  const ledge = (z, r) => G.circle(hull, [0, 0, z], r, [0, 0, 1], {role: 'detail', segments: 144});
  turn(hull, 0, 0, [[-24, 62.5], [-24, 56], [-22, 56], [-22, 63]], {segments: 144});
  ledge(-42, Math.sqrt(67 * 67 - 42 * 42));
  ledge(-56, Math.sqrt(67 * 67 - 56 * 56));

  const battery = make('battery', '18650 battery pack', [0, 0, 82]);
  G.box(battery, [-35, -20, -50], [35, 20, -44], {radius: 3});
  for (const y of [-9.5, 9.5]) {
    rod(battery, [-32, y, -35], [32, y, -35], 9, 'outline');
    rod(battery, [32, y, -35], [35, y, -35], 3, 'detail');
  }

  const board = make('electronics', 'ESP32 + ADS1115 board', [0, 0, 135]);
  turn(board, 0, 0, [[-22, 0], [-22, 55], [-19.5, 55], [-19.5, 0]], {segments: 144, role: 'outline'});
  G.box(board, [-36, -16, -19.5], [10, 16, -17]);
  G.box(board, [-30, -9, -17], [-8, 9, -13], {radius: 1});
  G.box(board, [-3, -7, -17], [6, 7, -15]);
  G.box(board, [18, -11, -19.5], [38, 11, -17]);
  G.box(board, [24, -5, -17], [32, 5, -15]);
  for (let i = 0; i < 10; i++) {
    for (const y of [-14, 14]) rod(board, [-32 + i * 4, y, -17], [-32 + i * 4, y, -14], 0.8, 'detail');
  }

  const sensors = [
    ['temp', 'Temperature probe', 0],
    ['ph', 'pH probe', 90],
    ['tds', 'TDS probe', 180],
    ['turb', 'Turbidity sensor', 270]
  ];
  for (const [key, name, degrees] of sensors) {
    const d = [Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180), 0];
    const q = [-d[1], d[0], 0];
    const a = add([0, 0, -Math.sqrt(3) / 2], d, 0.5);
    const p0 = add([0, 0, -20], d, 67);
    const p1 = add(p0, a, 100);
    const [x, y, z] = p1;

    const arm = make(`arm-${key}`, `${name.split(' ')[0]} arm`, add(add([0, 0, 0], a, 55), d, 12));
    rod(arm, add(p0, a, -2), add(p0, a, 7), 4, 'detail');
    rod(arm, add(p0, a, 7), add(p0, a, 99), 6.25, 'outline');

    const probe = make(`probe-${key}`, name, add(add([0, 0, 0], a, 112), d, 12));
    turn(probe, x, y, [[z - 5, 0], [z - 5, 10.5], [z, 10.5], [z, 0]]);
    basket(probe, x, y, z - 34, z - 5, 10, 7);
    if (key === 'ph') {
      rod(probe, [x, y, z - 25], [x, y, z - 5], 3);
      turn(probe, x, y, [[z - 30, 0], [z - 29, 2], [z - 27, 2.6], [z - 25, 2.2], [z - 25, 0]]);
    }
    if (key === 'tds') {
      rod(probe, [x, y, z - 21], [x, y, z - 5], 3.25);
      for (const s of [-1.4, 1.4]) rod(probe, add([x, y, z - 27], q, s), add([x, y, z - 21], q, s), 0.75, 'detail');
    }
    if (key === 'temp') {
      rod(probe, [x, y, z - 9], [x, y, z - 5], 2.3);
      rod(probe, [x, y, z - 31], [x, y, z - 9], 1.5);
    }
    if (key === 'turb') {
      G.box(probe, [x - 6.25, y - 3, z - 10], [x + 6.25, y + 3, z - 5]);
      for (const s of [-4.25, 4.25]) {
        const c = add([x, y, z - 14], q, s);
        G.box(probe, [c[0] - 2, c[1] - 3, c[2] - 4.4], [c[0] + 2, c[1] + 3, c[2] + 4]);
      }
    }
  }

  const keel = make('keel-tube', 'Treatment leg tube', [0, 0, -55]);
  rod(keel, [0, 0, -75], [0, 0, -65], 4, 'detail');
  rod(keel, [0, 0, -152], [0, 0, -75], 6.25, 'outline');

  const plates = make('iron-plates', 'Iron electrode plates', [0, 0, -105]);
  for (const x of [-4.5, 4.5]) G.box(plates, [x - 0.75, -12.5, -211.5], [x + 0.75, 12.5, -161.5], {role: 'outline'});
  G.box(plates, [-8, -14, -162], [8, 14, -157]);

  const cage = make('electrode-cage', 'Electrode cage', [0, 0, -200]);
  turn(cage, 0, 0, [[-157, 0], [-157, 23.25], [-152, 23.25], [-152, 0]], {segments: 96, role: 'outline'});
  basket(cage, 0, 0, -219, -158, 22.5, 10);
  G.box(cage, [-8, -14, -214.5], [8, 14, -211.5], {role: 'detail'});

  return TechnicalProjection.render(parts, {...options, camera: cameraFor(options.view, {azimuth: -68, elevation: 22})});
};

// The open bottom float with every part of the circuit. Parts and names follow the team's interior view.
self.DrawingModels['aquaguard-inside'] = (_parameters, options) => {
  const G = TechnicalGeometry;
  // While a drag turns the model, fewer facets and no fine detail keep it moving.
  const draft = Boolean(options.draft);
  const parts = [];
  const LIFT = [0, 0, 85];
  const make = (id, name, explosion = LIFT) => {
    const part = G.part(id, name, explosion);
    parts.push(part);
    return part;
  };
  const R = 70;
  const disc = (r, n = 16) => Array.from({length: draft ? 6 : n}, (_, i) => [r * Math.cos(i * 2 * Math.PI / (draft ? 6 : n)), r * Math.sin(i * 2 * Math.PI / (draft ? 6 : n))]);
  const rod = (part, a, b, r, role = 'edge') => G.sweep(part, [a, b], disc(r), {role});
  const turn = (part, profile) => G.lathe(part, profile, {axis: 'z', segments: draft ? 36 : 144, creaseAngle: 40, role: 'outline'});

  const bowl = make('bowl', 'Bottom hemisphere', [0, 0, 0]);
  const shell = [];
  for (let z = 0; z <= 66; z += draft ? 11 : 3) shell.push([-z, Math.sqrt(R * R - z * z)]);
  shell.push([-R, 0]);
  for (let z = 66; z >= 0; z -= draft ? 11 : 3) shell.push([-z, Math.sqrt(67 * 67 - Math.min(z, 67) ** 2)]);
  turn(bowl, shell);
  turn(bowl, [[-3, 77], [-3, 69], [0, 69], [0, 77]]);

  const tray = make('tray', 'Mounting tray');
  turn(tray, [[-10, 0], [-10, 65], [-8, 65], [-8, 0]]);

  const Z = -8;
  /** A board standing a little above the tray, with its chips. */
  const board = (id, name, x, y, w, d, chips = []) => {
    const part = make(id, name);
    G.box(part, [x - w / 2, y - d / 2, Z + 2], [x + w / 2, y + d / 2, Z + 3.5], {role: 'outline'});
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      rod(part, [x + sx * (w / 2 - 1.5), y + sy * (d / 2 - 1.5), Z], [x + sx * (w / 2 - 1.5), y + sy * (d / 2 - 1.5), Z + 2], 0.8, 'detail');
    }
    for (const [cx, cy, cw, cd, ch] of chips) {
      G.box(part, [x + cx - cw / 2, y + cy - cd / 2, Z + 3.5], [x + cx + cw / 2, y + cy + cd / 2, Z + 3.5 + ch]);
    }
    return part;
  };

  const esp = make('esp32', 'ESP32, antenna up');
  G.box(esp, [-9, -1, Z], [9, 1, Z + 36], {role: 'outline'});
  G.box(esp, [-6.5, -2.5, Z + 10], [6.5, -1, Z + 24]);
  for (let k = 0; k < 4; k++) G.line(esp, [-6, -1.1, Z + 27 + k * 2], [6, -1.1, Z + 27 + k * 2], 'detail');
  for (let k = 0; k < 8; k++) for (const x of [-7.8, 7.8]) rod(esp, [x, -1, Z + 4 + k * 3.4], [x, -2.4, Z + 4 + k * 3.4], 0.6, 'detail');

  const ec = board('ec-driver', 'EC driver, polarity flip', -30, 30, 24, 16);
  for (const x of [-35.5, -24.5]) G.box(ec, [x - 4.5, 25, Z + 3.5], [x + 4.5, 35, Z + 13]);

  const silica = make('silica', 'Silica gel');
  G.box(silica, [-57, 2, Z], [-43, 16, Z + 5], {radius: 2, role: 'outline'});

  const card = make('humidity', 'Humidity card');
  G.box(card, [-52, -14, Z], [-36, -2, Z + 1], {role: 'outline'});
  for (const x of [-48, -44, -40]) G.circle(card, [x, -8, Z + 1.1], 1.6, [0, 0, 1], {role: 'detail', segments: 32});

  const ldo = board('ht7333', 'HT7333 3V3', -27, 4, 11, 11);
  rod(ldo, [-27, 4, Z + 3.5], [-27, 4, Z + 10], 2.8);

  board('tds-board', 'TDS board', -33, -30, 20, 15, [[-3, 0, 7, 7, 2], [6, 0, 4, 8, 4]]);
  const turb = board('turb-board', 'Turbidity + divider', -11, -45, 17, 13, [[3, 0, 6, 6, 2]]);
  for (const y of [-48, -42]) rod(turb, [-17, y, Z + 5], [-11, y, Z + 5], 1.4, 'detail');

  const block = make('terminal', 'Terminal block');
  G.box(block, [3, -52, Z], [33, -42, Z + 7], {radius: 1, role: 'outline'});
  for (let k = 0; k < 5; k++) G.circle(block, [6.5 + k * 5.8, -47, Z + 7.1], 1.8, [0, 0, 1], {role: 'detail', segments: 32});

  const loop = make('drip-loop', 'Drip loop');
  const path = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    path.push([8 + 22 * t, -33 - 7 * Math.sin(Math.PI * t), Z + 2 + 6 * Math.abs(Math.cos(Math.PI * t))]);
  }
  G.sweep(loop, path, disc(1.3, 10), {role: 'edge'});

  const qd = make('solar-qd', 'Solar quick-disconnect');
  rod(qd, [28, 44, Z], [28, 44, Z + 10], 5, 'outline');
  rod(qd, [28, 44, Z + 10], [28, 44, Z + 14], 3);

  board('ads1115', 'ADS1115', 16, 29, 15, 12, [[0, 0, 5, 5, 1.5]]);

  const reed = make('reed', 'Reed switch');
  rod(reed, [38, 25, Z + 3], [53, 25, Z + 3], 2.2, 'outline');
  rod(reed, [34, 25, Z + 3], [38, 25, Z + 3], 0.5, 'detail');
  rod(reed, [53, 25, Z + 3], [57, 25, Z + 3], 0.5, 'detail');

  const pull = make('pullup', '4.7k pull-up (temp)');
  rod(pull, [14, 11, Z + 3], [25, 11, Z + 3], 2.4, 'outline');
  rod(pull, [9, 11, Z + 3], [14, 11, Z + 3], 0.5, 'detail');
  rod(pull, [25, 11, Z + 3], [30, 11, Z + 3], 0.5, 'detail');
  for (const x of [17, 19.5, 22]) G.circle(pull, [x, 11, Z + 3], 2.45, [1, 0, 0], {role: 'detail', segments: 32});

  const fet = board('mosfet', 'MOSFET switch', 45, 8, 14, 12);
  G.box(fet, [41, 5, Z + 3.5], [49, 8, Z + 12]);

  const charger = board('cn3791', 'CN3791 solar charger', 43, -11, 20, 14, [[-4, 0, 6, 6, 1.5]]);
  rod(charger, [48, -11, Z + 3.5], [48, -11, Z + 9], 4);

  const boost = board('boost', 'Boost 5V', 42, -30, 17, 13, [[4, 0, 4, 6, 2]]);
  G.box(boost, [35, -34, Z + 3.5], [43, -26, Z + 9], {radius: 2.5});

  const ph = board('ph-board', 'pH board + BNC', 0, 49, 24, 15, [[-5, 0, 6, 6, 1.5]]);
  rod(ph, [5, 49, Z + 8], [17, 49, Z + 8], 4.5, 'outline');
  rod(ph, [17, 49, Z + 8], [20, 49, Z + 8], 2.6);

  const cells = make('cells', '18650 battery pack');
  for (const y of [-25, -15]) {
    rod(cells, [-18, y, Z + 5], [14, y, Z + 5], 4.8, 'outline');
    rod(cells, [14, y, Z + 5], [16, y, Z + 5], 1.6, 'detail');
  }

  return TechnicalProjection.render(parts, {...options, camera: cameraFor(options.view, {azimuth: -101, elevation: 44})});
};
