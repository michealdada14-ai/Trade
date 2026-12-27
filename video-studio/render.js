// Usage: node render.js <story.json> <timeline.json> <out.mp4> [--workers 4] [--draft] [--preview t1,t2,...] [--from s --to s] [--fresh]
// Low-poly stories are drawn one script line at a time and kept in <out.mp4>.parts, so after a fix only the changed lines are drawn again. --fresh draws everything.
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process'), crypto = require('crypto');
const { chromium } = require(require.resolve('playwright', { paths: [process.env.NODE_PATH || '', '/opt/node22/lib/node_modules'] }));

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const [storyPath, tlPath, outPath] = args;
const story = JSON.parse(fs.readFileSync(storyPath, 'utf8'));
const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
const FPS = +flag('--fps', 30);
const workers = +flag('--workers', 4);
const quality = args.includes('--draft') ? 'draft' : 'full';
const preview = flag('--preview', null);

const ROOT = __dirname;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.json': 'application/json' };
const loaded = new Map();   // every page gets the same version of a file, even if it is edited during a render
const read = p => { if (!loaded.has(p)) loaded.set(p, fs.readFileSync(p)); return loaded.get(p); };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  res.end(read(p));
});

async function openPage(port) {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  page.on('console', m => { if (m.type() === 'error') console.error('[page]', m.text()); });
  page.on('pageerror', e => console.error('[pageerror]', e.message));
  await page.goto(`http://127.0.0.1:${port}/renderer/${['cartoon', 'lowpoly'].includes(story.style) ? story.style : 'index'}.html`);
  await page.waitForFunction(() => window.API);
  await page.evaluate(([s, t, q]) => window.API.load(s, t, q), [story, tl, quality]);
  return { browser, page };
}

function b64(dataUrl) { return Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'); }

async function renderRange(page, f0, f1, segPath, id) {
  const tmp = segPath.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  const closed = new Promise(r => ff.on('close', r)), t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    const url = await page.evaluate((t) => window.API.frame(t), f / FPS);
    if (!ff.stdin.write(b64(url))) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  if (await closed) throw new Error('ffmpeg failed on ' + segPath);
  fs.renameSync(tmp, segPath);
  console.log(`[w${id}] frames ${f0}-${f1}  ${((Date.now() - t0) / 1000 / (f1 - f0)).toFixed(3)}s/frame`);
}

// What to draw: one part per script line, named after everything that decides how it looks. A part whose name already exists is reused.
async function parts(page, F0, F1, dir) {
  const cut = (a, b, name) => ({ a, b, seg: path.join(dir, name + '.mp4') });
  if (story.style !== 'lowpoly') { const per = Math.ceil((F1 - F0) / workers), out = []; for (let a = F0; a < F1; a += per) out.push(cut(a, Math.min(F1, a + per), 'seg' + out.length)); return out; }
  const base = path.join(ROOT, 'renderer/lowpoly'), file = path.join(base, 'stories', story.module + '.js');
  const beats = await page.evaluate(async m => (await import(`/renderer/lowpoly/stories/${m}.js`)).beats.map(String), story.module);
  let shared = String(read(file)); for (const b of beats) shared = shared.replace(b, () => '');   // sets, props and helpers: a change there redraws everything
  const engine = [__filename, path.join(ROOT, 'renderer/lowpoly.html'), ...fs.readdirSync(base).filter(f => f.endsWith('.js')).sort().map(f => path.join(base, f))].map(f => String(read(f)));
  const all = JSON.stringify([engine, shared, tl, story.style, story.format, story.module, story.hot, story.lead, FPS, quality]);
  const lineAt = f => { const i = tl.beats.findIndex(b => f / FPS >= b.start && f / FPS < b.end); return i < 0 ? tl.beats.length - 1 : i; };   // same rule as renderAt()
  const out = [];
  for (let a = F0, f = F0 + 1; f <= F1; f++) if (f === F1 || lineAt(f) !== lineAt(a)) {
    const i = lineAt(a); out.push(cut(a, f, crypto.createHash('sha256').update(JSON.stringify([all, i, beats[i], a, f])).digest('hex').slice(0, 20))); a = f;
  }
  return out;
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  if (preview) {
    const { browser, page } = await openPage(port);
    const times = preview.split(',').map(Number);
    fs.mkdirSync(outPath, { recursive: true });
    for (const t of times) {
      const url = await page.evaluate((t) => window.API.preview(t), t);
      fs.writeFileSync(path.join(outPath, `prev_${t.toFixed(2).padStart(7, '0')}.jpg`), b64(url));
    }
    await browser.close(); server.close(); return;
  }
  const from = +flag('--from', 0), to = +flag('--to', tl.duration);
  const F0 = Math.floor(from * FPS), F1 = Math.ceil(to * FPS);
  const t0 = Date.now(), keep = story.style === 'lowpoly', segDir = outPath + (keep ? '.parts' : '.segs');
  if (!keep || args.includes('--fresh')) fs.rmSync(segDir, { recursive: true, force: true });
  fs.mkdirSync(segDir, { recursive: true });
  const first = await openPage(port), all = await parts(first.page, F0, F1, segDir);
  const todo = all.filter(p => !fs.existsSync(p.seg)).sort((x, y) => (y.b - y.a) - (x.b - x.a));   // longest first, so all workers finish together
  console.log(`${all.length} parts, ${todo.length} to draw`);
  await Promise.all(Array.from({ length: Math.max(1, Math.min(workers, todo.length)) }, async (_, w) => {
    const { browser, page } = w ? await openPage(port) : first;
    for (let p; (p = todo.shift());) await renderRange(page, p.a, p.b, p.seg, w);
    await browser.close();
  }));
  const segs = all.map(p => p.seg);
  fs.writeFileSync(path.join(segDir, 'list.txt'), segs.map(s => `file '${path.resolve(s)}'`).join('\n'));
  await new Promise((res, rej) => spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(segDir, 'list.txt'), '-c', 'copy', outPath], { stdio: 'inherit' }).on('close', c => c ? rej(c) : res()));
  if (!keep) fs.rmSync(segDir, { recursive: true });
  else for (const f of fs.readdirSync(segDir)) if (!segs.includes(path.join(segDir, f))) fs.rmSync(path.join(segDir, f));   // parts of older versions
  console.log(`video frames done in ${((Date.now() - t0) / 1000).toFixed(0)}s -> ${outPath}`);
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
