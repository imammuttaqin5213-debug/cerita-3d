// Mesin animasi 3D balok: render(t) deterministik, digerakkan data episode.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { waktu, ELEMEN, ZOMBIE, SKIN, skinElemen, skinZombie, skinTema, gerakElemen, lebat } from './skin.js';

const W = 1080, H = 1920;
let renderer, scene, cam, out, ctx, EP, sets = {}, chars = {}, L = {}, P = {}, sceneScale = 1, hemat = false, akhir3d = [-1, -1];
const V = (a) => new THREE.Vector3(...a);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (x) => x * x * (3 - 2 * x);
const lerp = (a, b, k) => a + (b - a) * k;
function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; }

const mats = {};
// bahan episode: biasa | komik (toon + garis tepi) | mainan (plastik mengilap) | tanahliat (stop motion 12 fps)
const tonal = () => { const t = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat); t.needsUpdate = true; return t; };
// tokoh memakai versi bercahaya tepi (rim) supaya lepas dari latar
let rim = false;
const tepiTerang = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += (diffuseColor.rgb * .8 + .12) * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 3.) * .75;\n#include <opaque_fragment>'); };
const mat = (c, e = 0) => (mats[c + '_' + e + rim] ??= Object.assign(EP.bahan === 'komik' ? new THREE.MeshToonMaterial({ color: c, gradientMap: (P.tonal ??= tonal()), emissive: e ? c : 0, emissiveIntensity: e })
  : EP.bahan === 'mainan' ? new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.2, emissive: e ? c : 0, emissiveIntensity: e })
  : new THREE.MeshStandardMaterial({ color: c, roughness: EP.bahan === 'tanahliat' ? 1 : rim ? 0.55 : 0.8, flatShading: EP.bahan === 'tanahliat', emissive: e ? c : 0, emissiveIntensity: e }), rim ? { onBeforeCompile: tepiTerang } : {}));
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
  if (o.topeng) { g.fillStyle = o.topeng; g.beginPath(); g.ellipse(84, 116, 50, 42, 0.12, 0, 7); g.ellipse(172, 116, 50, 42, -0.12, 0, 7); g.fill(); }
  const eye = (x, rx, ry) => {
    const iris = o.mata || '#7a4526'; g.fillStyle = dark; g.beginPath(); g.ellipse(x, y - 1, rx + 8, ry + 8, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y + 2, rx + 5, ry + 4, 0, 0, 7); g.fill();
    if (o.zombie) { g.fillStyle = '#fff3a8'; g.beginPath(); g.ellipse(x, y + 1, rx + 4, ry + 3, 0, 0, 7); g.fill(); g.fillStyle = dark; g.beginPath(); g.arc(x + (x < 128 ? 5 : -3), y + (x < 128 ? -3 : 4), 9, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + (x < 128 ? 2 : -6), y + (x < 128 ? -6 : 1), 3, 0, 7); g.fill(); return; }
    const q = g.createLinearGradient(0, y - ry, 0, y + ry); q.addColorStop(0, dark); q.addColorStop(0.45, iris); q.addColorStop(1, o.mata ? '#ffffff' : '#d08a50'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y + 2, rx * 0.98, ry * 0.98, 0, 0, 7); g.fill();
    g.fillStyle = dark; g.beginPath(); g.ellipse(x, y + 1, rx * 0.46, ry * 0.5, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x - rx * 0.32, y - ry * 0.36, rx * 0.32, 0, 7); g.arc(x + rx * 0.36, y + ry * 0.4, rx * 0.15, 0, 7); g.fill();
  };
  if (!o.keriput && o.skin !== 'robot') for (const x of [52, 204]) { const q = g.createRadialGradient(x, 158, 2, x, 158, 26); q.addColorStop(0, o.zombie ? 'rgba(190,230,90,.6)' : 'rgba(255,95,95,.42)'); q.addColorStop(1, 'rgba(255,95,95,0)'); g.fillStyle = q; g.fillRect(x - 26, 132, 52, 52); }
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
  if (o.zombie) { g.fillStyle = '#fff'; g.fillRect(119, 186, 14, 15); g.strokeStyle = '#4c7030'; g.lineWidth = 5; g.beginPath(); g.moveTo(196, 150); g.lineTo(226, 172); for (let i = 0; i < 3; i++) { g.moveTo(206 + i * 9, 148 + i * 7); g.lineTo(198 + i * 9, 160 + i * 7); } g.stroke(); }
  if (o.kumis) { g.fillStyle = o.kumis; g.beginPath(); g.ellipse(108, 166, 24, 9, -0.2, 0, 7); g.ellipse(148, 166, 24, 9, 0.2, 0, 7); g.fill(); }
  if (o.kacamata) { g.strokeStyle = o.kacamata; g.lineWidth = 7; g.beginPath(); X.forEach((x) => { g.moveTo(x + 30, y); g.arc(x, y, 30, 0, 7); }); g.moveTo(X[0] + 30, y - 4); g.lineTo(X[1] - 30, y - 4); g.stroke(); }
  if (o.keriput) { g.strokeStyle = 'rgba(90,50,30,.45)'; g.lineWidth = 4; g.beginPath(); X.forEach((x, i) => { const s = i ? 1 : -1; g.moveTo(x + s * 30, 128); g.lineTo(x + s * 44, 122); g.moveTo(x + s * 30, 138); g.lineTo(x + s * 44, 140); }); g.moveTo(92, 46); g.lineTo(164, 46); g.stroke(); }
}

/* ---------- KARAKTER ---------- */
// kepala silinder bertepi bulat, wajah melengkung mengikutinya
const kepala = () => (P.kepala ??= new THREE.LatheGeometry([[0, 0], [0.3, 0], [0.36, 0.02], [0.41, 0.07], [0.425, 0.14], [0.425, 0.66], [0.41, 0.73], [0.36, 0.78], [0.3, 0.8], [0, 0.8]].map((p) => new THREE.Vector2(...p)), 40).translate(0, 0.02, 0));
const lengkung = () => (P.lengkung ??= new THREE.CylinderGeometry(0.43, 0.43, 0.74, 28, 1, true, -0.98, 1.96));
function makeChar(o) {
  const el = ELEMEN[o.elemen], sk = SKIN[o.skin]; if ((o.elemen && !el) || (o.skin && !sk) || (typeof o.zombie === 'string' && !ZOMBIE[o.zombie])) throw Error(`skin tidak dikenal: ${o.elemen || o.skin || o.zombie}`);
  if (el) o = { baju: el.pola[0], celana: el.pola[0], rambut: el.rambut, mata: el.mata, ...o, lebat: 1 }; if (sk) o = { ...sk, ...o };
  if (o.zombie) o = { ...o, kulit: '#8cc45c', brow: '#3c5a28' }; rim = true;
  const G = new THREE.Group(), hips = new THREE.Group(), torso = new THREE.Group(), head = new THREE.Group();
  G.add(hips); hips.position.y = 0.95; hips.add(torso); torso.add(head); head.position.y = 1.02;
  torso.add(box(1.02, 1.04, 0.54, o.baju, 0, 0.5, 0, 0.045));
  if (o.garis) for (let i = 0; i < 3; i++) torso.add(box(1.035, 0.1, 0.555, o.garis, 0, 0.22 + i * 0.28, 0, 0.03));
  if (o.kancing) { torso.add(box(0.05, 0.95, 0.02, o.kancing, 0, 0.5, 0.275, 0.01)); }
  const kp = new THREE.Mesh(kepala(), mat(o.kulit)); kp.castShadow = kp.receiveShadow = true; head.add(kp); head.scale.setScalar(0.9);
  const ft = canvasTex(512, 512, (g, ...a) => { g.save(); g.scale(2, 2); drawFace(g, ...a); g.restore(); }), face = new THREE.Mesh(lengkung(), texMat(ft, { depthWrite: false })); face.position.y = 0.42; head.add(face);
  if (o.rambut && !o.lebat) {
    head.add(box(0.88, 0.3, 0.82, o.rambut, 0, 0.76, -0.02, 0.13), box(0.88, 0.62, 0.24, o.rambut, 0, 0.55, -0.31, 0.1));
    if (o.poni) for (let i = 0; i < 4; i++) { const b = box(0.24, 0.24, 0.12, o.rambut, -0.3 + i * 0.2, 0.75 - (i % 2) * 0.05, 0.36, 0.05); b.rotation.z = 0.25; head.add(b); }
  }
  if (o.kuncir) { head.add(ball(0.2, o.rambut, 0, 0.62, -0.5), box(0.1, 0.12, 0.12, o.kuncir, 0, 0.62, -0.36, 0.03)); const t2 = box(0.26, 0.62, 0.24, o.rambut, 0, 0.3, -0.56, 0.1); t2.rotation.x = -0.25; head.add(t2); }
  if (o.panjang) { head.add(box(0.96, 0.95, 0.3, o.rambut, 0, 0.28, -0.32, 0.12)); }
  if (o.peci) head.add(box(0.86, 0.3, 0.8, o.peci, 0, 0.86, 0, 0.08));
  if (o.blangkon) { head.add(box(0.87, 0.26, 0.82, o.blangkon, 0, 0.8, 0, 0.11), ball(0.13, o.blangkon, 0, 0.72, -0.44)); }
  if (o.jenggot) head.add(box(0.34, 0.26, 0.12, o.jenggot, 0, 0.02, 0.36, 0.06));
  if (o.sarungLeher) { const s = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 8, 18), mat(o.sarungLeher)); s.rotation.x = 1.5; s.position.y = 1.0; torso.add(s); torso.add(box(0.3, 0.75, 0.12, o.sarungLeher, 0.25, 0.62, 0.3, 0.05)); }
  const limb = (x, y, w, c1, c2, len) => { const g = new THREE.Group(); g.position.set(x, y, 0); g.add(box(w, len * 0.62, w + 0.04, c1, 0, -len * 0.29, 0, 0.04), box(w - 0.004, len * 0.48, w + 0.036, c2, 0, -len * 0.78, 0, 0.04)); return g; };
  const aL = limb(0.75, 0.96, 0.46, o.lengan || o.baju, o.kulit, 1.0), aR = limb(-0.75, 0.96, 0.46, o.lengan || o.baju, o.kulit, 1.0);
  torso.add(aL, aR);
  const lL = limb(0.256, 0, 0.5, o.celana, o.sandal || o.celana, 0.95), lR = limb(-0.256, 0, 0.5, o.celana, o.sandal || o.celana, 0.95); hips.add(lL, lR);
  let sar = null;
  if (o.sarung) { sar = new THREE.Group(); sar.add(box(1.06, 0.8, 0.62, o.sarung, 0, -0.32, 0, 0.12)); for (let i = 0; i < 3; i++) sar.add(box(1.075, 0.05, 0.635, o.sarung2, 0, -0.1 - i * 0.22, 0, 0.02)); hips.add(sar); }
  if (o.gesper) hips.add(box(1.04, 0.14, 0.58, '#3a2a1e', 0, 0.02, 0, 0.03), box(0.3, 0.2, 0.06, o.gesper, 0, 0.02, 0.3, 0.03));
  const c = { G, hips, torso, head, aL, aR, lL, lR, sar, ft, o, key: '', hidup: [] }, H = { box, cyl, ball, mat, scene }; [c.pL, c.pR, c.kL, c.kR] = [aL, aR, lL, lR].map((a, i) => { const g = new THREE.Group(), k = i < 2 ? 1.27 : 1.13; g.scale.set(k, 1, k); a.add(g); return g; }); // tempat aksesori lengan dan kaki
  if (o.senter) {
    const s = new THREE.Group(); s.add(cyl(0.07, 0.07, 0.42, '#7d8590', 0, 0, 0), cyl(0.13, 0.08, 0.14, '#aab2bd', 0, -0.27, 0), cyl(0.11, 0.11, 0.02, '#fff2b8', 0, -0.35, 0, 14, 3)); s.position.set(0, -1.0, 0.12); aR.add(s); c.senter = s;
  }
  if (o.termos) { const s = new THREE.Group(); s.add(cyl(0.2, 0.2, 0.62, '#c8322f'), cyl(0.15, 0.2, 0.16, '#e9e4d8', 0, 0.38, 0)); s.position.set(0, 0.42, 0.5); torso.add(s); }
  if (el) skinElemen(c, H); else if (o.lebat && o.rambut) lebat(c, H); if (o.zombie) skinZombie(c, H); if (sk) skinTema(c, H); rim = false;
  if (EP.bahan === 'komik') { const ms = []; G.traverse((m) => m.isMesh && m.castShadow && !m.material.transparent && ms.push(m)); ms.forEach((m) => { m.geometry.computeBoundingBox(); const q = m.geometry.boundingBox.getSize(new THREE.Vector3()), l = new THREE.Mesh(m.geometry, (P.tepi ??= new THREE.MeshBasicMaterial({ color: '#0b0b12', side: THREE.BackSide }))); l.scale.set(1 + 0.05 / q.x, 1 + 0.05 / q.y, 1 + 0.05 / q.z); m.add(l); }); }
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
  if (pose === 'zombie') { const q = Math.sin(t * 3 + id); c.aL.rotation.set(-1.45 + q * 0.12, 0, 0.05); c.aR.rotation.set(-1.25 - q * 0.12, 0, -0.05); c.torso.rotation.z = q * 0.13; c.head.rotation.z = -0.22 + q * 0.1; if (a.to) { c.lL.rotation.x = q * 0.4; c.lR.rotation.x = -q * 0.4; } }
  if (pose === 'kertas') { c.aL.rotation.set(-1.15, -0.3, 0); c.aR.rotation.set(-1.15, 0.3, 0); c.head.rotation.x = 0.28; }
  if (pose === 'senter') { c.aR.rotation.set(-1.25, 0, 0); }
  if (pose === 'pegang') { c.aL.rotation.set(-1.1, 0, 0.1); c.aR.rotation.set(-1.1, 0, -0.1); }
  if (pose === 'tertawa') { const q = Math.sin(t * 16); c.torso.rotation.x = -0.1 + q * 0.04; c.head.rotation.x = -0.2 + q * 0.05; c.aL.rotation.x = -0.7; c.aR.rotation.x = -0.7; }
  if (pose === 'sorak') { c.aL.rotation.set(-2.8 + Math.sin(t * 9 + id) * 0.25, 0, 0.2); c.aR.rotation.set(-2.8 - Math.sin(t * 9 + id) * 0.25, 0, -0.2); c.hips.position.y += Math.abs(Math.sin(t * 7 + id)) * 0.18; }
  if (pose === 'kaget') { const j = Math.max(0, 1 - dt * 3); c.hips.position.y += j * j * 0.5; c.aL.rotation.set(-2.2, 0, 0.5); c.aR.rotation.set(-2.2, 0, -0.5); c.torso.rotation.x = -0.14; }
  if (pose === 'jongkok') { c.hips.position.y = 0.45; c.lL.rotation.x = c.lR.rotation.x = -1.4; c.aL.rotation.set(-1.9, -0.4, 0); c.aR.rotation.set(-1.9, 0.4, 0); c.head.rotation.x = 0.3; }
  if (pose === 'terbang') { c.aR.rotation.set(-2.9, 0, 0); c.aL.rotation.set(0.35, 0, 0.35); c.lL.rotation.x = 0.35 + S * 0.05; c.lR.rotation.x = 0.15 - S * 0.05; c.torso.rotation.x = 0.35; c.head.rotation.x = -0.3; c.hips.position.y += Math.sin(t * 2.4) * 0.12; }
  if (pose === 'tinju') { const q = Math.max(0, Math.sin(t * 9)); c.aR.rotation.set(-1.55, 0, 0.1); c.aR.position.z = q * 0.45; c.aL.rotation.set(-1.1, -0.5, 0); c.torso.rotation.y = q * 0.35; } else c.aR.position.z = 0;
  if (pose === 'angkat') { const q = Math.sin(t * 26) * 0.03; c.aL.rotation.set(-3.0 + q, 0, 0.12); c.aR.rotation.set(-3.0 - q, 0, -0.12); c.hips.position.y -= 0.12; c.lL.rotation.set(-0.35, 0, 0.12); c.lR.rotation.set(-0.35, 0, -0.12); }
  if (pose === 'jatuh') { const q = ease(clamp(dt * 2.6)); c.G.rotation.x = -1.5 * q; c.hips.position.y = lerp(0.95, 0.3, q); c.aL.rotation.set(-2.4, 0, 0.6); c.aR.rotation.set(-2.4, 0, -0.6); }
  if (pose === 'telepon') { c.aR.rotation.set(-2.2, 0, -1.05); c.head.rotation.z = -0.12; }
  if (pose === 'lambai') { c.aR.rotation.set(-2.7, 0, -0.35 - Math.sin(t * 10 + id) * 0.35); c.head.rotation.z = Math.sin(t * 5) * 0.05; }
  if (pose === 'tabur') { const q = Math.sin(t * 4.5 + id); c.aR.rotation.set(-1.0 - Math.abs(q) * 0.9, 0, -0.15 + q * 0.3); c.aL.rotation.set(-0.5, 0, 0.15); c.torso.rotation.y = q * 0.15; c.torso.rotation.x = 0.12; }
  if (pose === 'garuk') { c.aR.rotation.set(-2.75, 0, -0.75 + Math.sin(t * 14) * 0.08); c.head.rotation.z = 0.12; }
  if (pose === 'baring') { c.G.rotation.x = -1.5; c.hips.position.y = 0.3; c.aL.rotation.set(-0.15, 0, 0.45); c.aR.rotation.set(-0.15, 0, -0.45); c.head.rotation.y = 0.35; }
  if (pose === 'hentak') { const q = Math.max(0, Math.sin(t * 4.2 + id)); c.lR.rotation.x = -1.3 * q; c.hips.position.y += q * 0.08; c.aL.rotation.set(-0.45, 0, 0.45); c.aR.rotation.set(-0.45, 0, -0.45); c.torso.rotation.x = -0.08; }
  if (pose === 'joget') { const q = Math.sin(t * 8 + id); c.torso.rotation.z = q * 0.16; c.head.rotation.z = -q * 0.14; c.aL.rotation.set(-1.4 + q, 0, 0.5); c.aR.rotation.set(-1.4 - q, 0, -0.5); c.hips.position.y += Math.abs(q) * 0.12; c.lL.rotation.x = q * 0.35; c.lR.rotation.x = -q * 0.35; } else c.head.rotation.z = pose === 'tidur' ? c.head.rotation.z : 0;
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

// barang kecil di tangan (act.bawa) atau di kepala (act.kepala)
function barang(n) {
  const g = new THREE.Group();
  if (n === 'batu') { const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), mat('#5a2d8c', 1.6)); b.scale.set(1.2, 0.85, 1); g.add(b, ball(0.06, '#e8c8ff', 0.05, 0.08, 0.1, [1, 1, 1], 3)); }
  if (n === 'kaleng') g.add(cyl(0.12, 0.12, 0.38, '#d9342b'), cyl(0.121, 0.121, 0.1, '#c9ced6', 0, 0.1, 0));
  if (n === 'kompas') { const k = cyl(0.2, 0.2, 0.07, '#b58a2e'); k.rotation.x = 1.4; g.add(k); const j = box(0.03, 0.28, 0.02, '#d9342b', 0, 0, 0.05, 0.01); j.rotation.x = 1.4; g.add(j); }
  if (n === 'teh') g.add(cyl(0.13, 0.1, 0.36, '#c9752e'), cyl(0.012, 0.012, 0.5, '#ffffff', 0.04, 0.3, 0));
  if (n === 'obeng') { g.add(cyl(0.05, 0.06, 0.24, '#e0b030'), cyl(0.018, 0.018, 0.34, '#c9ced6', 0, -0.28, 0)); }
  if (n === 'stop') { const s = cyl(0.34, 0.34, 0.05, '#d9262e', 0, -0.55, 0, 8), w = cyl(0.27, 0.27, 0.06, '#ffffff', 0, -0.55, 0, 8), b = box(0.36, 0.1, 0.075, '#d9262e', 0, -0.55, 0, 0.01); s.rotation.x = w.rotation.x = 1.57; g.add(cyl(0.035, 0.035, 0.9, '#e8e8e8'), s, w, b); g.rotation.z = Math.PI; g.position.y = 0.3; }
  if (n === 'panci') { g.add(cyl(0.26, 0.24, 0.3, '#aab2bd', 0, 0.05, 0.3, 18), cyl(0.27, 0.27, 0.03, '#7d8590', 0, 0.21, 0.3, 18), box(0.5, 0.05, 0.06, '#39414f', 0, 0.12, 0.3, 0.02)); }
  if (n === 'piring') { g.add(cyl(0.34, 0.26, 0.05, '#f4f4ef', 0, 0.05, 0.25, 20), ball(0.22, '#e8a23a', 0, 0.12, 0.25, [1, 0.45, 1]), ball(0.07, '#d9262e', 0.1, 0.2, 0.3), ball(0.08, '#ffe9a0', -0.08, 0.2, 0.2, [1, 0.5, 1])); }
  if (n === 'jaring') { g.add(cyl(0.03, 0.03, 1.6, '#8a5a30', 0, -0.5, 0.2)); const r = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 6, 20), mat('#c9ced6')); r.position.set(0, -1.6, 0.2); r.rotation.x = 1.57; const j = new THREE.Mesh(new THREE.ConeGeometry(0.44, 0.7, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#e8e2d4', wireframe: true })); j.position.set(0, -1.95, 0.2); j.rotation.x = Math.PI; g.add(r, j); }
  if (n === 'gelas') { g.add(cyl(0.3, 0.22, 0.42, '#d98a3e')); const t = cyl(0.31, 0.31, 0.03, '#f5e8c0', 0, -0.2, 0); g.add(t); }
  return g;
}
// benda besi yang beterbangan (fx.tarik)
function besi(i) {
  const g = new THREE.Group(), k = i % 5, c = '#c9ced6';
  if (k === 0) { for (const s of [-1, 1]) { const b = box(0.05, 0.42, 0.03, c, s * 0.04, 0.16, 0, 0.01); b.rotation.z = s * 0.2; g.add(b, new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 6, 12), mat('#d9342b'))); g.children[g.children.length - 1].position.set(s * 0.08, -0.1, 0); } }
  if (k === 1) g.add(cyl(0.018, 0.012, 0.34, '#9aa1ab'), cyl(0.045, 0.045, 0.02, '#9aa1ab', 0, 0.17, 0));
  if (k === 2) g.add(box(0.07, 0.7, 0.012, '#dfe3ea', 0, 0, 0, 0.005));
  if (k === 3) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 14), mat('#b7d0ff')); t.scale.set(0.8, 1.6, 1); g.add(t); }
  if (k === 4) g.add(cyl(0.05, 0.06, 0.2, '#3f8fd0'), cyl(0.016, 0.016, 0.3, c, 0, -0.25, 0));
  return g;
}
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
    g.fillStyle = '#3a2c18'; g.font = '46px Luckiest'; g.textAlign = 'center'; g.fillText(EP.foto || 'PERONDA 1987', 450, 602);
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
  for (let i = 0; i < 9; i++) { const c = new THREE.Group(); (P.langit ??= new THREE.Group()); for (let j = 0; j < 5; j++) c.add(ball(1.6 + R() * 1.5, '#55678f', (j - 2) * 2.1, R() * 0.8, R(), [1, 0.62, 0.8])); c.position.set(-48 + i * 12 + R() * 4, 17 + R() * 9, -58 - R() * 8); c.traverse((m) => { m.castShadow = false; if (m.material) m.material = P.awan ??= new THREE.MeshBasicMaterial({ color: '#40527c', fog: false }); }); c.userData.x = c.position.x; (P.clouds ??= []).push(c); P.langit.add(c); }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(4.2, 28, 20), new THREE.MeshBasicMaterial({ color: '#fbf0c9', fog: false })); moon.position.set(-9, 33, -72); P.bulan = moon; P.langit.add(moon);
  const sp = []; for (let i = 0; i < 260; i++) { const a = R() * 6.28, e = 0.12 + R() * 1.3; sp.push(Math.cos(a) * Math.cos(e) * 110, Math.sin(e) * 110, Math.sin(a) * Math.cos(e) * 110); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); P.langit.add(P.bintang = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#cfdcff', size: 0.5, fog: false })));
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

function setKelas() { // z -5 = papan tulis, murid duduk menghadap -z
  const g = new THREE.Group(); for (let x = 0; x < 12; x++) for (let z = 0; z < 12; z++) g.add(box(0.98, 0.1, 0.98, (x + z) % 2 ? '#d9cdb4' : '#c4b595', -5.5 + x, -0.05, -5.5 + z, 0.02));
  g.add(box(12, 4.8, 0.15, '#cfe0d2', 0, 2.4, -6), box(12, 1.2, 0.18, '#6fa38c', 0, 0.6, -5.98), box(0.15, 4.8, 12, '#cfe0d2', 6, 2.4, 0), box(0.18, 1.2, 12, '#6fa38c', 5.98, 0.6, 0), box(0.18, 1.2, 12, '#6fa38c', -5.98, 0.6, 0));
  for (let i = 0; i < 3; i++) g.add(box(0.2, 0.5, 4, '#cfe0d2', -6, 4.5, -4 + i * 4), box(0.2, 3.2, 0.7, '#cfe0d2', -6, 2.8, -5.6 + i * 4), box(0.12, 0.1, 3.4, '#ffffff', -6, 2.6, -3.6 + i * 4)); g.add(box(0.2, 3.2, 0.7, '#cfe0d2', -6, 2.8, 5.6));
  P.belakang = box(12, 4.8, 0.15, '#cfe0d2', 0, 2.4, 6); g.add(P.belakang);
  const pt = canvasTex(1024, 512, (c) => { c.fillStyle = '#1f4a3a'; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#f3f3e8'; c.textAlign = 'center'; c.font = '92px Luckiest'; (EP.papan || 'SELAMAT PAGI').split('|').forEach((l, i, a) => c.fillText(l, 512, 285 + (i - (a.length - 1) / 2) * 120)); }); pt.redraw(); g.add(box(6.4, 3.2, 0.12, '#8a5a30', 0, 2.7, -5.9), plane(6, 2.85, pt, 0, 2.7, -5.82, { transparent: false }));
  const meja = (x, z, s = 1) => { g.add(box(1.7 * s, 0.1, 0.9, '#c48a4a', x, 1.05, z)); for (const a of [-0.7, 0.7]) for (const b of [-0.35, 0.35]) g.add(box(0.09, 1, 0.09, '#5a6472', x + a * s, 0.5, z + b, 0.02)); };
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = -3.6 + i * 3.6, z = 0.6 + j * 2.7; meja(x, z); g.add(box(0.9, 0.1, 0.7, '#3f7fb5', x, 0.72, z + 1.15), box(0.9, 0.8, 0.1, '#3f7fb5', x, 1.2, z + 1.5)); } meja(3.9, -3.9, 1.3); g.add(ball(0.32, '#3f8fd0', 4.4, 1.5, -3.9), box(0.6, 0.16, 0.45, '#c8322f', 3.4, 1.18, -3.9)); return g;
}
function setHutan() { // jalan setapak sepanjang z, api unggun di (2, 0, -2)
  const g = new THREE.Group(), R = rng(77), gr = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), mat('#355f3a')); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; g.add(gr, box(2.6, 0.05, 70, '#7a6243', 0, 0.01, -14, 0.01));
  for (let i = 0; i < 62; i++) { const s = i % 2 ? 1 : -1, x = s * (3.4 + R() * 15), z = 9 - R() * 48, h = 3 + R() * 3, q = 0.8 + R() * 0.7, a = new THREE.Group(); a.add(cyl(0.22, 0.34, h, i % 3 ? '#5f4630' : '#6d5138', 0, h / 2, 0, 8)); if (i % 3) for (let j = 0; j < 3; j++) { const c = new THREE.Mesh(new THREE.ConeGeometry(2 - j * 0.5, 2.1, 8), mat(['#2c6e42', '#35804e', '#3f9058'][j])); c.position.y = h + j * 1.15; c.castShadow = true; a.add(c); } else a.add(ball(1.7, '#3b8a4a', 0, h + 0.6, 0), ball(1.2, '#2f7440', 1, h, 0.3), ball(1.1, '#47994f', -0.9, h + 0.2, 0.2)); a.position.set(x, 0, z); a.scale.setScalar(q); g.add(a); }
  for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1, x = s * (1.9 + R() * 5), z = 6 - R() * 34; if (i % 3 === 0) g.add(ball(0.4 + R() * 0.5, '#7d838c', x, 0.2, z, [1.2, 0.8, 1])); else if (i % 3 === 1) g.add(bush(x, z, 0.7 + R() * 0.5)); else g.add(cyl(0.07, 0.1, 0.5, '#efe6d2', x, 0.25, z, 8), ball(0.3, i % 2 ? '#5fe0ff' : '#ff6fa8', x, 0.55, z, [1, 0.6, 1], 1.4)); }
  for (let i = 0; i < 5; i++) { const l = cyl(0.12, 0.12, 1.3, '#6d4a2c', 2, 0.18, -2, 8); l.rotation.set(1.57, 0, i * 1.26); g.add(l); } for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1, 7), new THREE.MeshBasicMaterial({ color: ['#ff5a1f', '#ff8f2a', '#ffd24a'][i % 3], toneMapped: false })); f.position.set(2 + (R() - 0.5) * 0.5, 0.6, -2 + (R() - 0.5) * 0.5); g.add(f); } return g;
}
function setKota() { // jalan raya sepanjang z, gedung di kiri kanan
  const g = new THREE.Group(), R = rng(31), gr = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), mat('#4a505e')); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; g.add(gr, box(7, 0.06, 90, '#30343f', 0, 0.02, -20, 0.01)); for (let i = 0; i < 20; i++) g.add(box(0.2, 0.02, 1.8, '#f2e6b0', 0, 0.07, 18 - i * 4, 0.01)); for (const s of [-1, 1]) g.add(box(2.4, 0.22, 90, '#8d93a1', s * 4.7, 0.1, -20, 0.03));
  const kaca = [0, 1, 2].map((v) => { const t = canvasTex(256, 512, (c) => { c.fillStyle = ['#3a4768', '#5a4468', '#36586a'][v]; c.fillRect(0, 0, 256, 512); for (let y = 0; y < 12; y++) for (let x = 0; x < 5; x++) { c.fillStyle = R() > 0.45 ? ['#ffd98a', '#9fe0ff', '#ffc2e0'][v] : '#1c2338'; c.fillRect(18 + x * 47, 18 + y * 41, 32, 26); } }); t.redraw(); return new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.55, roughness: 0.7 }); });
  const nm = ['KOPI', 'GAME', 'MIE', 'TOKO', '24 JAM', 'BUKU'], wr = ['#ff4fa3', '#3fe0ff', '#ffd23f', '#7dff6a', '#ff7a3f', '#b78bff']; for (let i = 0; i < 16; i++) { const s = i % 2 ? 1 : -1, z = 8 - Math.floor(i / 2) * 6.6, h = 8 + R() * 13; g.add(box(6, h, 6, kaca[i % 3], s * 9.2, h / 2, z, 0.04), box(6.1, 0.5, 6.1, '#2a2f3d', s * 9.2, 0.25, z)); const t = canvasTex(256, 96, (c) => { c.fillStyle = '#10121c'; c.fillRect(0, 0, 256, 96); c.strokeStyle = wr[i % 6]; c.lineWidth = 7; c.strokeRect(6, 6, 244, 84); c.fillStyle = wr[i % 6]; c.font = '58px Luckiest'; c.textAlign = 'center'; c.fillText(nm[i % 6], 128, 70); }); t.redraw(); const p = plane(2.8, 1.05, t, s * 6.1, 3.2 + (i % 3) * 0.7, z, { transparent: false, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 1.5 }); p.rotation.y = -s * 1.57; g.add(p); }
  P.mobil = []; for (const [x, z, w] of [[-2.3, -9, '#e0483a'], [2.3, -17, '#3f8fd0'], [-2.3, -26, '#f0c23a'], [2.3, -3, '#7dbb4a']]) { const g0 = g; { const g = new THREE.Group(); g0.add(g); P.mobil.push(g); g.userData.x = 0; g.add(box(1.8, 0.7, 3.6, w, x, 0.75, z, 0.2), box(1.55, 0.6, 1.9, '#1d2636', x, 1.35, z - 0.1, 0.18)); for (const a of [-0.8, 0.8]) for (const b of [-1.1, 1.1]) { const r = cyl(0.36, 0.36, 0.25, '#14161c', x + a, 0.38, z + b); r.rotation.z = 1.57; g.add(r); } for (const a of [-0.55, 0.55]) g.add(box(0.3, 0.2, 0.06, '#fff2b8', x + a, 0.8, z + 1.8, 0.02, 2.5)); } }
  for (const z of [5, -8, -21]) g.add(lamp(-3.9, z, 1), lamp(3.9, z));
  if (EP.zebra) { // zebra cross di z 0.5..3.5, gerbang sekolah di kiri (x -6), lampu lalu lintas di kanan (s.lampu = merah|kuning|hijau|mati)
    for (let i = 0; i < 7; i++) g.add(box(0.55, 0.03, 3, '#f4f4ef', -3 + i, 0.07, 2, 0.01));
    const tl = new THREE.Group(); tl.position.set(3.75, 0, 4.4); tl.add(cyl(0.1, 0.12, 4.2, '#2a2f3d', 0, 2.1, 0, 10), box(0.6, 1.6, 0.5, '#1c1f28', 0, 4.4, 0, 0.08));
    P.lampuL = ['#ff3b30', '#ffcc00', '#36e05a'].map((w, j) => { const m = new THREE.MeshStandardMaterial({ color: '#2a2a30', emissive: w, emissiveIntensity: 0 }); for (const z of [0.26, -0.26]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 16), m); q.rotation.x = 1.57; q.position.set(0, 4.9 - j * 0.5, z); tl.add(q); } return [m, w]; }); g.add(tl);
    const gp = new THREE.Group(); gp.position.set(-6.1, 0, 2); for (const z of [-2.2, 2.2]) gp.add(box(0.7, 4.2, 0.7, '#c8322f', 0, 2.1, z, 0.06), box(0.85, 0.3, 0.85, '#f4f4ef', 0, 4.35, z, 0.05)); gp.add(box(0.4, 1.1, 5.2, '#1f4f8a', 0.1, 4.0, 0, 0.06));
    const nt = canvasTex(1024, 220, (c) => { c.fillStyle = '#1f4f8a'; c.fillRect(0, 0, 1024, 220); c.strokeStyle = '#ffd84a'; c.lineWidth = 12; c.strokeRect(12, 12, 1000, 196); c.fillStyle = '#fff'; c.font = '130px Luckiest'; c.textAlign = 'center'; c.fillText('SD PELITA', 512, 158); }); nt.redraw(); const pn = plane(4.8, 1.0, nt, 0.32, 4.0, 0, { transparent: false }); pn.rotation.y = Math.PI / 2; gp.add(pn);
    for (let i = 0; i < 9; i++) gp.add(box(0.06, 1.6, 0.06, '#d7dce3', 0.3, 0.8, -1.7 + i * 0.42, 0.02)); g.add(gp);
    P.melaju = new THREE.Group(); P.melaju.add(box(1.9, 0.8, 3.8, '#2b6fd6', 0, 0.8, 0, 0.22), box(1.65, 0.62, 2, '#1d2636', 0, 1.45, -0.15, 0.18)); for (const a of [-0.85, 0.85]) for (const b of [-1.2, 1.2]) { const r = cyl(0.38, 0.38, 0.26, '#14161c', a, 0.4, b); r.rotation.z = 1.57; P.melaju.add(r); } for (const a of [-0.6, 0.6]) P.melaju.add(box(0.32, 0.2, 0.06, '#fff2b8', a, 0.85, -1.92, 0.02, 2.5)); P.melaju.visible = false; g.add(P.melaju); P.mobil[3].visible = false;
  }
  return g;
}
function setSekolah() { // lapangan sekolah: tiang bendera di (0, 0, -5), gedung di z -14, anak-anak baris di z 2..4
  const g = new THREE.Group(), R = rng(58), gr = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), mat('#5b8f4a')); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; g.add(gr, box(20, 0.06, 16, '#b9b3a6', 0, 0.02, -3, 0.01));
  for (let i = 0; i < 9; i++) g.add(box(0.12, 0.02, 15, '#e8e2d4', -8 + i * 2, 0.06, -3, 0.01));
  g.add(box(28, 7.2, 5, '#eadcbf', 0, 3.6, -15, 0.06), box(29, 0.4, 6, '#b4482f', 0, 7.3, -15), box(28.2, 0.5, 5.2, '#8a7a62', 0, 0.25, -15), box(28.1, 0.18, 5.1, '#c9b48f', 0, 3.6, -15));
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const x = -12 + i * 3; if (r === 0 && i === 4) { g.add(box(1.8, 2.6, 0.12, '#6b4228', x, 1.3, -12.45)); continue; } g.add(box(1.7, 1.5, 0.1, '#f5efe2', x, 1.9 + r * 3.5, -12.46), box(1.45, 1.25, 0.12, '#5f9ad6', x, 1.9 + r * 3.5, -12.44, 0.02, 0.25), box(0.07, 1.3, 0.14, '#f5efe2', x, 1.9 + r * 3.5, -12.42)); }
  const pt = canvasTex(1024, 160, (c) => { c.fillStyle = '#1f4f8a'; c.fillRect(0, 0, 1024, 160); c.strokeStyle = '#fff'; c.lineWidth = 10; c.strokeRect(10, 10, 1004, 140); c.fillStyle = '#fff'; c.font = '96px Luckiest'; c.textAlign = 'center'; c.fillText('SEKOLAH CAHAYA', 512, 118); }); pt.redraw(); g.add(plane(7, 1.1, pt, 0, 6.4, -12.42, { transparent: false }));
  // tiang bendera, poros di dasar (s.tiang = [derajat awal, akhir], miring ke +z)
  const tg = new THREE.Group(); tg.position.set(0, 0.4, -5); g.add(box(1.8, 0.4, 1.8, '#8d93a1', 0, 0.2, -5, 0.05));
  tg.add(cyl(0.08, 0.11, 8, '#d7dce3', 0, 4, 0, 12), ball(0.16, '#e0b030', 0, 8.05, 0)); const fl = new THREE.Group(); fl.position.set(0, 7.3, 0);
  const ft = canvasTex(128, 84, (c) => { c.fillStyle = '#e02028'; c.fillRect(0, 0, 128, 42); c.fillStyle = '#f7f7f2'; c.fillRect(0, 42, 128, 42); }); ft.redraw();
  for (let i = 0; i < 6; i++) { const q = plane(0.32, 1.05, ft, 0.16 + i * 0.32, 0, 0, { transparent: false, side: THREE.DoubleSide }); q.material.map = ft.clone(); q.material.map.needsUpdate = true; q.material.map.repeat.set(1 / 6, 1); q.material.map.offset.set(i / 6, 0); fl.add(q); } tg.add(fl); P.bendera = fl; P.tiang = tg; g.add(tg);
  for (let i = 0; i < 14; i++) { const s = i % 2 ? 1 : -1, x = s * (12 + R() * 6), z = 6 - i * 1.6, h = 2.5 + R() * 2, a = new THREE.Group(); a.add(cyl(0.22, 0.3, h, '#6d5138', 0, h / 2, 0, 8), ball(1.6, i % 3 ? '#3b8a4a' : '#47994f', 0, h + 0.9, 0), ball(1.1, '#2f7440', 0.9, h + 0.3, 0.3)); a.position.set(x, 0, z); g.add(a); }
  g.add(fence(-14, 9, 57, 0)); return g;
}
// latar: [pembuat, posisi x, ruangan?, posisi 3 lampu]
function setSawah() { // desa di kaki gunung: alun-alun & Batu Elemen di (0, 0, -1.5), sawah z -5..-40 (pematang di x 0), rumah Mbah di (-9, 0, 4), gunung jauh di -z
  const g = new THREE.Group(), R = rng(91), gr = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), mat('#4f8a3f')); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; g.add(gr, box(16, 0.05, 9, '#b39566', 0, 0.01, 2, 0.01), box(1.3, 0.12, 38, '#7d6a45', 0, 0.06, -24, 0.04));
  // Batu Elemen: tugu batu dengan ukiran yang menyala (warna per shot: s.tugu)
  const tg = new THREE.Group(); tg.position.set(0, 0, -1.5); P.tuguM = new THREE.MeshStandardMaterial({ color: '#3a3640', emissive: '#ffb36a', emissiveIntensity: 0.25, roughness: 0.6 });
  tg.add(box(2.6, 0.35, 2.0, '#6d6a66', 0, 0.17, 0, 0.08), box(1.9, 0.3, 1.4, '#7d7a75', 0, 0.48, 0, 0.06), box(1.15, 2.6, 0.75, '#56535a', 0, 1.9, 0, 0.18));
  const ut = canvasTex(256, 512, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 256, 512); c.strokeStyle = '#fff'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.arc(128, 120, 52, 0, 7); c.moveTo(128, 40); c.lineTo(128, 470); c.moveTo(60, 260); c.lineTo(196, 260); c.moveTo(78, 360); c.lineTo(178, 360); c.moveTo(128, 200); c.lineTo(70, 300); c.moveTo(128, 200); c.lineTo(186, 300); c.stroke(); }); ut.redraw();
  P.tuguM.emissiveMap = ut; const uk = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.2), P.tuguM); uk.position.set(0, 1.95, 0.38); uk.layers.enable(1); tg.add(uk); P.tuguL = new THREE.PointLight('#ffb36a', 0, 9, 1.6); P.tuguL.position.set(0, 2.2, 1.6); tg.add(P.tuguL); g.add(tg);
  // sawah: petak berisi rumpun padi (InstancedMesh), warna & tinggi mengikuti s.sawah
  const XS = [-12.8, -7.8, -2.8, 2.8, 7.8, 12.8], ZS = [0, 1, 2, 3, 4, 5, 6].map((j) => -7.5 - j * 5); P.petak = []; P.rumpun = [];
  const air = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 0.08, 4.4), new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.1 }), 42), m4 = new THREE.Matrix4(); air.receiveShadow = true; let k = 0;
  for (const x of XS) for (const z of ZS) { m4.makeTranslation(x, 0.03, z); air.setMatrixAt(k, m4); P.petak.push([x, z]); k++; for (const zz of [z - 2.45, z + 2.45]) g.add(box(4.9, 0.22, 0.45, '#6b5a3c', x, 0.1, zz, 0.08)); g.add(box(0.45, 0.22, 4.9, '#6b5a3c', x + (x > 0 ? 2.45 : -2.45), 0.1, z, 0.08)); }
  air.setColorAt(0, new THREE.Color()); g.add(air); P.airS = air;
  const rg = new THREE.ConeGeometry(0.16, 1, 5).translate(0, 0.5, 0), pd = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ roughness: 0.7 }), 42 * 36); pd.castShadow = true;
  P.petak.forEach(([x, z]) => { for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) P.rumpun.push({ x: x - 1.85 + a * 0.74 + (R() - 0.5) * 0.15, z: z - 1.85 + b * 0.74 + (R() - 0.5) * 0.15, h: 0.75 + R() * 0.35, r: R() * 6.28, s: R() > 0.5 ? 1 : -1 }); });
  pd.setColorAt(0, new THREE.Color()); g.add(pd); P.padi = pd; P.sawahK = null;
  // gubuk, pohon, rumah
  const gb = new THREE.Group(); gb.position.set(8.5, 0, -2.5); for (const x of [-1.2, 1.2]) for (const z of [-1, 1]) gb.add(cyl(0.09, 0.09, 2.6, '#7b522b', x, 1.3, z, 8)); gb.add(box(2.8, 0.15, 2.3, '#a8743f', 0, 0.9, 0, 0.04)); for (const s of [-1, 1]) { const r = box(3.3, 0.12, 1.6, '#c9a35a', 0, 2.95, s * 0.62, 0.03); r.rotation.x = s * 0.55; gb.add(r); } g.add(gb);
  g.add(house({ x: -9.5, z: 4, r: 90, dinding: '#b89a74', atap: '#8a4a2e', daun: '#4a6b3a', teras: 1 }), house({ x: 10.5, z: 7.5, r: -90, dinding: '#9fb0a0', atap: '#7a3a2e', lampu: 1 }), house({ x: -3, z: 12, r: 180, dinding: '#c2ad8a', atap: '#5a4a6a', lampu: 1 }));
  for (const [x, z, q] of [[-16.5, -3, 1.1], [16.5, -6, 1.2], [-18, -22, 1.3], [18, -30, 1.15], [-6, 6.5, 0.95], [6, 6, 1], [-17, 8, 1.1]]) g.add(palm(x, z, q, R)); g.add(banana(-13, -1), banana(5.6, 2.2, 0.9), bush(-7.5, -2.8), bush(4.8, -3), bush(13, 2));
  // gunung berapi di cakrawala (tanpa kabut) + asap tipis
  const gm = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, fog: false, flatShading: true }), gn = new THREE.Group(); gn.position.set(-8, 0, -120);
  const kr = new THREE.Mesh(new THREE.ConeGeometry(62, 46, 9, 4, true), gm('#5d7a52')); kr.position.y = 18; const pc = new THREE.Mesh(new THREE.ConeGeometry(16, 13, 9, 1, true), gm('#7a6e66')); pc.position.y = 35.5; gn.add(kr, pc); for (const [x, z, s] of [[60, 20, 0.6], [-62, 10, 0.5]]) { const b = new THREE.Mesh(new THREE.ConeGeometry(50 * s, 30 * s, 8), gm('#4d6d4a')); b.position.set(x, 12 * s, z); gn.add(b); }
  P.asapG = []; for (let i = 0; i < 7; i++) { const a = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 1), new THREE.MeshBasicMaterial({ color: '#d9d4cc', transparent: true, opacity: 0.4, depthWrite: false, fog: false })); a.userData.p = i / 7; gn.add(a); P.asapG.push(a); } g.add(gn);
  return g;
}
const LATAR = { kampung: [setKampung, 0, 0, [[0, 3.1, 0.7], [8.2, 4.5, 7], [5.9, 4.5, -13]]], rumah: [setRumah, 200, 1, [[0, 3.1, 0.7], [8.2, 4.5, 7], [5.9, 4.5, -13]]], kelas: [setKelas, 400, 2, [[0, 4.2, 0], [-4, 4, -3], [4, 4, 3]]], hutan: [setHutan, 600, 0, [[2, 1.3, -1.8], [-2.5, 1.2, -9], [2.5, 1.2, -16]]], kota: [setKota, 800, 0, [[-2.8, 4.5, 5], [2.8, 4.5, -8], [-2.8, 4.5, -21]]], sekolah: [setSekolah, 1000, 0, [[-5, 5, 4], [5, 5, 0], [0, 6, -9]]], sawah: [setSawah, 1200, 0, [[-4, 3.6, 4], [4, 3.6, 4], [0, 3.6, -9]]] };
// gaya cahaya: langit, [hemi atas, bawah, kuat], [arah, kuat], awan, bulan, kuat lampu, vinyet
const GAYA = {
  malam: ['#1a2648', ['#7f9be0', '#26362f', 1.15], ['#a9c0ff', 1.7], '#40527c', '#fbf0c9', 1, 0.5],
  siang: ['#7cc8f2', ['#e4f4ff', '#a8b48c', 2.3], ['#fff1cf', 2.7], '#ffffff', '#fff6c4', 0.08, 0.16],
  senja: ['#e8845a', ['#ffc0a0', '#5a3a4e', 1.25], ['#ff9b52', 2.5], '#ffc79f', '#fff0b0', 0.6, 0.32],
  neon: ['#1c0b3c', ['#a86bff', '#0c4a6a', 1.35], ['#ff62cf', 1.5], '#4b2a8c', '#7df0ff', 1.3, 0.45],
  merah: ['#30090f', ['#ff9a8b', '#4a1c22', 1.9], ['#ff5a4a', 1.4], '#5a1a22', '#ff4a35', 0.8, 0.62],
  mimpi: ['#f4bfe2', ['#fff0fb', '#a9c9f2', 1.7], ['#ffffff', 1.9], '#ffffff', '#fffbe0', 0.2, 0.12],
};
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
  for (const n in LATAR) if (n === 'kampung' || n === 'rumah' || EP.shots.some((s) => (s.set || EP.set) === n)) { sets[n] = LATAR[n][0](); sets[n].position.x = LATAR[n][1]; scene.add(sets[n]); } scene.add(P.langit);
  const cast = { ...CAST, ...(EP.cast || {}) }; for (const k in cast) { chars[k] = makeChar(cast[k]); scene.add(chars[k].G); }
  L.hemi = new THREE.HemisphereLight('#7f9be0', '#26362f', 1.15); L.moon = new THREE.DirectionalLight('#a9c0ff', 1.7); L.moon.castShadow = true; L.moon.shadow.mapSize.setScalar(hemat ? 1024 : 2048); L.moon.shadow.bias = -0.0006; L.moon.shadow.normalBias = 0.04; Object.assign(L.moon.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 70 });
  L.pos = new THREE.PointLight('#ffc26b', 38, 15, 1.7); L.pos.position.set(0, 3.1, 0.7); L.l1 = new THREE.PointLight('#ffc878', 45, 16, 1.7); L.l1.position.set(8.2, 4.5, 7); L.l2 = new THREE.PointLight('#ffc878', 45, 16, 1.7); L.l2.position.set(5.9, 4.5, -13);
  L.api = new THREE.PointLight('#ff7a2a', 0, 26, 1.4); L.api.position.set(9, 2.6, -5.75); L.lilin = new THREE.PointLight('#ffb45e', 32, 15, 1.5); L.lilin.position.set(200, 2.3, -0.8); L.lilin.castShadow = false;
  L.senter = new THREE.SpotLight('#ffedb0', 0, 26, 0.42, 0.55, 1.1); L.rim = new THREE.PointLight('#8fb0ff', 0, 14, 1.4); scene.add(...Object.values(L), L.moon.target, L.senter.target);
  // grafik: pantulan lingkungan, kubah langit bergradasi, tanda benda menyala untuk pendar
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.28;
  const kg = new THREE.SphereGeometry(118, 24, 16); kg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(kg.attributes.position.count * 3), 3)); P.kubah = new THREE.Mesh(kg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); P.kubah.renderOrder = -9; P.langit.add(P.kubah);
  P.kertas = paperTex(); P.kertasM = plane(1.75, 2.25, P.kertas, 0, 0, 0, { transparent: false, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: P.kertas, emissiveIntensity: 0.28 }); scene.add(P.kertasM);
  P.zzz = canvasTex(256, 256, (g) => { g.fillStyle = '#fff'; g.strokeStyle = '#1a2340'; g.lineWidth = 14; g.font = '200px Luckiest'; g.textAlign = 'center'; g.strokeText('Z', 128, 200); g.fillText('Z', 128, 200); }); P.zzz.redraw(); P.z = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: P.zzz, transparent: true, depthWrite: false })); scene.add(s); return s; });
  const gt = canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 62); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }); gt.redraw();
  P.aura = Array.from({ length: 26 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.userData.p = i / 26; scene.add(s); return s; }); L.aura = new THREE.PointLight('#ffffff', 0, 12, 1.4); scene.add(L.aura);
  P.air = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshStandardMaterial({ color: '#9fd4ff', emissive: '#5fb0ff', emissiveIntensity: 0.6, roughness: 0.1 })); return m; });
  P.besi = Array.from({ length: 16 }, (_, i) => { const b = besi(i); scene.add(b); return b; }); P.batuW = barang('batu'); scene.add(P.batuW);
  P.abuF = Array.from({ length: 140 }, (_, j) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0).scale(1, 0.4, 1), new THREE.MeshBasicMaterial({ color: j % 9 ? (j % 2 ? '#c9c4bc' : '#8e8984') : '#ff9a4a', transparent: true, depthWrite: false })); m.visible = false; scene.add(m); return m; });
  // papan nama tergeletak di dunia: s.lencana = { p, r }, teks dari EP.lencana
  const lt0 = canvasTex(256, 128, (g) => { g.fillStyle = '#f4f0e2'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#ff7a1a'; g.lineWidth = 14; g.strokeRect(7, 7, 242, 114); g.fillStyle = '#1f3f7a'; g.font = '78px Luckiest'; g.textAlign = 'center'; g.fillText(EP.lencana || 'NAMA', 128, 96); }); lt0.redraw();
  P.lencana = new THREE.Group(); P.lencana.add(box(0.56, 0.04, 0.3, '#ff7a1a', 0, 0.02, 0, 0.01)); const lp = plane(0.5, 0.25, lt0, 0, 0.045, 0, { transparent: false }); lp.rotation.x = -Math.PI / 2; P.lencana.add(lp); scene.add(P.lencana);
  tandai(scene); P.gelap = new THREE.MeshBasicMaterial({ color: 0, fog: false }); P.hitam = new THREE.Color(0); P.pendar = new OffscreenCanvas(W / 4, H / 4); P.pctx = P.pendar.getContext('2d');
  out = document.getElementById('out'); out.width = W; out.height = H; ctx = out.getContext('2d', { alpha: false });
}

// lapisan 1 = menyala (ikut pendar), 2 = tembus pandang (tidak menghalangi pendar)
function tandai(g) { g.traverse((o) => { const m = o.material; if (!m || o.isPoints) return; if (m.transparent || o.isSprite) o.layers.set(2); if (m.userData?.glow || (m.emissiveIntensity >= 0.8 && m.emissive?.getHex())) o.layers.enable(1); }); }
function langit(gy) { // atas pekat, cakrawala terang
  if (P.lk === gy) return; P.lk = gy; const a = new THREE.Color(gy[0]), b = a.clone().lerp(new THREE.Color(gy[2][0]), 0.38), c = a.clone().offsetHSL(0.015, 0.12, -0.13), p = P.kubah.geometry.attributes.position, w = P.kubah.geometry.attributes.color, q = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const h = clamp(p.getY(i) / 118 * 1.7); q.copy(b).lerp(a, clamp(h * 3)).lerp(c, clamp(h * 1.5 - 0.35)); w.setXYZ(i, q.r, q.g, q.b); } w.needsUpdate = true;
}
function pendar(kuat) { // gambar ulang seperempat ukuran: semua hitam, lalu hanya yang menyala
  const bg = scene.background, fc = scene.fog.color.clone(), w = renderer.domElement.width / 4, h = renderer.domElement.height / 4, au = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false; scene.background = P.hitam; scene.fog.color.set(0); renderer.setViewport(0, 0, W / 4, H / 4); cam.layers.set(0); scene.overrideMaterial = P.gelap; renderer.render(scene, cam);
  scene.overrideMaterial = null; scene.background = null; renderer.autoClear = false; cam.layers.set(1); renderer.render(scene, cam); renderer.autoClear = true;
  const g = P.pctx; g.globalCompositeOperation = 'copy'; g.drawImage(renderer.domElement, 0, renderer.domElement.height - h * renderer.getPixelRatio(), w, h, 0, 0, W / 4, H / 4); P.kuat = kuat;
  scene.background = bg; scene.fog.color.copy(fc); renderer.shadowMap.autoUpdate = au; cam.layers.set(0); cam.layers.enable(2); renderer.setViewport(0, 0, renderer.domElement.width, renderer.domElement.height);
}

export function render(t) {
  const S = EP.shots; let i = S.length - 1; while (i > 0 && S[i].t > t) i--; const s = S[i], end = S[i + 1]?.t ?? EP.dur, asli = t; if (EP.bahan === 'tanahliat') t = Math.max(s.t, Math.floor(t * 12) / 12); const dt = t - s.t, k = clamp(dt / (end - s.t)), fx = s.fx || {};
  const ln = s.set || EP.set || 'kampung', lt = LATAR[ln], ox = lt[1], inR = lt[2] === 1, gy = GAYA[s.gaya || EP.gaya || 'malam'], off = (p) => [p[0] + ox, p[1], p[2]]; for (const n in sets) sets[n].visible = n === ln;
  P.langit.visible = !inR; P.langit.position.x = ox; P.awan.color.set(gy[3]); P.bulan.material.color.set(gy[4]); P.bintang.visible = gy[5] >= 0.8; L.hemi.color.set(gy[1][0]); L.hemi.groundColor.set(gy[1][1]); L.moon.color.set(gy[2][0]); [L.pos, L.l1, L.l2].forEach((q, j) => q.position.set(lt[3][j][0] + ox, lt[3][j][1], lt[3][j][2]));
  scene.background = new THREE.Color(inR ? '#0b0d16' : fx.api ? '#3a2436' : gy[0]); langit(gy); P.kubah.visible = !fx.api; scene.fog = new THREE.Fog(inR || fx.api ? scene.background : new THREE.Color(gy[0]).lerp(new THREE.Color(gy[2][0]), 0.3), inR ? 20 : 16, inR ? 40 : fx.kabut ? 52 : 66);
  waktu.value = t;
  // karakter
  const talk = EP.caps.find((c) => c.who && t >= c.t && t < c.e)?.who;
  for (const n in chars) { const a = s.act?.[n]; chars[n].G.visible = !!a; if (!a) gerakElemen(chars[n], null, t); if (a) { poseChar(chars[n], { ...a, p: off(a.p), to: a.to && off(a.to) }, t, k, dt, talk === n); chars[n].hidup.forEach((h) => h(t)); gerakElemen(chars[n], { ...a, jurus: Array.isArray(a.jurus) ? off(a.jurus) : a.jurus }, t); } }
  // kamera
  const e = ease(k), c = s.cam; let f, l;
  if (c.muka) { // kamera otomatis di depan wajah tokoh: jarak, sudut (derajat), naik
    const a = s.act[c.muka], sk = chars[c.muka].o.skala || 1, q = off(a.to ? a.p.map((v, j) => lerp(v, a.to[j], k)) : a.p), y = q[1] + (a.pose === 'jongkok' ? 1.85 : 2.35) * sk, j = lerp(c.jarak || 3.4, c.jarak2 ?? (c.jarak || 3.4) * 0.86, e), g = THREE.MathUtils.degToRad((c.tetap ?? a.r ?? 0) + lerp(c.sudut || 0, c.sudut2 ?? c.sudut ?? 0, e));
    l = new THREE.Vector3(q[0], y - (c.turun ?? 0.3), q[2]); f = new THREE.Vector3(q[0] + Math.sin(g) * j, y + (c.naik || 0) - 0.1, q[2] + Math.cos(g) * j);
  } else { f = V(off(c.p)).lerp(V(off(c.p2 || c.p)), c.lin ? k : e); l = V(off(c.l)).lerp(V(off(c.l2 || c.l)), c.lin ? k : e); }
  const sh = (fx.guncang || 0) * Math.exp(-dt * (fx.terus ? 0 : 4)); f.x += Math.sin(t * 61) * sh + Math.sin(t * 1.1) * 0.03; f.y += Math.cos(t * 53) * sh + Math.sin(t * 0.9) * 0.025;
  cam.position.copy(f); P.depan.visible = P.pintu.visible = f.z < 4.2; if (P.belakang) P.belakang.visible = f.z < 5.8; cam.fov = lerp(c.fov || 50, c.fov2 || c.fov || 50, e); cam.updateProjectionMatrix(); cam.lookAt(l); if (c.roll) cam.rotateZ(c.roll * e);
  // cahaya
  L.moon.position.set(l.x - 11, 22, l.z + 13); L.moon.target.position.copy(l); L.hemi.intensity = inR ? 0.5 : gy[1][2] * (fx.gelap ? 0.54 : 1); L.moon.intensity = inR ? 0.22 : gy[2][1] * (fx.gelap ? 0.56 : 1);
  const fl = 0.9 + Math.sin(t * 11) * 0.05 + Math.sin(t * 23.7) * 0.05, ked = fx.kedip && Math.sin(t * 31) * Math.sin(t * 17) > 0.15 ? 0.12 : 1; L.pos.intensity = 38 * ked * (inR ? 1 : gy[5]); L.l1.intensity = L.l2.intensity = 45 * (inR ? 1 : gy[5]) * (ln === 'kota' ? ked : 1); L.lilin.intensity = 34 * fl * (fx.lilinMati ? 0.12 : 1);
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
  const nj = Object.keys(chars).filter((n) => chars[n].o.elemen && (s.act?.[n]?.jurus || s.act?.[n]?.wujud));
  const au = fx.aura && chars[fx.aura[0]]?.G.visible ? chars[fx.aura[0]].G.position : null; L.aura.intensity = au ? (13 + Math.sin(t * 19) * 3) * (gy[5] < 0.7 ? 0.3 : 1) : 0; if (au) { L.aura.color.set(fx.aura[1]); L.aura.position.set(au.x, au.y + 1.6, au.z + 1.3); }
  P.aura.forEach((s, j) => { s.visible = !!au; if (!au) return; const q = (t * 0.8 + s.userData.p * 3.7) % 1, g = j * 2.4 + t * 1.5; if (j < 2) { s.position.set(au.x, au.y + 1.5, au.z - 0.7); s.scale.set(3.6 + Math.sin(t * 7 + j) * 0.3, 5, 1); s.material.opacity = 0.45; } else { s.position.set(au.x + Math.cos(g) * 0.95, au.y + q * 3.4, au.z + Math.sin(g) * 0.95); s.scale.setScalar(0.32 * (1 - q) + 0.08); s.material.opacity = 1 - q; } s.material.color.set(fx.aura[1]); });
  if (!au && nj.length) { const n = nj[0], q = chars[n], w = s.act[n].wujud; L.aura.color.set(ELEMEN[q.o.elemen].w[1]); L.aura.position.copy(q.G.position).add(new THREE.Vector3(0, w ? 0.9 : 1.5, w ? 1.7 : 1.4)); L.aura.intensity = (w ? 12 : 9) * (0.9 + Math.sin(t * 17) * 0.1) * (gy[5] < 0.2 ? 0.5 : 1); }
  // zzz, air mata
  const u = s.act?.ucup; P.z.forEach((z, j) => { z.visible = u?.pose === 'tidur'; if (z.visible) { const q = (t * 0.45 + j / 3) % 1; z.position.set(u.p[0] + ox + 0.45 + q * 0.7, u.p[1] + 2.5 + q * 1.3, u.p[2] + 0.2); z.scale.setScalar(0.22 + q * 0.32); z.material.opacity = 1 - q; } });
  P.air.forEach((d, j) => { const who = fx.nangis; d.removeFromParent(); if (who && chars[who].G.visible) { chars[who].head.add(d); const q = (t * 0.6 + j * 0.45) % 1; d.position.set(j ? 0.17 : -0.17, 0.32 - q * 0.42, 0.41); d.scale.set(1, 1.5, 0.7); } });
  // barang di tangan (act.bawa) / di kepala (act.kepala)
  for (const n in chars) { const c = chars[n], a = s.act?.[n]; for (const w of ['bawa', 'kepala']) { const want = (c.G.visible && a?.[w]) || null; if (c[w + 'N'] !== want) { if (c[w]) c[w].removeFromParent(); c[w] = null; c[w + 'N'] = want; if (want) { c[w] = barang(want); tandai(c[w]); if (w === 'bawa') { c[w].position.set(0, -1.05, 0.12); c.aR.add(c[w]); } else { c[w].position.set(0, 1.02, 0); c[w].rotation.x = Math.PI; c.head.add(c[w]); } } } } if (c.bawaN === 'batu') c.bawa.rotation.y = t * 2; }
  // benda besi terbang ke tangan: fx.tarik = ['nama', jumlah, [x,y,z] asal]
  const tr = fx.tarik && chars[fx.tarik[0]]?.G.visible ? chars[fx.tarik[0]] : null; let hand = null;
  if (tr) { tr.G.updateMatrixWorld(true); hand = tr.aR.localToWorld(new THREE.Vector3(0, -1.05, 0.15)); }
  P.besi.forEach((b, j) => { b.visible = !!tr && j < (fx.tarik[1] || 12); if (!b.visible) return; const R = rng(j * 31 + 7), c0 = fx.tarik[2] ? V(off(fx.tarik[2])) : tr.G.position.clone(), a = j * 2.4, sp = fx.tarik[3] ?? 1, r = (1.6 + R() * 2.6) * sp, st = c0.clone().add(new THREE.Vector3(Math.cos(a) * r, (0.4 + R() * 1.8) * sp, Math.sin(a) * r)), en = hand.clone().add(new THREE.Vector3(Math.cos(j * 1.7) * 0.2, Math.sin(j * 2.3) * 0.2, 0.05 + (j % 3) * 0.05)), q = ease(clamp(dt * (fx.tarikCepat || 1.3) - j * 0.07)); b.position.lerpVectors(st, en, q); b.position.y += Math.sin(Math.PI * q) * 0.7; b.rotation.set(j + (1 - q) * t * 9, j * 0.7 + (1 - q) * t * 6, j * 1.3); if (q >= 1 || q < 0.02) b.position.x += Math.sin(t * 40 + j) * (q < 0.02 ? 0.03 : 0.01); });
  P.lencana.visible = !!s.lencana; if (s.lencana) { P.lencana.position.set(...off(s.lencana.p)); P.lencana.rotation.y = THREE.MathUtils.degToRad(s.lencana.r || 0); }
  // batu meteor di dunia: s.batu = { p, to, s }
  P.batuW.visible = !!s.batu; if (s.batu) { P.batuW.position.set(...off(s.batu.to ? s.batu.p.map((v, j) => lerp(v, s.batu.to[j], s.batu.lin ? k : e)) : s.batu.p)); P.batuW.scale.setScalar(s.batu.s || 1); P.batuW.rotation.y = t * 3; }
  // mobil bergeser (fx.geser), tiang bendera miring (s.tiang = [awal, akhir] derajat)
  if (P.lampuL) { const st = s.lampu || 'hijau', kd = st === 'kedip' && Math.floor(t * 2.5) % 2; P.lampuL.forEach(([m], j) => (m.emissiveIntensity = (st === ['merah', 'kuning', 'hijau'][j] || (kd && j === 1)) ? 2.4 : 0)); }
  if (P.melaju) { const q = s.melaju; P.melaju.visible = !!q && ln === 'kota'; if (q) { const kk = q[3] ? k : 1 - (1 - k) ** 2.2; P.melaju.position.set(q[0], 0, lerp(q[1], q[2], kk)); P.melaju.rotation.y = q[2] > q[1] ? Math.PI : 0; } }
  if (P.mobil) P.mobil.forEach((m) => (m.position.x = (fx.geser || 0) * e + (fx.geser ? Math.sin(t * 30) * 0.015 : 0)));
  if (P.tiang) { P.tiang.rotation.x = THREE.MathUtils.degToRad(lerp(s.tiang?.[0] ?? 0, s.tiang?.[1] ?? s.tiang?.[0] ?? 0, ease(k))) + (s.tiang ? Math.sin(t * 34) * 0.006 : 0); P.bendera.children.forEach((q, j) => { q.position.z = Math.sin(t * 5 - j * 0.9) * 0.07 * j; }); }
  // sawah: s.sawah = 0 (mati, kuning layu) .. 1 (hijau subur), [awal, akhir], s.ombak = [x, z] asal gelombang
  if (P.padi && ln === 'sawah') { const sw = s.sawah ?? 1, a0 = Array.isArray(sw) ? sw[0] : sw, a1 = Array.isArray(sw) ? sw[1] : sw, kk = `${i}`; const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), cl = new THREE.Color(), mati = new THREE.Color('#b8923f'), hidup = new THREE.Color('#58c23a'), kering = new THREE.Color('#9a7a52'), basah = new THREE.Color('#5d8fa0'), abuW = new THREE.Color('#8f8b86');
    const tt = Array.isArray(s.tertutup) ? lerp(s.tertutup[0], s.tertutup[1], e) : s.tertutup || 0; if (P.sawahK !== kk || a0 !== a1 || Array.isArray(s.tertutup)) { P.sawahK = kk; const v = (x, z) => { if (a0 === a1) return a0; if (!s.ombak) return lerp(a0, a1, e); const d = Math.hypot(x - s.ombak[0], z - s.ombak[1]); return lerp(a0, a1, clamp((k * 1.25 * 48 - d) / 6)); };
      P.rumpun.forEach((r, j) => { const w = v(r.x, r.z); q.setFromEuler(new THREE.Euler(0, r.r, (1 - w) * 0.55 * r.s)); sc.set(1, r.h * (0.45 + 0.75 * w), 1); ps.set(r.x, 0.05, r.z); mx.compose(ps, q, sc); P.padi.setMatrixAt(j, mx); cl.copy(mati).lerp(hidup, w); if (tt) cl.lerp(abuW, tt); P.padi.setColorAt(j, cl); });
      P.petak.forEach(([x, z], j) => { const w = v(x, z); cl.copy(kering).lerp(basah, clamp(w * 1.4)); if (tt) cl.lerp(abuW, tt); P.airS.setColorAt(j, cl); }); P.padi.instanceMatrix.needsUpdate = P.padi.instanceColor.needsUpdate = P.airS.instanceColor.needsUpdate = true; } }
  if (P.tuguM) { const w = s.tugu; P.tuguM.emissive.set(w || '#ffb36a'); P.tuguM.emissiveIntensity = w ? 2.2 + Math.sin(t * 9) * 0.5 : 0.25; P.tuguL.color.set(w || '#ffb36a'); P.tuguL.intensity = w ? 26 + Math.sin(t * 9) * 5 : 0; }
  if (P.asapG) P.asapG.forEach((a) => { const q = (t * 0.04 + a.userData.p) % 1; a.position.set(q * 14 + Math.sin(a.userData.p * 30) * 2, 42 + q * 22, 0); a.scale.setScalar(0.8 + q * 2.2); a.material.opacity = (s.letus ? 0.85 : 0.4) * (1 - q); a.material.color.set(s.letus ? '#8a8580' : '#d9d4cc'); });
  // hujan / badai abu: fx.abu = 1 (melayang turun) | 2 (badai berputar naik), fx.abuP = [x, y, z] pusat badai
  P.abuF.forEach((m, j) => { m.visible = !!fx.abu; if (!fx.abu) return; const R = rng(j * 13 + 5), u = R(), w = R(), y0 = R(); if (fx.abu === 2) { const c0 = fx.abuP ? V(off(fx.abuP)) : l, q = (t * 0.35 + y0) % 1, a = u * 6.283 + t * (1.6 - q * 0.8), r = 0.8 + q * 7 + w * 2; m.position.set(c0.x + Math.cos(a) * r, c0.y - 0.5 + q * 11, c0.z + Math.sin(a) * r); m.scale.setScalar(0.12 + q * 0.5 + w * 0.2); m.material.opacity = 0.85 * (1 - q * 0.6); } else { const q = (y0 - t * 0.09) % 1, qq = q < 0 ? q + 1 : q; m.position.set(l.x + (u - 0.5) * 14 + Math.sin(t * 0.8 + j) * 0.4, l.y - 2.5 + qq * 8, l.z + (w - 0.5) * 12); m.scale.setScalar(0.11 + w * 0.1); m.material.opacity = 0.9; } m.rotation.set(t * (1 + u), t * w * 2, j); });
  // hemat: gambar 3D 15 kali per detik, caption tetap 30
  if (!hemat || i !== akhir3d[0] || t < akhir3d[1] || t - akhir3d[1] > 0.05) { renderer.toneMappingExposure = inR ? 1.02 : gy[5] < 0.25 ? 0.92 : 1.15; pendar(gy[5] < 0.25 ? 0.6 : 1); renderer.render(scene, cam); akhir3d = [i, t]; } tempel(asli, s, asli - s.t); overlay(asli, s, asli - s.t, k, fx); return out;
}

// tempel gambar 3D: olah = warna/tekstur layar, masuk = transisi awal shot
const SARING = { bw: 'grayscale(1) contrast(1.2)', film: 'sepia(.5) contrast(1.1)', vhs: 'saturate(1.5) contrast(1.08)', komik: 'saturate(1.35) contrast(1.12)', mimpi: 'saturate(1.12) brightness(1.04)' };
function tempel(t, s, dt) {
  const g = renderer.domElement, o = s.olah || EP.olah, m = s.masuk, q = clamp(dt / 0.3), R = rng(Math.round(t * 30) + 11), z = (1 - q) ** 2; ctx.save(); ctx.filter = SARING[o] || 'saturate(1.14) contrast(1.06)';
  if (m === 'zum' && q < 1) { ctx.translate(W / 2, H * 0.45); ctx.scale(1 + z * 0.7, 1 + z * 0.7); ctx.translate(-W / 2, -H * 0.45); }
  if (m === 'putar' && q < 1) { ctx.translate(W / 2, H / 2); ctx.rotate(z * 0.5); ctx.scale(1 + z * 0.9, 1 + z * 0.9); ctx.translate(-W / 2, -H / 2); }
  if (m === 'cambuk' && q < 1) { for (let j = 0; j < 5; j++) { const x = z * W * 0.9 * (1 + j * 0.05); ctx.globalAlpha = 1 / (j + 1); ctx.drawImage(g, x, 0, W, H); ctx.drawImage(g, x - W, 0, W, H); } } else ctx.drawImage(g, 0, 0, W, H);
  if ((m === 'glitch' && q < 1) || (o === 'vhs' && R() > 0.93)) for (let j = 0; j < 9; j++) { const y = R() * H, h = 30 + R() * 130, x = (R() - 0.5) * 220; ctx.drawImage(g, 0, (y / H) * g.height, g.width, (h / H) * g.height, x, y, W, h); }
  if (q >= 1 || (m !== 'cambuk' && m !== 'glitch')) { ctx.globalCompositeOperation = 'screen'; for (const [b, a] of [[3, 0.4], [11, 0.6]]) { ctx.filter = `blur(${b * 4}px)`; ctx.globalAlpha = a * P.kuat; ctx.drawImage(P.pendar, 0, 0, W, H); } }
  ctx.restore();
  if (m === 'kilat' && q < 1) { ctx.fillStyle = `rgba(255,255,255,${z})`; ctx.fillRect(0, 0, W, H); }
  if (o === 'mimpi' || o === 'vhs') { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = o === 'vhs' ? 0.22 : 0.3; ctx.filter = o === 'vhs' ? 'none' : 'blur(22px)'; ctx.drawImage(g, o === 'vhs' ? 12 : 0, 0, W, H); ctx.restore(); }
  if (o === 'vhs') { ctx.fillStyle = 'rgba(0,0,0,.2)'; for (let y = 0; y < H; y += 6) ctx.fillRect(0, y, W, 2); }
  if (o === 'film') { ctx.fillStyle = 'rgba(255,245,220,.35)'; for (let j = 0; j < 14; j++) ctx.fillRect(R() * W, R() * H, 2 + R() * 3, 2 + R() * 16); }
  if (o === 'komik') { if (!P.titik) { const c = new OffscreenCanvas(18, 18), h = c.getContext('2d'); h.fillStyle = 'rgba(10,8,30,.9)'; h.beginPath(); h.arc(9, 9, 4.6, 0, 7); h.fill(); P.titik = new OffscreenCanvas(W, H); const u = P.titik.getContext('2d'); u.fillStyle = u.createPattern(c, 'repeat'); u.fillRect(0, 0, W, H); u.globalCompositeOperation = 'destination-in'; const v = u.createRadialGradient(W / 2, H * 0.45, H * 0.28, W / 2, H * 0.45, H * 0.62); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); u.fillStyle = v; u.fillRect(0, 0, W, H); } ctx.drawImage(P.titik, 0, 0); }
  if (o === 'miniatur') { ctx.save(); [[0, 420, 9], [420, 130, 4], [1420, 130, 4], [1550, 370, 9]].forEach(([y, h, b]) => { ctx.save(); ctx.beginPath(); ctx.rect(0, y, W, h); ctx.clip(); ctx.filter = `blur(${b}px) saturate(1.35)`; ctx.drawImage(g, 0, 0, W, H); ctx.restore(); }); ctx.restore(); }
}
function txt(s, x, y, size, fill = '#fff', stroke = '#0b0b12', lw = 0.2) { ctx.font = `${size}px Luckiest`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.lineWidth = size * lw; ctx.strokeStyle = stroke; ctx.strokeText(s, x, y); ctx.fillStyle = fill; ctx.fillText(s, x, y); }
function overlay(t, s, dt, k, fx) {
  const v = ctx.createRadialGradient(W / 2, H * 0.46, H * 0.3, W / 2, H * 0.5, H * 0.72); v.addColorStop(0, 'rgba(0,0,8,0)'); v.addColorStop(1, `rgba(0,0,10,${Math.max(fx.gelap ? 0.75 : 0, GAYA[s.gaya || EP.gaya || 'malam'][6])})`); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  if (fx.kilat) { ctx.fillStyle = `rgba(255,250,225,${Math.max(0, 1 - dt * 3) * fx.kilat})`; ctx.fillRect(0, 0, W, H); }
  if (fx.garis) { const R = rng(Math.floor(t * 15) + 3); ctx.fillStyle = fx.garis === 1 ? 'rgba(255,255,255,.75)' : fx.garis; for (let j = 0; j < 46; j++) { const a = R() * 6.283, w = 0.006 + R() * 0.014, r = 620 + R() * 260; ctx.beginPath(); ctx.moveTo(W / 2 + Math.cos(a) * r, 860 + Math.sin(a) * r * 1.35); ctx.lineTo(W / 2 + Math.cos(a - w) * 2200, 860 + Math.sin(a - w) * 2200); ctx.lineTo(W / 2 + Math.cos(a + w) * 2200, 860 + Math.sin(a + w) * 2200); ctx.fill(); } }
  if (fx.ledak && dt < 0.7) { const q = dt / 0.7; ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = (1 - q) ** 1.5; ctx.strokeStyle = fx.ledak === 1 ? '#ffd84a' : fx.ledak; for (let j = 0; j < 3; j++) { ctx.lineWidth = 90 * (1 - q) / (j + 1); ctx.beginPath(); ctx.ellipse(W / 2, 900, 1300 * q ** 0.5 * (1 - j * 0.22), 1300 * q ** 0.5 * (1 - j * 0.22), 0, 0, 7); ctx.stroke(); } ctx.restore(); }
  if (fx.petir && (dt % 1.1) < 0.28) { const R = rng(Math.floor(t * 12) + 5); ctx.save(); ctx.strokeStyle = '#ffffff'; ctx.shadowColor = fx.petir === 1 ? '#6fb8ff' : fx.petir; ctx.shadowBlur = 50; ctx.lineJoin = 'round'; for (const w of [16, 7]) { let x = 250 + R() * 580; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, -20); for (let y = 90; y < 1150; y += 90) { x += (R() - 0.5) * 210; ctx.lineTo(x, y); } ctx.stroke(); } ctx.restore(); ctx.fillStyle = 'rgba(190,215,255,.16)'; ctx.fillRect(0, 0, W, H); }
  if (fx.pudar) { ctx.fillStyle = `rgba(0,0,0,${clamp(k * 1.05)})`; ctx.fillRect(0, 0, W, H); }
  if (s.angka) { const a = s.angka, z = 1 + Math.exp(-dt * 9) * 0.9; ctx.save(); ctx.translate(W / 2, 300); ctx.scale(z, z); txt(a[0], 0, 0, 270, a[1] || '#fff', '#0b0b12', 0.13); ctx.restore(); }
  if (s.kompas) { // kompas besar: s.kompas = [sudut awal, akhir] (0 = utara/atas)
    const q = s.kompas, z = 1 + Math.exp(-dt * 8) * 0.25, ang = THREE.MathUtils.degToRad(lerp(q[0], q[1] ?? q[0], ease(k)) + Math.sin(t * 13) * 3), cy = EP.hook && t < 3 ? 900 : 430; ctx.save(); ctx.translate(W / 2, cy); ctx.scale(z, z);
    ctx.fillStyle = '#0b0b12'; ctx.beginPath(); ctx.arc(0, 0, 232, 0, 7); ctx.fill(); ctx.fillStyle = '#d9a632'; ctx.beginPath(); ctx.arc(0, 0, 220, 0, 7); ctx.fill(); ctx.fillStyle = '#f5ecd6'; ctx.beginPath(); ctx.arc(0, 0, 186, 0, 7); ctx.fill();
    ['U', 'T', 'S', 'B'].forEach((l, j) => { const a = (j * Math.PI) / 2; txt(l, Math.sin(a) * 148, -Math.cos(a) * 148, 54, j ? '#2a2a3a' : '#d3222a', '#f5ecd6', 0.05); });
    ctx.rotate(ang); ctx.fillStyle = '#d3222a'; ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(26, 0); ctx.lineTo(-26, 0); ctx.fill(); ctx.fillStyle = '#e8e8f0'; ctx.beginPath(); ctx.moveTo(0, 150); ctx.lineTo(26, 0); ctx.lineTo(-26, 0); ctx.fill(); ctx.fillStyle = '#0b0b12'; ctx.beginPath(); ctx.arc(0, 0, 16, 0, 7); ctx.fill(); ctx.restore();
  }
  if (s.diagram) { // dua magnet batang: 'tarik' atau 'tolak'
    const tol = s.diagram === 'tolak', g2 = (tol ? 60 + ease(k) * 120 : 180 - ease(k) * 150), y0 = 440, bar = (x, kiri) => { [['U', '#d3222a'], ['S', '#2f6fd1']].forEach(([l, c], j) => { const xx = x + (kiri ? j : 1 - j) * 150; ctx.fillStyle = '#0b0b12'; ctx.fillRect(xx - 6, y0 - 56, 162, 112); ctx.fillStyle = c; ctx.fillRect(xx, y0 - 50, 150, 100); txt(l, xx + 75, y0 + 4, 70, '#fff', '#0b0b12', 0.12); }); };
    ctx.save(); ctx.fillStyle = 'rgba(245,236,214,.92)'; ctx.beginPath(); ctx.roundRect(40, y0 - 210, W - 80, 340, 40); ctx.fill(); txt(tol ? 'SAMA = TOLAK' : 'BEDA = TARIK', W / 2, y0 - 135, 76, tol ? '#2f6fd1' : '#d3222a', '#0b0b12', 0.14);
    bar(W / 2 - g2 / 2 - 300, true); bar(W / 2 + g2 / 2, !tol); ctx.restore();
  }
  if (EP.hook && t < 3) { // teks hook besar, sudah terlihat di frame pertama
    const a = clamp((3 - t) * 5), L2 = EP.hook.split('|'); ctx.save(); ctx.globalAlpha = a; let y = 330; L2.forEach((l, j) => { ctx.font = '100px Luckiest'; const u = Math.min(168, (97000 / ctx.measureText(l).width)), z = 1 + Math.exp(-Math.max(0, t - j * 0.12) * 11) * 0.22 + Math.sin(t * 9) * 0.008; y += j ? u * 0.98 : 0; ctx.save(); ctx.translate(W / 2, y); ctx.rotate((j % 2 ? 1 : -1) * 0.022); ctx.scale(z, z); txt(l, 0, 0, u, j % 2 ? '#ffd84a' : '#fff', '#0b0b12', 0.2); ctx.restore(); });
    y += 128; ctx.font = '46px Luckiest'; const jd = `${EP.judul}  •  PART ${EP.part}`, w = ctx.measureText(jd).width + 60; ctx.fillStyle = '#d3222a'; ctx.beginPath(); ctx.roundRect(W / 2 - w / 2, y - 37, w, 74, 22); ctx.fill(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(jd, W / 2, y + 3); ctx.restore();
  } else if (!EP.hook && t < 2.6) { const a = clamp(t * 6) * clamp((2.6 - t) * 4); ctx.globalAlpha = a; txt(EP.judul, W / 2, 300, 104, '#ffd84a'); ctx.fillStyle = '#d3222a'; ctx.beginPath(); ctx.roundRect(W / 2 - 150, 374, 300, 92, 26); ctx.fill(); txt(`PART ${EP.part}`, W / 2, 424, 62, '#fff', '#7d0f14', 0.1); ctx.globalAlpha = 1; }
  const c = EP.caps.find((q) => t >= q.t && t < q.e);
  if (c && t < EP.akhir) { const z = 1 + Math.exp(-(t - c.t) * 16) * 0.22, base = Math.min(118, 1500 / Math.max(6, c.w.length)); ctx.save(); ctx.translate(W / 2, 1235); ctx.scale(z, z); txt(c.w.toUpperCase(), 0, 0, base, c.who ? '#ffd84a' : c.hot ? '#ff5148' : '#fff'); ctx.restore(); }
  if (t >= EP.akhir) { const q = t - EP.akhir, a = clamp(q * 4), z = 1 + Math.exp(-q * 8) * 0.5; ctx.fillStyle = `rgba(4,6,18,${a * 0.8})`; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 800); ctx.scale(z, z); EP.kartu.forEach((l, i) => txt(l, 0, i * 135, i === 0 ? 118 : 74, i === 0 ? '#ffd84a' : '#fff')); ctx.restore(); }
}
