// Mesin animasi 3D balok: render(t) deterministik, digerakkan data episode.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const W = 1080, H = 1920;
let renderer, scene, cam, out, ctx, EP, sets = {}, chars = {}, L = {}, P = {}, sceneScale = 1, hemat = false, akhir3d = [-1, -1];
const V = (a) => new THREE.Vector3(...a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

const mats = {};
const mat = (c, e = 0) => (mats[c + '_' + e] ??= new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, emissive: e ? c : 0, emissiveIntensity: e }));
function box(w, h, d, c, x = 0, y = 0, z = 0, r = 0.05, e = 0) {
  const g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
  const m = new THREE.Mesh(g, typeof c === 'object' ? c : mat(c, e));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m;
}
function cyl(r1, r2, h, c, x = 0, y = 0, z = 0, n = 14, e = 0) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, n), typeof c === 'object' ? c : mat(c, e));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m;
}
function ball(r, c, x, y, z, s = [1, 1, 1], e = 0) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), mat(c, e));
  m.position.set(x, y, z); m.scale.set(...s); m.castShadow = true; return m;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.redraw = (...a) => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); draw(g, ...a); t.needsUpdate = true; };
  return t;
}
const texMat = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, transparent: true, ...o });
function plane(w, h, t, x, y, z, o) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), texMat(t, o)); m.position.set(x, y, z); return m; }

/* ---------- WAJAH ---------- */
function drawFace(g, f, blink, talk, o) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  const X = [84, 172], y = 118; const dark = '#1c1512';
  const eye = (x, rx, ry) => {
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, rx + 5, ry + 5, 0, 0, 7); g.fill();
    g.fillStyle = dark; g.beginPath(); g.ellipse(x, y + 1, rx * 0.72, ry * 0.8, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - rx * 0.22, y - ry * 0.32, rx * 0.26, 0, 7); g.fill();
  };
  g.strokeStyle = dark; g.lineWidth = 9;
  if (f === 'tidur' || blink) X.forEach((x) => { g.beginPath(); g.arc(x, y - 6, 17, 0.35, 2.8); g.stroke(); });
  else if (f === 'senang' || f === 'haru') X.forEach((x) => { g.beginPath(); g.arc(x, y + 9, 18, Math.PI + 0.3, -0.3); g.stroke(); });
  else if (f === 'kaget' || f === 'takut') X.forEach((x) => eye(x, 23, 28));
  else X.forEach((x) => eye(x, 18, 23));
  // alis
  const br = { sedih: 11, takut: 12, haru: 9, serius: -11, kaget: 0 }[f] ?? 0, up = f === 'kaget' ? 14 : 0;
  g.strokeStyle = o.brow || '#2a1a12'; g.lineWidth = 10;
  if (f !== 'tidur') { g.beginPath(); g.moveTo(X[0] - 20, 74 + br - up); g.lineTo(X[0] + 18, 74 - br - up); g.moveTo(X[1] + 20, 74 + br - up); g.lineTo(X[1] - 18, 74 - br - up); g.stroke(); }
  // mulut
  g.strokeStyle = dark; g.fillStyle = '#5b1f1c'; g.lineWidth = 8; g.beginPath();
  if (talk > 0.15) { g.ellipse(128, 190, 20, 6 + 16 * talk, 0, 0, 7); g.fill(); }
  else if (f === 'kaget') { g.ellipse(128, 192, 15, 20, 0, 0, 7); g.fill(); }
  else if (f === 'takut') { g.moveTo(100, 192); g.lineTo(114, 184); g.lineTo(128, 193); g.lineTo(142, 184); g.lineTo(156, 192); g.stroke(); }
  else if (f === 'senang' || f === 'haru') { g.arc(128, 172, 27, 0.3, 2.84); g.stroke(); }
  else if (f === 'sedih') { g.arc(128, 210, 22, Math.PI + 0.45, -0.45); g.stroke(); }
  else if (f === 'tidur') { g.ellipse(128, 192, 9, 9, 0, 0, 7); g.fill(); }
  else { g.moveTo(110, 188); g.lineTo(146, 188); g.stroke(); }
  if (o.kumis) { g.fillStyle = o.kumis; g.beginPath(); g.ellipse(108, 166, 24, 9, -0.2, 0, 7); g.ellipse(148, 166, 24, 9, 0.2, 0, 7); g.fill(); }
  if (o.keriput) { g.strokeStyle = 'rgba(90,50,30,.45)'; g.lineWidth = 4; g.beginPath(); X.forEach((x, i) => { const s = i ? 1 : -1; g.moveTo(x + s * 30, 128); g.lineTo(x + s * 44, 122); g.moveTo(x + s * 30, 138); g.lineTo(x + s * 44, 140); }); g.moveTo(92, 46); g.lineTo(164, 46); g.stroke(); }
}

/* ---------- KARAKTER ---------- */
function makeChar(o) {
  const G = new THREE.Group(), hips = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group();
  G.add(hips); hips.position.y = 0.95; hips.add(torso); torso.add(head); head.position.y = 1.02;
  torso.add(box(1.02, 1.04, 0.54, o.baju, 0, 0.5, 0, 0.09));
  if (o.garis) for (let i = 0; i < 3; i++) torso.add(box(1.035, 0.1, 0.555, o.garis, 0, 0.22 + i * 0.28, 0, 0.03));
  if (o.kancing) { torso.add(box(0.05, 0.95, 0.02, o.kancing, 0, 0.5, 0.275, 0.01)); }
  head.add(box(0.82, 0.8, 0.76, o.kulit, 0, 0.42, 0, 0.2));
  const ft = canvasTex(256, 256, drawFace), face = plane(0.78, 0.78, ft, 0, 0.42, 0.389, { depthWrite: false }); head.add(face);
  if (o.rambut) {
    head.add(box(0.88, 0.3, 0.82, o.rambut, 0, 0.76, -0.02, 0.13), box(0.88, 0.62, 0.24, o.rambut, 0, 0.55, -0.31, 0.1));
    if (o.poni) for (let i = 0; i < 4; i++) { const b = box(0.24, 0.24, 0.12, o.rambut, -0.3 + i * 0.2, 0.75 - (i % 2) * 0.05, 0.36, 0.05); b.rotation.z = 0.25; head.add(b); }
  }
  if (o.panjang) { head.add(box(0.96, 0.95, 0.3, o.rambut, 0, 0.28, -0.32, 0.12)); }
  if (o.peci) head.add(box(0.86, 0.3, 0.8, o.peci, 0, 0.86, 0, 0.08));
  if (o.blangkon) { head.add(box(0.87, 0.26, 0.82, o.blangkon, 0, 0.8, 0, 0.11), ball(0.13, o.blangkon, 0, 0.72, -0.44)); }
  if (o.jenggot) head.add(box(0.34, 0.26, 0.12, o.jenggot, 0, 0.02, 0.36, 0.06));
  if (o.sarungLeher) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 8, 18), mat(o.sarungLeher)); s.rotation.x = 1.5; s.position.y = 1.0; torso.add(s); torso.add(box(0.3, 0.75, 0.12, o.sarungLeher, 0.25, 0.62, 0.3, 0.05)); }
  const limb = (x, y, w, c1, c2, len) => { const g = new THREE.Group(); g.position.set(x, y, 0); g.add(box(w, len * 0.62, w + 0.04, c1, 0, -len * 0.3, 0, 0.08), box(w * 0.9, len * 0.45, w * 0.95, c2, 0, -len * 0.77, 0, 0.08)); return g; };
  const aL = limb(0.71, 0.92, 0.36, o.lengan || o.baju, o.kulit, 1.0), aR = limb(-0.71, 0.92, 0.36, o.lengan || o.baju, o.kulit, 1.0);
  torso.add(aL, aR);
  const lL = limb(0.26, 0, 0.44, o.celana, o.sandal || o.celana, 0.95), lR = limb(-0.26, 0, 0.44, o.celana, o.sandal || o.celana, 0.95); hips.add(lL, lR);
  let sar = null;
  if (o.sarung) { sar = new THREE.Group(); sar.add(box(1.06, 0.8, 0.62, o.sarung, 0, -0.32, 0, 0.12)); for (let i = 0; i < 3; i++) sar.add(box(1.075, 0.05, 0.635, o.sarung2, 0, -0.1 - i * 0.22, 0, 0.02)); hips.add(sar); }
  const c = { G, hips, torso, head, aL, aR, lL, lR, sar, ft, o, key: '' };
  if (o.senter) {
    const s = new THREE.Group(); s.add(cyl(0.07, 0.07, 0.42, '#7d8590', 0, 0, 0), cyl(0.13, 0.08, 0.14, '#aab2bd', 0, -0.27, 0), cyl(0.11, 0.11, 0.02, '#fff2b8', 0, -0.35, 0, 14, 3)); s.position.set(0, -1.0, 0.12); aR.add(s); c.senter = s;
  }
  if (o.termos) { const s = new THREE.Group(); s.add(cyl(0.2, 0.2, 0.62, '#c8322f'), cyl(0.15, 0.2, 0.16, '#e9e4d8', 0, 0.38, 0)); s.position.set(0, 0.42, 0.5); torso.add(s); }
  G.scale.setScalar(o.skala || 1);
  return c;
}
function poseChar(c, a, t, k, dt, talk) {
  const id = c.o.id * 1.7, walk = a.to && a.pose !== 'diam', pose = a.pose || (walk ? 'jalan' : 'diam');
  const p = a.to ? a.p.map((v, i) => lerp(v, a.to[i], k)) : a.p;
  c.G.position.set(...p); c.G.rotation.set(0, THREE.MathUtils.degToRad(lerp(a.r || 0, a.r2 ?? a.r ?? 0, ease(k))), 0);
  const br = Math.sin(t * 2 + id) * 0.02;
  c.hips.position.y = 0.95; c.torso.rotation.set(0, 0, 0); c.torso.scale.y = 1 + br * 0.5;
  c.head.rotation.set(br, Math.sin(t * 0.7 + id) * 0.08, 0);
  c.aL.rotation.set(br * 2, 0, 0.08); c.aR.rotation.set(-br * 2, 0, -0.08); c.lL.rotation.set(0, 0, 0); c.lR.rotation.set(0, 0, 0);
  if (c.o.bungkuk) { c.torso.rotation.x = 0.2; c.head.rotation.x -= 0.16; }
  if (c.sar) c.sar.rotation.x = 0;
  const S = Math.sin(t * (a.cepat ? 13 : 8) + id);
  if (pose === 'jalan') { const m = a.cepat ? 0.95 : 0.55; c.lL.rotation.x = S * m; c.lR.rotation.x = -S * m; c.aL.rotation.x = -S * m; c.aR.rotation.x = S * m; c.hips.position.y += Math.abs(S) * 0.07; c.torso.rotation.z = S * 0.04; if (a.cepat) c.torso.rotation.x = 0.2; }
  if (pose === 'duduk' || pose === 'tidur') { c.lL.rotation.x = c.lR.rotation.x = -1.45; if (c.sar) c.sar.rotation.x = -1.2; c.aL.rotation.x = c.aR.rotation.x = -0.6; }
  if (pose === 'tidur') { c.torso.rotation.z = 0.2; c.torso.rotation.x = 0.1 + Math.sin(t * 1.6) * 0.05; c.head.rotation.set(0.35 + Math.sin(t * 1.6) * 0.06, 0, 0.3); c.aL.rotation.set(-1.15, -0.55, 0); c.aR.rotation.set(-1.15, 0.55, 0); }
  if (pose === 'gemetar') { const q = Math.sin(t * 38 + id) * 0.035; c.torso.rotation.z = q; c.head.rotation.y += q * 1.6; c.aL.rotation.set(-1.2, -0.45, q); c.aR.rotation.set(-1.2, 0.45, -q); }
  if (pose === 'tunjuk') { c.aR.rotation.set(-1.5 + br, 0, 0.05); }
  if (pose === 'hitung') { c.aR.rotation.set(-1.45 + Math.sin(t * 5) * 0.1, Math.sin(t * 0.9) * 0.45, 0); c.head.rotation.y = Math.sin(t * 0.9) * 0.3; }
  if (pose === 'pukul') { c.aR.rotation.set(-2.0 + Math.abs(Math.sin(t * 13)) * 0.9, 0, 0); c.torso.rotation.x += 0.05; }
  if (pose === 'kertas') { c.aL.rotation.set(-1.15, -0.3, 0); c.aR.rotation.set(-1.15, 0.3, 0); c.head.rotation.x = 0.28; }
  if (pose === 'senter') { c.aR.rotation.set(-1.25, 0, 0); }
  if (pose === 'pegang') { c.aL.rotation.set(-1.1, 0, 0.1); c.aR.rotation.set(-1.1, 0, -0.1); }
  if (pose === 'tertawa') { const q = Math.sin(t * 16); c.torso.rotation.x = -0.1 + q * 0.04; c.head.rotation.x = -0.2 + q * 0.05; c.aL.rotation.x = -0.7; c.aR.rotation.x = -0.7; }
  if (pose === 'sorak') { c.aL.rotation.set(-2.8 + Math.sin(t * 9 + id) * 0.25, 0, 0.2); c.aR.rotation.set(-2.8 - Math.sin(t * 9 + id) * 0.25, 0, -0.2); c.hips.position.y += Math.abs(Math.sin(t * 7 + id)) * 0.18; }
  if (pose === 'kaget') { const j = Math.max(0, 1 - dt * 3); c.hips.position.y += j * j * 0.5; c.aL.rotation.set(-2.2, 0, 0.5); c.aR.rotation.set(-2.2, 0, -0.5); c.torso.rotation.x = -0.14; }
  if (pose === 'jongkok') { c.hips.position.y = 0.45; c.lL.rotation.x = c.lR.rotation.x = -1.4; c.aL.rotation.set(-1.9, -0.4, 0); c.aR.rotation.set(-1.9, 0.4, 0); c.head.rotation.x = 0.3; }
  if (pose === 'terbang') { c.aR.rotation.set(-2.9, 0, 0); c.aL.rotation.set(0.35, 0, 0.35); c.lL.rotation.x = 0.35 + S * 0.05; c.lR.rotation.x = 0.15 - S * 0.05; c.torso.rotation.x = 0.35; c.head.rotation.x = -0.3; c.hips.position.y += Math.sin(t * 2.4) * 0.12; }
  if (a.lihat != null) c.head.rotation.y = THREE.MathUtils.degToRad(lerp(a.lihat, a.lihat2 ?? a.lihat, ease(clamp(k * 1.6))));
  if (a.tunduk) c.head.rotation.x = a.tunduk;
  const blink = (t + id * 1.3) % 3.4 < 0.13, tk = talk ? Math.round(Math.abs(Math.sin(t * 17)) * 4) / 4 : 0, f = a.f || 'netral';
  const key = f + blink + tk; if (key !== c.key) { c.key = key; c.ft.redraw(f, blink, tk, c.o); }
}

/* ---------- PROP ---------- */
function house(o) {
  const g = new THREE.Group(), w = o.w || 7, h = 3.6, d = 6;
  g.add(box(w, h, d, o.dinding, 0, h / 2, 0, 0.06), box(w + 0.3, 0.35, d + 0.3, '#59606e', 0, 0.17, 0));
  const s = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.8, 0), new THREE.Vector2(w / 2 + 0.8, 0), new THREE.Vector2(0, 2.5)]);
  const r = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d + 1.4, bevelEnabled: false }), mat(o.atap)); r.position.set(0, h, -d / 2 - 0.7); r.castShadow = true; g.add(r);
  g.add(box(1.4, 2.5, 0.14, o.pintu || '#6b4228', 0, 1.4, d / 2 + 0.02), box(1.7, 2.7, 0.08, '#d8d2c4', 0, 1.42, d / 2));
  for (const x of [-w / 3.1, w / 3.1]) {
    g.add(box(1.5, 1.4, 0.1, '#e8e2d4', x, 2.05, d / 2), box(1.24, 1.14, 0.12, o.lampu ? '#ffcf6b' : '#0f1626', x, 2.05, d / 2 + 0.02, 0.02, o.lampu ? 1.3 : 0), box(0.08, 1.2, 0.16, '#e8e2d4', x, 2.05, d / 2 + 0.03), box(1.3, 0.08, 0.16, '#e8e2d4', x, 2.05, d / 2 + 0.03));
    for (const q of [-1, 1]) g.add(box(0.42, 1.4, 0.12, o.daun || '#8a3b2e', x + q * 0.98, 2.05, d / 2 + 0.03));
  }
  if (o.teras) { g.add(box(3.2, 0.2, 1.8, o.atap, 0, 3.0, d / 2 + 0.9)); for (const x of [-1.4, 1.4]) g.add(cyl(0.09, 0.09, 2.9, '#d8d2c4', x, 1.5, d / 2 + 1.6)); g.add(box(3.2, 0.25, 1.8, '#747b88', 0, 0.12, d / 2 + 0.9)); }
  if (o.tua) { const R = rng(o.x * 7 + 99); for (let i = 0; i < 9; i++) { const b = box(0.7 + R(), 0.12, 0.05, '#4b4036', (R() - 0.5) * w * 0.85, 0.7 + R() * 2.6, d / 2 + 0.04); b.rotation.z = (R() - 0.5) * 0.5; g.add(b); } }
  g.position.set(o.x, 0, o.z); g.rotation.y = THREE.MathUtils.degToRad(o.r || 0); return g;
}
function palm(x, z, s = 1, R = Math.random) {
  const g = new THREE.Group(); for (let i = 0; i < 6; i++) g.add(cyl(0.17, 0.21, 1.1, i % 2 ? '#6d5138' : '#5f4630', Math.sin(i * 0.35) * 0.3, 0.55 + i, 0, 8));
  const cr = new THREE.Group(); cr.position.set(0.32, 6.2, 0);
  for (let i = 0; i < 8; i++) { const q = new THREE.Group(); q.rotation.y = i * 0.785; const a = box(0.5, 0.07, 1.7, '#2f7d4a', 0, 0.12, 0.85), b = box(0.42, 0.07, 1.5, '#276a3f', 0, -0.35, 2.1); a.rotation.x = 0.15; b.rotation.x = 0.62; q.add(a, b); cr.add(q); }
  for (let i = 0; i < 3; i++) cr.add(ball(0.2, '#7a5a34', Math.cos(i * 2.1) * 0.25, -0.2, Math.sin(i * 2.1) * 0.25));
  g.add(cr); g.crown = cr; g.position.set(x, 0, z); g.scale.setScalar(s); return g;
}
function banana(x, z, s = 1) { const g = new THREE.Group(); g.add(cyl(0.16, 0.24, 2, '#7fa05a', 0, 1, 0, 8)); for (let i = 0; i < 6; i++) { const q = new THREE.Group(); q.rotation.y = i * 1.05 + x; const l = box(0.6, 0.05, 1.9, i % 2 ? '#3f9a55' : '#348548', 0, 2.25, 0.85); l.rotation.x = -0.25 + (i % 3) * 0.3; q.add(l); g.add(q); } g.position.set(x, 0, z); g.scale.setScalar(s); return g; }
function bush(x, z, s = 1) { const g = new THREE.Group(); g.add(ball(0.75, '#2c6e42', 0, 0.45, 0), ball(0.55, '#358050', 0.65, 0.36, 0.15), ball(0.55, '#266039', -0.6, 0.34, 0.1)); g.position.set(x, 0, z); g.scale.setScalar(s); return g; }
function fence(x, z, n, r) { const g = new THREE.Group(); for (let i = 0; i < n; i++) g.add(box(0.16, 1.15, 0.12, '#c9b68c', i * 0.5, 0.57, 0, 0.05)); g.add(box(n * 0.5, 0.1, 0.07, '#a8946a', (n - 1) * 0.25, 0.85, 0), box(n * 0.5, 0.1, 0.07, '#a8946a', (n - 1) * 0.25, 0.4, 0)); g.position.set(x, 0, z); g.rotation.y = r; return g; }
function lamp(x, z, side = -1) { const g = new THREE.Group(); g.add(cyl(0.09, 0.12, 5, '#39414f', 0, 2.5, 0, 8), box(1.3, 0.1, 0.1, '#39414f', side * 0.6, 4.95, 0), box(0.6, 0.14, 0.3, '#ffe2a0', side * 1.15, 4.85, 0, 0.05, 2.2)); g.position.set(x, 0, z); return g; }
function chicken() { const g = new THREE.Group(); g.add(ball(0.32, '#f2ede0', 0, 0.45, 0, [0.85, 0.85, 1.15]), box(0.24, 0.3, 0.24, '#f2ede0', 0, 0.82, 0.28, 0.08), box(0.08, 0.16, 0.2, '#d9342b', 0, 1.02, 0.28), box(0.1, 0.08, 0.16, '#f0a32a', 0, 0.8, 0.46), box(0.06, 0.32, 0.26, '#d8d0bd', 0, 0.62, -0.42)); for (const x of [-0.1, 0.1]) g.add(box(0.05, 0.25, 0.05, '#f0a32a', x, 0.1, 0), ball(0.035, '#111111', x * 1.25, 0.88, 0.37)); return g; }

function paperTex() {
  return canvasTex(700, 900, (g, title, lines, n) => {
    g.fillStyle = '#e9d9b0'; g.fillRect(0, 0, 700, 900); const R = rng(5); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(120,80,30,${R() * 0.09})`; g.beginPath(); g.arc(R() * 700, R() * 900, R() * 70, 0, 7); g.fill(); }
    g.strokeStyle = '#6a4a22'; g.lineWidth = 8; g.strokeRect(24, 24, 652, 852); g.fillStyle = '#4a1712'; g.textAlign = 'center'; g.font = '72px Luckiest'; g.fillText(title, 350, 130);
    g.textAlign = 'left'; g.fillStyle = '#2b1d10'; g.font = '46px Luckiest';
    lines.slice(0, n).forEach((l, i) => l.split('|').forEach((s, j) => g.fillText(s, 64, 225 + i * 160 + j * 58)));
  });
}
function photoTex() {
  return canvasTex(900, 640, (g, cross, glow) => {
    g.fillStyle = '#b89f74'; g.fillRect(0, 0, 900, 640); g.fillStyle = '#8f7a55'; g.fillRect(0, 430, 900, 210); g.fillStyle = '#75623f'; g.fillRect(120, 90, 660, 60); g.fillRect(150, 150, 24, 290); g.fillRect(726, 150, 24, 290);
    for (let i = 0; i < 5; i++) {
      const x = 130 + i * 160, y = 300; if (glow && i === 1) { g.fillStyle = 'rgba(255,236,150,.75)'; g.beginPath(); g.arc(x, y + 30, 118, 0, 7); g.fill(); }
      g.fillStyle = ['#5d5038', '#6d5c40', '#4f4431', '#66563a', '#584a33'][i]; g.fillRect(x - 58, y + 52, 116, 190);
      g.fillStyle = '#d8bf92'; g.beginPath(); g.roundRect(x - 48, y - 48, 96, 100, 24); g.fill(); g.fillStyle = '#33291b'; g.beginPath(); g.roundRect(x - 52, y - 68, 104, 40, 12); g.fill();
      g.strokeStyle = '#33291b'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(x - 20, y + 4, 9, Math.PI, 0); g.moveTo(x + 29, y + 4); g.arc(x + 20, y + 4, 9, 0, Math.PI, true); g.moveTo(x + 18, y + 22); g.arc(x, y + 20, 18, 0.1, Math.PI - 0.1); g.stroke();
      if (cross && i !== 3) { g.strokeStyle = '#a3171a'; g.lineWidth = 13; g.beginPath(); g.moveTo(x - 50, y - 52); g.lineTo(x + 50, y + 54); g.moveTo(x + 50, y - 52); g.lineTo(x - 50, y + 54); g.stroke(); }
    }
    g.fillStyle = '#3a2c18'; g.font = '46px Luckiest'; g.textAlign = 'center'; g.fillText('PERONDA 1987', 450, 602);
  });
}

/* ---------- SET ---------- */
function setKampung() {
  const g = new THREE.Group(), R = rng(42);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mat('#2f6b45')); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; g.add(gr);
  g.add(box(4, 0.06, 76, '#565d70', 7, 0.02, -8, 0.01), box(20, 0.05, 5, '#565d70', -1, 0.015, 5.6, 0.01)); for (let i = 0; i < 18; i++) g.add(box(0.16, 0.02, 1.4, '#aab0bf', 7, 0.06, 26 - i * 3.8, 0.01));
  // pos ronda
  const pos = new THREE.Group(); pos.add(box(5.6, 0.22, 3.2, '#a8743f', 0, 0.72, 0)); for (let i = 0; i < 9; i++) pos.add(box(0.04, 0.02, 3.2, '#7b522b', -2.5 + i * 0.62, 0.835, 0)); for (const x of [-2.6, 2.6]) for (const z of [-1.4, 1.4]) pos.add(cyl(0.12, 0.12, 4, '#7b522b', x, 2, z, 10));
  pos.add(box(5.3, 1.3, 0.12, '#c79a5c', 0, 1.5, -1.45)); for (let i = 0; i < 13; i++) pos.add(box(0.05, 1.3, 0.14, '#a57b45', -2.5 + i * 0.42, 1.5, -1.44));
  for (const s of [-1, 1]) { const r = box(6.8, 0.18, 2.7, '#b4482f', 0, 4.45, s * 1.05); r.rotation.x = s * 0.5; pos.add(r); for (let i = 0; i < 8; i++) { const q = box(0.12, 0.08, 2.7, '#8f3522', -3 + i * 0.86, 4.55, s * 1.08); q.rotation.x = s * 0.5; pos.add(q); } }
  const st = canvasTex(512, 128, (c) => { c.fillStyle = '#1f5c3a'; c.fillRect(0, 0, 512, 128); c.strokeStyle = '#f5e8c0'; c.lineWidth = 8; c.strokeRect(8, 8, 496, 112); c.fillStyle = '#f5e8c0'; c.font = '66px Luckiest'; c.textAlign = 'center'; c.fillText('POS RONDA', 256, 90); }); st.redraw();
  pos.add(plane(2.6, 0.65, st, 0, 3.72, 1.62), box(2.7, 0.72, 0.08, '#174a2d', 0, 3.72, 1.56)); pos.add(ball(0.13, '#ffe3a3', 0, 3.35, 0.3, [1, 1, 1], 3), cyl(0.015, 0.015, 0.7, '#222222', 0, 3.75, 0.3));
  const k = new THREE.Group(); k.position.set(2.6, 3.6, 1.75); k.add(cyl(0.02, 0.02, 0.6, '#d9c79a', 0, -0.2, 0), cyl(0.27, 0.27, 1.5, '#8a5a2c', 0, -1.2, 0), ball(0.27, '#8a5a2c', 0, -0.45, 0), ball(0.27, '#8a5a2c', 0, -1.95, 0), box(0.11, 1.0, 0.1, '#1d120a', 0, -1.2, 0.24)); pos.add(k); P.kentongan = k; g.add(pos);
  P.pintuKosong = null;
  g.add(house({ x: 13.5, z: 5, r: -90, dinding: '#8fa3b8', atap: '#8a3b2e', lampu: 1, teras: 1 }), house({ x: 13.5, z: -20, r: -90, dinding: '#b3a48a', atap: '#4a5a78', daun: '#2f5d6b', teras: 1 }), house({ x: 0, z: -10, r: 90, dinding: '#94a78c', atap: '#7a4a30', daun: '#3b5f45' }), house({ x: 0, z: -21, r: 90, dinding: '#a58f9c', atap: '#54405f', lampu: 1 }), house({ x: -12, z: -4, r: 25, dinding: '#a3b0bf', atap: '#a04a32', lampu: 1 }), house({ x: -11, z: 13, r: 100, dinding: '#b8a88e', atap: '#3f5f7a' }));
  const kos = house({ x: 7, z: -38, dinding: '#5d6068', atap: '#3a3440', pintu: '#33241a', daun: '#3c3a36', tua: 1, w: 8, teras: 1 }); g.add(kos);
  // rumah Bimo + api
  const rb = house({ x: 13.5, z: -8, r: -90, dinding: '#c9b48f', atap: '#a8522f', daun: '#2f6b5a', teras: 1 }); g.add(rb); P.api = new THREE.Group(); P.api.position.set(10.35, 1.3, -5.75); P.api.scale.setScalar(1.55);
  for (let i = 0; i < 11; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.3 + R() * 0.24, 1.1 + R() * 0.9, 7), new THREE.MeshBasicMaterial({ color: ['#ff5a1f', '#ff8f2a', '#ffd24a'][i % 3], toneMapped: false })); f.position.set(-0.05 - R() * 0.35, 0.5, -0.65 + R() * 1.3); f.userData.p = R() * 9; f.userData.s = 0.6 + R() * 0.5; P.api.add(f); } g.add(P.api);
  P.asap = new THREE.Group(); for (let i = 0; i < 12; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), new THREE.MeshStandardMaterial({ color: '#4a4a55', transparent: true, opacity: 0.55, depthWrite: false })); s.userData.p = i / 12; P.asap.add(s); } P.asap.position.set(10.2, 3, -5.75); g.add(P.asap);
  g.add(fence(9.7, 11, 9, Math.PI / 2), fence(9.7, -11.6, 10, Math.PI / 2), fence(4.4, -4.4, 6, Math.PI / 2), fence(4.4, -14, 7, Math.PI / 2), fence(-9, -2.6, 11, 0), fence(9.6, -28.6, 9, Math.PI / 2), fence(4.4, -28.6, 9, Math.PI / 2));
  P.palms = [palm(-5, -5, 1.1), palm(4.2, -27, 1.05), palm(18, -14, 1.2), palm(-7.5, 7, 0.95), palm(11.5, -31, 1.15), palm(-3, -17, 1.2), palm(1, -36, 1.2)]; P.palms.forEach((p) => g.add(p));
  g.add(banana(4.0, -7), banana(10.4, -14.5, 1.1), banana(-4.4, 2.2, 0.9), banana(3.6, -33), bush(4.2, -17), bush(10.2, -25), bush(-3.9, -1.6), bush(4.3, -29, 1.15), bush(10.2, -34, 1.2), bush(9.9, 1.2), bush(-6.4, 0.5));
  g.add(lamp(9.4, 7), lamp(4.7, -13, 1), lamp(9.4, -26));
  for (let i = 0; i < 9; i++) { const c = new THREE.Group(); for (let j = 0; j < 5; j++) c.add(ball(1.6 + R() * 1.5, '#55678f', (j - 2) * 2.1, R() * 0.8, R(), [1, 0.62, 0.8])); c.position.set(-48 + i * 12 + R() * 4, 17 + R() * 9, -58 - R() * 8); c.traverse((m) => { m.castShadow = false; if (m.material) m.material = P.awan ??= new THREE.MeshBasicMaterial({ color: '#40527c', fog: false }); }); c.userData.x = c.position.x; (P.clouds ??= []).push(c); g.add(c); }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(4.2, 28, 20), new THREE.MeshBasicMaterial({ color: '#fbf0c9', fog: false })); moon.position.set(-9, 33, -72); g.add(moon);
  const sp = []; for (let i = 0; i < 260; i++) { const a = R() * 6.28, e = 0.12 + R() * 1.3; sp.push(Math.cos(a) * Math.cos(e) * 110, Math.sin(e) * 110, Math.sin(a) * Math.cos(e) * 110); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#cfdcff', size: 0.5, fog: false })));
  // kabut gang
  const ft = canvasTex(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 4, 64, 64, 62); q.addColorStop(0, 'rgba(176,196,235,.5)'); q.addColorStop(1, 'rgba(176,196,235,0)'); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }); ft.redraw();
  P.kabut = []; for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ft, transparent: true, depthWrite: false, opacity: 0.3 })); s.userData = { x: 1 + R() * 12, p: R() * 9 }; s.position.set(0, 0.7 + R() * 0.7, -14 - R() * 23); s.scale.set(7 + R() * 5, 2.8, 1); P.kabut.push(s); g.add(s); }
  P.ayam = chicken(); g.add(P.ayam); P.termosX = 0; return g;
}
function setRumah() {
  const g = new THREE.Group(); g.position.set(200, 0, 0);
  for (let i = 0; i < 10; i++) g.add(box(0.98, 0.1, 9, i % 2 ? '#5b3f29' : '#664930', -4.5 + i, -0.05, 0, 0.02));
  for (let i = 0; i < 10; i++) g.add(box(0.98, 4.6, 0.12, i % 2 ? '#5f5244' : '#6a5c4c', -4.5 + i, 2.3, -4.4, 0.02));
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) g.add(box(0.12, 4.6, 0.98, i % 2 ? '#584b3f' : '#625447', s * 5, 2.3, -4 + i, 0.02));
  for (let i = 0; i < 10; i++) if (i < 4 || i > 5) (P.depan ??= new THREE.Group()).add(box(0.98, 4.6, 0.12, '#5f5244', -4.5 + i, 2.3, 4.4, 0.02)); P.depan.add(box(2, 1.7, 0.12, '#5f5244', 0, 3.75, 4.4, 0.02)); g.add(P.depan, box(10, 0.1, 9, '#3a3029', 0, 4.65, 0));
  P.pintu = new THREE.Group(); P.pintu.position.set(-1, 0, 4.4); P.pintu.add(box(2, 2.9, 0.12, '#3d2919', 1, 1.45, 0), ball(0.08, '#c9a94a', 1.75, 1.4, -0.12, [1, 1, 1])); g.add(P.pintu);
  // meja & kopi
  g.add(cyl(1.5, 1.5, 0.12, '#7b5330', 0, 1.15, -0.8, 26), cyl(0.14, 0.2, 1.1, '#5d3d22', 0, 0.55, -0.8)); P.uap = [];
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3, x = Math.cos(a) * 0.95, z = -0.8 + Math.sin(a) * 0.95; g.add(cyl(0.15, 0.12, 0.3, '#dfe9ee', x, 1.36, z), cyl(0.13, 0.13, 0.02, '#2a160b', x, 1.515, z), cyl(0.24, 0.2, 0.03, '#eee6d6', x, 1.22, z)); for (let j = 0; j < 3; j++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.075, 1), new THREE.MeshBasicMaterial({ color: '#dfe6f2', transparent: true, opacity: 0.3, depthWrite: false })); s.userData = { x, z, p: j / 3 + i * 0.13 }; P.uap.push(s); g.add(s); } }
  g.add(cyl(0.12, 0.17, 0.2, '#b58a2e', 0, 1.31, -0.8), cyl(0.1, 0.1, 0.3, '#ffd98a', 0, 1.55, -0.8, 12, 2.4));
  for (let i = 0; i < 5; i++) { const a = i * 1.257 + 0.3; g.add(cyl(0.32, 0.32, 0.09, '#8a5a30', Math.cos(a) * 2.25, 0.62, -0.8 + Math.sin(a) * 2.1), cyl(0.06, 0.09, 0.6, '#5d3d22', Math.cos(a) * 2.25, 0.3, -0.8 + Math.sin(a) * 2.1)); }
  P.foto = photoTex(); g.add(box(2.6, 1.95, 0.1, '#3b2413', 0, 2.9, -4.3), plane(2.35, 1.68, P.foto, 0, 2.9, -4.24, { transparent: false }));
  const win = box(1.7, 1.6, 0.06, mats.jendela = new THREE.MeshStandardMaterial({ color: '#28406e', emissive: '#28406e', emissiveIntensity: 0.9 }), 3.2, 2.6, -4.32); P.jendela = mats.jendela; g.add(win, box(0.09, 1.7, 0.12, '#d8d2c4', 3.2, 2.6, -4.28), box(1.8, 0.09, 0.12, '#d8d2c4', 3.2, 2.6, -4.28), box(1.95, 0.14, 0.2, '#d8d2c4', 3.2, 1.75, -4.25));
  g.add(box(1.7, 2.3, 0.7, '#4b3322', -3.7, 1.15, -3.9), box(1.5, 0.06, 0.72, '#6d4c30', -3.7, 1.4, -3.88));
  return g;
}

const CAST = {
  bimo: { id: 1, kulit: '#e8b48a', rambut: '#20160f', poni: 1, baju: '#2f6fd1', garis: '#f2f2ee', lengan: '#2f6fd1', celana: '#2d3448', sandal: '#e9e4da' },
  rt: { id: 2, kulit: '#c98f63', rambut: '#15100c', peci: '#14161c', baju: '#e8e0cc', kancing: '#8d7a54', celana: '#4a3a2c', kumis: '#1b130d' },
  dedi: { id: 3, kulit: '#d8a175', rambut: '#2a1a10', baju: '#c4572c', celana: '#3c4a3a', sarungLeher: '#3f7d62' },
  ucup: { id: 4, kulit: '#e0a77c', rambut: '#1b120c', baju: '#e5b530', celana: '#5a3e6b', termos: 1 },
  mbah: { id: 5, kulit: '#b98660', blangkon: '#3d2a1c', baju: '#5c5348', kancing: '#2d2720', celana: '#4a3b30', sarung: '#3b4a7a', sarung2: '#c9b26a', jenggot: '#e9e6df', kumis: '#e9e6df', brow: '#dedad2', keriput: 1, bungkuk: 1, senter: 1, skala: 0.95 },
  ibu: { id: 6, kulit: '#e6b18a', rambut: '#26170e', panjang: 1, baju: '#b85c86', celana: '#7a3c5c' },
};

export async function init(ep, opt = {}) {
  EP = ep; await document.fonts.load('40px Luckiest'); sceneScale = opt.scale || 1; hemat = !!opt.hemat;
  renderer = new THREE.WebGLRenderer({ antialias: !opt.tanpaAA, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setSize(W * sceneScale, H * sceneScale, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.25;
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(50, W / H, 0.1, 260);
  sets.kampung = setKampung(); sets.rumah = setRumah(); Object.values(sets).forEach((s) => scene.add(s));
  const cast = { ...CAST, ...(EP.cast || {}) }; for (const k in cast) { chars[k] = makeChar(cast[k]); scene.add(chars[k].G); }
  L.hemi = new THREE.HemisphereLight('#7f9be0', '#26362f', 1.15); L.moon = new THREE.DirectionalLight('#a9c0ff', 1.7); L.moon.castShadow = true; L.moon.shadow.mapSize.setScalar(hemat ? 1024 : 2048); L.moon.shadow.bias = -0.0006; L.moon.shadow.normalBias = 0.04; Object.assign(L.moon.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 });
  L.pos = new THREE.PointLight('#ffc26b', 38, 15, 1.7); L.pos.position.set(0, 3.1, 0.7); L.l1 = new THREE.PointLight('#ffc878', 45, 16, 1.7); L.l1.position.set(8.2, 4.5, 7); L.l2 = new THREE.PointLight('#ffc878', 45, 16, 1.7); L.l2.position.set(5.9, 4.5, -13);
  L.api = new THREE.PointLight('#ff7a2a', 0, 26, 1.4); L.api.position.set(9, 2.6, -5.75); L.lilin = new THREE.PointLight('#ffb45e', 32, 15, 1.5); L.lilin.position.set(200, 2.3, -0.8); L.lilin.castShadow = false;
  L.senter = new THREE.SpotLight('#ffedb0', 0, 26, 0.42, 0.55, 1.1); L.rim = new THREE.PointLight('#8fb0ff', 0, 14, 1.4); scene.add(...Object.values(L), L.moon.target, L.senter.target);
  P.kertas = paperTex(); P.kertasM = plane(1.75, 2.25, P.kertas, 0, 0, 0, { transparent: false, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: P.kertas, emissiveIntensity: 0.28 }); scene.add(P.kertasM);
  P.zzz = canvasTex(256, 256, (g) => { g.fillStyle = '#fff'; g.strokeStyle = '#1a2340'; g.lineWidth = 14; g.font = '200px Luckiest'; g.textAlign = 'center'; g.strokeText('Z', 128, 200); g.fillText('Z', 128, 200); }); P.zzz.redraw(); P.z = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.zzz, transparent: true, depthWrite: false })); scene.add(s); return s; });
  const gt = canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 62); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }); gt.redraw();
  P.aura = Array.from({ length: 26 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.userData.p = i / 26; scene.add(s); return s; }); L.aura = new THREE.PointLight('#ffffff', 0, 12, 1.4); scene.add(L.aura);
  P.air = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshStandardMaterial({ color: '#9fd4ff', emissive: '#5fb0ff', emissiveIntensity: 0.6, roughness: 0.1 })); return m; });
  out = document.getElementById('out'); out.width = W; out.height = H; ctx = out.getContext('2d', { alpha: false });
}

export function render(t) {
  const S = EP.shots; let i = S.length - 1; while (i > 0 && S[i].t > t) i--; const s = S[i], end = S[i + 1]?.t ?? EP.dur, dt = t - s.t, k = clamp(dt / (end - s.t)), fx = s.fx || {};
  const inR = s.set === 'rumah', ox = inR ? 200 : 0, off = (p) => [p[0] + ox, p[1], p[2]]; sets.kampung.visible = !inR; sets.rumah.visible = inR;
  scene.background = new THREE.Color(inR ? '#0b0d16' : fx.api ? '#3a2436' : '#1a2648'); scene.fog = new THREE.Fog(scene.background, inR ? 20 : 16, inR ? 40 : fx.kabut ? 52 : 66);
  // karakter
  const talk = EP.caps.find((c) => c.who && t >= c.t && t < c.e)?.who;
  for (const n in chars) { const a = s.act?.[n]; chars[n].G.visible = !!a; if (a) { poseChar(chars[n], { ...a, p: off(a.p), to: a.to && off(a.to) }, t, k, dt, talk === n); } }
  // kamera
  const e = ease(k), c = s.cam; let f, l;
  if (c.muka) { // kamera otomatis di depan wajah tokoh: jarak, sudut (derajat), naik
    const a = s.act[c.muka], sk = chars[c.muka].o.skala || 1, q = off(a.to ? a.p.map((v, j) => lerp(v, a.to[j], k)) : a.p), y = q[1] + (a.pose === 'jongkok' ? 1.85 : 2.35) * sk, j = lerp(c.jarak || 3.4, c.jarak2 ?? (c.jarak || 3.4) * 0.86, e), g = THREE.MathUtils.degToRad((c.tetap ?? a.r ?? 0) + (c.sudut || 0));
    l = new THREE.Vector3(q[0], y - (c.turun ?? 0.3), q[2]); f = new THREE.Vector3(q[0] + Math.sin(g) * j, y + (c.naik || 0) - 0.1, q[2] + Math.cos(g) * j);
  } else { f = V(off(c.p)).lerp(V(off(c.p2 || c.p)), c.lin ? k : e); l = V(off(c.l)).lerp(V(off(c.l2 || c.l)), c.lin ? k : e); }
  const sh = (fx.guncang || 0) * Math.exp(-dt * (fx.terus ? 0 : 4)); f.x += Math.sin(t * 61) * sh + Math.sin(t * 1.1) * 0.03; f.y += Math.cos(t * 53) * sh + Math.sin(t * 0.9) * 0.025;
  cam.position.copy(f); P.depan.visible = P.pintu.visible = f.z < 4.2; cam.fov = lerp(c.fov || 50, c.fov2 || c.fov || 50, e); cam.updateProjectionMatrix(); cam.lookAt(l); if (c.roll) cam.rotateZ(c.roll * e);
  // cahaya
  L.moon.position.set(l.x - 11, 22, l.z + 13); L.moon.target.position.copy(l); L.hemi.intensity = inR ? 0.5 : fx.gelap ? 0.62 : 1.15; L.moon.intensity = inR ? 0.22 : fx.gelap ? 0.95 : 1.7;
  const fl = 0.9 + Math.sin(t * 11) * 0.05 + Math.sin(t * 23.7) * 0.05, ked = fx.kedip && Math.sin(t * 31) * Math.sin(t * 17) > 0.15 ? 0.12 : 1; L.pos.intensity = 38 * ked; L.lilin.intensity = 34 * fl * (fx.lilinMati ? 0.12 : 1);
  L.rim.intensity = c.rim ? (inR ? 7 : 10) : 0; L.rim.color.set(inR ? '#ffd7a0' : '#9db8ff'); if (c.rim) L.rim.position.set(...off(c.rim));
  const m = chars.mbah; L.senter.intensity = 0; m.senter.visible = !!s.act?.mbah && s.act.mbah.senter !== 0;
  if (s.act?.mbah?.senter) { m.G.updateMatrixWorld(true); const p = new THREE.Vector3(0, -0.4, 0).applyMatrix4(m.senter.matrixWorld), q = new THREE.Vector3(0, -6, 0).applyMatrix4(m.senter.matrixWorld); L.senter.position.copy(p); L.senter.target.position.copy(s.act.mbah.arah ? V(off(s.act.mbah.arah)) : q); L.senter.intensity = 160; }
  // prop kampung
  const kt = P.kentongan; kt.rotation.z = fx.kentongan ? Math.sin(t * 21) * 0.11 * (fx.terus ? 1 : Math.exp(-((dt % 1.1) * 2))) : Math.sin(t) * 0.01;
  P.api.visible = !!fx.api; L.api.intensity = fx.api ? 65 * fl : 0; P.api.children.forEach((b) => { const q = Math.sin(t * 9 + b.userData.p) * 0.25 + Math.sin(t * 17 + b.userData.p * 3) * 0.15; b.scale.set(1, b.userData.s * (1 + q), 1); b.rotation.z = q * 0.4; });
  P.asap.visible = !!(fx.api || fx.asap); P.asap.children.forEach((b) => { const q = (t * 0.28 + b.userData.p) % 1; b.position.set(-q * 1.2 + Math.sin(b.userData.p * 40) * 0.4, q * 7, Math.cos(b.userData.p * 31) * 0.5); b.scale.setScalar(0.6 + q * 2.4); b.material.opacity = 0.5 * (1 - q); });
  P.clouds.forEach((q, j) => (q.position.x = q.userData.x + t * 0.25)); P.kabut.forEach((q) => (q.position.x = q.userData.x + Math.sin(t * 0.25 + q.userData.p) * 1.5)); P.palms.forEach((p, j) => (p.crown.rotation.z = Math.sin(t * 1.1 + j) * 0.05));
  P.ayam.visible = !!s.ayam; if (s.ayam) { const a = s.ayam; P.ayam.position.set(lerp(a.p[0], (a.to || a.p)[0], k), Math.abs(Math.sin(t * (a.to ? 13 : 3))) * (a.to ? 0.3 : 0.03) + a.p[1], lerp(a.p[2], (a.to || a.p)[2], k)); P.ayam.rotation.y = THREE.MathUtils.degToRad(a.r || 0); P.ayam.rotation.x = Math.sin(t * 9) * 0.08; }
  if (fx.semak) P.semakShake = Math.sin(t * 40) * 0.08;
  // prop rumah
  P.pintu.rotation.y = lerp(s.pintu?.[0] ?? 0, s.pintu?.[1] ?? s.pintu?.[0] ?? 0, s.pintu?.[2] ? clamp(dt * 7) : e); P.uap.forEach((u) => { const q = (t * 0.35 + u.userData.p) % 1; u.position.set(u.userData.x + Math.sin(t + u.userData.p * 9) * 0.05, 1.6 + q * 0.6, u.userData.z); u.material.opacity = 0.32 * (1 - q); u.scale.setScalar(0.6 + q); });
  const fk = `${!!fx.silang}${!!fx.sorot}`; if (P.fk !== fk) { P.fk = fk; P.foto.redraw(!!fx.silang, !!fx.sorot); } P.jendela.color.set(fx.jendelaApi ? '#ff6a1f' : '#28406e'); P.jendela.emissive.set(fx.jendelaApi ? '#ff6a1f' : '#28406e'); P.jendela.emissiveIntensity = fx.jendelaApi ? 1.6 * fl : 0.9; if (fx.jendelaApi) { L.api.position.set(203, 2.6, -3.2); L.api.intensity = 22 * fl; } else L.api.position.set(9, 2.6, -5.75);
  // kertas (menempel di depan kamera)
  P.kertasM.visible = !!s.kertas; if (s.kertas) { const q = s.kertas, kk = `${q.judul}${q.n}`; if (P.kk !== kk) { P.kk = kk; P.kertas.redraw(q.judul, q.baris, q.n); } cam.updateMatrixWorld(); const b = 1 - Math.exp(-dt * 6); P.kertasM.position.copy(new THREE.Vector3(0, 0.42 - (q.masuk ? (1 - b) * 3 : 0), -3.5).applyMatrix4(cam.matrixWorld)); P.kertasM.quaternion.copy(cam.quaternion); P.kertasM.rotateZ(-0.03 + Math.sin(t * 1.2) * 0.012); }
  // aura kekuatan: fx.aura = ['nama', '#warna']
  const au = fx.aura && chars[fx.aura[0]]?.G.visible ? chars[fx.aura[0]].G.position : null; L.aura.intensity = au ? 34 + Math.sin(t * 19) * 8 : 0; if (au) { L.aura.color.set(fx.aura[1]); L.aura.position.set(au.x, au.y + 1.6, au.z + 1.3); }
  P.aura.forEach((s, j) => { s.visible = !!au; if (!au) return; const q = (t * 0.8 + s.userData.p * 3.7) % 1, g = j * 2.4 + t * 1.5; if (j < 2) { s.position.set(au.x, au.y + 1.5, au.z - 0.7); s.scale.set(3.6 + Math.sin(t * 7 + j) * 0.3, 5, 1); s.material.opacity = 0.45; } else { s.position.set(au.x + Math.cos(g) * 0.95, au.y + q * 3.4, au.z + Math.sin(g) * 0.95); s.scale.setScalar(0.32 * (1 - q) + 0.08); s.material.opacity = 1 - q; } s.material.color.set(fx.aura[1]); });
  // zzz, air mata
  const u = s.act?.ucup; P.z.forEach((z, j) => { z.visible = u?.pose === 'tidur'; if (z.visible) { const q = (t * 0.45 + j / 3) % 1; z.position.set(u.p[0] + ox + 0.45 + q * 0.7, u.p[1] + 2.5 + q * 1.3, u.p[2] + 0.2); z.scale.setScalar(0.22 + q * 0.32); z.material.opacity = 1 - q; } });
  P.air.forEach((d, j) => { const who = fx.nangis; d.removeFromParent(); if (who && chars[who].G.visible) { chars[who].head.add(d); const q = (t * 0.6 + j * 0.45) % 1; d.position.set(j ? 0.17 : -0.17, 0.32 - q * 0.42, 0.41); d.scale.set(1, 1.5, 0.7); } });
  // hemat: gambar 3D 15 kali per detik, caption tetap 30
  if (!hemat || i !== akhir3d[0] || t < akhir3d[1] || t - akhir3d[1] > 0.05) { renderer.render(scene, cam); akhir3d = [i, t]; } ctx.drawImage(renderer.domElement, 0, 0, W, H); overlay(t, s, dt, k, fx); return out;
}

function txt(s, x, y, size, fill = '#fff', stroke = '#0b0b12', lw = 0.2) { ctx.font = `${size}px Luckiest`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size * lw; ctx.strokeStyle = stroke; ctx.strokeText(s, x, y); ctx.fillStyle = fill; ctx.fillText(s, x, y); }
function overlay(t, s, dt, k, fx) {
  const v = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.3, W / 2, H * 0.5, H * 0.72); v.addColorStop(0, 'rgba(0,0,8,0)'); v.addColorStop(1, `rgba(0,0,10,${fx.gelap ? 0.75 : 0.5})`); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  if (fx.kilat) { ctx.fillStyle = `rgba(255,250,225,${Math.max(0, 1 - dt * 3) * fx.kilat})`; ctx.fillRect(0, 0, W, H); }
  if (fx.pudar) { ctx.fillStyle = `rgba(0,0,0,${clamp(k * 1.05)})`; ctx.fillRect(0, 0, W, H); }
  if (s.angka) { const a = s.angka, z = 1 + Math.exp(-dt * 9) * 0.9; ctx.save(); ctx.translate(W / 2, 300); ctx.scale(z, z); txt(a[0], 0, 0, 270, a[1] || '#fff', '#0b0b12', 0.13); ctx.restore(); }
  if (t < 2.6) { const a = clamp(t * 6) * clamp((2.6 - t) * 4); ctx.globalAlpha = a; txt(EP.judul, W / 2, 300, 104, '#ffd84a'); ctx.fillStyle = '#d3222a'; ctx.beginPath(); ctx.roundRect(W / 2 - 150, 374, 300, 92, 26); ctx.fill(); txt(`PART ${EP.part}`, W / 2, 424, 62, '#fff', '#7d0f14', 0.1); ctx.globalAlpha = 1; }
  const c = EP.caps.find((q) => t >= q.t && t < q.e);
  if (c && t < EP.akhir) { const z = 1 + Math.exp(-(t - c.t) * 16) * 0.22, base = Math.min(118, 1500 / Math.max(6, c.w.length)); ctx.save(); ctx.translate(W / 2, 1235); ctx.scale(z, z); txt(c.w.toUpperCase(), 0, 0, base, c.who ? '#ffd84a' : c.hot ? '#ff5148' : '#fff'); ctx.restore(); }
  if (t >= EP.akhir) { const q = t - EP.akhir, a = clamp(q * 4), z = 1 + Math.exp(-q * 8) * 0.5; ctx.fillStyle = `rgba(4,6,18,${a * 0.8})`; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 800); ctx.scale(z, z); EP.kartu.forEach((l, i) => txt(l, 0, i * 135, i === 0 ? 118 : 74, i === 0 ? '#ffd84a' : '#fff')); ctx.restore(); }
}
