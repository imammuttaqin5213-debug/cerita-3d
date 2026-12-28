// node build.mjs ep1  -> data/ep1.json + data/ep1.wav (linimasa, caption, suara, musik, efek)
import fs from 'fs'; import { execFileSync as run } from 'child_process';
const id = process.argv[2], ep = (await import(`./${id}.mjs`)).default, SR = 48000, SP = ep.speed || 1.12;
const pcm = (f, sp = 1) => { const b = run('ffmpeg', ['-v', 'error', '-i', f, '-af', `atempo=${sp}`, '-ac', '1', '-ar', SR, '-f', 'f32le', '-'], { maxBuffer: 1 << 29 }); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
const words = ep.text.split(/\s+/), asr = JSON.parse(fs.readFileSync(ep.words, 'utf8'));
// samakan kata naskah dengan kata hasil transkrip (jarak edit)
const A = words.map(norm), B = asr.map((w) => norm(w.text)), n = A.length, m = B.length, D = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i && j ? 0 : i + j)));
const sim = (a, b) => (a === b ? 0 : a.startsWith(b) || b.startsWith(a) ? 0.4 : 1.6);
for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + sim(A[i - 1], B[j - 1]));
const T = Array(n).fill(null); for (let i = n, j = m; i && j;) { if (D[i][j] === D[i - 1][j - 1] + sim(A[i - 1], B[j - 1])) { T[--i] = [asr[--j].start_ms / 1000, asr[j].end_ms / 1000]; } else if (D[i][j] === D[i - 1][j] + 1) i--; else j--; }
const miss = T.filter((x) => !x).length; for (let i = 0; i < n; i++) if (!T[i]) { let j = i; while (j < n && !T[j]) j++; const a = i ? T[i - 1][1] : 0, b = j < n ? T[j][0] : a + 0.4 * (j - i); for (let q = i; q < j; q++) T[q] = [a + ((b - a) * (q - i + 0.15)) / (j - i), a + ((b - a) * (q - i + 0.95)) / (j - i)]; }
let cur = 0; const find = (ph, from = 0) => { const p = ph.split(' ').map(norm); for (let i = from; i <= n - p.length; i++) if (p.every((w, q) => A[i + q] === w)) return i; throw Error(`frasa tidak ditemukan: ${ph}`); };
// sisipan dialog
const nar = pcm(ep.wav, SP), ins = (ep.dialog || []).map((d) => { const i = d.setelah ? find(d.setelah) + d.setelah.split(' ').length - 1 : n - 1, c = i < n - 1 ? (T[i][1] + Math.min(T[i + 1][0], T[i][1] + 0.5)) / 2 : T[i][1] + 0.35; return { ...d, i, cut: c / SP, a: pcm(d.wav, d.speed || 1) }; });
const pad = 0.25; let shift = 0; for (const d of ins) { d.t = d.cut + shift + pad; d.dur = d.a.length / SR; shift += d.dur + pad * 1.6; }
const map = (s, i) => s / SP + ins.filter((d) => d.i < i).reduce((q, d) => q + d.dur + pad * 1.6, 0);
const wt = T.map(([a, b], i) => [map(a, i), map(b, i)]);
const caps = words.map((w, i) => ({ w: w.replace(/[.,!?]+$/, '').replace(/^["']/, ''), t: wt[i][0], e: Math.min(i < n - 1 ? wt[i + 1][0] : 1e9, wt[i][1] + 0.35), hot: (ep.hot || []).includes(A[i]) || undefined }));
for (const d of ins) { const ws = d.teks.split(' '), L = ws.reduce((q, w) => q + w.length + 1.5, 0); let q = d.t + 0.08; for (const w of ws) { const l = ((w.length + 1.5) / L) * d.dur * 0.9; caps.push({ w: w.replace(/[.,!]+$/, ''), t: q, e: q + l, who: d.siapa }); q += l; } }
caps.sort((a, b) => a.t - b.t);
const at = (x) => { if (typeof x === 'number') return x; if (x[0] === '@') { const d = ins[+x.slice(1) - 1]; return d.t - 0.1; } const i = find(x, cur); cur = i; return Math.max(0, wt[i][0] - 0.1); };
const shots = ep.shots.map((s) => ({ ...s, t: at(s.at) + (s.d || 0) })); shots[0].t = 0;
const akhir = Math.max(wt[n - 1][1], ...ins.map((d) => d.t + d.dur)) + 0.45, dur = Math.ceil((akhir + (ep.ekor || 3.2)) * 30) / 30;
for (let i = 1; i < shots.length; i++) if (shots[i].t <= shots[i - 1].t) throw Error(`urutan shot salah: ${shots[i].at}`);
if (!ep.hook) throw Error('hook wajib diisi (teks besar 3 detik pertama)');
cur = 0; const sfx = (ep.sfx || []).map((s) => ({ ...s, t: at(s.at) + (s.d || 0) + 0.1 })); cur = 0; const mood = ep.musik.map((x) => ({ ...x, t: at(x.at) }));

/* ---- audio ---- */
const N = Math.ceil(dur * SR), mix = new Float32Array(N), mus = new Float32Array(N), TAU = Math.PI * 2; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 1073741823.5) - 1;
const add = (buf, a, t, g = 1) => { let o = Math.floor(t * SR); for (let i = 0; i < a.length && o + i < N; i++) if (o + i >= 0) buf[o + i] += a[i] * g; };
const gen = (d, f) => { const a = new Float32Array(Math.floor(d * SR)); for (let i = 0; i < a.length; i++) a[i] = f(i / SR, i); return a; };
const noise = (d, env, lp = 0.2, hp = 0) => { let y = 0, z = 0; return gen(d, (t) => { y += lp * (rnd() - y); z += hp * (y - z); return (y - (hp ? z : 0)) * env(t); }); };
const F = {
  tok: () => gen(0.35, (t) => (Math.sin(TAU * 410 * t) + 0.6 * Math.sin(TAU * 623 * t) + 0.3 * rnd() * Math.exp(-t * 200)) * Math.exp(-t * 26) * 0.8),
  tok3: () => { const a = new Float32Array(3.4 * SR); [0, 1.05, 2.1].forEach((q) => F.tok().forEach((v, i) => (a[Math.floor(q * SR) + i] += v))); return a; },
  titir: () => { const a = new Float32Array(3.6 * SR); for (let q = 0; q < 3.4; q += 0.15) F.tok().forEach((v, i) => { const k = Math.floor(q * SR) + i; if (k < a.length) a[k] += v * 0.75; }); return a; },
  jreng: () => gen(2.2, (t) => { let s = 0; for (const f of [55, 58.3, 110, 155.6, 164.8, 311]) s += Math.sin(TAU * f * t + Math.sin(TAU * 5 * t) * 0.4) * (f > 100 ? 0.6 : 1); return Math.tanh(s * 0.7) * Math.exp(-t * 1.7) * 0.75; }),
  naik: () => { let y = 0; return gen(1.6, (t) => { const k = t / 1.6; y += (0.02 + k * 0.3) * (rnd() - y); return y * k * k * 1.1 + Math.sin(TAU * (90 + 260 * k * k) * t) * k * k * 0.22; }); },
  brak: () => { const b = noise(0.7, (t) => Math.exp(-t * 11), 0.35); return gen(0.7, (t, i) => b[i] * 2.4 + Math.sin(TAU * (75 - 40 * t) * t) * Math.exp(-t * 9) * 1.1); },
  kriet: () => { let ph = 0; return gen(1.5, (t) => { const f = 190 + 150 * Math.sin(t * 2.2) + 26 * Math.sin(t * 41); ph += f / SR; const saw = (ph % 1) * 2 - 1; return saw * (0.5 + 0.5 * Math.sin(TAU * 23 * t)) * Math.sin((Math.PI * t) / 1.5) * 0.2; }); },
  kresek: () => noise(0.9, (t) => (0.4 + 0.6 * Math.abs(Math.sin(t * 34))) * Math.exp(-t * 3) * 1.4, 0.75, 0.25),
  ayam: () => { const a = new Float32Array(1.5 * SR); [[0, 0.12], [0.2, 0.12], [0.42, 0.55]].forEach(([q, d]) => { let ph = 0; for (let i = 0; i < d * SR; i++) { const t = i / SR, f = d > 0.3 ? 620 + 520 * Math.sin((Math.PI * t) / d) : 560 - 900 * t; ph += f / SR; a[Math.floor(q * SR) + i] += (((ph % 1) * 2 - 1) * 0.6 + Math.sin(TAU * ph * 2) * 0.4) * Math.sin((Math.PI * t) / d) * 0.35; } }); return a; },
  dug: () => { const a = new Float32Array(4 * SR); for (let q = 0; q < 3.6; q += 0.85) for (const [o, g] of [[0, 1], [0.24, 0.65]]) for (let i = 0; i < 0.22 * SR; i++) { const t = i / SR; a[Math.floor((q + o) * SR) + i] += Math.sin(TAU * (62 - 60 * t) * t) * Math.exp(-t * 17) * g; } return a; },
  api: () => { const n1 = noise(4, (t) => Math.min(1, t * 3) * Math.min(1, (4 - t) * 2) * 0.5, 0.06); for (let i = 0; i < 90; i++) { const o = Math.floor(((rnd() + 1) / 2) * 3.8 * SR); for (let q = 0; q < 500; q++) n1[o + q] += rnd() * Math.exp(-q / 90) * 0.5; } return n1; },
  klik: () => gen(0.09, (t) => (rnd() * 0.6 + Math.sin(TAU * 1900 * t)) * Math.exp(-t * 90) * 0.5),
  wus: () => noise(0.5, (t) => Math.sin((Math.PI * t) / 0.5) ** 2 * 1.5, 0.16, 0.03),
  ngorok: () => { let y = 0; return gen(1.5, (t) => { y += 0.05 * (rnd() - y); return (y * 3 * (0.5 + 0.5 * Math.sin(TAU * 27 * t)) + 0.2 * ((((t * 62) % 1) * 2 - 1))) * Math.sin((Math.PI * t) / 1.5) ** 2 * 0.55; }); },
  boing: () => gen(0.5, (t) => Math.sin(TAU * (240 + 200 * Math.sin(t * 26) * Math.exp(-t * 5)) * t) * Math.exp(-t * 7) * 0.45),
  klakson: () => gen(0.9, (t) => { const on = t < 0.3 || (t > 0.42 && t < 0.85); return on ? (Math.sign(Math.sin(TAU * 392 * t)) * 0.5 + Math.sign(Math.sin(TAU * 494 * t)) * 0.5) * 0.16 * Math.min(1, (t % 0.42) * 40) : 0; }),
  lonceng: () => gen(2.4, (t) => [523.3, 659.3, 784, 1046.5].reduce((q, f, i) => q + (t > i * 0.09 ? Math.sin(TAU * f * (t - i * 0.09)) * Math.exp(-(t - i * 0.09) * 2.6) : 0), 0) * 0.2),
};
const piano = (f, d = 1.8) => gen(d, (t) => (Math.sin(TAU * f * t) + 0.45 * Math.sin(TAU * f * 2 * t) * Math.exp(-t * 2) + 0.18 * Math.sin(TAU * f * 3 * t) * Math.exp(-t * 4)) * Math.exp(-t * 2) * Math.min(1, t * 160));
const pluck = (f) => gen(0.3, (t) => (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 2 * t)) * Math.exp(-t * 15));
const M = (k) => 440 * 2 ** ((k - 69) / 12);
mood.forEach((x, i) => { const a = x.t, b = i < mood.length - 1 ? mood[i + 1].t : dur, L = b - a, env = (t) => Math.min(1, t / 0.8) * Math.min(1, (L - t) / 0.6);
  const pad2 = (notes, g) => add(mus, gen(L, (t) => notes.reduce((q, k, j) => q + Math.sin(TAU * M(k) * (1 + 0.0016 * (j % 3)) * t + 0.5 * Math.sin(t * 0.7 + j)), 0) * (0.75 + 0.25 * Math.sin(t * 0.9)) * g * env(t)), a);
  if (x.m === 'misteri') { pad2([33, 40, 45, 48], 0.075); const mel = [69, 72, 76, 75, 72, 68, 69, 64]; for (let t = 0.4, j = 0; t < L - 1; t += 1.15, j++) if (j % 4 !== 3) add(mus, piano(M(mel[j % 8] + 12), 2), a + t, 0.09); }
  if (x.m === 'tegang') { pad2([33, 34, 45, 51], 0.075); for (let t = 0; t < L - 0.4; t += 0.8) for (const [o, g] of [[0, 1], [0.2, 0.6]]) add(mus, gen(0.22, (q) => Math.sin(TAU * (58 - 50 * q) * q) * Math.exp(-q * 15)), a + t + o, 0.5 * g); }
  if (x.m === 'lucu') { const r = [48, 55, 52, 55, 50, 57, 53, 57], q2 = [72, 0, 76, 79, 0, 77, 74, 0]; for (let t = 0, j = 0; t < L - 0.3; t += 0.24, j++) { add(mus, pluck(M(r[j % 8])), a + t, 0.2); if (q2[j % 8]) add(mus, pluck(M(q2[j % 8])), a + t, 0.13); } }
  if (x.m === 'haru') { const ch = [[45, 52, 57, 60, 64], [41, 48, 53, 57, 60], [48, 55, 60, 64, 67], [43, 50, 55, 59, 62]], mel = [76, 72, 79, 74]; for (let t = 0, j = 0; t < L - 0.5; t += 2.8, j++) { const c = ch[j % 4]; add(mus, gen(Math.min(3.2, L - t), (q) => c.reduce((s, k) => s + Math.sin(TAU * M(k + 12) * q), 0) * Math.min(1, q) * Math.min(1, Math.max(0, (3.2 - q) * 1.5)) * 0.018), a + t); c.concat(c[3], c[2], c[1]).forEach((k, i2) => add(mus, piano(M(k + 12)), a + t + i2 * 0.35, 0.1)); add(mus, piano(M(mel[j % 4]), 2.6), a + t + 0.7, 0.1); } }
});
if (ep.jangkrik !== 0) for (let t = 0.2; t < dur; t += 0.62) add(mus, gen(0.3, (q) => Math.sin(TAU * 4300 * q) * (Math.sin(TAU * 33 * q) > 0 ? 1 : 0) * Math.sin((Math.PI * q) / 0.3) * 0.018), t);
// narasi terpotong sisipan
let last = 0, sh = 0; const parts = ins.concat([{ cut: nar.length / SR, dur: 0 }]); for (const d of parts) { const a = nar.slice(Math.floor(last * SR), Math.floor(d.cut * SR)); for (let i = 0; i < 480 && i < a.length; i++) { a[i] *= i / 480; a[a.length - 1 - i] *= i / 480; } add(mix, a, last + sh); last = d.cut; sh += d.dur + pad * 1.6; if (d.a) add(mix, d.a, d.t, 1.1); }
const vo = Float32Array.from(mix); let e = 0; for (let i = 0; i < N; i++) { e = Math.max(Math.abs(vo[i]), e * 0.99994); mix[i] = vo[i] + mus[i] * 0.62 * (1 - 0.45 * Math.min(1, e * 4)); }
for (const s of sfx) add(mix, F[s.s](), s.t, (s.g ?? 1) * 0.42);
fs.writeFileSync(`data/${id}.f32`, Buffer.from(mix.buffer)); run('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', SR, '-ac', '1', '-i', `data/${id}.f32`, '-af', 'loudnorm=I=-14:TP=-1.2:LRA=9,volume=2dB,alimiter=limit=0.87:level=false,aresample=48000', '-ac', '2', `data/${id}.wav`]); fs.unlinkSync(`data/${id}.f32`);
fs.writeFileSync(`data/${id}.json`, JSON.stringify({ judul: ep.judul, hook: ep.hook, set: ep.set, gaya: ep.gaya, olah: ep.olah, bahan: ep.bahan, papan: ep.papan, part: ep.part, kartu: ep.kartu, cast: ep.cast, zebra: ep.zebra, lencana: ep.lencana, foto: ep.foto, shots, caps, dur, akhir }));
console.log(id, 'durasi', dur.toFixed(1), 'shot', shots.length, 'kata tak cocok', miss, 'shot terpanjang', Math.max(...shots.map((s, i) => (shots[i + 1]?.t ?? akhir) - s.t)).toFixed(1));
if (akhir < 50) throw Error('durasi isi di bawah 50 detik');
