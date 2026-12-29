import * as THREE from '../vendor/three/three.module.js';
import { GLTFLoader } from '../vendor/three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/three/examples/jsm/libs/meshopt_decoder.module.js';
import tableModel from '../assets/furniture/table.cafe-round.js';
import chairModel from '../assets/furniture/chair.dining.js';
import shelfModel from '../assets/furniture/shelf.steel-frame.js';

const EYE_HEIGHT = 1.7;
const PLAYER_RADIUS = 0.35;
const WORLD_HALF = 180;
const MAX_ENEMIES = 12;
const WAVE_QUOTAS = [8, 12, 16];
const WALL_THICKNESS = 0.5;
const DOOR_WIDTH = 2.4;
const DOOR_HEIGHT = 2.4;
const BAND_HEIGHT = 1;
const BAND_A = 0xd8b07a;
const BAND_B = 0x9c4f2e;
const MODEL_PATH = './assets/models/';

const WEAPONS = [
  { id: 'm4a1', name: 'M4A1', type: 'rifle', auto: true, rate: 0.085, damage: 28, mag: 30, reserve: 120, spread: 0.012, reload: 1.8, color: 0x2b2b2b, accent: 0x3a3424 },
  { id: 'ak47', name: 'AK-47', type: 'rifle', auto: true, rate: 0.1, damage: 34, mag: 30, reserve: 120, spread: 0.02, reload: 2.2, color: 0x3d2f1f, accent: 0x6b4a2a },
  { id: 'awm', name: 'AWM', type: 'sniper', auto: false, rate: 1.4, damage: 120, mag: 5, reserve: 20, spread: 0.002, reload: 3.2, color: 0x3a3f2e, accent: 0x4b5336 },
  { id: 'glock19', name: 'Glock 19', type: 'pistol', auto: false, rate: 0.18, damage: 22, mag: 15, reserve: 90, spread: 0.015, reload: 1.4, color: 0x1a1a1a, accent: 0x111111 },
  { id: 'm17', name: 'M17', type: 'pistol', auto: false, rate: 0.25, damage: 26, mag: 17, reserve: 85, spread: 0.015, reload: 1.6, color: 0x4a4636, accent: 0x2f2c22 },
];

const $ = (id) => document.getElementById(id);
const hud = {
  health: $('health'),
  kills: $('kills'),
  ammo: $('ammo'),
  reserve: $('reserve'),
  weaponName: $('weaponName'),
  weaponIcon: $('weaponIcon'),
  hit: $('hit'),
  gameover: $('gameover'),
  complete: $('complete'),
  mission: $('mission'),
  overlay: $('overlay'),
  hint: document.querySelector('#overlay .hint'),
};

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.domElement.style.position = 'fixed';
renderer.domElement.style.inset = '0';
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe9c98e);
scene.fog = new THREE.Fog(0xe9c98e, 60, 260);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 500);
camera.rotation.order = 'YXZ';
scene.add(camera);

scene.add(new THREE.HemisphereLight(0xfff1d0, 0x8a6a3a, 1.1));
const sun = new THREE.DirectionalLight(0xffe2b0, 1.4);
sun.position.set(50, 80, 30);
scene.add(sun);

function groundHeight(x, z) {
  return 0.8 * Math.sin(x * 0.04) * Math.cos(z * 0.03) + 1.2 * Math.sin((x + z) * 0.015);
}

const buildings = [];
const obstacles = [];
const worldMeshes = [];
const enemies = [];
const tracers = [];
const weaponsById = {};

function groundAt(x, z) {
  for (const b of buildings) {
    if (x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ) return b.baseY;
  }
  return groundHeight(x, z);
}

function makeCanvasTexture(size, draw, repeat) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function speckle(ctx, size, count, minV, maxV) {
  for (let i = 0; i < count; i++) {
    const v = Math.floor(minV + Math.random() * (maxV - minV));
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
}

const sandMap = makeCanvasTexture(256, (ctx, s) => {
  ctx.fillStyle = 'rgb(220,220,220)';
  ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, 6000, 170, 255);
  speckle(ctx, s, 1500, 120, 170);
}, 60);

const stoneMap = makeCanvasTexture(256, (ctx, s) => {
  ctx.fillStyle = 'rgb(235,235,235)';
  ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, 2500, 190, 250);
  ctx.strokeStyle = 'rgba(90,70,50,0.35)';
  ctx.lineWidth = 2;
  for (let y = 0; y < s; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s, y);
    ctx.stroke();
  }
}, 1);

const woodMap = makeCanvasTexture(256, (ctx, s) => {
  ctx.fillStyle = 'rgb(210,200,190)';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = `rgba(80,50,30,${0.1 + Math.random() * 0.2})`;
    ctx.lineWidth = 1 + Math.random() * 2;
    const y = Math.random() * s;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(s * 0.3, y + Math.random() * 12 - 6, s * 0.6, y + Math.random() * 12 - 6, s, y);
    ctx.stroke();
  }
}, 1);

const groundGeo = new THREE.PlaneGeometry(WORLD_HALF * 2, WORLD_HALF * 2, 160, 160);
groundGeo.rotateX(-Math.PI / 2);
const groundPos = groundGeo.attributes.position;
for (let i = 0; i < groundPos.count; i++) {
  groundPos.setY(i, groundHeight(groundPos.getX(i), groundPos.getZ(i)));
}
groundGeo.computeVertexNormals();
const ground = new THREE.Mesh(groundGeo, new THREE.MeshLambertMaterial({ color: 0xc9a766, map: sandMap }));
scene.add(ground);
worldMeshes.push(ground);

function addBox(cx, cy, cz, w, h, d, color, solid = true, map = null) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color, map }));
  mesh.position.set(cx, cy, cz);
  scene.add(mesh);
  worldMeshes.push(mesh);
  if (solid) {
    obstacles.push(new THREE.Box3(
      new THREE.Vector3(cx - w / 2, cy - h / 2, cz - d / 2),
      new THREE.Vector3(cx + w / 2, cy + h / 2, cz + d / 2),
    ));
  }
  return mesh;
}

function addBandedWall(cx, bottomY, cz, w, h, d) {
  for (let y = 0; y < h; y += BAND_HEIGHT) {
    const bh = Math.min(BAND_HEIGHT, h - y);
    const color = Math.floor(y / BAND_HEIGHT) % 2 === 0 ? BAND_A : BAND_B;
    addBox(cx, bottomY + y + bh / 2, cz, w, bh, d, color, true, stoneMap);
  }
}

function addBuilding(cx, cz, W, D, H) {
  const baseY = groundHeight(cx, cz);
  const T = WALL_THICKNESS;
  buildings.push({ minX: cx - W / 2, maxX: cx + W / 2, minZ: cz - D / 2, maxZ: cz + D / 2, baseY });

  addBox(cx, baseY - 1.5, cz, W + 1, 3, D + 1, 0x8c7a5b, false);
  addBandedWall(cx, baseY, cz - D / 2 + T / 2, W, H, T);
  addBandedWall(cx - W / 2 + T / 2, baseY, cz, T, H, D);
  addBandedWall(cx + W / 2 - T / 2, baseY, cz, T, H, D);

  const frontZ = cz + D / 2 - T / 2;
  const sideW = (W - DOOR_WIDTH) / 2;
  addBandedWall(cx - W / 2 + sideW / 2, baseY, frontZ, sideW, H, T);
  addBandedWall(cx + W / 2 - sideW / 2, baseY, frontZ, sideW, H, T);
  addBandedWall(cx, baseY + DOOR_HEIGHT, frontZ, DOOR_WIDTH, H - DOOR_HEIGHT, T);

  addBox(cx, baseY + H + 0.2, cz, W + 0.4, 0.4, D + 0.4, 0x6e5a3e, false);
}

const furnitureLoader = new GLTFLoader();
furnitureLoader.setMeshoptDecoder(MeshoptDecoder);
const furnitureModels = {};
const furnitureSlots = [];

function base64ToArrayBuffer(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

function placeFurniture(slot) {
  const model = furnitureModels[slot.type];
  if (!model) return;
  const height = slot.mesh.geometry.parameters.height;
  const inst = model.clone(true);
  inst.position.set(slot.mesh.position.x, slot.mesh.position.y - height / 2, slot.mesh.position.z);
  scene.add(inst);
  slot.mesh.material.visible = false;
}

function furnitureSlot(type, mesh) {
  const slot = { type, mesh };
  furnitureSlots.push(slot);
  placeFurniture(slot);
  return mesh;
}

for (const [type, data] of [['table', tableModel], ['chair', chairModel], ['shelf', shelfModel]]) {
  furnitureLoader.parse(base64ToArrayBuffer(data), '', (gltf) => {
    furnitureModels[type] = gltf.scene;
    furnitureSlots.filter((slot) => slot.type === type).forEach(placeFurniture);
  }, () => {});
}

function furnishBuilding(cx, cz, W, D) {
  const y = groundHeight(cx, cz);
  const wood = 0x7a5230;
  const crate = 0x5c3d22;
  const box = (x, yy, z, w, h, d, c) => addBox(x, yy, z, w, h, d, c, true, woodMap);
  furnitureSlot('table', box(cx - 2, y + 0.4, cz - 1, 1.6, 0.8, 0.9, wood));
  furnitureSlot('chair', box(cx - 2, y + 0.225, cz + 0.6, 0.45, 0.45, 0.45, crate));
  furnitureSlot('chair', box(cx - 2, y + 0.225, cz - 2.6, 0.45, 0.45, 0.45, crate));
  furnitureSlot('chair', box(cx - 0.6, y + 0.225, cz - 1, 0.45, 0.45, 0.45, crate));
  furnitureSlot('chair', box(cx - 3.6, y + 0.225, cz - 1, 0.45, 0.45, 0.45, crate));
  furnitureSlot('shelf', box(cx, y + 1.1, cz - D / 2 + 0.7, W * 0.5, 2.2, 0.4, 0x4a3320));
  box(cx + W / 2 - 1.2, y + 0.45, cz + 1.5, 0.9, 0.9, 0.9, 0x8a6a3a);
  box(cx + W / 2 - 1.2, y + 1.35, cz + 1.5, 0.9, 0.9, 0.9, 0x8a6a3a);
  box(cx + W / 2 - 2.3, y + 0.45, cz + 1.5, 0.9, 0.9, 0.9, 0x6e5230);
}

function addRock(x, z, size) {
  const mesh = new THREE.Mesh(
    new THREE.DodecahedronGeometry(size, 0),
    new THREE.MeshLambertMaterial({ color: 0x7d6246 }),
  );
  mesh.position.set(x, groundHeight(x, z) + size * 0.3, z);
  mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
  scene.add(mesh);
  worldMeshes.push(mesh);
}

function addCactus(x, z) {
  const y = groundHeight(x, z);
  const green = 0x4f7a3a;
  addBox(x, y + 1.2, z, 0.4, 2.4, 0.4, green, false);
  addBox(x - 0.35, y + 1.4, z, 0.3, 0.3, 0.3, green, false);
  addBox(x - 0.55, y + 1.8, z, 0.3, 0.6, 0.3, green, false);
  addBox(x + 0.35, y + 0.9, z, 0.3, 0.3, 0.3, green, false);
  addBox(x + 0.55, y + 1.3, z, 0.3, 0.6, 0.3, green, false);
}

function addSandbags(x, z, angle) {
  for (let i = 0; i < 4; i++) {
    const ox = Math.cos(angle) * i * 1.8;
    const oz = Math.sin(angle) * i * 1.8;
    addBox(x + ox, groundHeight(x + ox, z + oz) + 0.4, z + oz, 2, 0.8, 0.8, 0x9a8a5e);
  }
}

addBuilding(-22, -18, 14, 12, 6);
addBuilding(28, -34, 16, 10, 7);
addBuilding(-40, 22, 10, 10, 5);
addBuilding(34, 18, 12, 9, 5);
furnishBuilding(-22, -18, 14, 12);
furnishBuilding(-40, 22, 10, 10);

addSandbags(-6, 2, 0.3);
addSandbags(12, -8, -0.5);
addSandbags(-14, 8, 1.2);
for (let i = 0; i < 40; i++) {
  const x = (Math.random() * 2 - 1) * (WORLD_HALF - 10);
  const z = (Math.random() * 2 - 1) * (WORLD_HALF - 10);
  if (Math.abs(x) < 10 && Math.abs(z - 14) < 10) continue;
  if (Math.random() < 0.5) addRock(x, z, 1 + Math.random() * 2.5);
  else addCactus(x, z);
}

const CAMO = [0x8a7a52, 0x76693f, 0x9b8a5c];
const SKIN = 0xc68a5f;
const HELMET = 0x4a4a35;

function makePart(group, geo, color, x, y, z) {
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function buildSoldier(group) {
  const cloth = CAMO[Math.floor(Math.random() * CAMO.length)];
  const part = (geo, color, x, y, z) => makePart(group, geo, color, x, y, z);
  part(new THREE.BoxGeometry(0.18, 0.8, 0.2), cloth, -0.13, 0.4, 0);
  part(new THREE.BoxGeometry(0.18, 0.8, 0.2), cloth, 0.13, 0.4, 0);
  part(new THREE.BoxGeometry(0.5, 0.7, 0.3), cloth, 0, 1.15, 0);
  part(new THREE.BoxGeometry(0.16, 0.6, 0.16), cloth, -0.34, 1.1, 0);
  part(new THREE.BoxGeometry(0.16, 0.6, 0.16), cloth, 0.34, 1.1, 0);
  part(new THREE.SphereGeometry(0.16, 10, 8), SKIN, 0, 1.66, 0);
  const helmet = part(new THREE.SphereGeometry(0.19, 10, 8), HELMET, 0, 1.76, 0);
  helmet.scale.set(1, 0.6, 1);
  part(new THREE.BoxGeometry(0.07, 0.1, 0.6), 0x222222, 0.15, 1.1, -0.3);
}

function buildBreacher(group) {
  const part = (geo, color, x, y, z) => makePart(group, geo, color, x, y, z);
  const armor = 0x2f3328;
  part(new THREE.BoxGeometry(0.18, 0.8, 0.2), 0x3b3a30, -0.13, 0.4, 0);
  part(new THREE.BoxGeometry(0.18, 0.8, 0.2), 0x3b3a30, 0.13, 0.4, 0);
  part(new THREE.BoxGeometry(0.62, 0.75, 0.4), armor, 0, 1.15, 0);
  part(new THREE.BoxGeometry(0.2, 0.6, 0.2), armor, -0.4, 1.1, 0);
  part(new THREE.BoxGeometry(0.2, 0.6, 0.2), armor, 0.4, 1.1, 0);
  part(new THREE.SphereGeometry(0.16, 10, 8), SKIN, 0, 1.7, 0);
  const helmet = part(new THREE.SphereGeometry(0.21, 10, 8), 0x1c1c1c, 0, 1.8, 0);
  helmet.scale.set(1, 0.7, 1);
  part(new THREE.BoxGeometry(0.3, 0.08, 0.05), 0x66ccff, 0, 1.72, -0.18);
  part(new THREE.BoxGeometry(0.08, 0.12, 0.9), 0x111111, 0.25, 1.15, -0.4);
  part(new THREE.BoxGeometry(0.8, 1.0, 0.06), 0x555a4a, 0, 0.9, -0.5);
}

function buildDrone(group) {
  const part = (geo, color, x, y, z) => makePart(group, geo, color, x, y, z);
  part(new THREE.BoxGeometry(0.5, 0.15, 0.5), 0x2a2d33, 0, 0, 0);
  part(new THREE.SphereGeometry(0.08, 8, 6), 0xcc2222, 0, -0.12, -0.2);
  for (const [x, z] of [[-0.32, -0.32], [0.32, -0.32], [-0.32, 0.32], [0.32, 0.32]]) {
    part(new THREE.BoxGeometry(0.07, 0.05, 0.07), 0x1a1c20, x * 0.6, 0, z * 0.6);
    part(new THREE.CylinderGeometry(0.28, 0.28, 0.03, 12), 0xaab7c4, x, 0.1, z);
  }
}

function buildTank(group) {
  const part = (geo, color, x, y, z) => makePart(group, geo, color, x, y, z);
  part(new THREE.BoxGeometry(2.4, 0.8, 3.6), 0x4f5a3a, 0, 0.7, 0);
  part(new THREE.BoxGeometry(0.4, 0.9, 3.8), 0x222222, -1.4, 0.45, 0);
  part(new THREE.BoxGeometry(0.4, 0.9, 3.8), 0x222222, 1.4, 0.45, 0);
  part(new THREE.CylinderGeometry(0.8, 0.9, 0.5, 14), 0x5a6642, 0, 1.45, 0);
  const barrel = part(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 8), 0x333333, 0, 1.5, -1.9);
  barrel.rotation.x = Math.PI / 2;
}

function buildJet(group) {
  const part = (geo, color, x, y, z) => makePart(group, geo, color, x, y, z);
  const body = 0x6b7480;
  const fuselage = part(new THREE.CylinderGeometry(0.35, 0.35, 6, 10), body, 0, 0, 0);
  fuselage.rotation.x = Math.PI / 2;
  const nose = part(new THREE.ConeGeometry(0.35, 1.2, 10), body, 0, 0, -3.6);
  nose.rotation.x = -Math.PI / 2;
  part(new THREE.BoxGeometry(7, 0.08, 1.6), 0x5d6470, 0, 0, 0.5);
  part(new THREE.BoxGeometry(0.08, 1, 1), 0x5d6470, 0, 0.5, 2.6);
  part(new THREE.BoxGeometry(2.2, 0.08, 0.8), 0x5d6470, 0, 0, 2.6);
}

const ENEMY_TYPES = {
  soldier: { name: 'Soldier', build: buildSoldier, hp: 100, altitude: 0, approach: 3, stopDist: 14, range: 50, damage: 8, interval: 1.2, intervalJitter: 1, maxChance: 0.7, shotY: 1.5 },
  breacher: { name: 'Breacher', build: buildBreacher, hp: 160, altitude: 0, approach: 4.2, stopDist: 6, range: 14, damage: 14, interval: 1.0, intervalJitter: 0.5, maxChance: 0.8, shotY: 1.5 },
  drone: { name: 'Drone', build: buildDrone, hp: 50, altitude: 9, approach: 6, stopDist: 20, range: 45, damage: 6, interval: 0.7, intervalJitter: 0.3, maxChance: 0.5, shotY: 0, bob: true },
  tank: { name: 'Tank', build: buildTank, hp: 400, altitude: 0, approach: 1.8, stopDist: 45, range: 90, damage: 25, interval: 3, intervalJitter: 1, maxChance: 0.6, shotY: 1.8 },
  jet: { name: 'Fighter Jet', build: buildJet, hp: 250, altitude: 30, orbit: true, orbitRadius: 70, orbitSpeed: 0.35, range: 140, damage: 20, interval: 2.5, intervalJitter: 1, maxChance: 0.5, shotY: 0 },
};

const WAVE_ENEMY_POOLS = [
  ['soldier', 'drone'],
  ['soldier', 'drone', 'breacher', 'tank'],
  ['soldier', 'drone', 'breacher', 'tank', 'jet'],
];

function createEnemy(typeKey) {
  const def = ENEMY_TYPES[typeKey];
  const group = new THREE.Group();
  group.rotation.order = 'YXZ';
  def.build(group);
  const enemy = {
    type: typeKey,
    def,
    group,
    hp: def.hp,
    dead: false,
    deadTimer: 0,
    shootTimer: Math.random() * 2,
    orbitAngle: Math.random() * Math.PI * 2,
    bobTime: Math.random() * 6,
  };
  group.children.forEach((m) => { m.userData.enemy = enemy; });
  return enemy;
}

function spawnEnemy() {
  const pool = WAVE_ENEMY_POOLS[Math.min(wave, WAVE_ENEMY_POOLS.length - 1)];
  const typeKey = pool[Math.floor(Math.random() * pool.length)];
  const angle = Math.random() * Math.PI * 2;
  const dist = 60 + Math.random() * 30;
  const x = THREE.MathUtils.clamp(camera.position.x + Math.cos(angle) * dist, -WORLD_HALF + 5, WORLD_HALF - 5);
  const z = THREE.MathUtils.clamp(camera.position.z + Math.sin(angle) * dist, -WORLD_HALF + 5, WORLD_HALF - 5);
  const enemy = createEnemy(typeKey);
  enemy.group.position.set(x, groundHeight(x, z) + enemy.def.altitude, z);
  scene.add(enemy.group);
  enemies.push(enemy);
  waveSpawned++;
}

const raycaster = new THREE.Raycaster();

function clearLine(from, to) {
  const dir = to.clone().sub(from);
  const dist = dir.length();
  raycaster.set(from, dir.normalize());
  raycaster.far = dist;
  const blocked = raycaster.intersectObjects(worldMeshes, false).length > 0;
  raycaster.far = Infinity;
  return !blocked;
}

const material = (color) => new THREE.MeshLambertMaterial({ color });

function buildProceduralWeapon(w) {
  const g = new THREE.Group();
  const add = (geo, color, x, y, z) => {
    const mesh = new THREE.Mesh(geo, material(color));
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  if (w.type === 'pistol') {
    add(new THREE.BoxGeometry(0.05, 0.07, 0.2), w.color, 0, 0, 0);
    add(new THREE.BoxGeometry(0.045, 0.13, 0.06), w.accent, 0, -0.09, 0.04);
  } else {
    const barrelLen = w.type === 'sniper' ? 0.4 : 0.25;
    add(new THREE.BoxGeometry(0.06, 0.09, 0.3), w.color, 0, 0, 0);
    add(new THREE.BoxGeometry(0.025, 0.025, barrelLen), w.color, 0, 0.02, -0.27 - (barrelLen - 0.25) / 2);
    add(new THREE.BoxGeometry(0.045, 0.1, 0.2), w.accent, 0, 0, 0.22);
    add(new THREE.BoxGeometry(0.04, 0.14, 0.06), w.color, 0, -0.11, -0.04);
    if (w.type === 'sniper') {
      const scope = add(new THREE.CylinderGeometry(0.025, 0.025, 0.2, 8), w.color, 0, 0.09, -0.02);
      scope.rotation.x = Math.PI / 2;
    }
  }
  return g;
}

const weaponRoot = new THREE.Group();
weaponRoot.position.set(0.25, -0.22, -0.45);
camera.add(weaponRoot);
const weaponBase = weaponRoot.position.clone();

const gltfLoader = new GLTFLoader();
for (const w of WEAPONS) {
  weaponsById[w.id] = w;
  w.ammo = w.mag;
  w.remaining = w.reserve;
  w.model = buildProceduralWeapon(w);
  w.model.visible = false;
  weaponRoot.add(w.model);
  gltfLoader.load(
    `${MODEL_PATH}${w.id}.glb`,
    (gltf) => {
      const wrapper = new THREE.Group();
      wrapper.add(gltf.scene);
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const scale = 0.5 / Math.max(size.x, size.y, size.z);
      gltf.scene.scale.setScalar(scale);
      gltf.scene.position.copy(center).multiplyScalar(-scale);
      weaponRoot.remove(w.model);
      w.model = wrapper;
      wrapper.visible = w === currentWeapon;
      weaponRoot.add(wrapper);
    },
    undefined,
    () => {},
  );
}

let currentWeapon = WEAPONS[0];
currentWeapon.model.visible = true;

const player = { yaw: 0, pitch: 0, vx: 0, vz: 0, vy: 0, grounded: true };
camera.position.set(0, groundAt(0, 14) + EYE_HEIGHT, 14);

const keys = {};
let firing = false;
let fireCooldown = 0;
let reloading = false;
let reloadTimer = 0;
let recoil = 0;
let bobTime = 0;
let health = 100;
let kills = 0;
let hitTimer = 0;
let spawnTimer = 0;
let gameOver = false;
let wave = 0;
let waveKills = 0;
let waveSpawned = 0;

const weaponKeyMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 };

function setWeapon(index) {
  const w = WEAPONS[index];
  if (!w || w === currentWeapon) return;
  reloading = false;
  currentWeapon.model.visible = false;
  currentWeapon = w;
  w.model.visible = true;
  hud.weaponIcon.src = `assets/images/${w.id}.svg`;
  fireCooldown = 0.25;
}

function startReload() {
  if (reloading || currentWeapon.ammo >= currentWeapon.mag || currentWeapon.remaining <= 0) return;
  reloading = true;
  reloadTimer = currentWeapon.reload;
}

function finishReload() {
  const w = currentWeapon;
  const take = Math.min(w.mag - w.ammo, w.remaining);
  w.ammo += take;
  w.remaining -= take;
  reloading = false;
}

function damageEnemy(enemy, amount) {
  if (enemy.dead) return;
  enemy.hp -= amount;
  hitTimer = 0.15;
  if (enemy.hp <= 0) {
    enemy.dead = true;
    enemy.deadTimer = 0;
    kills++;
    waveKills++;
  }
}

function damagePlayer(amount) {
  if (gameOver) return;
  health = Math.max(0, health - amount);
  if (health <= 0) endMission(false);
}

function endMission(won) {
  gameOver = true;
  (won ? hud.complete : hud.gameover).style.display = 'flex';
  hud.hint.textContent = 'Click to restart';
  document.exitPointerLock();
}

function spawnTracer(from, to) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const mat = new THREE.LineBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.8 });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  tracers.push({ line, life: 0.06 });
}

const shotDir = new THREE.Vector3();
const forwardVec = new THREE.Vector3();
const spreadVec = new THREE.Vector3();

function fire() {
  const w = currentWeapon;
  if (gameOver || reloading || fireCooldown > 0) return;
  if (w.ammo <= 0) {
    startReload();
    return;
  }
  w.ammo--;
  fireCooldown = w.rate;
  recoil = Math.min(0.2, recoil + (w.type === 'sniper' ? 0.12 : w.type === 'pistol' ? 0.07 : 0.04));

  camera.getWorldDirection(forwardVec);
  spreadVec.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).multiplyScalar(w.spread);
  shotDir.copy(forwardVec).add(spreadVec).normalize();

  const targets = worldMeshes.slice();
  for (const e of enemies) if (!e.dead) targets.push(...e.group.children);
  raycaster.set(camera.position, shotDir);
  const hit = raycaster.intersectObjects(targets, false)[0];

  const muzzle = camera.localToWorld(new THREE.Vector3(0.25, -0.2, -0.9));
  const end = hit ? hit.point : camera.position.clone().addScaledVector(shotDir, 300);
  spawnTracer(muzzle, end);

  if (hit && hit.object.userData.enemy) {
    damageEnemy(hit.object.userData.enemy, w.damage);
  }
}

function resolveCollisions(pos) {
  const feet = pos.y - EYE_HEIGHT;
  for (const b of obstacles) {
    if (feet >= b.max.y - 0.05 || pos.y <= b.min.y) continue;
    const cx = THREE.MathUtils.clamp(pos.x, b.min.x, b.max.x);
    const cz = THREE.MathUtils.clamp(pos.z, b.min.z, b.max.z);
    const dx = pos.x - cx;
    const dz = pos.z - cz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= PLAYER_RADIUS * PLAYER_RADIUS) continue;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      const push = (PLAYER_RADIUS - d) / d;
      pos.x += dx * push;
      pos.z += dz * push;
    } else {
      const penL = pos.x - b.min.x;
      const penR = b.max.x - pos.x;
      const penF = pos.z - b.min.z;
      const penB = b.max.z - pos.z;
      const m = Math.min(penL, penR, penF, penB);
      if (m === penL) pos.x = b.min.x - PLAYER_RADIUS;
      else if (m === penR) pos.x = b.max.x + PLAYER_RADIUS;
      else if (m === penF) pos.z = b.min.z - PLAYER_RADIUS;
      else pos.z = b.max.z + PLAYER_RADIUS;
    }
  }
}

function updatePlayer(dt) {
  const yaw = player.yaw;
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const move = new THREE.Vector3();
  if (keys.KeyW) move.add(forward);
  if (keys.KeyS) move.sub(forward);
  if (keys.KeyD) move.add(right);
  if (keys.KeyA) move.sub(right);
  if (move.lengthSq() > 0) move.normalize();

  const speed = keys.ShiftLeft || keys.ShiftRight ? 10 : 6;
  const k = Math.min(1, dt * 10);
  player.vx = THREE.MathUtils.lerp(player.vx, move.x * speed, k);
  player.vz = THREE.MathUtils.lerp(player.vz, move.z * speed, k);

  const pos = camera.position;
  pos.x = THREE.MathUtils.clamp(pos.x + player.vx * dt, -WORLD_HALF + 2, WORLD_HALF - 2);
  pos.z = THREE.MathUtils.clamp(pos.z + player.vz * dt, -WORLD_HALF + 2, WORLD_HALF - 2);
  resolveCollisions(pos);

  if (keys.Space && player.grounded) {
    player.vy = 7;
    player.grounded = false;
  }
  player.vy -= 20 * dt;
  pos.y += player.vy * dt;
  const floor = groundAt(pos.x, pos.z) + EYE_HEIGHT;
  if (pos.y <= floor) {
    pos.y = floor;
    player.vy = 0;
    player.grounded = true;
  }

  camera.rotation.set(player.pitch, player.yaw, 0);
  bobTime += dt * (move.lengthSq() > 0 ? 9 : 0);
  recoil *= Math.exp(-dt * 12);
  weaponRoot.position.set(
    weaponBase.x,
    weaponBase.y + Math.sin(bobTime) * 0.008,
    weaponBase.z + recoil,
  );
  weaponRoot.rotation.x = -recoil * 0.6;
}

function updateEnemy(e, dt) {
  const g = e.group;
  const d = e.def;
  if (e.dead) {
    e.deadTimer += dt;
    g.rotation.x = -Math.PI / 2 * Math.min(1, e.deadTimer * 3);
    if (d.altitude > 0) {
      g.position.y = Math.max(groundHeight(g.position.x, g.position.z), g.position.y - dt * 12);
    }
    return;
  }
  const p = camera.position;
  if (d.orbit) {
    e.orbitAngle += d.orbitSpeed * dt;
    const a = e.orbitAngle;
    g.position.x = p.x + Math.cos(a) * d.orbitRadius;
    g.position.z = p.z + Math.sin(a) * d.orbitRadius;
    g.rotation.y = Math.atan2(Math.sin(a), -Math.cos(a));
  } else {
    const dx = p.x - g.position.x;
    const dz = p.z - g.position.z;
    const dist = Math.hypot(dx, dz);
    g.rotation.y = Math.atan2(-dx, -dz);
    if (dist > d.stopDist && dist > 0) {
      g.position.x += (dx / dist) * d.approach * dt;
      g.position.z += (dz / dist) * d.approach * dt;
    }
  }
  const dx = p.x - g.position.x;
  const dz = p.z - g.position.z;
  const dist = Math.hypot(dx, dz);
  e.bobTime += dt;
  const bob = d.bob ? Math.sin(e.bobTime * 2) * 0.3 : 0;
  g.position.y = groundHeight(g.position.x, g.position.z) + d.altitude + bob;

  e.shootTimer -= dt;
  if (e.shootTimer <= 0 && dist < d.range) {
    e.shootTimer = d.interval + Math.random() * d.intervalJitter;
    const from = new THREE.Vector3(g.position.x, g.position.y + d.shotY, g.position.z);
    if (clearLine(from, p)) {
      const chance = THREE.MathUtils.clamp(1 - dist / d.range, 0.2, d.maxChance);
      if (Math.random() < chance) damagePlayer(d.damage);
    }
  }
}

function updateWorld(dt) {
  for (const e of enemies) updateEnemy(e, dt);
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.dead && e.deadTimer > 8) {
      scene.remove(e.group);
      enemies.splice(i, 1);
    }
  }

  const quota = WAVE_QUOTAS[wave];
  if (waveKills >= quota) {
    wave++;
    waveKills = 0;
    waveSpawned = 0;
    spawnTimer = 3;
    if (wave >= WAVE_QUOTAS.length) {
      endMission(true);
      return;
    }
  }

  spawnTimer -= dt;
  const alive = enemies.filter((e) => !e.dead).length;
  if (spawnTimer <= 0 && alive < MAX_ENEMIES && waveSpawned < quota) {
    spawnEnemy();
    spawnTimer = 2 + Math.random() * 2;
  }

  for (let i = tracers.length - 1; i >= 0; i--) {
    const t = tracers[i];
    t.life -= dt;
    if (t.life <= 0) {
      scene.remove(t.line);
      t.line.geometry.dispose();
      t.line.material.dispose();
      tracers.splice(i, 1);
    }
  }

  if (fireCooldown > 0) fireCooldown -= dt;
  if (reloading) {
    reloadTimer -= dt;
    if (reloadTimer <= 0) finishReload();
  }
  if (firing && currentWeapon.auto) fire();
  hitTimer -= dt;
}

function updateHUD() {
  const w = currentWeapon;
  hud.health.textContent = Math.ceil(health);
  hud.kills.textContent = kills;
  hud.ammo.textContent = reloading ? '--' : w.ammo;
  hud.reserve.textContent = w.remaining;
  hud.weaponName.textContent = reloading ? `${w.name} (RELOADING)` : w.name;
  hud.hit.style.opacity = hitTimer > 0 ? '1' : '0';
  hud.mission.textContent = gameOver && wave >= WAVE_QUOTAS.length
    ? 'OBJECTIVE COMPLETE'
    : `WAVE ${Math.min(wave + 1, WAVE_QUOTAS.length)}/${WAVE_QUOTAS.length} · ELIMINATE HOSTILES ${waveKills}/${WAVE_QUOTAS[Math.min(wave, WAVE_QUOTAS.length - 1)]}`;
}

function locked() {
  return document.pointerLockElement === document.body;
}

hud.overlay.addEventListener('click', () => {
  if (gameOver) location.reload();
  else document.body.requestPointerLock();
});

document.addEventListener('pointerlockchange', () => {
  hud.overlay.style.display = locked() || gameOver ? 'none' : 'flex';
  if (gameOver) hud.overlay.style.display = 'flex';
});

document.addEventListener('mousemove', (e) => {
  if (!locked()) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * 0.0022, -1.5, 1.5);
});

document.addEventListener('mousedown', (e) => {
  if (!locked() || e.button !== 0) return;
  firing = true;
  if (!currentWeapon.auto) fire();
});

document.addEventListener('mouseup', (e) => {
  if (e.button === 0) firing = false;
});

document.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code in weaponKeyMap) setWeapon(weaponKeyMap[e.code]);
  if (e.code === 'KeyR') startReload();
});

document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

window.addEventListener('blur', () => {
  for (const k in keys) keys[k] = false;
  firing = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

for (let i = 0; i < Math.min(6, WAVE_QUOTAS[0]); i++) spawnEnemy();

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (locked() && !gameOver) {
    updatePlayer(dt);
    updateWorld(dt);
  }
  updateHUD();
  renderer.render(scene, camera);
}
animate();
