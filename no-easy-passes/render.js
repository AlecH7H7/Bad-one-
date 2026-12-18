// Renders the animation to MP4 (1920x1080, 30 fps) with headless Chromium + ffmpeg.
//   node render.js                      -> out/no-easy-passes.mp4 (all 4080 frames, 4 workers)
//   node render.js --stills 1.5,12,30   -> out/still_<t>.png for quick checks (t in seconds from 0:42)
//   node render.js --workers 2
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = __dirname, OUT = path.join(ROOT, 'out');
const FPS = 30, DUR = 136, TOTAL = FPS * DUR;
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.otf': 'font/otf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };
function serve() {
  return new Promise(res => {
    const srv = http.createServer((req, rsp) => {
      const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); return rsp.end(); }
      rsp.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(rsp);
    }).listen(0, '127.0.0.1', () => res(srv));
  });
}

async function openPage(browser, port) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${port}/index.html?render`);
  await page.waitForFunction(() => window.READY === true);
  return page;
}
const grab = (page, t, type = 'image/png') => page.evaluate(([t, type]) => { window.drawFrame(t); return document.getElementById('c').toDataURL(type); }, [t, type]);

async function renderRange(browser, port, from, to, file, label) {
  const page = await openPage(browser, port);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', String(FPS), file]);
  ff.stderr.pipe(process.stderr);
  for (let f = from; f < to; f++) {
    const url = await grab(page, f / FPS);
    const buf = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((f - from) % 150 === 0) console.log(`${label}: frame ${f}/${to}`);
  }
  ff.stdin.end();
  await new Promise((r, j) => ff.on('close', c => (c === 0 ? r() : j(new Error('ffmpeg ' + c)))));
  await page.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const srv = await serve(), port = srv.address().port;
  const browser = await chromium.launch();
  try {
    const stills = opt('stills');
    if (stills) {
      const page = await openPage(browser, port);
      for (const s of stills.split(',')) {
        const url = await grab(page, parseFloat(s));
        fs.writeFileSync(path.join(OUT, `still_${s}.png`), Buffer.from(url.split(',')[1], 'base64'));
      }
      console.log('stills done');
      return;
    }
    const n = parseInt(opt('workers', '4'), 10), per = Math.ceil(TOTAL / n), parts = [];
    const jobs = [];
    for (let i = 0; i < n; i++) {
      const from = i * per, to = Math.min(TOTAL, from + per), file = path.join(OUT, `part${i}.mp4`);
      parts.push(file); jobs.push(renderRange(browser, port, from, to, file, 'worker ' + i));
    }
    await Promise.all(jobs);
    const list = path.join(OUT, 'parts.txt');
    fs.writeFileSync(list, parts.map(p => `file '${p}'`).join('\n'));
    const final = path.join(OUT, 'no-easy-passes.mp4');
    await new Promise((r, j) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', final], { stdio: 'inherit' })
      .on('close', c => (c === 0 ? r() : j(new Error('concat failed')))));
    parts.forEach(p => fs.unlinkSync(p)); fs.unlinkSync(list);
    console.log('done:', final);
  } finally { await browser.close(); srv.close(); }
})().catch(e => { console.error(e); process.exit(1); });
