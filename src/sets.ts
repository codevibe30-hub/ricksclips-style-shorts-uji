// Painted 3D world built by code (kit method): every house, stall and prop is a small
// function, painted textures of 3-5 tones, plum ink edges, real warm lights.
import * as THREE from "three";
import { hash, makeCanvas } from "./anim";

export const INK = "#2b1b24";
const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, rough = 0.85): THREE.MeshStandardMaterial {
  const key = color + rough;
  const hit = matCache.get(key);
  if (hit) return hit;
  const [c, g] = makeCanvas(256, 256);
  g.fillStyle = color; g.fillRect(0, 0, 256, 256);
  const seed = [...color].reduce((a, ch) => a + ch.charCodeAt(0), 0);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = i % 2 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.07)";
    g.beginPath();
    g.ellipse(hash(seed + i) * 256, hash(seed + i * 3) * 256, 18 + hash(i) * 46, 10 + hash(i * 7) * 26, hash(i * 2) * 3, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 500; i++) {
    g.fillStyle = i % 2 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.10)";
    g.fillRect(hash(seed * 2 + i) * 256, hash(seed + i * 5) * 256, 3, 3);
  }
  const tex = new THREE.CanvasTexture(c as HTMLCanvasElement);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: 0.02 });
  matCache.set(key, m);
  return m;
}
const flat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 0.7 });

function inkEdges(mesh: THREE.Mesh) {
  const e = new THREE.LineSegments(
    new THREE.EdgesGeometry(mesh.geometry as THREE.BufferGeometry, 30),
    new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.55 }),
  );
  mesh.add(e);
}
export function box(parent: THREE.Object3D, w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, rz = 0, rx = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
  m.position.set(x, y, z); m.rotation.z = rz; m.rotation.x = rx;
  m.castShadow = m.receiveShadow = true; inkEdges(m); parent.add(m); return m;
}
export function cyl(parent: THREE.Object3D, r0: number, r1: number, h: number, color: string, x = 0, y = 0, z = 0, rz = 0, rx = 0, seg = 20) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat(color));
  m.position.set(x, y, z); m.rotation.z = rz; m.rotation.x = rx;
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
export function sph(parent: THREE.Object3D, r: number, color: string, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), mat(color)) as THREE.Mesh;
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
export function cone(parent: THREE.Object3D, r: number, h: number, color: string, x = 0, y = 0, z = 0, seg = 4) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(color));
  m.position.set(x, y, z); m.rotation.y = Math.PI / 4;
  m.castShadow = m.receiveShadow = true; inkEdges(m); parent.add(m); return m;
}
export function sign(parent: THREE.Object3D, text: string, w: number, h: number, bg: string, fg: string, x: number, y: number, z: number) {
  const [c, g] = makeCanvas(1024, Math.round(1024 * h / w));
  g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = fg; g.lineWidth = 14; g.strokeRect(14, 14, c.width - 28, c.height - 28);
  g.fillStyle = fg; g.textAlign = "center"; g.textBaseline = "middle";
  let size = c.height * 0.52;
  g.font = `800 ${size}px Montserrat, Arial, sans-serif`;
  while (g.measureText(text).width > c.width - 90 && size > 20) { size -= 6; g.font = `800 ${size}px Montserrat, Arial, sans-serif`; }
  g.fillText(text, c.width / 2, c.height / 2 + 4);
  const tex = new THREE.CanvasTexture(c as HTMLCanvasElement); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  m.position.set(x, y, z); m.receiveShadow = true; parent.add(m); return m;
}
export function backdrop(parent: THREE.Object3D, top: string, mid: string, bot: string, z = -14) {
  const [c, g] = makeCanvas(64, 512);
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, bot);
  g.fillStyle = gr; g.fillRect(0, 0, 64, 512);
  const tex = new THREE.CanvasTexture(c as HTMLCanvasElement); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
  m.position.set(0, 8, z); parent.add(m); return m;
}
export function cloud(parent: THREE.Object3D, x: number, y: number, z: number, s = 1, color = "#ffffff") {
  const g = new THREE.Group();
  sph(g, 0.55, color, 0, 0, 0, 1.5, 0.62, 0.7); sph(g, 0.42, color, 0.62, 0.12, 0, 1.3, 0.6, 0.7); sph(g, 0.38, color, -0.62, 0.08, 0, 1.3, 0.6, 0.7);
  g.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) { mm.castShadow = false; mm.material = flat(color); } });
  g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g); return g;
}
export function tree(parent: THREE.Object3D, x: number, z: number, s = 1, leaf = "#2e9e4f") {
  const g = new THREE.Group();
  cyl(g, 0.09, 0.14, 1.5, "#7a4a2a", 0, 0.75, 0);
  sph(g, 0.85, leaf, 0, 2.0, 0, 1.15, 0.95, 1); sph(g, 0.6, "#37b75c", 0.62, 1.65, 0.15); sph(g, 0.55, "#268a43", -0.6, 1.7, -0.1);
  for (let i = 0; i < 6; i++) sph(g, 0.09, "#ffb02e", Math.sin(i * 2.4) * 0.8, 1.75 + hash(i) * 0.7, 0.55);
  g.position.set(x, 0, z); g.scale.setScalar(s); parent.add(g); return g;
}
export function banana(parent: THREE.Object3D, x: number, z: number, s = 1) {
  const g = new THREE.Group();
  cyl(g, 0.07, 0.11, 1.9, "#5da24a", 0, 0.95, 0);
  for (let i = 0; i < 7; i++) {
    const leaf = box(g, 1.5, 0.05, 0.34, i % 2 ? "#35b558" : "#2a9d4a", 0, 0, 0);
    leaf.geometry.translate(0.75, 0, 0);
    leaf.position.set(0, 1.95, 0); leaf.rotation.y = (i / 7) * Math.PI * 2; leaf.rotation.z = 0.5;
  }
  sph(g, 0.16, "#ffd23e", 0.25, 1.55, 0.15, 0.8, 1.3, 0.8);
  g.position.set(x, 0, z); g.scale.setScalar(s); parent.add(g); return g;
}
export function house(parent: THREE.Object3D, x: number, z: number, w: number, h: number, wall: string, roof: string) {
  const g = new THREE.Group();
  box(g, w, h, 1.6, wall, 0, h / 2, 0);
  const r = cone(g, w * 0.78, h * 0.52, roof, 0, h + h * 0.26, 0, 4); r.scale.z = 0.62;
  box(g, 0.62, 1.15, 0.08, "#6b3f22", -w * 0.22, 0.58, 0.84);
  box(g, 0.66, 0.66, 0.08, "#bfe8ff", w * 0.24, h * 0.62, 0.84);
  box(g, 0.72, 0.08, 0.1, "#ffffff", w * 0.24, h * 0.62 + 0.37, 0.85);
  box(g, w * 0.9, 0.16, 0.5, "#8a5a32", 0, 0.08, 0.95);
  g.position.set(x, 0, z); parent.add(g); return g;
}
export function lamp(parent: THREE.Object3D, x: number, y: number, z: number, withLight = false, power = 14) {
  const g = new THREE.Group();
  cyl(g, 0.012, 0.012, 0.5, INK, 0, 0.25, 0);
  cone(g, 0.24, 0.2, "#37424e", 0, -0.02, 0, 20);
  const bulb = sph(g, 0.11, "#ffd27a", 0, -0.16, 0);
  bulb.material = new THREE.MeshStandardMaterial({ color: "#ffd27a", emissive: "#ff9a2a", emissiveIntensity: 2.6 });
  const [hc, hg] = makeCanvas(128, 128);
  const rg = hg.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, "rgba(255,205,130,0.85)"); rg.addColorStop(0.4, "rgba(255,160,70,0.25)"); rg.addColorStop(1, "rgba(255,120,40,0)");
  hg.fillStyle = rg; hg.fillRect(0, 0, 128, 128);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc as HTMLCanvasElement), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  halo.scale.set(1.5, 1.5, 1); halo.position.y = -0.16; g.add(halo);
  if (withLight) {
    const L = new THREE.PointLight("#ffb066", power, 11, 1.7);
    L.position.set(0, -0.2, 0.25); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -0.004;
    g.add(L);
  }
  g.position.set(x, y, z); parent.add(g); return g;
}
function ground(parent: THREE.Object3D, color: string, w = 46, d = 30, z = -4) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(color));
  (m.material as THREE.MeshStandardMaterial).map!.repeat.set(8, 6);
  m.rotation.x = -Math.PI / 2; m.position.set(0, 0, z); m.receiveShadow = true; parent.add(m); return m;
}
function stall(parent: THREE.Object3D, x: number, z: number, awnA: string, awnB: string, goods: string[]) {
  const g = new THREE.Group();
  box(g, 2.3, 0.95, 1.05, "#9a6a3e", 0, 0.48, 0);
  box(g, 2.45, 0.1, 1.2, "#c98d54", 0, 1.0, 0);
  for (const sx of [-1.05, 1.05]) cyl(g, 0.045, 0.045, 2.5, "#6b3f22", sx, 1.25, 0.45);
  for (let i = 0; i < 6; i++) box(g, 0.46, 0.06, 1.5, i % 2 ? awnA : awnB, -1.15 + i * 0.46, 2.52, 0.08, 0, 0.32);
  goods.forEach((col, i) => {
    const gx = -0.8 + (i % 4) * 0.53, gz = 0.22 - Math.floor(i / 4) * 0.45;
    box(g, 0.46, 0.22, 0.4, "#b07a42", gx, 1.16, gz);
    for (let j = 0; j < 5; j++) sph(g, 0.1, col, gx - 0.13 + (j % 3) * 0.13, 1.34 + Math.floor(j / 3) * 0.13, gz);
  });
  g.position.set(x, 0, z); parent.add(g); return g;
}

// ---------- the six sets (scene index 0..5), each built once at its own x offset ----------
export function buildSets(scene: THREE.Scene) {
  const sets: THREE.Group[] = [];
  const mk = (i: number) => { const g = new THREE.Group(); g.position.x = i * 40; scene.add(g); sets.push(g); return g; };

  // 0 GANG KAMPUNG pagi
  {
    const g = mk(0);
    backdrop(g, "#3fa9e0", "#aee3ff", "#ffe9c4");
    sph(g, 0.85, "#ffd23e", -4.6, 5.6, -12).material = new THREE.MeshBasicMaterial({ color: "#ffd23e", fog: false });
    cloud(g, 3.4, 5.4, -11, 1.3); cloud(g, -2.2, 6.3, -12, 1.0);
    ground(g, "#c9a876");
    for (let i = 0; i < 7; i++) box(g, 2.6, 0.05, 0.85, i % 2 ? "#b89468" : "#d4b586", 0, 0.026, 2.6 - i * 1.15);
    house(g, -3.6, -3.4, 3.0, 2.5, "#ffd9a0", "#c4452b");
    house(g, 3.7, -3.8, 3.2, 2.8, "#bfe3c8", "#8a4b2a");
    house(g, -0.4, -6.4, 3.6, 3.0, "#ffc4d1", "#a83a32");
    banana(g, -2.5, -1.6, 1.05); tree(g, 2.7, -1.9, 1.0);
    for (let i = 0; i < 5; i++) box(g, 0.09, 0.75, 0.06, "#ffffff", -2.9 + i * 0.42, 0.38, -0.7);
    box(g, 2.0, 0.08, 0.05, "#ffffff", -2.06, 0.62, -0.7);
    cyl(g, 0.06, 0.08, 4.6, "#5a4632", 3.1, 2.3, -2.6);
    box(g, 1.1, 0.08, 0.08, "#5a4632", 3.1, 4.25, -2.6);
    sign(g, "SUKAMAJU", 1.7, 0.42, "#1d7a4f", "#ffffff", -3.55, 1.95, -2.55);
    for (let i = 0; i < 8; i++) sph(g, 0.13, ["#ff5d8f", "#ffd23e", "#ff7a3c"][i % 3], -3.1 + i * 0.85, 0.16, 1.9 + (i % 2) * 0.35, 1, 0.75, 1);
  }
  // 1 WARUNG KOPI
  {
    const g = mk(1);
    backdrop(g, "#7a4a2e", "#a86a3e", "#c98d54", -7);
    ground(g, "#a97a4e", 30, 20, -1);
    box(g, 13, 6.4, 0.35, "#f2c98a", 0, 3.2, -3.6);
    box(g, 13, 0.5, 0.4, "#8a4b2a", 0, 5.1, -3.55);
    sign(g, "WARUNG KOPI BU TINI", 4.6, 0.72, "#c4452b", "#fff3d6", 0, 4.35, -3.38);
    box(g, 1.7, 1.5, 0.1, "#bfe8ff", -3.9, 2.9, -3.4);
    box(g, 1.8, 0.1, 0.12, "#6b3f22", -3.9, 3.68, -3.38); box(g, 0.1, 1.6, 0.12, "#6b3f22", -3.9, 2.9, -3.38);
    for (let s = 0; s < 2; s++) {
      box(g, 2.6, 0.09, 0.4, "#8a5a32", 3.4, 2.5 + s * 0.85, -3.3);
      for (let i = 0; i < 6; i++) cyl(g, 0.11, 0.11, 0.34, ["#ff5d5d", "#ffd23e", "#3ec6e0", "#7ed957", "#ff9f43", "#e0e6ee"][i], 2.35 + i * 0.42, 2.72 + s * 0.85, -3.3);
    }
    box(g, 5.6, 1.05, 1.1, "#9a6a3e", 0.4, 0.53, -2.2);
    box(g, 5.8, 0.1, 1.3, "#d9a866", 0.4, 1.1, -2.2);
    for (let i = 0; i < 4; i++) { cyl(g, 0.09, 0.07, 0.14, "#ffffff", -1.6 + i * 1.15, 1.22, -2.0); cyl(g, 0.075, 0.075, 0.03, "#4a2c17", -1.6 + i * 1.15, 1.3, -2.0); }
    for (const sx of [-2.6, 2.9]) { cyl(g, 0.34, 0.3, 0.09, "#c4452b", sx, 0.55, -0.9); cyl(g, 0.05, 0.07, 0.55, "#6b3f22", sx, 0.27, -0.9); }
    lamp(g, -2.2, 3.9, -1.4, true, 16); lamp(g, 2.3, 3.9, -1.4, true, 13);
    sign(g, "KOPI 5 RIBU", 1.5, 0.45, "#fff3d6", "#c4452b", -3.9, 1.75, -3.38);
  }
  // 2 PASAR
  {
    const g = mk(2);
    backdrop(g, "#2f9be8", "#9fdcff", "#ffe9c4");
    cloud(g, -3.8, 5.8, -11, 1.2); cloud(g, 3.0, 6.4, -12, 1.45);
    ground(g, "#cbb086");
    sign(g, "PASAR SUKAMAJU", 4.4, 0.8, "#1d7a4f", "#ffffff", 0, 4.15, -4.6);
    for (const sx of [-2.5, 2.5]) cyl(g, 0.07, 0.09, 4.2, "#6b3f22", sx, 2.1, -4.6);
    stall(g, -3.3, -3.0, "#e23b3b", "#ffffff", ["#ff7a3c", "#ffd23e", "#ff5d5d", "#7ed957", "#ff9f43", "#e23b3b", "#ffd23e", "#7ed957"]);
    stall(g, 3.4, -3.1, "#1d7ac2", "#ffffff", ["#7ed957", "#2e9e4f", "#ffd23e", "#ff7a3c", "#b565d8", "#ff5d8f", "#3ec6e0", "#ffd23e"]);
    stall(g, 0.1, -5.6, "#f2b705", "#e23b3b", ["#ff5d5d", "#ff9f43", "#7ed957", "#ffd23e"]);
    for (let i = 0; i < 5; i++) box(g, 0.62, 0.42, 0.62, "#b07a42", -2.2 + i * 1.15, 0.21, 2.35, (i % 2) * 0.16);
    banana(g, -4.6, -1.2, 0.95); tree(g, 4.7, -1.4, 0.95);
  }
  // 3 JEMBATAN SUNGAI
  {
    const g = mk(3);
    backdrop(g, "#35a5e8", "#a5e0ff", "#e8f7ff");
    cloud(g, 3.6, 5.9, -11, 1.25); cloud(g, -3.4, 6.5, -12, 1.0);
    sph(g, 4.6, "#4fae5f", -6.5, -0.6, -10, 1.4, 0.75, 1); sph(g, 5.2, "#3d9c52", 6.8, -0.8, -10.5, 1.4, 0.8, 1);
    const river = new THREE.Mesh(new THREE.PlaneGeometry(46, 16), mat("#2fa8d8", 0.35));
    river.rotation.x = -Math.PI / 2; river.position.set(0, -0.55, 1.5); river.receiveShadow = true; g.add(river);
    for (let i = 0; i < 26; i++) box(g, 0.85, 0.03, 0.1, "#bfefff", -6 + hash(i * 3) * 12, -0.5, -2.5 + hash(i * 7) * 7.5);
    ground(g, "#69b96a", 46, 7, -6.2);
    for (let i = 0; i < 13; i++) {
      const x = -4.8 + i * 0.8, y = 0.55 + Math.sin((i / 12) * Math.PI) * 0.85;
      box(g, 0.84, 0.14, 2.3, i % 2 ? "#a9713f" : "#bc8148", x, y, 0);
    }
    for (const sz of [-1.05, 1.05]) {
      for (let i = 0; i < 7; i++) {
        const x = -4.8 + i * 1.6, y = 0.55 + Math.sin(((x + 4.8) / 9.6) * Math.PI) * 0.85;
        cyl(g, 0.05, 0.05, 0.95, "#7a4a2a", x, y + 0.48, sz);
      }
      for (let i = 0; i < 12; i++) {
        const x = -4.4 + i * 0.8, y = 1.52 + Math.sin(((x + 4.8) / 9.6) * Math.PI) * 0.85;
        box(g, 0.86, 0.09, 0.09, "#8a5a32", x, y, sz, Math.cos(((x + 4.8) / 9.6) * Math.PI) * 0.28);
      }
    }
    for (const sx of [-4.4, 4.4]) { cyl(g, 0.16, 0.2, 1.6, "#7a4a2a", sx, -0.1, -0.8); cyl(g, 0.16, 0.2, 1.6, "#7a4a2a", sx, -0.1, 0.8); }
    tree(g, -5.4, -3.6, 1.25); tree(g, 5.6, -3.8, 1.15); banana(g, 4.4, -2.6, 1.0);
    for (let i = 0; i < 7; i++) sph(g, 0.32 + hash(i) * 0.3, "#9aa5ad", -5 + i * 1.7, -0.35, 2.9 + (i % 2) * 0.7, 1.25, 0.7, 1);
  }
  // 4 LAPANGAN VOLI sore
  {
    const g = mk(4);
    backdrop(g, "#5a7fe0", "#ffab63", "#ffe3b3");
    sph(g, 1.05, "#ff8c42", 4.4, 3.4, -12).material = new THREE.MeshBasicMaterial({ color: "#ff8c42", fog: false });
    cloud(g, -3.6, 5.6, -11, 1.2, "#ffd9c4"); cloud(g, 1.8, 6.4, -12, 1.0, "#ffc9b0");
    ground(g, "#58b368");
    box(g, 9.5, 0.04, 5.6, "#e8c98f", 0, 0.021, 0.2);
    box(g, 9.5, 0.05, 0.14, "#ffffff", 0, 0.03, 2.95); box(g, 9.5, 0.05, 0.14, "#ffffff", 0, 0.03, -2.55);
    house(g, -4.8, -5.6, 3.0, 2.4, "#ffd9a0", "#c4452b");
    house(g, 4.9, -5.9, 3.2, 2.6, "#bfe3c8", "#8a4b2a");
    tree(g, -3.4, -3.4, 1.15); tree(g, 3.6, -3.6, 1.05); banana(g, -5.2, -2.2, 1.0);
    for (const sx of [-3.1, 3.1]) cyl(g, 0.06, 0.06, 2.7, "#37424e", sx, 1.35, -0.4);
    const net = new THREE.Group();
    for (let i = 0; i <= 16; i++) box(net, 0.022, 0.95, 0.022, "#ffffff", -3.1 + i * 0.3875, 2.05, 0);
    for (let i = 0; i <= 4; i++) box(net, 6.25, 0.022, 0.022, "#ffffff", 0, 1.6 + i * 0.24, 0);
    box(net, 6.3, 0.09, 0.05, "#e23b3b", 0, 2.56, 0);
    net.position.z = -0.4; g.add(net);
    sign(g, "LAPANGAN SUKAMAJU", 3.4, 0.55, "#1d7a4f", "#ffffff", 0, 3.9, -5.2);
  }
  // 5 POS RONDA malam
  {
    const g = mk(5);
    backdrop(g, "#131c3f", "#2b3a6e", "#4a4a7a");
    sph(g, 0.62, "#fff3c4", 4.3, 5.9, -12).material = new THREE.MeshBasicMaterial({ color: "#fff3c4", fog: false });
    sph(g, 0.55, "#232f5c", 4.62, 6.05, -11.9).material = new THREE.MeshBasicMaterial({ color: "#232f5c", fog: false });
    for (let i = 0; i < 60; i++) sph(g, 0.035 + hash(i) * 0.03, "#ffffff", -8 + hash(i * 3) * 16, 3.4 + hash(i * 7) * 4.6, -11.5).material = new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false });
    ground(g, "#4a5a52");
    for (let i = 0; i < 6; i++) box(g, 2.6, 0.05, 0.85, "#5d6e63", 0, 0.026, 2.8 - i * 1.15);
    const hut = new THREE.Group();
    box(hut, 4.6, 0.28, 2.6, "#8a5a32", 0, 0.55, 0);
    for (const sx of [-2.05, 2.05]) for (const sz of [-1.05, 1.05]) cyl(hut, 0.08, 0.08, 2.6, "#6b3f22", sx, 1.85, sz);
    box(hut, 4.6, 1.15, 0.16, "#c98d54", 0, 1.35, -1.18);
    const roof = cone(hut, 3.6, 1.35, "#a83a32", 0, 3.85, 0, 4); roof.scale.z = 0.62;
    box(hut, 4.2, 0.12, 0.5, "#9a6a3e", 0, 1.05, 0.95);
    hut.position.set(0, 0, -2.5); g.add(hut);
    sign(g, "POS RONDA", 2.2, 0.52, "#f2b705", "#3a2a12", 0, 2.95, -1.18);
    lamp(g, 0, 3.15, -1.15, true, 22);
    lamp(g, -3.6, 2.9, -0.6, true, 9);
    cyl(g, 0.05, 0.06, 2.9, "#37424e", -3.6, 1.45, -0.6);
    tree(g, 4.3, -3.2, 1.2, "#1f6e3c"); banana(g, -4.5, -2.4, 1.0);
    house(g, -5.2, -6.0, 3.0, 2.4, "#8a7a68", "#5d3a2a");
    house(g, 5.4, -6.2, 3.2, 2.6, "#7a8a7a", "#4a3226");
    for (let i = 0; i < 14; i++) sph(g, 0.035, "#ffe98a", -4 + hash(i * 5) * 8, 0.7 + hash(i * 9) * 1.8, -1 + hash(i) * 2.5).material =
      new THREE.MeshStandardMaterial({ color: "#ffe98a", emissive: "#ffcf3e", emissiveIntensity: 2.2 });
  }
  return sets;
}

// ---------- hero props ----------
export function makeGerobak() {
  const g = new THREE.Group();
  box(g, 1.7, 0.95, 0.95, "#1d9e8f", 0, 0.95, 0);
  box(g, 1.78, 0.1, 1.02, "#f2b705", 0, 1.47, 0);
  const glass = box(g, 0.85, 0.72, 0.8, "#cfeeff", -0.38, 1.9, 0);
  glass.material = new THREE.MeshStandardMaterial({ color: "#cfeeff", transparent: true, opacity: 0.42, roughness: 0.15 });
  for (let i = 0; i < 6; i++) sph(g, 0.13, "#8a5a3a", -0.62 + (i % 3) * 0.26, 1.68 + Math.floor(i / 3) * 0.27, 0.1);
  cyl(g, 0.34, 0.3, 0.55, "#c9d2d9", 0.52, 1.8, 0);
  cyl(g, 0.36, 0.36, 0.07, "#9aa5ad", 0.52, 2.1, 0);
  sph(g, 0.09, "#37424e", 0.52, 2.2, 0);
  sign(g, "BAKSO JOKO", 1.55, 0.4, "#e23b3b", "#ffffff", 0, 1.02, 0.5);
  for (const sx of [-0.62, 0.62]) {
    const w = cyl(g, 0.34, 0.34, 0.09, "#37424e", sx, 0.34, 0.42, 0, Math.PI / 2);
    cyl(g, 0.1, 0.1, 0.12, "#f2b705", sx, 0.34, 0.42, 0, Math.PI / 2); void w;
  }
  cyl(g, 0.035, 0.035, 1.0, "#6b3f22", 1.15, 0.85, 0.3, 1.15);
  cyl(g, 0.035, 0.035, 1.0, "#6b3f22", 1.15, 0.85, -0.3, 1.15);
  const bell = sph(g, 0.09, "#ffd23e", 0.95, 1.62, 0.35, 1, 0.8, 1);
  bell.material = new THREE.MeshStandardMaterial({ color: "#ffd23e", metalness: 0.75, roughness: 0.25, emissive: "#7a5200", emissiveIntensity: 0.35 });
  return g;
}
export function makeBakso() {
  const g = new THREE.Group();
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = "#8a5a3a"; ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = ["#6e4429", "#a06a42", "#7c4f30", "#b57f52"][i % 4];
    ctx.beginPath(); ctx.ellipse(hash(i * 3) * 512, hash(i * 7) * 512, 4 + hash(i) * 13, 3 + hash(i * 2) * 8, hash(i) * 3, 0, 7); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c as HTMLCanvasElement); tex.colorSpace = THREE.SRGBColorSpace;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 28),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 }));
  ball.castShadow = ball.receiveShadow = true; g.add(ball);
  const shine = sph(g, 0.16, "#ffffff", -0.42, 0.55, 0.82, 1.5, 0.55, 0.3);
  shine.material = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.75 });
  shine.rotation.z = -0.6;
  for (let i = 0; i < 7; i++) sph(g, 0.055, "#3ec65c", Math.sin(i * 2.7) * 0.8, Math.cos(i * 1.9) * 0.75, 0.62, 1.4, 0.4, 0.4);
  return g;
}
export function makeAyam() {
  const g = new THREE.Group();
  sph(g, 0.3, "#ffffff", 0, 0.34, 0, 1.25, 0.95, 0.9);
  sph(g, 0.17, "#ffffff", 0.36, 0.62, 0);
  cone(g, 0.09, 0.22, "#ff9f43", 0.56, 0.6, 0, 12).rotation.z = -Math.PI / 2;
  sph(g, 0.09, "#e23b3b", 0.36, 0.82, 0, 1, 1.25, 0.5);
  sph(g, 0.045, INK, 0.46, 0.68, 0.13); sph(g, 0.045, INK, 0.46, 0.68, -0.13);
  const tail = box(g, 0.42, 0.3, 0.07, "#e23b3b", -0.42, 0.58, 0, 0.7);
  tail.geometry.translate(-0.1, 0.1, 0);
  const wingL = sph(g, 0.2, "#f2e3c9", -0.02, 0.42, 0.28, 1.3, 0.55, 0.35);
  const wingR = sph(g, 0.2, "#f2e3c9", -0.02, 0.42, -0.28, 1.3, 0.55, 0.35);
  for (const sz of [-0.11, 0.11]) cyl(g, 0.02, 0.02, 0.24, "#ff9f43", 0.05, 0.1, sz);
  g.userData.wings = [wingL, wingR];
  return g;
}
export function makeKerupuk() {
  const g = new THREE.Group();
  box(g, 1.15, 0.5, 0.85, "#b07a42", 0, 0.25, 0);
  for (let i = 0; i < 16; i++) {
    const k = cyl(g, 0.21, 0.21, 0.035, i % 3 ? "#fff6e0" : "#ffe3b3",
      -0.4 + (i % 4) * 0.27, 0.56 + Math.floor(i / 4) * 0.09, -0.22 + (i % 2) * 0.4, hash(i) * 0.5 - 0.25, hash(i * 3) * 0.5 - 0.25);
    k.scale.z = 0.8;
  }
  sign(g, "KERUPUK", 0.95, 0.3, "#ffffff", "#c4452b", 0, 0.28, 0.44);
  return g;
}
export function makeGalon() {
  const g = new THREE.Group();
  const body = cyl(g, 0.3, 0.32, 0.85, "#3ec6e0", 0, 0.43, 0);
  body.material = new THREE.MeshStandardMaterial({ color: "#3ec6e0", transparent: true, opacity: 0.75, roughness: 0.2 });
  cyl(g, 0.13, 0.24, 0.22, "#2a9dc2", 0, 0.96, 0);
  cyl(g, 0.07, 0.07, 0.1, "#1d7ac2", 0, 1.1, 0);
  return g;
}
export function makeMangkok() {
  const g = new THREE.Group();
  cyl(g, 0.21, 0.11, 0.15, "#ffffff", 0, 0.08, 0);
  cyl(g, 0.2, 0.2, 0.03, "#e23b3b", 0, 0.155, 0);
  sph(g, 0.075, "#8a5a3a", -0.07, 0.19, 0.03); sph(g, 0.07, "#8a5a3a", 0.08, 0.19, -0.04); sph(g, 0.065, "#a06a42", 0.01, 0.21, 0.08);
  return g;
}
