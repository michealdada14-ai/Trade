// Usage: node render.js <story.json> <timeline.json> <out.mp4> [--workers 4] [--draft] [--preview t1,t2,...] [--from s --to s]
const http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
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
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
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

async function renderRange(port, f0, f1, segPath, id) {
  const { browser, page } = await openPage(port);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', segPath], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = f0; f < f1; f++) {
    const url = await page.evaluate((t) => window.API.frame(t), f / FPS);
    if (!ff.stdin.write(b64(url))) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - f0) % 150 === 0) console.log(`[w${id}] frame ${f - f0}/${f1 - f0}  ${((Date.now() - t0) / 1000 / Math.max(1, f - f0)).toFixed(3)}s/frame`);
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await browser.close();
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
  const per = Math.ceil((F1 - F0) / workers);
  const segDir = outPath + '.segs'; fs.mkdirSync(segDir, { recursive: true });
  const segs = [];
  const jobs = [];
  for (let w = 0; w < workers; w++) {
    const a = F0 + w * per, b = Math.min(F1, a + per); if (a >= b) break;
    const seg = path.join(segDir, `seg${w}.mp4`); segs.push(seg);
    jobs.push(renderRange(port, a, b, seg, w));
  }
  const t0 = Date.now();
  await Promise.all(jobs);
  fs.writeFileSync(path.join(segDir, 'list.txt'), segs.map(s => `file '${path.resolve(s)}'`).join('\n'));
  await new Promise((res, rej) => spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(segDir, 'list.txt'), '-c', 'copy', outPath], { stdio: 'inherit' }).on('close', c => c ? rej(c) : res()));
  fs.rmSync(segDir, { recursive: true });
  console.log(`video frames done in ${((Date.now() - t0) / 1000).toFixed(0)}s -> ${outPath}`);
  server.close();
})().catch(e => { console.error(e); process.exit(1); });
