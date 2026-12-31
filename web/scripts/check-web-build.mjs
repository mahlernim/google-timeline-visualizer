import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../dist');
const manifest = JSON.parse(readFileSync(resolve(root, '.vite/manifest.json'), 'utf8'));
const js = new Set();
const visit = (key) => {
  const entry = manifest[key];
  if (!entry) throw new Error('Missing manifest entry ' + key);
  if (js.has(entry.file)) return;
  js.add(entry.file);
  for (const dependency of entry.imports ?? []) visit(dependency);
};
visit('index.html');
const compressedBytes = [...js].reduce((sum, file) => sum + gzipSync(readFileSync(resolve(root, file))).length, 0);
if (compressedBytes > 30 * 1024) throw new Error('Landing JavaScript exceeds 30 KiB compressed');
const sw = readFileSync(resolve(root, 'service-worker.js'), 'utf8');
const precache = JSON.parse(/const PRECACHE_URLS = (.*);/.exec(sw)[1]);
for (const url of precache) {
  if (/\.js$/.test(url) && !js.has(url.slice(2))) throw new Error('Service worker preloads app-only code ' + url);
  if (/\.mp4$|sample-timeline|import\.worker|opfs-export\.worker|maplibre-gl-worker/.test(url)) throw new Error('Service worker preloads deferred media or data');
  if (url !== './' && !statSync(resolve(root, url.slice(2))).isFile()) throw new Error('Missing precached file ' + url);
}
const demo = readFileSync(resolve(root, 'demo-mahlerlab.mp4'));
if (demo.length > 750 * 1024) throw new Error('Landing demo exceeds 750 KiB');
if (demo.indexOf(Buffer.from('moov')) > demo.indexOf(Buffer.from('mdat'))) throw new Error('Demo needs fast-start metadata');
if (statSync(resolve(root, 'demo-mahlerlab.webp')).size > 60 * 1024) throw new Error('Demo poster exceeds 60 KiB');
const localizedDirs = ['ko', 'ja', 'zh-cn', 'zh-tw', 'es', 'fr', 'de', 'pt-br', 'id', 'vi', 'ms'];
for (const dir of localizedDirs) {
  const file = resolve(root, dir, 'index.html');
  if (!statSync(file).isFile()) throw new Error('Missing localized landing page ' + dir + '/index.html');
}
const guidePaths = [
  'guides/restore-timeline/',
  'id/guides/restore-timeline/',
  'ms/guides/restore-timeline/',
  'ko/guides/restore-timeline/',
  'ja/guides/restore-timeline/',
  'guides/export-timeline/',
  'id/guides/export-timeline/',
  'ms/guides/export-timeline/',
  'ko/guides/export-timeline/',
];
for (const guidePath of guidePaths) {
  const file = resolve(root, guidePath, 'index.html');
  if (!statSync(file).isFile()) throw new Error('Missing guide page ' + guidePath + 'index.html');
}
for (const lang of ['en', 'id', 'ms', 'ko', 'ja']) {
  const svg = resolve(root, 'guides/images/restore-timeline-' + lang + '.svg');
  if (!statSync(svg).isFile()) throw new Error('Missing guide diagram ' + svg);
}
const sitemap = readFileSync(resolve(root, 'sitemap.xml'), 'utf8');
const llmsTxt = resolve(root, 'llms.txt');
if (!statSync(llmsTxt).isFile() || statSync(llmsTxt).size <= 0) throw new Error('Missing or empty llms.txt in dist/');
const allExpectedPaths = ['', ...localizedDirs.map((d) => d + '/'), 'app/', ...guidePaths];
for (const path of allExpectedPaths) {
  const expected = 'https://ahn-lab.org/google-timeline-visualizer/' + path;
  if (!sitemap.includes('<loc>' + expected + '</loc>')) throw new Error('Sitemap missing ' + expected);
}
const guideOnlyMarker = 'Under Your backups, select the device that contains the older Timeline.';
const appEntry = manifest['app/index.html'];
if (!appEntry) throw new Error('Missing manifest entry app/index.html');
const appJs = new Set();
const visitApp = (key) => {
  const entry = manifest[key];
  if (!entry || appJs.has(entry.file)) return;
  appJs.add(entry.file);
  for (const dependency of entry.imports ?? []) visitApp(dependency);
};
visitApp('app/index.html');
for (const file of [...new Set([...js, ...appJs])]) {
  if (readFileSync(resolve(root, file), 'utf8').includes(guideOnlyMarker)) {
    throw new Error('SEO guide content leaked into bundle ' + file);
  }
}
const assetFiles = readdirSync(resolve(root, 'assets'));
const maplibreWorkers = assetFiles.filter((file) => /^maplibre-gl-worker-.*\.js$/.test(file));
if (maplibreWorkers.length === 0) throw new Error('Missing emitted MapLibre worker asset in dist/assets/');
for (const workerFile of maplibreWorkers) {
  if (statSync(resolve(root, 'assets', workerFile)).size <= 0) {
    throw new Error('Emitted MapLibre worker asset is empty: ' + workerFile);
  }
}
const vectorChunks = assetFiles.filter((file) => /^vector-map-.*\.js$/.test(file));
if (vectorChunks.length === 0) throw new Error('Missing vector-map chunk in dist/assets/');
const vectorCode = vectorChunks.map((file) => readFileSync(resolve(root, 'assets', file), 'utf8')).join('\n');
if (!maplibreWorkers.some((workerFile) => vectorCode.includes(workerFile))) {
  throw new Error('vector-map chunk does not reference any emitted MapLibre worker asset: ' + maplibreWorkers.join(', '));
}
for (const cssRel of ['src/workflow.css', 'src/style.css', 'src/landing.css']) {
  const cssPath = resolve(import.meta.dirname, '..', cssRel);
  const stripped = readFileSync(cssPath, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0;
  for (const ch of stripped) {
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth < 0) throw new Error('Unmatched closing brace in ' + cssRel);
    }
  }
  if (depth !== 0) throw new Error('Unbalanced braces (depth ' + depth + ') in ' + cssRel);
}
console.log('Landing JS ' + compressedBytes + ' gzip bytes, demo ' + demo.length + ' bytes, ' + (localizedDirs.length + 1) + ' landing locales, ' + guidePaths.length + ' guide pages, ' + allExpectedPaths.length + '-URL sitemap, llms.txt, and MapLibre worker (' + maplibreWorkers.join(', ') + ') verified.');
