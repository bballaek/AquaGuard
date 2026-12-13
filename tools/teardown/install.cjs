// Puts a drawing into the app's viewer: its model, its entry and the still picture.
// Run from the project root: node tools/teardown/install.cjs aquaguard-v2
const fs = require('node:fs');
const vm = require('node:vm');

const id = process.argv[2];
const config = JSON.parse(fs.readFileSync(`tools/teardown/${id}/drawing.json`, 'utf8'));
const engine = 'public/teardown/engine';
const model = fs.readFileSync(`tools/teardown/${id}/model.js`, 'utf8');

const worker = fs.readFileSync(`${engine}/worker.js`, 'utf8');
const marker = '/* project models */';
let base = worker.split(marker)[0];
if (base === worker) base = worker.slice(0, worker.lastIndexOf('self.DrawingModels ??= {};'));
fs.writeFileSync(`${engine}/worker.js`, `${base}${marker}\n${model}`);
fs.writeFileSync(`${engine}/data.json`, JSON.stringify(config.drawings));

const context = { structuredClone, console };
context.self = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(`${engine}/worker.js`, 'utf8'), context);
const weights = context.TechnicalSheet.linework.technical;
fs.mkdirSync('public/teardown/previews', { recursive: true });
// Only the first drawing has a still picture: it is the one on the dashboard.
for (const drawing of config.drawings.slice(0, 1)) {
  const { markup } = context.DrawingModels[drawing.id]({}, { explosion: 1, fitExplosion: 1, fill: true, annotate: false });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 297" role="img" aria-label="${drawing.title} exploded view"><style>
    [data-fill] { fill: #d4d4d4; stroke: #d4d4d4; stroke-width: .1; stroke-linejoin: round; }
    [data-line-role] { stroke: #202020; stroke-linejoin: round; stroke-linecap: round; }
    ${Object.entries(weights).map(([role, weight]) => `[data-line-role="${role}"] { stroke-width: ${weight}; }`).join('\n    ')}
    [data-ink-fill] { fill: #202020; }
  </style>${markup}</svg>`;
  fs.writeFileSync(`public/teardown/previews/${drawing.id}.svg`, svg);
  console.log(drawing.id, `${Math.round(Buffer.byteLength(svg) / 1024)} KB`);
}
