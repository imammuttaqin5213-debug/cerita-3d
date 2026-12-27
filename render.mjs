// node render.mjs ep1            -> out/ep1.mp4 | node render.mjs ep1 cek -> out/ep1.jpg (satu gambar per shot)
import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn } from 'child_process'; import { chromium } from 'playwright-core';
const [, , id, mode] = process.argv, WK = +(process.env.WORKERS || 1);
const jalan = (c, a, o) => new Promise((r, x) => spawn(c, a, { stdio: 'inherit', ...o }).on('close', (k) => (k ? x(Error(`${c} gagal ${k}`)) : r())));
if (!mode && WK > 1) { // bagi video ke beberapa proses lalu sambung
  await Promise.all(Array.from({ length: WK }, (_, i) => jalan(process.execPath, ['render.mjs', id, `${i}/${WK}`], { env: { ...process.env, WORKERS: '1' } })));
  fs.writeFileSync(`out/${id}.txt`, Array.from({ length: WK }, (_, i) => `file '${id}.${i}.mp4'`).join('\n'));
  await jalan('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', `out/${id}.txt`, '-i', `data/${id}.wav`, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', `out/${id}.mp4`]);
  for (let i = 0; i < WK; i++) fs.unlinkSync(`out/${id}.${i}.mp4`); console.log('selesai gabung', id); process.exit(0);
}
const FPS = 30, ep = JSON.parse(fs.readFileSync(`data/${id}.json`)), root = process.cwd(), SCALE = +(process.env.SCALE || 1);
const html = `<style>@font-face{font-family:Luckiest;src:url(/node_modules/@fontsource/luckiest-guy/files/luckiest-guy-latin-400-normal.woff2)}</style><canvas id=out></canvas><script type=importmap>{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type=module>import*as E from'/engine.js';const ep=await(await fetch('/data/${id}.json')).json();try{await E.init(ep,{scale:${SCALE},hemat:${+!!process.env.HEMAT},tanpaAA:${+!!process.env.TANPA_AA}});window.shot=(t,w,h)=>{const c=E.render(t);if(w){const d=new OffscreenCanvas(w,h);d.getContext('2d').drawImage(c,0,0,w,h);return d.convertToBlob({type:'image/jpeg',quality:.88})}return new Promise(r=>c.toBlob(r,'image/jpeg',.93))};window.post=async(i,t,w,h)=>{await fetch('/f/'+i,{method:'POST',body:await window.shot(t,w,h)})};window.ok=1}catch(e){window.err=e.stack}</script>`;
const got = new Map(); let wake = () => {};
const srv = http.createServer((q, s) => { if (q.url === '/') { s.setHeader('content-type', 'text/html'); return s.end(html); } if (q.url.startsWith('/f/')) { const b = []; q.on('data', (d) => b.push(d)); q.on('end', () => { got.set(+q.url.slice(3), Buffer.concat(b)); s.end(); wake(); }); return; } const f = path.join(root, decodeURIComponent(q.url)); if (!f.startsWith(root) || !fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', f.endsWith('js') ? 'text/javascript' : 'application/octet-stream'); fs.createReadStream(f).pipe(s); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const exe = process.env.CHROME || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : undefined);
const br = await chromium.launch({ executablePath: exe, args: ['--ignore-gpu-blocklist', '--enable-gpu', ...(process.platform === 'win32' ? ['--use-angle=d3d11'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])] });
const pg = await br.newPage(); pg.on('console', (m) => m.type() === 'error' && console.log('halaman:', m.text())); pg.on('pageerror', (e) => console.log('galat:', e.message));
await pg.goto(`http://127.0.0.1:${srv.address().port}/`); await pg.waitForFunction('window.ok||window.err', null, { timeout: 90000 }); const er = await pg.evaluate('window.err'); if (er) { console.log(er); process.exit(1); }
if (mode === 'cek') {
  const ts = ep.shots.map((s, i) => { const e = ep.shots[i + 1]?.t ?? ep.akhir; return s.t + (e - s.t) * 0.55; }).concat(ep.akhir + 1.2); fs.mkdirSync(`out/${id}`, { recursive: true });
  for (let i = 0; i < ts.length; i++) { await pg.evaluate(([i, t]) => window.post(i, t, 324, 576), [i, ts[i]]); fs.writeFileSync(`out/${id}/${String(i).padStart(2, '0')}.jpg`, got.get(i)); }
  const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-i', `out/${id}/%02d.jpg`, '-vf', `tile=8x${Math.ceil(ts.length / 8)}`, '-frames:v', '1', `out/${id}.jpg`], { stdio: 'inherit' }); await new Promise((r) => ff.on('close', r)); console.log('cek', ts.length);
} else {
  const N = Math.round(ep.dur * FPS), [b, w] = mode ? mode.split('/').map(Number) : [0, 1], a = Math.floor((N * b) / w), n = Math.floor((N * (b + 1)) / w), t0 = Date.now(), ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', ...(mode ? [] : ['-i', `data/${id}.wav`]), '-vf', 'scale=in_range=full:out_range=tv,format=yuv420p', '-color_range', 'tv', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', mode ? `out/${id}.${b}.mp4` : `out/${id}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = a; i < n; i++) { await pg.evaluate(([i, t]) => window.post(i, t), [i, i / FPS]); if (!ff.stdin.write(got.get(i))) await new Promise((r) => ff.stdin.once('drain', r)); got.delete(i); if (i % 300 === 0) console.log(id, i, '/', n, ((Date.now() - t0) / 1000).toFixed(0) + 's'); }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); console.log('selesai', id, ((Date.now() - t0) / 1000).toFixed(0) + 's');
}
await br.close(); srv.close();
