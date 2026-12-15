// Reusable 3D building blocks for the presentations: people, flags, the chamber, rooms.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export { T };
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const span = (t, a, b) => ease((t - a) / (b - a)); // 0 before a, 1 after b
export const V = (x, y, z) => new T.Vector3(x, y, z);
export const rnd = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

const std = (o) => new T.MeshStandardMaterial({ roughness: 0.7, ...o });
const Y = V(0, 1, 0), v1 = V(), v2 = V(), v3 = V();

function canvasTex(w, h, draw, rep) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); }
  return t;
}
export function wood(base = '#68462f', dark = '#4b2f1d', rep = [2, 1]) {
  const r = rnd(11);
  return std({ roughness: 0.42, map: canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) {
      g.strokeStyle = dark; g.globalAlpha = 0.04 + r() * 0.09; g.lineWidth = 0.6 + r() * 2.2; g.beginPath();
      const y = r() * h, a = r() * 7, f = 1 + r() * 2; g.moveTo(0, y);
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin((x / w) * Math.PI * 2 * f) * a); g.stroke();
    }
  }, rep) });
}
export const box = (w, h, d, m, r = 0.02) => { const k = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m); k.castShadow = k.receiveShadow = true; return k; };
export const at = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; return o; };

/* ---------- people ---------- */
const KEYS = [[0.78, 0.2], [0.9, 0.192], [1.06, 0.168], [1.2, 0.182], [1.32, 0.203], [1.405, 0.2], [1.458, 0.15], [1.49, 0.085], [1.515, 0.056]];
const curve = new T.CatmullRomCurve3(KEYS.map(([y, r]) => V(r, y, 0)), false, 'centripetal');
const prof = curve.getPoints(40);
const DZ = 0.64, DX = 1.08;
const radius = (y) => { for (let i = 1; i < prof.length; i++) if (prof[i].y >= y) return lerp(prof[i - 1].x, prof[i].x, (y - prof[i - 1].y) / (prof[i].y - prof[i - 1].y)); return 0.062; };
const torsoGeo = () => { const g = new T.LatheGeometry(prof.map((p) => new T.Vector2(p.x, p.y)), 36); g.scale(DX, 1, DZ); return g; };
// cloth laid on the chest: left/right edges as functions of height
function patch(y0, y1, l, r, lift, ny = 14, nx = 6) {
  const p = [], idx = [];
  for (let j = 0; j <= ny; j++) { const y = lerp(y0, y1, j / ny); for (let i = 0; i <= nx; i++) {
    const x = lerp(l(y), r(y), i / nx), R = radius(y), k = clamp(x / (R * DX), -0.98, 0.98);
    p.push(x, y, Math.sqrt(1 - k * k) * R * DZ + lift); } }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const vee = (y) => 0.004 + clamp((y - 1.13) / 0.36) * 0.083;
const shirtGeo = () => patch(1.13, 1.5, (y) => -vee(y), vee, 0.004);
const tieW = (y) => (y > 1.45 ? lerp(0.022, 0.016, (y - 1.45) / 0.04) : lerp(0.03, 0.014, (y - 1.14) / 0.31));
const tieGeo = () => patch(1.13, 1.487, (y) => -Math.min(tieW(y), vee(y)), (y) => Math.min(tieW(y), vee(y)), 0.011);
const lapelGeo = (s) => patch(1.13, 1.49, (y) => s > 0 ? vee(y) - 0.002 : -vee(y) - lap(y), (y) => s > 0 ? vee(y) + lap(y) : -vee(y) + 0.002, 0.009);
const lap = (y) => { const k = clamp((y - 1.13) / 0.36); return 0.004 + (k < 0.72 ? (k / 0.72) * 0.048 : lerp(0.048, 0.016, (k - 0.72) / 0.28)); };
const headGeo = () => { const g = new T.SphereGeometry(0.122, 32, 28), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const d = clamp(-y / 0.122); // narrower jaw, soft chin
    x *= 0.9 * (1 - 0.2 * d * d); z *= 0.98 * (1 - 0.1 * d * d) ; if (z > 0) z += 0.012 * d; p.setXYZ(i, x, y * 1.18, z); }
  g.computeVertexNormals(); return g; };
// hair: one closed shape that sinks under the skin below the hairline, with a side parting
const hairGeo = (long) => { const g = new T.SphereGeometry(1, 72, 56), p = g.attributes.position, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), az = Math.atan2(x, z), f = Math.abs(az) / Math.PI; // f: 0 front, 1 back
    let line = f < 0.3 ? lerp(0.58, 0.46, f / 0.3) : f < 0.42 ? lerp(0.46, long ? -0.35 : -0.06, (f - 0.3) / 0.12) : f < 0.56 ? lerp(long ? -0.35 : -0.06, long ? -1 : 0.06, (f - 0.42) / 0.14) : lerp(long ? -1 : 0.06, long ? -1 : -0.62, Math.min(1, (f - 0.56) / 0.16));
    if (f < 0.3) line += 0.045 * Math.sin(az * 2 + 0.8);
    const m = sm(line - 0.05, line + 0.07, y), strand = Math.sin(az * 34 + y * 6) * 0.0011 + Math.sin(az * 19 - y * 9) * 0.0014, top = sm(0.35, 0.9, y), quiff = sm(0.1, 0.75, z) * sm(0.4, 0.75, y) * 0.011, part = Math.exp(-(((x - 0.42) / 0.05) ** 2)) * sm(0.45, 0.7, y) * sm(-0.3, 0.2, z) * 0.006;
    const R = 0.122 * lerp(0.93, 1.045, m) + m * (strand + top * 0.011 + quiff - part + (long ? 0.006 : 0)); const low = long ? sm(0.1, -0.9, y) * sm(0.35, 0.6, f) : 0;
    p.setXYZ(i, x * R * 0.925, y * R * 1.17 - low * 0.06, z * R * 1.0 - low * 0.012); }
  g.computeVertexNormals(); return g; };

const SKINS = ['#e8b993', '#d9a47c', '#c68d65', '#f0c8a6'], HAIRS = ['#2b1d16', '#4a3426', '#6d6660', '#8b8680', '#1d1714', '#5c3a24'], SUITS = ['#26304a', '#33363d', '#1f2430', '#4a4036', '#3d4658', '#5b2537', '#2e4a4b'];

export function person(o = {}) {
  const c = { suit: '#232b40', shirt: '#f7f7f4', tie: '#8a1538', skin: '#dba680', hair: '#8f8a86', long: false, ...o };
  const g = new T.Group(), up = new T.Group(), head = new T.Group(); g.add(up);
  const suit = std({ color: c.suit, roughness: 0.82 }), skin = std({ color: c.skin, roughness: 0.55 }), hair = std({ color: c.hair, roughness: 0.75 }), dark = std({ color: '#191614', roughness: 0.35 }), white = std({ color: c.shirt, roughness: 0.75, side: T.DoubleSide });
  const lapm = std({ color: new T.Color(c.suit).multiplyScalar(1.35), roughness: 0.75, side: T.DoubleSide });
  const add = (p, geo, m) => { const k = new T.Mesh(geo, m); k.castShadow = true; k.receiveShadow = true; p.add(k); return k; };
  add(up, torsoGeo(), suit); add(up, shirtGeo(), white); add(up, lapelGeo(1), lapm); add(up, lapelGeo(-1), lapm);
  if (c.tie) add(up, tieGeo(), std({ color: c.tie, roughness: 0.5, side: T.DoubleSide }));
  for (const y of [1.085, 0.99]) add(up, new T.SphereGeometry(0.011, 12, 8), dark).position.set(0.012, y, radius(y) * DZ + 0.002);
  if (c.pin) { const p = add(up, new T.CylinderGeometry(0.013, 0.013, 0.006, 20), std({ color: '#f2b632', metalness: 0.8, roughness: 0.25 })); p.rotation.x = Math.PI / 2; p.position.set(0.098, 1.37, radius(1.37) * DZ * 0.87 + 0.012); }
  const neck = add(up, new T.CylinderGeometry(0.05, 0.056, 0.12, 20), skin); neck.position.y = 1.54;
  const collar = add(up, new T.CylinderGeometry(0.0555, 0.063, 0.042, 28, 1, true), white); collar.position.set(0, 1.508, 0.002); collar.rotation.x = 0.14;
  for (const s of [-1, 1]) { const w = add(up, new RoundedBoxGeometry(0.036, 0.05, 0.007, 2, 0.003), white); w.position.set(s * 0.024, 1.482, 0.071); w.rotation.set(-0.35, s * 0.3, s * 0.55); }
  if (c.tie) { const k = add(up, new RoundedBoxGeometry(0.03, 0.032, 0.02, 3, 0.008), std({ color: c.tie, roughness: 0.5 })); k.position.set(0, 1.475, 0.079); k.rotation.x = -0.3; }
  head.position.set(0, 1.6, 0.012); up.add(head);
  const H = new T.Group(); H.position.y = 0.105; head.add(H);
  add(H, headGeo(), skin); add(H, hairGeo(c.long), hair);
  const eyes = [];
  for (const s of [-1, 1]) {
    const w = add(H, new T.SphereGeometry(0.0155, 16, 12), std({ color: '#fbfaf7', roughness: 0.25 })); w.scale.set(1.1, 0.78, 0.42); w.position.set(s * 0.041, 0.006, 0.1085);
    const e = add(H, new T.SphereGeometry(0.0108, 16, 12), dark); e.scale.z = 0.45; e.position.set(s * 0.04, 0.006, 0.114); eyes.push(w, e);
    const b = add(H, new T.CapsuleGeometry(0.0046, 0.027, 4, 8), hair); b.rotation.z = Math.PI / 2 + s * 0.05; b.position.set(s * 0.042, 0.035, 0.112);
    const ear = add(H, new T.SphereGeometry(0.021, 14, 10), skin); ear.scale.set(0.5, 1, 0.7); ear.position.set(s * 0.109, -0.002, -0.004);
    const sh = add(up, new T.SphereGeometry(0.064, 22, 18), suit); sh.position.set(s * 0.188, 1.392, 0); sh.scale.set(0.95, 1, 0.98);
  }
  const nose = add(H, new T.SphereGeometry(0.0145, 14, 12), skin); nose.scale.set(0.85, 1.35, 1); nose.position.set(0, -0.02, 0.122);
  const mouth = add(H, new T.TorusGeometry(0.045, 0.0036, 8, 20, 0.85), std({ color: '#a4574a', roughness: 0.6 })); mouth.rotation.set(0.12, 0, -Math.PI / 2 - 0.425); mouth.position.set(0, -0.018, 0.113);
  // limbs: two-bone chains placed by simple inverse kinematics
  const limb = (r1, r2, m) => [add(g, new T.CapsuleGeometry(r1, 1, 6, 16), m), add(g, new T.CapsuleGeometry(r2, 1, 6, 16), m), add(g, new T.SphereGeometry(r1 * 0.98, 16, 12), m)];
  const arms = [-1, 1].map((s) => { const k = limb(0.052, 0.044, suit); k.forEach((m) => up.add(m)); const hand = new T.Group(); up.add(hand);
    const palm = add(hand, new T.SphereGeometry(0.042, 18, 14), skin); palm.scale.set(0.8, 1.15, 0.5); const fing = add(hand, new T.CapsuleGeometry(0.026, 0.05, 6, 12), skin); fing.scale.set(1.15, 1, 0.55); fing.position.y = 0.055; const th = add(hand, new T.CapsuleGeometry(0.0115, 0.032, 4, 8), skin); th.position.set(-s * 0.036, 0.012, 0.004); th.rotation.z = s * 0.6;
    const cuff = add(up, new T.CylinderGeometry(0.039, 0.039, 0.03, 20), white); return { s, k, hand, cuff, t: V(s * 0.25, 0.86, 0.05) }; });
  const trous = std({ color: new T.Color(c.suit).multiplyScalar(0.9), roughness: 0.85 });
  const legs = c.legs === false ? [] : [-1, 1].map((s) => { const k = limb(0.083, 0.063, trous); const f = add(g, new RoundedBoxGeometry(0.095, 0.075, 0.27, 4, 0.035), dark); return { s, k, f }; });
  const bone = (m, a, b, r) => { v3.subVectors(b, a); const L = v3.length() || 1e-4; m.position.copy(a).addScaledVector(v3, 0.5); m.quaternion.setFromUnitVectors(Y, v3.divideScalar(L)); m.scale.set(1, L / (1 + 2 * r) , 1); };
  const ik = (A, B, l1, l2, pole, out) => { v1.subVectors(B, A); let d = v1.length(); const max = (l1 + l2) * 0.998; if (d > max) { B.copy(A).addScaledVector(v1.normalize(), max); d = max; } else v1.normalize();
    const c0 = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1); v2.copy(pole).addScaledVector(v1, -pole.dot(v1)).normalize(); return out.copy(A).addScaledVector(v1, c0 * l1).addScaledVector(v2, Math.sqrt(1 - c0 * c0) * l1); };
  const E = V(), S = V(), B = V(), P = V();
  const me = { g, head, up,
    // hand target in the chest's own space; face = which way the palm turns
    arm(side, x, y, z, roll = 0) { const a = arms[side > 0 ? 1 : 0]; S.set(a.s * 0.2, 1.385, 0); B.set(x, y, z); P.set(a.s * 0.7, -0.8, -0.45); ik(S, B, 0.29, 0.275, P, E);
      bone(a.k[0], S, E, 0.052); bone(a.k[1], E, B, 0.044); a.k[2].position.copy(E); v3.subVectors(B, E).normalize(); a.hand.quaternion.setFromUnitVectors(Y, v3); a.hand.rotateY(roll); a.hand.position.copy(B).addScaledVector(v3, 0.045); a.cuff.position.copy(B).addScaledVector(v3, 0.004); a.cuff.quaternion.setFromUnitVectors(Y, v3); return me; },
    leg(side, fx, fz, fy = 0, hipY = 0.86, hipZ = 0) { const a = legs[side > 0 ? 1 : 0]; if (!a) return me; S.set(a.s * 0.09, hipY, hipZ); B.set(fx, fy + 0.1, fz); P.set(a.s * 0.12, 0.1, 1); ik(S, B, 0.43, 0.42, P, E); bone(a.k[0], S, E, 0.083); bone(a.k[1], E, B, 0.063); a.k[2].position.copy(E); a.f.position.set(B.x, fy + 0.038, B.z + 0.06); return me; },
    stand() { up.position.set(0, 0, 0); up.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); me.leg(-1, -0.1, 0, 0, 0.944).leg(1, 0.1, 0, 0, 0.944).arm(-1, -0.27, 0.85, 0.06).arm(1, 0.27, 0.85, 0.06); return me; },
    // seat height s (0 = standing, 1 = sitting)
    sit(s = 1, seat = 0.47) { const d = (0.86 - seat) * s; up.position.set(0, -d, -0.04 * s); for (const k of [-1, 1]) me.leg(k, k * 0.11, 0.42 * s, 0, 0.86 - d, -0.04 * s); return me; },
    rest() { me.arm(-1, -0.17, 1.1, 0.36).arm(1, 0.17, 1.1, 0.36); return me; },
    walk(ph) { up.position.y = Math.abs(Math.sin(ph)) * 0.02 - 0.02; for (const k of [-1, 1]) { const q = ph + (k > 0 ? Math.PI : 0); me.leg(k, k * 0.09, Math.sin(q) * 0.3, Math.max(0, Math.cos(q)) * 0.1, 0.89); me.arm(k, k * 0.27, 0.87, -Math.sin(q) * 0.2 + 0.04); } return me; },
    look(yaw, pitch = 0) { head.rotation.set(pitch, yaw, 0); return me; },
    alive(t, talk = 0) { const b = (t * 0.27 + (c.ph || 0)) % 1; const s = b > 0.965 ? 0.1 : 1; eyes[0].scale.y = eyes[2].scale.y = 0.78 * s; eyes[1].scale.y = eyes[3].scale.y = s; mouth.scale.z = 1 + talk * 0.5; mouth.scale.x = 1 + talk * 0.14 * Math.abs(Math.sin(t * 9) * Math.sin(t * 5.3 + 1)); up.scale.setScalar(1 + Math.sin(t * 1.7 + (c.ph || 0)) * 0.0025); return me; } };
  me.stand(); if (o.scale) g.scale.setScalar(o.scale); return me;
}
// the office itself: an invented figure, never a real person
export const lead = () => person({ suit: '#202a44', tie: '#a3123f', hair: '#8f8a86', skin: '#dba680', pin: true, ph: 0.3 });

/* ---------- flags and screens ---------- */
export function flag(w = 1.5, h = 0.75, cols = ['#d90012', '#0033a0', '#f2a800'], pole = 2.6) {
  const g = new T.Group(), metal = std({ color: '#c9a24a', metalness: 0.85, roughness: 0.3 });
  const p = new T.Mesh(new T.CylinderGeometry(0.018, 0.022, pole, 16), metal); p.position.y = pole / 2; p.castShadow = true; g.add(p);
  const k = new T.Mesh(new T.SphereGeometry(0.045, 16, 12), metal); k.position.y = pole + 0.03; g.add(k);
  const geo = new T.PlaneGeometry(w, h, 24, 10); geo.translate(w / 2, 0, 0);
  const cloth = new T.Mesh(geo, std({ side: T.DoubleSide, roughness: 0.65, map: canvasTex(8, 96, (c, W, H) => cols.forEach((x, i) => { c.fillStyle = x; c.fillRect(0, (H / cols.length) * i, W, H / cols.length + 1); })) })); cloth.position.y = pole - h / 2 - 0.06; cloth.castShadow = true; g.add(cloth);
  const base = geo.attributes.position.array.slice();
  g.wave = (t, droop = 0, amp = 0.09) => { const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], u = x / w;
    const X = x * (1 - droop * 0.72), z = Math.sin(u * 7 - t * 3 + y) * amp * u * (droop ? 0.9 : 1) + (droop ? Math.sin(u * 16) * 0.075 * droop : 0); a.setXYZ(i, X, y - droop * u * u * h * 0.75, z); } a.needsUpdate = true; geo.computeVertexNormals(); };
  g.wave(0); return g;
}
export function screen(w, h, px = 1024) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round((px * h) / w); const x = c.getContext('2d'), tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const g = new T.Group(), f = box(w + 0.14, h + 0.14, 0.08, std({ color: '#15181f', roughness: 0.4 }), 0.03), m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.z = 0.046; g.add(f, m);
  let key = null; g.draw = (k, fn) => { if (k === key) return; key = k; x.clearRect(0, 0, c.width, c.height); fn(x, c.width, c.height); tex.needsUpdate = true; }; return g;
}
export const font = (px, w = 700) => `${w} ${px}px "Noto Sans Armenian","Noto Sans",system-ui,sans-serif`;
export function fit(x, s, px, max, w = 700) { x.font = font(px, w); const m = x.measureText(s).width; if (m > max) x.font = font((px * max) / m, w); }

/* ---------- the chamber ---------- */
export const ROWS = [15, 18, 21, 24, 27]; // 105 seats
export function chamber() {
  const g = new T.Group(), W = wood(), W2 = wood('#7d583c', '#5d3d27', [3, 1]), gold = std({ color: '#c9a24a', metalness: 0.8, roughness: 0.3 }), wall = std({ color: '#ece4d8', roughness: 0.9 }), carpet = std({ color: '#6b2233', roughness: 0.95 });
  const ZC = 1.2, ARC = 1.3, seats = [];
  const ring = (r0, r1, h, a, m) => { const s = new T.Shape(); s.absarc(0, 0, r1, Math.PI / 2 - a, Math.PI / 2 + a, false); s.absarc(0, 0, r0, Math.PI / 2 + a, Math.PI / 2 - a, true); const e = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 64 }); e.rotateX(Math.PI / 2); e.translate(0, h, 0); const k = new T.Mesh(e, m); k.position.z = ZC; k.receiveShadow = k.castShadow = true; return k; };
  const floor = new T.Mesh(new T.CircleGeometry(16, 80), carpet); floor.rotation.x = -Math.PI / 2; floor.position.z = ZC; floor.receiveShadow = true; g.add(floor);
  const R0 = 4.9, DR = 1.28, DH = 0.24;
  ROWS.forEach((n, i) => { const r = R0 + i * DR, y = i * DH; if (i) g.add(ring(r - 0.82, 15, DH * i + 0.001 * i, 1.75, carpet));
    const d = ring(r - 0.62, r - 0.56, 0.74, ARC + 0.07, W); d.position.y = y; g.add(d); const top = ring(r - 0.66, r - 0.18, 0.045, ARC + 0.08, W2); top.position.y = y + 0.74; g.add(top);
    for (let k = 0; k < n; k++) { const a = lerp(-ARC, ARC, (k + 0.5) / n); seats.push({ a, r, y, row: i, x: Math.sin(a) * (r + 0.12), z: Math.cos(a) * (r + 0.12) + ZC }); } });
  // seated members, drawn as instances
  const r = rnd(5), N = seats.length, M = new T.Matrix4(), q = new T.Quaternion(), s1 = V(1, 1, 1), col = new T.Color();
  const sleeve = (s) => { const a = new T.CapsuleGeometry(0.052, 0.22, 4, 10); a.rotateX(-0.55); a.translate(s * 0.225, 1.27, 0.07); const b = new T.CapsuleGeometry(0.044, 0.2, 4, 10); b.rotateX(-1.35); b.rotateY(-s * 0.35); b.translate(s * 0.19, 1.16, 0.25); const c = new T.SphereGeometry(0.064, 14, 10); c.translate(s * 0.188, 1.392, 0); return [a, b, c]; };
  const parts = { suit: mergeGeometries([torsoGeo(), ...sleeve(-1), ...sleeve(1)].map((x) => x.toNonIndexed())), shirt: shirtGeo(), tie: tieGeo(),
    skin: mergeGeometries([headGeo().translate(0, 1.705, 0.012), new T.CylinderGeometry(0.05, 0.056, 0.12, 14).translate(0, 1.54, 0), new T.SphereGeometry(0.0145, 8, 8).translate(0, 1.685, 0.134), new T.SphereGeometry(0.045, 10, 8).translate(0.14, 1.145, 0.375), new T.SphereGeometry(0.045, 10, 8).translate(-0.14, 1.145, 0.375)].map((x) => x.toNonIndexed())),
    eyes: mergeGeometries([-1, 1].map((s) => new T.SphereGeometry(0.0105, 8, 8).translate(s * 0.041, 1.711, 0.126))), hairS: hairGeo(false).translate(0, 1.705, 0.012), hairL: hairGeo(true).translate(0, 1.705, 0.012),
    chair: mergeGeometries([new RoundedBoxGeometry(0.5, 0.75, 0.1, 3, 0.05).translate(0, 1.2, -0.24), new RoundedBoxGeometry(0.5, 0.1, 0.46, 3, 0.04).translate(0, 0.86, -0.02)].map((x) => x.index ? x.toNonIndexed() : x)) };
  const inst = {}; for (const k in parts) { const m = k === 'shirt' ? std({ color: '#f4f3ef', side: T.DoubleSide }) : k === 'tie' ? std({ side: T.DoubleSide, roughness: 0.5 }) : k === 'eyes' ? std({ color: '#191614' }) : k === 'chair' ? std({ color: '#7c5338', roughness: 0.6 }) : std({ roughness: k === 'skin' ? 0.55 : 0.82 }); const I = new T.InstancedMesh(parts[k], m, N); I.castShadow = k === 'suit' || k === 'skin'; I.receiveShadow = true; I.frustumCulled = false; inst[k] = I; g.add(I); }
  const ZERO = new T.Matrix4().makeScale(0, 0, 0), down = -0.42;
  seats.forEach((s, i) => { s.yaw = s.a + Math.PI; s.long = r() < 0.36; s.suit = SUITS[Math.floor(r() * SUITS.length)]; s.skin = SKINS[Math.floor(r() * 4)]; s.hair = HAIRS[Math.floor(r() * 6)]; s.tie = ['#7d1c36', '#2d4b8a', '#3b3f4a', '#b08433', '#3f6d5c'][Math.floor(r() * 5)]; s.tw = (r() - 0.5) * 0.25;
    for (const k of ['suit', 'skin']) inst[k].setColorAt(i, col.set(s[k])); inst.tie.setColorAt(i, col.set(s.tie)); inst.hairS.setColorAt(i, col.set(s.hair)); inst.hairL.setColorAt(i, col.set(s.hair)); });
  const place = (i, show = true) => { const s = seats[i]; q.setFromAxisAngle(Y, s.yaw + s.tw * 0); M.compose(V(s.x, s.y + down, s.z), q, s1); inst.chair.setMatrixAt(i, M); const Z = show ? M : ZERO;
    for (const k of ['suit', 'shirt', 'skin', 'eyes']) inst[k].setMatrixAt(i, Z); inst.tie.setMatrixAt(i, s.long ? ZERO : Z); inst.hairS.setMatrixAt(i, s.long ? ZERO : Z); inst.hairL.setMatrixAt(i, s.long ? Z : ZERO); for (const k in inst) inst[k].instanceMatrix.needsUpdate = true; };
  seats.forEach((_, i) => place(i));
  // one lamp per seat
  const lampG = new T.CircleGeometry(0.135, 28); lampG.rotateX(-Math.PI / 2); const lamps = new T.InstancedMesh(lampG, new T.MeshBasicMaterial({ toneMapped: false }), N); lamps.frustumCulled = false; g.add(lamps);
  seats.forEach((s, i) => { M.compose(V(Math.sin(s.a) * (s.r - 0.43), s.y + 0.792, Math.cos(s.a) * (s.r - 0.43) + ZC), q.identity(), s1); lamps.setMatrixAt(i, M); lamps.setColorAt(i, col.set('#3a2a20')); });
  const lamp = (fn) => { for (let i = 0; i < N; i++) lamps.setColorAt(i, col.set(fn(i, seats[i]))); lamps.instanceColor.needsUpdate = true; };
  // presidium
  const p1 = box(9.4, 0.5, 4.2, W, 0.03); p1.position.set(0, 0.25, -2.6); const p2 = box(5.6, 0.45, 2.7, W2, 0.03); p2.position.set(0, 0.72, -3.25); g.add(p1, p2);
  const st1 = box(1.6, 0.25, 0.4, W2); st1.position.set(-3.6, 0.125, -0.35); g.add(st1);
  const front = box(4.6, 1.02, 0.12, W, 0.02); front.position.set(0, 1.44, -2.25); const top = box(4.8, 0.06, 0.72, W2, 0.02); top.position.set(0, 1.79, -2.5); g.add(front, top);
  for (let i = -3; i <= 3; i++) { const l = box(0.03, 0.8, 0.03, gold, 0.01); l.position.set(i * 0.65, 1.42, -2.18); g.add(l); }
  const low = box(3.6, 0.95, 0.1, W2, 0.02); low.position.set(0, 0.97, -1.0); const lowt = box(3.8, 0.05, 0.6, W, 0.02); lowt.position.set(0, 1.46, -1.2); g.add(low, lowt);
  const chairM = std({ color: '#7a2438', roughness: 0.55 }); for (const [x, h] of [[0, 1.5], [-1.5, 1.15], [1.5, 1.15]]) { const c = box(0.66, h, 0.14, chairM, 0.07); c.position.set(x, 1.0 + h / 2, -3.5); c.userData.x = x; const b = box(0.74, h + 0.08, 0.08, W, 0.05); b.position.set(x, 1.0 + h / 2, -3.58); g.add(c, b); }
  const mic = (x) => { const m = new T.Group(), a = new T.Mesh(new T.CylinderGeometry(0.006, 0.006, 0.34, 8), std({ color: '#222' })); a.rotation.x = 0.35; a.position.y = 0.16; const b = new T.Mesh(new T.CapsuleGeometry(0.014, 0.03, 4, 10), std({ color: '#222' })); b.position.set(0, 0.32, 0.06); const l = new T.Mesh(new T.TorusGeometry(0.017, 0.005, 8, 20), new T.MeshBasicMaterial({ color: '#ff3b30', toneMapped: false })); l.position.set(0, 0.295, 0.05); l.rotation.x = Math.PI / 2; m.add(a, b, l); m.position.set(x, 1.82, -2.32); m.rotation.y = Math.PI; g.add(m); return l; };
  const micL = mic(-0.32);
  // walls
  const back = box(27.6, 8.4, 0.3, wall); back.position.set(0, 4.2, -4.6); g.add(back); const pan = box(8.6, 5.2, 0.12, W, 0.02); pan.position.set(0, 3.1, -4.4); g.add(pan);
  for (let i = -5; i <= 5; i++) { const l = box(0.05, 5.1, 0.06, W2, 0.01); l.position.set(i * 0.82, 3.1, -4.32); g.add(l); }
  for (const s of [-1, 1]) { const c = new T.Mesh(new T.CylinderGeometry(0.27, 0.3, 8, 32), wall); c.position.set(s * 5.3, 4, -4.2); c.castShadow = true; g.add(c); const k = box(0.8, 0.25, 0.8, gold); k.position.set(s * 5.3, 7.6, -4.2); g.add(k); }
  const cyl = new T.Mesh(new T.CylinderGeometry(14.2, 14.2, 8.4, 120, 1, true), std({ color: '#e6dccd', roughness: 0.92, side: T.BackSide })); cyl.position.set(0, 4.2, ZC); g.add(cyl);
  const pil = new T.InstancedMesh(new RoundedBoxGeometry(0.5, 6.6, 0.25, 2, 0.05), W2, 19); for (let i = 0; i < 19; i++) { const a = lerp(-1.75, 1.75, i / 18); q.setFromAxisAngle(Y, a); M.compose(V(Math.sin(a) * 14, 3.9, Math.cos(a) * 14 + ZC), q, s1); pil.setMatrixAt(i, M); } g.add(pil);
  const ceil = new T.Mesh(new T.CircleGeometry(16, 64), std({ color: '#f6f1e8', side: T.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, 8.4, ZC); g.add(ceil);
  for (const [R, w] of [[5.4, 0.16], [8.6, 0.1]]) { const t = new T.Mesh(new T.TorusGeometry(R, w, 10, 90), new T.MeshBasicMaterial({ color: '#fff3d6' })); t.rotation.x = Math.PI / 2; t.position.set(0, 8.2, ZC + 1.5); g.add(t); }
  const board = screen(5.2, 1.75, 1280); board.position.set(0, 4.3, -4.22); g.add(board);
  const f1 = flag(1.15, 0.6, undefined, 2.7); f1.position.set(3.15, 0.95, -3.85); f1.rotation.y = 0.15; f1.wave(1, 0.75); g.add(f1);
  for (const [x, o] of [[-1.5, { suit: '#3a3f4c', long: true, hair: '#4a3426', tie: null, ph: 0.6 }], [1.5, { suit: '#2a3346', hair: '#2b1d16', tie: '#2d4b8a', ph: 0.1 }]]) { const a = person({ ...o, legs: false }); a.g.position.set(x, 0.95, -3.12); a.sit(1, 0.62).rest(); g.add(a.g); }
  return { g, seats, place, lamp, board, micL, flag: f1, DESK: V(0, 0.95, -3.0), down, N };
}
// a member who can stand up at seat i
export function member(h, i) { const s = h.seats[i], p = person({ suit: s.suit, skin: s.skin, hair: s.hair, tie: s.long ? null : s.tie, long: s.long, legs: false, ph: i % 7 / 7 }); p.g.position.set(s.x, s.y, s.z); p.g.rotation.y = s.yaw; h.g.add(p.g); p.g.visible = false;
  p.rise = (k) => { p.up.position.y = lerp(h.down, 0, k); return p; }; p.on = (v) => { if (p.g.visible !== v) { p.g.visible = v; h.place(i, !v); } }; return p; }
export function rings(color, n = 3) { const g = new T.Group(); for (let i = 0; i < n; i++) g.add(new T.Mesh(new T.TorusGeometry(1, 0.035, 8, 48), new T.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthWrite: false }))); g.pulse = (t, k) => g.children.forEach((m, i) => { const u = (t * 0.7 + i / n) % 1; m.scale.setScalar(0.14 + u * 0.42); m.material.opacity = k * (1 - u) * 0.9; m.visible = k > 0.01; }); return g; }

/* ---------- card with text, always readable ---------- */
export function card(w, h, draw, o = {}) { const t = canvasTex(Math.round(w * (o.res || 420)), Math.round(h * (o.res || 420)), draw); const m = new T.Mesh(new T.PlaneGeometry(w, h), o.lit ? std({ map: t, roughness: 0.8, side: T.DoubleSide }) : new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, side: T.DoubleSide })); m.castShadow = !!o.lit; return m; }
export function paper(x, w, h, lines = 7) { x.fillStyle = '#fffdf8'; x.fillRect(0, 0, w, h); x.fillStyle = '#8a1538'; x.fillRect(w * 0.12, h * 0.08, w * 0.45, h * 0.035); x.fillStyle = '#b9b3aa'; for (let i = 0; i < lines; i++) x.fillRect(w * 0.12, h * (0.18 + i * 0.075), w * (i % 3 === 2 ? 0.5 : 0.76), h * 0.018); }
export function trees(list, seed = 3) { const g = new T.Group(), r = rnd(seed), leaf = ['#4d7c46', '#5f8d4c', '#3f6b40'].map((c) => std({ color: c, roughness: 0.95 })), bark = std({ color: '#6b4a35' }); for (const [x, z, s = 1] of list) { const t = new T.Group(), k = new T.Mesh(new T.CylinderGeometry(0.12, 0.2, 1.8, 10), bark); k.position.y = 0.9; t.add(k); for (let i = 0; i < 17; i++) { const R = 0.42 + r() * 0.42, gg = new T.SphereGeometry(R, 22, 16), pp = gg.attributes.position, o = r() * 9; for (let j = 0; j < pp.count; j++) { const a = pp.getX(j), b2 = pp.getY(j), c2 = pp.getZ(j), n = 1 + 0.09 * Math.sin(a * 17 / R * 0.5 + o) * Math.sin(b2 * 15 / R * 0.5) + 0.08 * Math.sin(c2 * 19 / R * 0.5 + o); pp.setXYZ(j, a * n, b2 * n, c2 * n); } gg.computeVertexNormals(); const b = new T.Mesh(gg, leaf[i % 3]), an = r() * 6.3, hh = r(), rad = (1 - Math.abs(hh - 0.35) * 1.1) * 0.95; b.position.set(Math.cos(an) * rad, 2.05 + hh * 2.1, Math.sin(an) * rad); b.castShadow = b.receiveShadow = true; t.add(b); } t.position.set(x, 0, z); t.scale.setScalar(s); g.add(t); } return g; }
export function sky(top, mid, low) { const m = new T.Mesh(new T.SphereGeometry(180, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { a: { value: new T.Color(top) }, b: { value: new T.Color(mid) }, c: { value: new T.Color(low) } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b,c;varying vec3 p;void main(){float h=p.y;vec3 k=h<.12?mix(c,b,smoothstep(-.02,.12,h)):mix(b,a,smoothstep(.12,.6,h));gl_FragColor=vec4(k,1.);\n#include <colorspace_fragment>\n}' })); return m; }
// a parliament building in warm stone, inspired by the one on Baghramyan Avenue
export function building() { const g = new T.Group(), stone = std({ color: '#e0bd9b', roughness: 0.9 }), pale = std({ color: '#f0dcc4', roughness: 0.85 }), glass = std({ color: '#3b4a60', roughness: 0.15, metalness: 0.4, emissive: '#ffb860', emissiveIntensity: 0.14 }), door = wood('#5c3a24', '#3f2616');
  const b = (w, h, d, m, x, y, z, r = 0.04) => { const k = box(w, h, d, m, r); k.position.set(x, y, z); g.add(k); return k; };
  for (let i = 0; i < 6; i++) b(17 - i * 0.7, 0.2, 5.4 - i * 0.6, pale, 0, 0.1 + i * 0.2, 4.2 - i * 0.18);
  b(44, 8.6, 9, stone, 0, 5.2, -4); b(44.6, 0.5, 9.6, pale, 0, 9.6, -4); b(44.4, 0.9, 9.3, pale, 0, 0.7, -4); b(15.4, 10.2, 10, stone, 0, 6, -3.4);
  const win = new T.InstancedMesh(new RoundedBoxGeometry(1.15, 2.2, 0.14, 2, 0.03), glass, 28), fr = new T.InstancedMesh(new RoundedBoxGeometry(1.5, 2.65, 0.12, 2, 0.04), pale, 28), M = new T.Matrix4(); let n = 0; for (const s of [-1, 1]) for (let i = 0; i < 7; i++) for (const y of [3.2, 7]) { M.makeTranslation(s * (9 + i * 1.95), y, 0.56); win.setMatrixAt(n, M); M.makeTranslation(s * (9 + i * 1.95), y, 0.51); fr.setMatrixAt(n++, M); } g.add(fr, win);
  const cg = new T.CylinderGeometry(0.4, 0.47, 7.6, 28), cols = new T.InstancedMesh(cg, pale, 8); for (let i = 0; i < 8; i++) { const x = -6.3 + i * 1.8; M.makeTranslation(x, 5.05, 3.2); cols.setMatrixAt(i, M); b(1.1, 0.28, 1.1, pale, x, 8.95, 3.2); b(1.15, 0.22, 1.15, pale, x, 1.3, 3.2); } cols.castShadow = cols.receiveShadow = true; g.add(cols);
  b(14.6, 1.25, 2.2, pale, 0, 9.7, 2.9); b(15.2, 0.35, 2.7, pale, 0, 10.45, 2.9); b(12.4, 1.5, 1.6, stone, 0, 11.3, 2.2); for (const x of [-3.6, 0, 3.6]) { b(1.7, 3.7, 0.16, door, x, 3.1, 1.68); b(1.5, 1.3, 0.14, glass, x, 6.6, 1.68); }
  const f = flag(3.2, 1.6, undefined, 4.6); f.position.set(0, 12, 2); f.scale.setScalar(1.15); g.add(f); g.flag = f; return g; }
