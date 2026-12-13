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
