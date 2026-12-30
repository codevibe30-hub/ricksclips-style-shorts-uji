// "Bakso Raksasa yang Mengejar Joko" — original story, kit engine/design:
// card puppets (puppet.ts) in a painted 3D world built by code (sets.ts),
// warm sun + violet-leaning shadows, bell camera moves, word-by-word captions.
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Puppet, type Face, type Pose } from "./puppet";
import { clamp, hash, idle, lerp, minJerk, span, wobble } from "./anim";
import { buildSets, makeAyam, makeBakso, makeGalon, makeGerobak, makeKerupuk, makeMangkok } from "./sets";
import timing from "./timing.json";

export const FPS = 30;
export const TOTAL_FRAMES = timing.frames;
const SEGS = [
  { scene: 0, start: 0, end: 7.938 },
  { scene: 1, start: 7.938, end: 22.0 },
  { scene: 2, start: 22.0, end: 31.451 },
  { scene: 3, start: 31.451, end: 39.735 },
  { scene: 4, start: 39.735, end: 47.451 },
  { scene: 5, start: 47.451, end: 55.549 },
  { scene: 0, start: 55.549, end: timing.total },
];

type Actor = { p: Puppet; seed: number };
function makeWorld() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#aee3ff");
  scene.fog = new THREE.Fog("#cfe8f5", 26, 60);
  const sets = buildSets(scene);
  // light: warm sun with crisp shadows, sky fill leaning violet in the shadows
  const sun = new THREE.DirectionalLight("#ffe3b3", 2.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -6, near: 1, far: 60 });
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight("#bcd8ff", "#7a6a9e", 0.85));
  const fill = new THREE.DirectionalLight("#ffd9c4", 0.5); fill.position.set(-6, 4, 8); scene.add(fill);

  const mk = (o: ConstructorParameters<typeof Puppet>[0], seed: number): Actor => {
    const p = new Puppet(o); scene.add(p.group); return { p, seed };
  };
  const joko = mk({ robe: "#ff7a3c", trim: "#0e7c86", hair: "cap", hairColor: "#c4452b", height: 1.72, seed: 3 }, 3);
  const ibu = mk({ robe: "#d6336c", trim: "#ffd23e", hair: "topknot", hairColor: "#2a2230", height: 1.58, seed: 7, wide: 1.12 }, 7);
  const rt = mk({ robe: "#2456c8", trim: "#ffffff", hair: "cap", hairColor: "#1d2a4a", height: 1.66, seed: 11, wide: 1.08 }, 11);
  const anak1 = mk({ robe: "#ffd23e", trim: "#e23b3b", hair: "bald", height: 1.14, seed: 5 }, 5);
  const anak2 = mk({ robe: "#37b75c", trim: "#ffffff", hair: "topknot", height: 1.04, seed: 9 }, 9);
  const warga = mk({ robe: "#1d9e6e", trim: "#7a4a2a", hair: "bald", height: 1.7, seed: 13, wide: 1.05 }, 13);
  const bu2 = mk({ robe: "#7b4bc4", trim: "#ffd9ec", hair: "topknot", height: 1.6, seed: 17, wide: 1.1 }, 17);
  const actors = { joko, ibu, rt, anak1, anak2, warga, bu2 };

  const gerobak = makeGerobak(); scene.add(gerobak);
  const bakso = makeBakso(); scene.add(bakso);
  const ayam = makeAyam(); scene.add(ayam);
  const kerupuk = makeKerupuk(); scene.add(kerupuk);
  const galon = makeGalon(); scene.add(galon);
  const mangkoks = [makeMangkok(), makeMangkok(), makeMangkok(), makeMangkok(), makeMangkok()];
  mangkoks.forEach((m) => scene.add(m));

  // dust motes in the light
  const N = 260, pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { pos[i * 3] = (hash(i) - 0.5) * 11; pos[i * 3 + 1] = hash(i * 3) * 4.2; pos[i * 3 + 2] = -2.5 + hash(i * 7) * 4.5; }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dust = new THREE.Points(dg, new THREE.PointsMaterial({ color: "#fff2cf", size: 0.035, transparent: true, opacity: 0.65 }));
  scene.add(dust);
  return { scene, sets, sun, actors, gerobak, bakso, ayam, kerupuk, galon, mangkoks, dust };
}
type World = ReturnType<typeof makeWorld>;

const walk = (t: number, speed = 9, amp = 0.75): Pose => ({
  armL: [-0.15 - Math.sin(t * speed) * amp, -0.35], armR: [0.15 + Math.sin(t * speed) * amp, 0.35],
  lean: 0.06, sy: 1 + Math.abs(Math.sin(t * speed)) * 0.035,
});
const cheer = (t: number, seed: number): Pose => ({
  armL: [-2.75 + Math.sin(t * 7 + seed) * 0.3, -0.25], armR: [2.75 - Math.sin(t * 7 + seed) * 0.3, 0.25],
  sy: 1 + Math.abs(Math.sin(t * 7 + seed)) * 0.05, headTilt: Math.sin(t * 7 + seed) * 0.08,
});
const idlePose = (t: number, seed: number): Pose => ({
  armL: [-0.18 + idle(t * 30, seed) * 0.07, -0.3], armR: [0.18 - idle(t * 30, seed + 2) * 0.07, 0.3],
  headTilt: idle(t * 30, seed + 4) * 0.045, sy: 1 + Math.sin(t * 2.1 + seed) * 0.012,
});

function direct(t: number, W: World, cam: THREE.PerspectiveCamera) {
  const seg = SEGS.find((s) => t >= s.start && t < s.end) ?? SEGS[SEGS.length - 1];
  const lt = t - seg.start, dur = seg.end - seg.start, k = clamp(lt / dur);
  const OX = seg.scene * 40;
  W.sets.forEach((s, i) => { s.visible = i === seg.scene; });
  W.sun.position.set(OX + 7, 11, 6); W.sun.target.position.set(OX, 0, -1);
  W.dust.position.set(OX, Math.sin(t * 0.4) * 0.12, 0);
  const A = W.actors;
  const all = Object.values(A);
  all.forEach((a) => { a.p.group.position.set(OX, -20, 0); a.p.group.rotation.z = 0; });
  const put = (a: Actor, x: number, y: number, z: number, face: Face, pose: Pose) => {
    a.p.group.position.set(OX + x, y, z); a.p.setFace(face); a.p.update(cam, pose);
  };
  const hide = (o: THREE.Object3D) => { o.visible = false; };
  [W.gerobak, W.bakso, W.ayam, W.kerupuk, W.galon, ...W.mangkoks].forEach(hide);
  let camX = 0, camY = 1.85, camZ = 7.6, lookX = 0, lookY = 1.25;

  if (seg.scene === 0 && seg.start === 0) {
    // GANG: Joko pushes the cart in, kids run out on "ting ting"
    const jx = lerp(-1.9, 0.1, minJerk(clamp(lt / 6.5)));
    W.gerobak.visible = true; W.gerobak.position.set(OX + jx - 1.25, Math.abs(Math.sin(t * 9)) * 0.02, 0.25);
    W.gerobak.rotation.z = Math.sin(t * 9) * 0.012;
    put(A.joko, jx, Math.abs(Math.sin(t * 9)) * 0.055, 0.35, lt < 4 ? "grin" : "smug",
      { armL: [-1.25, -0.25], armR: [-1.05 + Math.sin(t * 9) * 0.14, -0.3], lean: 0.1, sy: 1 + Math.abs(Math.sin(t * 9)) * 0.03 });
    W.bakso.visible = true;
    const bs = 0.17; W.bakso.scale.setScalar(bs);
    W.bakso.position.set(OX + jx - 0.73, 2.18 + Math.abs(Math.sin(t * 6)) * 0.05, 0.25);
    const runK = span(lt * FPS, 3.6 * FPS, 6.2 * FPS);
    put(A.anak1, lerp(2.6, 1.25, runK), Math.abs(Math.sin(t * 13)) * 0.09, 0.75, "grin", walk(t, 13, 0.95));
    put(A.anak2, lerp(-3.1, -2.35, runK), Math.abs(Math.sin(t * 13 + 2)) * 0.09, 0.9, "grin", walk(t + 0.4, 13, 0.95));
    put(A.ibu, 2.45, 0, -1.7, "grin", { armR: [2.6 + Math.sin(t * 6) * 0.35, 0.2], armL: [-0.2, -0.4], headTilt: 0.06 });
    camZ = lerp(8.8, 7.1, minJerk(k)); camX = lerp(-0.5, 0.05, minJerk(k)); lookX = camX - 0.15;
  } else if (seg.scene === 1) {
    // WARUNG: the last bakso grows to galon size, Joko pinches his cheek
    W.gerobak.visible = true; W.gerobak.position.set(OX + 0.95, 0, -0.35);
    W.galon.visible = true; W.galon.position.set(OX + 2.25, 0, 0.35);
    const grow = span(lt * FPS, 4.4 * FPS, 9.4 * FPS);
    const bs = lerp(0.17, 0.64, grow) * (1 + Math.sin(t * 7) * 0.02 * grow);
    W.bakso.visible = true; W.bakso.scale.setScalar(bs);
    const wig = lt < 4.4 ? Math.sin(t * 16) * 0.035 : Math.sin(t * 5) * 0.05 * grow;
    W.bakso.position.set(OX + 1.47 + wig, lerp(2.18, 1.55, grow) + Math.abs(Math.sin(t * 4.5)) * 0.09 * grow, -0.3);
    W.bakso.rotation.z = Math.sin(t * 3.2) * 0.16 * grow;
    const pinch = span(lt * FPS, 9.7 * FPS, 10.6 * FPS);
    put(A.joko, -0.85, Math.abs(Math.sin(t * 10)) * 0.03 * (1 - pinch), 0.45,
      lt < 2 ? "calm" : lt < 9.7 ? "shock" : lt < 12.2 ? "angry" : "shock",
      pinch > 0.5
        ? { armR: [2.45, 1.9], armL: [-0.5, -0.8], headTilt: -0.14, sy: 1 - 0.05 * Math.sin(Math.min(1, (lt - 10.6) / 0.5) * Math.PI) }
        : { armL: [-1.5, -0.3], armR: [1.5, 0.3], lean: -0.07, headDrop: 0.25 * grow, sy: 1 - 0.04 * grow });
    put(A.ibu, -2.5, Math.abs(Math.sin(t * 8)) * 0.05 * grow, -1.35, lt < 4.4 ? "calm" : "shock",
      { armL: [-2.5, -0.3], armR: [2.5, 0.3], headTilt: Math.sin(t * 6) * 0.07 });
    put(A.anak1, -1.95, 0, 0.85, lt < 4.4 ? "grin" : "shock", lt < 4.4 ? cheer(t, 5) : { armL: [-2.4, -0.2], armR: [2.4, 0.2] });
    camZ = lerp(7.9, 6.1, minJerk(k)); camX = lerp(-0.2, 0.35, minJerk(k)); lookX = camX + 0.1; lookY = 1.4; camY = 1.95;
  } else if (seg.scene === 2) {
    // PASAR: chase left to right, chicken flies, Pak RT lands in the kerupuk
    const jx = lerp(-2.3, 2.0, minJerk(clamp(lt / 9.2)));
    put(A.joko, jx, Math.abs(Math.sin(t * 14)) * 0.1, 0.55, "shock", { ...walk(t, 14, 1.15), lean: 0.16 });
    W.bakso.visible = true; W.bakso.scale.setScalar(0.74);
    const bx = jx - 2.05;
    W.bakso.position.set(OX + bx, 0.74 + Math.abs(Math.sin(t * 5.2)) * 0.16, 0.45);
    W.bakso.rotation.z = -t * 3.4;
    put(A.anak2, Math.min(2.9, jx + 1.7), Math.abs(Math.sin(t * 14 + 1)) * 0.1, 1.0, "shock", walk(t + 0.3, 14, 1.1));
    put(A.ibu, -2.7, Math.abs(Math.sin(t * 9)) * 0.07, -1.5, "shock", { armL: [-2.7, -0.2], armR: [2.7, 0.2], headTilt: Math.sin(t * 8) * 0.09 });
    put(A.bu2, 2.85, Math.abs(Math.sin(t * 9 + 2)) * 0.07, -1.6, "shock", { armL: [-2.6, -0.2], armR: [2.6, 0.2] });
    W.kerupuk.visible = true; W.kerupuk.position.set(OX + 1.75, 0, -0.75);
    const fall = span(lt * FPS, 5.6 * FPS, 6.4 * FPS);
    put(A.rt, 1.75, lerp(0, 0.42, fall), -0.55, lt < 5.6 ? "calm" : "shock",
      fall > 0.5 ? { armL: [-2.8, -0.4], armR: [2.8, 0.4], sy: 0.92 } : idlePose(t, 11));
    A.rt.p.group.rotation.z = -1.25 * fall;
    if (lt > 4.9 && lt < 8.6) {
      const fk = (lt - 4.9) / 3.7;
      W.ayam.visible = true;
      W.ayam.position.set(OX + lerp(-3.4, 3.4, fk), 2.1 + Math.sin(fk * Math.PI) * 1.5, 0.2);
      W.ayam.rotation.z = Math.sin(t * 9) * 0.14;
      const wings = W.ayam.userData.wings as THREE.Mesh[];
      wings[0].rotation.x = Math.sin(t * 26) * 0.9; wings[1].rotation.x = -Math.sin(t * 26) * 0.9;
    }
    camX = lerp(-0.7, 0.65, minJerk(k)); camZ = 7.7; lookX = camX; lookY = 1.3;
  } else if (seg.scene === 3) {
    // JEMBATAN: bakso bounces like a rubber ball, Joko shouts at it
    const deckY = (x: number) => 0.69 + Math.sin(((x + 4.8) / 9.6) * Math.PI) * 0.85;
    const jx = Math.sin(lt * 0.85) * 0.75;
    const shout = lt > 4.1;
    put(A.joko, jx, deckY(jx) + Math.abs(Math.sin(t * 12)) * (shout ? 0.02 : 0.09), 0.25,
      shout ? "angry" : "shock",
      shout ? { armR: [2.9, 0.15], armL: [-0.7, -0.6], lean: 0.12, headTilt: Math.sin(t * 10) * 0.06 } : { ...walk(t, 12, 1.05), lean: 0.14 });
    W.bakso.visible = true; W.bakso.scale.setScalar(0.74);
    const bx = Math.sin(lt * 0.85 - 1.15) * 1.95;
    const bounce = Math.abs(Math.sin(lt * 2.6));
    W.bakso.position.set(OX + bx, deckY(bx) + 0.74 + bounce * 1.55, 0.1);
    W.bakso.rotation.z = -lt * 2.2;
    W.bakso.scale.y = 0.74 * (bounce < 0.12 ? 0.82 : 1.04);
    put(A.anak1, -2.9, deckY(-2.9), 0.3, "shock", { armL: [-2.5, -0.2], armR: [2.5, 0.2] });
    put(A.warga, 2.95, deckY(2.95), 0.3, "shock", { armL: [-2.4, -0.2], armR: [2.4, 0.2], headTilt: Math.sin(t * 7) * 0.08 });
    camZ = lerp(8.4, 7.0, minJerk(k)); camY = 1.35; lookY = 1.85; camX = Math.sin(lt * 0.5) * 0.35; lookX = camX * 0.6;
  } else if (seg.scene === 4) {
    // LAPANGAN VOLI: the bakso becomes the ball
    const play = span(lt * FPS, 3.7 * FPS, 4.3 * FPS);
    W.bakso.visible = true; W.bakso.scale.setScalar(0.72);
    if (play < 0.5) {
      W.bakso.position.set(OX + 0.15, 0.72 + Math.abs(Math.sin(t * 3.4)) * 0.1 * (1 - k), 0.95);
      W.bakso.rotation.z = Math.sin(t * 2.2) * 0.1;
    } else {
      const cyc = ((lt - 4.0) % 1.9) / 1.9;
      const dir = Math.floor((lt - 4.0) / 1.9) % 2 === 0 ? 1 : -1;
      W.bakso.position.set(OX + dir * lerp(-1.85, 1.85, cyc), 1.15 + Math.sin(cyc * Math.PI) * 2.35, -0.35);
      W.bakso.rotation.z = -dir * lt * 3;
    }
    const jump = (seed: number) => Math.abs(Math.sin(t * 5.2 + seed)) * 0.16 * play;
    put(A.joko, -1.75, jump(0), 0.95, play > 0.5 ? "grin" : "shock", play > 0.5 ? cheer(t, 3) : { armL: [-1.4, -0.3], armR: [1.4, 0.3] });
    put(A.warga, 1.85, jump(2), 0.9, "grin", cheer(t, 13));
    put(A.ibu, -2.75, jump(4), -0.15, "grin", cheer(t, 7));
    put(A.rt, 2.8, jump(1), -0.2, "grin", cheer(t, 11));
    put(A.anak1, -0.75, jump(3), 1.45, "grin", cheer(t, 5));
    put(A.anak2, 0.95, jump(5), 1.5, "grin", cheer(t, 9));
    put(A.bu2, 0.1, jump(6), -1.85, "grin", cheer(t, 17));
    camZ = lerp(9.2, 7.9, minJerk(k)); camY = 2.15; lookY = 1.55;
  } else if (seg.scene === 5) {
    // POS RONDA malam: Joko shares the giant bakso with the neighbours
    W.bakso.visible = true; W.bakso.scale.setScalar(0.6);
    W.bakso.position.set(OX + 0.25, 1.62 + Math.sin(t * 2.4) * 0.02, -1.55);
    W.bakso.rotation.z = Math.sin(t * 1.8) * 0.07;
    put(A.joko, -1.45, 0, -0.55, "grin",
      { armR: [1.35 + Math.sin(t * 4.2) * 0.55, 0.5], armL: [-0.55, -0.9], lean: 0.08, headTilt: Math.sin(t * 4.2) * 0.05 });
    const eaters: [Actor, number, number][] = [[A.ibu, 1.55, -0.5], [A.rt, 2.55, -1.15], [A.warga, -2.6, -1.2], [A.anak1, 0.75, 0.55], [A.bu2, -0.55, 0.75]];
    eaters.forEach(([a, x, z], i) => {
      const chewFace: Face = Math.floor(t * 2.2 + i) % 2 === 0 ? "chew" : "grin";
      put(a, x, Math.abs(Math.sin(t * 4.6 + i * 1.7)) * 0.035, z, chewFace,
        { armL: [-0.85, -1.15], armR: [0.85 + Math.sin(t * 4.6 + i) * 0.22, 1.15], sy: 1 + Math.sin(t * 4.6 + i) * 0.02 });
      const m = W.mangkoks[i]; m.visible = true;
      m.position.set(OX + x, a.p.H * 0.52, z + 0.42);
    });
    camZ = lerp(8.1, 6.7, minJerk(k)); camY = 1.95; lookY = 1.35; camX = lerp(0.25, -0.1, minJerk(k)); lookX = camX;
  } else {
    // GANG lagi (penutup): Joko waves at the lens, cart full, kids behind
    const jx = lerp(-0.7, 0.35, minJerk(k));
    W.gerobak.visible = true; W.gerobak.position.set(OX + jx - 1.3, Math.abs(Math.sin(t * 9)) * 0.02, 0.1);
    put(A.joko, jx, Math.abs(Math.sin(t * 9)) * 0.05, 0.55, "grin",
      { armR: [2.85 + Math.sin(t * 8) * 0.4, 0.3], armL: [-1.2, -0.3], lean: 0.07, headTilt: Math.sin(t * 8) * 0.05 });
    W.bakso.visible = true; W.bakso.scale.setScalar(0.19);
    W.bakso.position.set(OX + jx - 0.78, 2.22 + Math.abs(Math.sin(t * 6)) * 0.06, 0.1);
    W.bakso.rotation.z = wobble(t * FPS, 0, 0.4, 40) * 0.2;
    put(A.anak1, jx + 1.25, Math.abs(Math.sin(t * 12)) * 0.09, 0.95, "grin", walk(t, 12, 0.95));
    put(A.anak2, jx - 2.5, Math.abs(Math.sin(t * 12 + 2)) * 0.09, 1.05, "grin", walk(t + 0.4, 12, 0.95));
    put(A.ibu, 2.5, 0, -1.7, "grin", { armR: [2.6 + Math.sin(t * 6) * 0.35, 0.2], armL: [-0.2, -0.4] });
    camZ = lerp(7.2, 5.9, minJerk(k)); camX = jx - 0.25; lookX = jx - 0.2; lookY = 1.3;
  }

  cam.position.set(OX + camX, camY, camZ);
  cam.lookAt(OX + lookX, lookY, 0);
  cam.fov = 42; cam.updateProjectionMatrix();
}

const Scene: React.FC = () => {
  const frame = useCurrentFrame();
  const { scene, camera, gl, advance } = useThree();
  const W = useMemo(makeWorld, []);
  const [h] = useState(() => delayRender("font", {timeoutInMilliseconds: 170000}));
  useEffect(() => {
    const font = new FontFace("Montserrat", `url(${staticFile("final/Montserrat[wght].ttf")})`, { weight: "100 900" });
    font.load().then((f) => { (document.fonts as unknown as { add: (x: FontFace) => void }).add(f); advance(performance.now()); continueRender(h); })
      .catch(() => continueRender(h));
  }, [h, advance]);
  gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.12;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  if (!scene.children.includes(W.scene)) scene.add(W.scene);
  direct(frame / FPS, W, camera as THREE.PerspectiveCamera);
  return null;
};

const Captions: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const sent = timing.sentences.find((s) => t >= s.start - 0.05 && t < s.start + s.dur + 0.12);
  if (!sent) return null;
  return (
    <div style={{
      position: "absolute", left: 40, right: 40, bottom: 235, display: "flex", flexWrap: "wrap",
      justifyContent: "center", gap: "8px 24px", fontFamily: "Montserrat, Arial, sans-serif",
      fontWeight: 800, fontSize: 57, lineHeight: 1.18, textAlign: "center",
    }}>
      {sent.words.map((w, i) => {
        const active = t >= w.start && t < w.end;
        const spoken = t >= w.end;
        return (
          <span key={i} style={{
            color: active ? "#ffd23e" : "#ffffff",
            transform: active ? "scale(1.07)" : "scale(1)",
            opacity: spoken || active ? 1 : 0.88,
            textShadow: "0 3px 0 #2b1b24, 3px 0 0 #2b1b24, -3px 0 0 #2b1b24, 0 -3px 0 #2b1b24, 0 8px 22px rgba(0,0,0,0.55)",
          }}>{w.w}</span>
        );
      })}
    </div>
  );
};

const HookTitle: React.FC = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  if (t > 2.9) return null;
  const pop = 0.7 + 0.3 * minJerk(clamp(t / 0.35));
  const fade = t > 2.45 ? 1 - (t - 2.45) / 0.45 : 1;
  return (
    <div style={{
      position: "absolute", top: 120, left: 30, right: 30, textAlign: "center", opacity: fade,
      fontFamily: "Montserrat, Arial, sans-serif", fontWeight: 900, fontSize: 92, lineHeight: 1.05,
      color: "#ffd23e", transform: `scale(${pop}) rotate(-2deg)`,
      textShadow: "0 5px 0 #c4452b, 5px 0 0 #2b1b24, -5px 0 0 #2b1b24, 0 -5px 0 #2b1b24, 0 14px 30px rgba(0,0,0,0.5)",
    }}>BAKSO RAKSASA<br />MENGEJAR JOKO!</div>
  );
};

export const BaksoRaksasa: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#87ceeb" }}>
    <AbsoluteFill style={{ filter: "saturate(1.28) contrast(1.07)" }}>
      <ThreeCanvas width={1080} height={1920} shadows camera={{ fov: 42, near: 0.05, far: 200 }}
        gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <Scene />
      </ThreeCanvas>
    </AbsoluteFill>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, transparent 58%, rgba(43,16,48,0.34) 100%)" }} />
    <HookTitle />
    <Captions />
  </AbsoluteFill>
);
