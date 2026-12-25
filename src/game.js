import * as THREE from 'three';
import { openConnection } from './net.js';

const EYE_HEIGHT = 1.7;
const PLAYER_RADIUS = 0.35;
const WORLD_BOUNDS = 290;
const GRAVITY = 24;
const JUMP_SPEED = 7.5;
const MAX_HEALTH = 100;
const REGEN_DELAY = 4;
const REGEN_RATE = 10;
const ENEMY_RANGE = 70;
const ENEMY_FIRE_INTERVAL = 1.8;
const ENEMY_DAMAGE = 8;
const SHOT_RANGE = 400;
const RANGE_DISTANCES = [25, 50, 75, 100, 150];
const RANGE_SPAWN = [0, 15];
const BOARD_COLOR = 0xe8e0c8;
const BOARD_HIT_COLOR = 0x555555;
const PVP_RESPAWN = 3;
const MULTI_RESPAWN = 5;
const SNAPSHOT_RATE = 0.1;
const ARENA_SEED = 99;

const WEAPONS = [
  { name: 'M4A1', role: 'primary', auto: true, rate: 0.085, damage: 22, mag: 30, reserve: 120, spread: 0.012, reload: 2.0, color: 0x3a3d33, barrel: 0.45, stock: 0.25 },
  { name: 'AK-47', role: 'primary', auto: true, rate: 0.1, damage: 30, mag: 30, reserve: 120, spread: 0.025, reload: 2.2, color: 0x4a4536, barrel: 0.5, stock: 0.3, wood: true },
  { name: 'AWM', role: 'primary', auto: false, rate: 1.4, damage: 150, mag: 5, reserve: 20, spread: 0.001, reload: 3.2, color: 0x2e3328, barrel: 0.7, stock: 0.35, scope: true },
  { name: 'MP5', role: 'primary', auto: true, rate: 0.07, damage: 17, mag: 30, reserve: 120, spread: 0.018, reload: 1.9, color: 0x2a2a2a, barrel: 0.25, stock: 0.18 },
  { name: 'SVD', role: 'primary', auto: false, rate: 0.9, damage: 90, mag: 10, reserve: 40, spread: 0.002, reload: 2.8, color: 0x3b3a2c, barrel: 0.6, stock: 0.35, wood: true, scope: true },
  { name: 'M249', role: 'primary', auto: true, rate: 0.07, damage: 20, mag: 100, reserve: 200, spread: 0.03, reload: 4.5, color: 0x333630, barrel: 0.55, stock: 0.2 },
  { name: 'Remington 870', role: 'primary', auto: false, rate: 0.85, damage: 12, pellets: 8, mag: 6, reserve: 30, spread: 0.05, reload: 3.0, color: 0x3d3a33, barrel: 0.5, stock: 0.3, wood: true },
  { name: 'Glock 19', role: 'sidearm', auto: false, rate: 0.18, damage: 18, mag: 15, reserve: 90, spread: 0.015, reload: 1.4, color: 0x1c1c1c, barrel: 0.2, stock: 0 },
  { name: 'M17', role: 'sidearm', auto: false, rate: 0.22, damage: 20, mag: 17, reserve: 85, spread: 0.015, reload: 1.5, color: 0x4a4d45, barrel: 0.22, stock: 0 },
  { name: 'Desert Eagle', role: 'sidearm', auto: false, rate: 0.3, damage: 45, mag: 7, reserve: 35, spread: 0.012, reload: 1.8, color: 0xb0a58f, barrel: 0.25, stock: 0 },
];

const OPERATIONS = [
  { name: 'Forward Operating Base', description: 'Fortified compound with sandbag cover.', building: [60, -40], cover: [0, 12], troops: 10, cacti: 14, dunes: 30, sky: 0xd9b98a, sun: 1.6, seed: 11 },
  { name: 'Dune Crossing', description: 'Open sand and rolling dunes.', building: [-70, -60], cover: [-10, 10], troops: 10, cacti: 6, dunes: 50, sky: 0xe6c79a, sun: 1.8, seed: 22 },
  { name: 'Oasis Village', description: 'Cactus-lined village with a banded house.', building: [40, -120], cover: [0, 10], troops: 14, cacti: 20, dunes: 20, sky: 0xcfc4a0, sun: 1.5, seed: 33 },
  { name: 'Radar Installation', description: 'Hilltop station at dusk.', building: [-30, -110], cover: [8, 10], troops: 9, cacti: 8, dunes: 25, sky: 0xb8a7a0, sun: 1.0, seed: 44 },
  { name: 'Supply Depot', description: 'Crate yards and a long warehouse.', building: [110, -30], cover: [-6, 10], troops: 11, cacti: 10, dunes: 35, sky: 0xd9b98a, sun: 1.6, seed: 55 },
  { name: 'Canyon Pass', description: 'Narrow approach through rock and cactus.', building: [-100, -140], cover: [0, 12], troops: 13, cacti: 26, dunes: 60, sky: 0xe0a878, sun: 1.7, seed: 66 },
  { name: 'Airstrip', description: 'Flat open ground under a pale sky.', building: [150, -110], cover: [0, 12], troops: 8, cacti: 4, dunes: 12, sky: 0xd0d8e0, sun: 1.9, seed: 77 },
  { name: 'Night Outpost', description: 'Low light and heavy resistance.', building: [-140, -40], cover: [0, 12], troops: 15, cacti: 10, dunes: 20, sky: 0x2a2a3a, sun: 0.35, seed: 88 },
];

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.getElementById('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd9b98a);
scene.fog = new THREE.Fog(0xd9b98a, 80, 320);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 600);
camera.rotation.order = 'YXZ';
camera.position.set(0, EYE_HEIGHT, 20);
scene.add(camera);

scene.add(new THREE.HemisphereLight(0xfff1d6, 0x8a6a40, 0.9));
const sun = new THREE.DirectionalLight(0xffe2b0, 1.6);
sun.position.set(60, 90, 40);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, far: 300 });
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(600, 600),
  new THREE.MeshStandardMaterial({ color: 0xcaa572, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const worldGroup = new THREE.Group();
scene.add(worldGroup);

const colliders = [];
const hittables = [];
const troops = [];
const rangeTargets = [];
const kills = { count: 0 };

const remoteGroup = new THREE.Group();
scene.add(remoteGroup);
const remotePlayers = new Map();
const remoteHittables = [];
let net = null;
let myId = null;
let netRoster = [];
let spawnPoints = [[0, 20]];
let respawnTimer = 0;
let netSendTimer = 0;
let lastAttacker = null;
let callsign = 'Operator';

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = Math.random;

function clearWorld() {
  for (const child of [...worldGroup.children]) {
    worldGroup.remove(child);
    child.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
  }
  for (const t of tracers) {
    scene.remove(t.line);
    t.line.geometry.dispose();
    t.line.material.dispose();
  }
  tracers.length = 0;
  colliders.length = 0;
  hittables.length = 0;
  troops.length = 0;
  rangeTargets.length = 0;
}

function setEnvironment(sky, sunIntensity) {
  scene.background.set(sky);
  scene.fog.color.set(sky);
  sun.intensity = sunIntensity;
}

function addBox(size, pos, color, { solid = true } = {}) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
  );
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  worldGroup.add(mesh);
  hittables.push(mesh);
  if (solid) {
    mesh.updateMatrixWorld();
    colliders.push(new THREE.Box3().setFromObject(mesh));
  }
  return mesh;
}

function table(x, z) {
  addBox([2.2, 0.1, 1.2], [x, 0.9, z], 0x6b4a2b);
  for (const [dx, dz] of [[-1, -0.5], [1, -0.5], [-1, 0.5], [1, 0.5]]) {
    addBox([0.1, 0.85, 0.1], [x + dx * 0.95, 0.425, z + dz * 0.45], 0x4a3320);
  }
}

function chair(x, z) {
  addBox([0.5, 0.06, 0.5], [x, 0.45, z], 0x7a5630);
  addBox([0.5, 0.5, 0.06], [x, 0.72, z - 0.22], 0x7a5630);
}

function sofa(x, z) {
  addBox([2, 0.45, 0.8], [x, 0.25, z], 0x3e4a3a);
  addBox([2, 0.5, 0.2], [x, 0.7, z - 0.3], 0x3e4a3a);
}

function bed(x, z) {
  addBox([2, 0.4, 1.1], [x, 0.2, z], 0x5a4632);
  addBox([1.9, 0.2, 1.0], [x, 0.5, z], 0xd9ccb0);
  addBox([0.5, 0.12, 0.6], [x, 0.66, z - 0.3], 0xf4f0e6);
}

function shelf(x, z) {
  addBox([2.4, 2.2, 0.4], [x, 1.1, z], 0x6b4a2b);
  addBox([0.3, 0.45, 0.3], [x - 0.6, 0.5, z + 0.25], 0x2f5d7c);
  addBox([0.3, 0.45, 0.3], [x, 0.5, z + 0.25], 0x9c3b2e);
}

function crate(x, z, y = 0.4) {
  addBox([0.8, 0.8, 0.8], [x, y, z], 0x8b6b3e);
}

function cabinet(x, z) {
  addBox([0.6, 1.4, 0.6], [x, 0.7, z], 0x6f7476);
}

function buildBuilding(cx, cz) {
  const W = 24;
  const D = 18;
  const H = 14;
  const BAND = 2;
  const DOOR_W = 3;
  const bandA = 0xc97c4a;
  const bandB = 0xe8d3a6;

  for (let i = 0; i < H / BAND; i++) {
    const y0 = i * BAND;
    const y = y0 + BAND / 2;
    const color = i % 2 ? bandA : bandB;
    addBox([W, BAND, 0.4], [cx, y, cz - D / 2 + 0.2], color);
    addBox([0.4, BAND, D], [cx - W / 2 + 0.2, y, cz], color);
    addBox([0.4, BAND, D], [cx + W / 2 - 0.2, y, cz], color);
    const frontZ = cz + D / 2 - 0.2;
    if (y0 < BAND) {
      const segW = (W - DOOR_W) / 2;
      addBox([segW, BAND, 0.4], [cx - W / 2 + segW / 2, y, frontZ], color);
      addBox([segW, BAND, 0.4], [cx + W / 2 - segW / 2, y, frontZ], color);
    } else {
      addBox([W, BAND, 0.4], [cx, y, frontZ], color);
    }
  }
  addBox([W - 0.8, 0.1, D - 0.8], [cx, 0.05, cz], 0x8a7a66, { solid: false });
  addBox([W + 0.8, 0.4, D + 0.8], [cx, H + 0.2, cz], 0x7d6a4f);

  table(cx - 4, cz - 2);
  chair(cx - 5.4, cz - 2);
  chair(cx - 2.6, cz - 2);
  chair(cx - 4, cz - 3.1);
  chair(cx - 4, cz - 0.9);
  sofa(cx + 5, cz + 5);
  bed(cx + 7, cz - 4);
  shelf(cx + 5, cz - 8.4);
  cabinet(cx - 11.2, cz + 7);
  crate(cx - 9, cz + 1);
  crate(cx - 9, cz + 1.9, 1.2);
  crate(cx + 8.5, cz + 6);
}

function buildCover(cx, cz) {
  for (let layer = 0; layer < 2; layer++) {
    for (let i = -6; i <= 6; i++) {
      addBox([1.2, 0.6, 0.6], [cx + i * 1.2, 0.3 + layer * 0.6, cz], 0x9c8a5a);
    }
  }
}

function buildCacti(count, avoid) {
  for (let i = 0; i < count; i++) {
    const x = (rng() * 2 - 1) * 200;
    const z = (rng() * 2 - 1) * 200;
    if (avoid.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r)) continue;
    addBox([0.5, 3, 0.5], [x, 1.5, z], 0x4f7a3a);
    addBox([0.9, 0.3, 0.3], [x + 0.35, 1.9, z], 0x4f7a3a, { solid: false });
    addBox([0.3, 0.9, 0.3], [x + 0.6, 2.3, z], 0x4f7a3a, { solid: false });
  }
}

const duneMaterial = new THREE.MeshStandardMaterial({ color: 0xd6b27e, roughness: 1 });
function buildDunes(count) {
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const dist = 130 + rng() * 130;
    const r = 8 + rng() * 17;
    const dune = new THREE.Mesh(
      new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      duneMaterial
    );
    dune.scale.y = 0.25;
    dune.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
    dune.receiveShadow = true;
    worldGroup.add(dune);
  }
}

const camoMaterials = [0xb8a070, 0x8c7550, 0x6e5a3c, 0xd4b98c].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
);
const gearMaterial = new THREE.MeshStandardMaterial({ color: 0x4b4a36, roughness: 0.9 });
const skinMaterial = new THREE.MeshStandardMaterial({ color: 0x9a6b45, roughness: 0.8 });
const gunMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
const randomCamo = () => camoMaterials[Math.floor(Math.random() * camoMaterials.length)];

function makeTroop(x, z, yaw) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = yaw;
  worldGroup.add(group);

  const torsoMaterial = new THREE.MeshStandardMaterial({ color: 0xa08a5c, roughness: 0.9 });
  const troop = { group, torsoMaterial, hp: 100, alive: true, cooldown: 1 + Math.random() * 2, flash: 0 };

  const part = (geometry, material, pos, name) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...pos);
    mesh.castShadow = true;
    mesh.userData = { troop, part: name };
    group.add(mesh);
    hittables.push(mesh);
    return mesh;
  };
  const box = (size) => new THREE.BoxGeometry(...size);

  part(box([0.22, 0.8, 0.25]), randomCamo(), [-0.14, 0.4, 0], 'legs');
  part(box([0.22, 0.8, 0.25]), randomCamo(), [0.14, 0.4, 0], 'legs');
  part(box([0.5, 0.7, 0.3]), torsoMaterial, [0, 1.15, 0], 'torso');
  part(box([0.18, 0.6, 0.18]), randomCamo(), [-0.36, 1.15, 0], 'arms');
  part(box([0.18, 0.6, 0.18]), randomCamo(), [0.36, 1.15, 0], 'arms');
  part(new THREE.SphereGeometry(0.14, 12, 10), skinMaterial, [0, 1.7, 0], 'head');
  part(box([0.36, 0.14, 0.36]), gearMaterial, [0, 1.83, 0], 'head');
  part(box([0.08, 0.1, 0.9]), gunMaterial, [0.22, 1.15, -0.35], 'rifle');

  troops.push(troop);
}

function buildMission(op) {
  clearWorld();
  rng = mulberry32(op.seed);
  setEnvironment(op.sky, op.sun);

  const [bx, bz] = op.building;
  const spawn = [bx, bz + 30];
  buildBuilding(bx, bz);
  buildCover(bx + op.cover[0], bz + op.cover[1]);
  buildCacti(op.cacti, [[spawn[0], spawn[1], 20], [bx, bz, 20]]);
  buildDunes(op.dunes);

  let placed = 0;
  for (let attempt = 0; placed < op.troops && attempt < op.troops * 20; attempt++) {
    const x = bx + (rng() * 2 - 1) * 40;
    const z = bz + (rng() * 2 - 1) * 40;
    if (Math.abs(x - bx) < 16 && Math.abs(z - bz) < 12) continue;
    if (Math.hypot(x - spawn[0], z - spawn[1]) < 15) continue;
    makeTroop(x, z, rng() * Math.PI * 2);
    placed++;
  }
  spawnPoints = [spawn];
  return spawn;
}

function buildRange() {
  clearWorld();
  setEnvironment(0xd9b98a, 1.6);
  addBox([8, 0.9, 1], [0, 0.45, 10], 0x6b4a2b);
  for (const d of RANGE_DISTANCES) {
    addBox([8, 0.02, 0.1], [0, 0.01, -d], 0xffffff, { solid: false });
    for (const x of [-3, 0, 3]) {
      const board = addBox([1.2, 1.8, 0.08], [x, 0.9, -d], BOARD_COLOR, { solid: false });
      board.userData.target = { mesh: board, hit: false };
      rangeTargets.push(board);
    }
  }
}

function buildArena() {
  clearWorld();
  rng = mulberry32(ARENA_SEED);
  setEnvironment(0xd9b98a, 1.6);
  spawnPoints = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    spawnPoints.push([Math.cos(a) * 40, Math.sin(a) * 40]);
  }
  for (let i = 0; i < 14; i++) {
    const x = (rng() * 2 - 1) * 45;
    const z = (rng() * 2 - 1) * 45;
    if (Math.hypot(x, z) < 8) continue;
    if (spawnPoints.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 5)) continue;
    addBox([2.4, 1.1, 0.6], [x, 0.55, z], 0x9c8a5a);
  }
  buildCacti(12, spawnPoints.map(([x, z]) => [x, z, 6]));
  buildDunes(20);
}

function resetRangeTargets() {
  for (const board of rangeTargets) {
    board.userData.target.hit = false;
    board.material.color.setHex(BOARD_COLOR);
  }
  rangeShots = 0;
  rangeHits = 0;
}

function makeRemoteFigure(id) {
  const group = new THREE.Group();
  remoteGroup.add(group);
  const torsoMaterial = new THREE.MeshStandardMaterial({ color: 0x3d6b8c, roughness: 0.9 });
  const part = (geometry, material, pos, name) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...pos);
    mesh.castShadow = true;
    mesh.userData = { remote: id, part: name };
    group.add(mesh);
    remoteHittables.push(mesh);
  };
  const box = (size) => new THREE.BoxGeometry(...size);
  part(box([0.22, 0.8, 0.25]), randomCamo(), [-0.14, 0.4, 0], 'legs');
  part(box([0.22, 0.8, 0.25]), randomCamo(), [0.14, 0.4, 0], 'legs');
  part(box([0.5, 0.7, 0.3]), torsoMaterial, [0, 1.15, 0], 'torso');
  part(box([0.18, 0.6, 0.18]), randomCamo(), [-0.36, 1.15, 0], 'arms');
  part(box([0.18, 0.6, 0.18]), randomCamo(), [0.36, 1.15, 0], 'arms');
  part(new THREE.SphereGeometry(0.14, 12, 10), skinMaterial, [0, 1.7, 0], 'head');
  part(box([0.36, 0.14, 0.36]), gearMaterial, [0, 1.83, 0], 'head');
  part(box([0.08, 0.1, 0.9]), gunMaterial, [0.22, 1.15, -0.35], 'rifle');
  return { id, group, target: { x: 0, y: 0, z: 0, yaw: 0 } };
}

function removeRemoteFigure(id) {
  const figure = remotePlayers.get(id);
  if (!figure) return;
  remoteGroup.remove(figure.group);
  figure.group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
  for (let i = remoteHittables.length - 1; i >= 0; i--) {
    if (remoteHittables[i].userData.remote === id) remoteHittables.splice(i, 1);
  }
  remotePlayers.delete(id);
}

function syncRemotePlayers(list) {
  netRoster = list;
  const present = new Set();
  for (const p of list) {
    if (p.id === myId || typeof p.x !== 'number') continue;
    present.add(p.id);
    let figure = remotePlayers.get(p.id);
    if (!figure) {
      figure = makeRemoteFigure(p.id);
      figure.group.position.set(p.x, p.y, p.z);
      remotePlayers.set(p.id, figure);
    }
    figure.target = { x: p.x, y: p.y, z: p.z, yaw: p.yaw };
    figure.group.visible = p.alive !== false;
  }
  for (const id of [...remotePlayers.keys()]) {
    if (!present.has(id)) removeRemoteFigure(id);
  }
  renderScoreboard();
}

function renderScoreboard() {
  const board = document.getElementById('scoreboard');
  board.hidden = !net;
  board.textContent = [...netRoster]
    .sort((a, b) => (b.kills ?? 0) - (a.kills ?? 0))
    .map((p) => `${p.name}  ${p.kills ?? 0}/${p.deaths ?? 0}${p.id === myId ? ' (you)' : ''}`)
    .join('\n');
}

function clearRemotePlayers() {
  for (const id of [...remotePlayers.keys()]) removeRemoteFigure(id);
  netRoster = [];
}

function handleNetMessage(msg) {
  switch (msg.t) {
    case 'welcome':
      myId = msg.id;
      break;
    case 'players':
      syncRemotePlayers(msg.list);
      break;
    case 'hit':
      if (inGame) {
        lastAttacker = msg.from;
        damagePlayer(msg.dmg);
      }
      break;
    case 'kill':
      addChat('Kill feed', `${msg.killer} eliminated ${msg.victim}`);
      break;
    case 'chat':
      addChat(msg.name, msg.text);
      break;
    case 'error':
      endNetSession(msg.message);
      break;
    default:
      break;
  }
}

const netMsg = document.getElementById('net-msg');

function closeNetSession() {
  const conn = net;
  net = null;
  myId = null;
  clearRemotePlayers();
  renderScoreboard();
  conn?.close();
}

function endNetSession(message) {
  closeNetSession();
  if (inGame) returnToMenu();
  netMsg.textContent = message;
}

function beginNetSession(room) {
  const url = document.getElementById('server-input').value.trim();
  if (!/^wss?:\/\/\S+$/.test(url)) {
    netMsg.textContent = 'Server URL must start with ws:// or wss://';
    return false;
  }
  callsign = document.getElementById('callsign-input').value.trim().slice(0, 20) || 'Operator';
  netMsg.textContent = 'Connecting...';
  closeNetSession();
  const conn = openConnection(url, room, callsign, {
    onMessage: (msg) => {
      if (net === conn) handleNetMessage(msg);
    },
    onError: () => {
      if (net === conn) endNetSession('Could not reach the server.');
    },
    onClose: () => {
      if (net === conn) endNetSession('Disconnected from server.');
    },
  });
  net = conn;
  netMsg.textContent = '';
  return true;
}

const player = { health: MAX_HEALTH, feet: 0, vy: 0, lastHit: -Infinity, grounded: true };
const loadout = [0, 7];
let activeSlot = 0;
let currentWeapon = loadout[0];
let weaponState = WEAPONS.map((w) => ({ mag: w.mag, reserve: w.reserve }));
let cooldown = 0;
let reloadTimer = 0;
let kick = 0;
let flashTimer = 0;
let aiming = false;
let mouseHeld = false;
let locked = false;
let chatOpen = false;
let inGame = false;
let dead = false;
let missionComplete = false;
let mode = 'mission';
let opIndex = 0;
let rangeShots = 0;
let rangeHits = 0;
let elapsed = 0;
let damageFlash = 0;
const keys = {};

const weaponRoot = new THREE.Object3D();
weaponRoot.position.set(0.25, -0.22, -0.42);
camera.add(weaponRoot);
let weaponFlash = null;

function buildWeaponModel(w) {
  while (weaponRoot.children.length) weaponRoot.remove(weaponRoot.children[0]);
  const bodyMat = new THREE.MeshStandardMaterial({ color: w.color, roughness: 0.5, metalness: 0.3 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.8 });
  const add = (size, pos, material = bodyMat) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...pos);
    weaponRoot.add(mesh);
    return mesh;
  };
  add([0.06, 0.1, 0.28], [0, 0, 0]);
  add([0.035, 0.035, w.barrel], [0, 0.01, -0.14 - w.barrel / 2]);
  if (w.stock) add([0.05, 0.09, w.stock], [0, -0.01, 0.14 + w.stock / 2], w.wood ? woodMat : bodyMat);
  add([0.045, 0.14, 0.07], [0, -0.12, -0.02]);
  if (w.scope) add([0.04, 0.05, 0.22], [0, 0.08, -0.05], gunMaterial);

  weaponFlash = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffcc66 })
  );
  weaponFlash.position.set(0, 0.01, -0.14 - w.barrel - 0.03);
  weaponFlash.visible = false;
  weaponRoot.add(weaponFlash);
}

const tracers = [];
function addTracer(from, to, color) {
  const geometry = new THREE.BufferGeometry().setFromPoints([from, to]);
  const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  scene.add(line);
  tracers.push({ line, life: 0.06 });
}

const raycaster = new THREE.Raycaster();
const baseDir = new THREE.Vector3();
const shotDir = new THREE.Vector3();
const shotOrigin = new THREE.Vector3();
const tmpVec = new THREE.Vector3();

const chatLog = document.getElementById('chat-log');
const chatBox = document.getElementById('chat');
const chatInput = document.getElementById('chat-input');
const overlay = document.getElementById('overlay');
const canvas = renderer.domElement;

function addChat(author, text) {
  const line = document.createElement('div');
  const name = document.createElement('b');
  name.textContent = `${author}: `;
  line.append(name, document.createTextNode(text));
  chatLog.append(line);
  while (chatLog.children.length > 50) chatLog.firstChild.remove();
  chatLog.scrollTop = chatLog.scrollHeight;
}

function openChat() {
  chatOpen = true;
  for (const k of Object.keys(keys)) keys[k] = false;
  mouseHeld = false;
  chatBox.classList.add('open');
  document.exitPointerLock();
  chatInput.focus();
}

function closeChat() {
  chatOpen = false;
  chatBox.classList.remove('open');
  chatInput.blur();
  updateOverlay();
}

chatInput.addEventListener('keydown', (e) => {
  if (e.code === 'Enter') {
    const text = chatInput.value.trim();
    if (text) {
      if (net) net.send({ t: 'chat', text });
      else addChat('You', text);
    }
    chatInput.value = '';
    closeChat();
  } else if (e.code === 'Escape') {
    chatInput.value = '';
    closeChat();
  }
  e.stopPropagation();
});

function updateOverlay() {
  let screen = null;
  if (!chatOpen && !locked) screen = !inGame ? 'menu' : dead ? 'dead' : 'pause';
  overlay.style.display = screen ? 'flex' : 'none';
  document.getElementById('menu').hidden = screen !== 'menu';
  document.getElementById('pause').hidden = screen !== 'pause';
  document.getElementById('dead').hidden = screen !== 'dead';
}

function isActive() {
  return inGame && !dead && (locked || chatOpen);
}

function resetPlayer(spawn) {
  player.health = MAX_HEALTH;
  player.feet = 0;
  player.vy = 0;
  player.lastHit = -Infinity;
  player.grounded = true;
  dead = false;
  missionComplete = false;
  kills.count = 0;
  rangeHits = 0;
  camera.position.set(spawn[0], EYE_HEIGHT, spawn[1]);
  camera.rotation.set(0, 0, 0);
  camera.fov = 75;
  camera.updateProjectionMatrix();
  weaponState = WEAPONS.map((w) => ({ mag: w.mag, reserve: w.reserve }));
  aiming = false;
  mouseHeld = false;
  reloadTimer = 0;
  cooldown = 0;
  activeSlot = 0;
  currentWeapon = loadout[0];
  buildWeaponModel(WEAPONS[currentWeapon]);
  updateHud();
}

function startMission(index) {
  mode = 'mission';
  opIndex = index;
  const spawn = buildMission(OPERATIONS[index]);
  resetPlayer(spawn);
  inGame = true;
  canvas.requestPointerLock();
  updateOverlay();
}

function startRange() {
  mode = 'range';
  buildRange();
  resetPlayer(RANGE_SPAWN);
  inGame = true;
  canvas.requestPointerLock();
  updateOverlay();
}

function returnToMenu() {
  closeNetSession();
  inGame = false;
  document.exitPointerLock();
  updateOverlay();
}

function startPvp() {
  if (!beginNetSession('pvp')) return;
  mode = 'pvp';
  buildArena();
  resetPlayer(spawnPoints[0]);
  inGame = true;
  respawnTimer = 0;
  canvas.requestPointerLock();
  updateOverlay();
}

function startMultiplayer(index) {
  if (!beginNetSession(`op-${index + 1}`)) return;
  mode = 'multi';
  opIndex = index;
  const spawn = buildMission(OPERATIONS[index]);
  resetPlayer(spawn);
  inGame = true;
  respawnTimer = 0;
  canvas.requestPointerLock();
  updateOverlay();
}

function populateMenu() {
  const primarySelect = document.getElementById('primary-select');
  const sidearmSelect = document.getElementById('sidearm-select');
  WEAPONS.forEach((w, i) => {
    const option = new Option(w.name, String(i));
    if (w.role === 'primary') primarySelect.append(option);
    else sidearmSelect.append(option);
  });
  primarySelect.value = String(loadout[0]);
  sidearmSelect.value = String(loadout[1]);
  primarySelect.addEventListener('change', () => { loadout[0] = Number(primarySelect.value); });
  sidearmSelect.addEventListener('change', () => { loadout[1] = Number(sidearmSelect.value); });

  const opList = document.getElementById('op-list');
  OPERATIONS.forEach((op, i) => {
    const button = document.createElement('button');
    button.textContent = `${i + 1}. ${op.name}`;
    const small = document.createElement('small');
    small.textContent = op.description;
    button.append(small);
    button.addEventListener('click', () => startMission(i));
    opList.append(button);
  });

  document.getElementById('range-btn').addEventListener('click', startRange);
  document.getElementById('pvp-btn').addEventListener('click', startPvp);

  const multiList = document.getElementById('multi-list');
  OPERATIONS.forEach((op, i) => {
    const button = document.createElement('button');
    button.textContent = `${i + 1}. ${op.name}`;
    const small = document.createElement('small');
    small.textContent = `Shared with other players. ${op.description}`;
    button.append(small);
    button.addEventListener('click', () => startMultiplayer(i));
    multiList.append(button);
  });
  document.getElementById('resume-btn').addEventListener('click', () => canvas.requestPointerLock());
  document.getElementById('pause-menu-btn').addEventListener('click', returnToMenu);
  document.getElementById('dead-menu-btn').addEventListener('click', returnToMenu);
  document.getElementById('retry-btn').addEventListener('click', () => startMission(opIndex));
}

document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === canvas;
  updateOverlay();
});

document.addEventListener('mousemove', (e) => {
  if (!locked) return;
  camera.rotation.y -= e.movementX * 0.002;
  camera.rotation.x = Math.max(-1.5, Math.min(1.5, camera.rotation.x - e.movementY * 0.002));
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('mousedown', (e) => {
  if (!locked || chatOpen) return;
  if (e.button === 0) {
    mouseHeld = true;
    if (!WEAPONS[currentWeapon].auto) fire();
  } else if (e.button === 2) {
    aiming = true;
  }
});
document.addEventListener('mouseup', (e) => {
  if (e.button === 0) mouseHeld = false;
  if (e.button === 2) aiming = false;
});

document.addEventListener('keydown', (e) => {
  if (chatOpen) return;
  if (e.code === 'KeyT') {
    e.preventDefault();
    openChat();
    return;
  }
  if (!locked) return;
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (e.code === 'KeyR') startReload();
  if (e.code === 'KeyF' && mode === 'range') resetRangeTargets();
  if (e.code === 'Digit1') switchWeapon(0);
  if (e.code === 'Digit2') switchWeapon(1);
});
document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function switchWeapon(slot) {
  if (slot === activeSlot) return;
  activeSlot = slot;
  currentWeapon = loadout[slot];
  reloadTimer = 0;
  cooldown = 0;
  buildWeaponModel(WEAPONS[currentWeapon]);
  updateHud();
}

function startReload() {
  const w = WEAPONS[currentWeapon];
  const ws = weaponState[currentWeapon];
  if (reloadTimer > 0 || ws.mag === w.mag || ws.reserve <= 0) return;
  reloadTimer = w.reload;
}

function finishReload() {
  const w = WEAPONS[currentWeapon];
  const ws = weaponState[currentWeapon];
  const take = Math.min(w.mag - ws.mag, ws.reserve);
  ws.mag += take;
  ws.reserve -= take;
}

function killTroop(troop) {
  troop.alive = false;
  kills.count++;
  troop.group.rotation.x = -Math.PI / 2;
  troop.group.position.y = 0.15;
  addChat('Sector VI', 'Hostile down.');
}

function hitTroop(troop, damage) {
  if (!troop.alive) return;
  troop.hp -= damage;
  troop.torsoMaterial.emissive.setRGB(0.5, 0, 0);
  troop.flash = 0.12;
  if (troop.hp <= 0) killTroop(troop);
}

function applyHit(hit, damage) {
  const ud = hit.object.userData;
  if (ud.remote !== undefined) {
    if (mode === 'pvp' && net) {
      net.send({ t: 'hit', target: ud.remote, dmg: damage * (ud.part === 'head' ? 2 : 1) });
    }
  } else if (ud.troop) {
    hitTroop(ud.troop, damage * (ud.part === 'head' ? 2 : 1));
  } else if (ud.target && !ud.target.hit) {
    ud.target.hit = true;
    ud.target.mesh.material.color.setHex(BOARD_HIT_COLOR);
    rangeHits++;
  }
}

function fire() {
  if (reloadTimer > 0 || cooldown > 0 || dead) return;
  const w = WEAPONS[currentWeapon];
  const ws = weaponState[currentWeapon];
  if (ws.mag <= 0) {
    startReload();
    return;
  }
  ws.mag--;
  cooldown = w.rate;
  kick = 1;
  flashTimer = 0.05;
  weaponFlash.visible = true;
  if (mode === 'range') rangeShots++;

  camera.getWorldDirection(baseDir);
  camera.getWorldPosition(shotOrigin);
  const start = weaponFlash.getWorldPosition(tmpVec).clone();
  const pellets = w.pellets || 1;
  for (let p = 0; p < pellets; p++) {
    shotDir.copy(baseDir);
    shotDir.x += (Math.random() * 2 - 1) * w.spread;
    shotDir.y += (Math.random() * 2 - 1) * w.spread;
    shotDir.normalize();
    raycaster.set(shotOrigin, shotDir);
    raycaster.far = SHOT_RANGE;

    const targets = remoteHittables.length
      ? hittables.concat(remoteHittables.filter((m) => m.parent.visible))
      : hittables;
    const hit = raycaster.intersectObjects(targets, false)[0];
    const end = hit ? hit.point.clone() : shotOrigin.clone().addScaledVector(shotDir, SHOT_RANGE);
    addTracer(start.clone(), end, 0xffe08a);
    if (hit) applyHit(hit, w.damage);
  }
  updateHud();
}

function blocked(x, z, feet) {
  for (const b of colliders) {
    if (feet >= b.max.y - 0.2 || feet + EYE_HEIGHT <= b.min.y) continue;
    const cx = Math.max(b.min.x, Math.min(x, b.max.x));
    const cz = Math.max(b.min.z, Math.min(z, b.max.z));
    const dx = x - cx;
    const dz = z - cz;
    if (dx * dx + dz * dz < PLAYER_RADIUS * PLAYER_RADIUS) return true;
  }
  return false;
}

function groundAt(x, z, feet) {
  let y = 0;
  for (const b of colliders) {
    if (x < b.min.x - PLAYER_RADIUS || x > b.max.x + PLAYER_RADIUS) continue;
    if (z < b.min.z - PLAYER_RADIUS || z > b.max.z + PLAYER_RADIUS) continue;
    if (b.max.y <= feet + 0.3 && b.max.y > y) y = b.max.y;
  }
  return y;
}

function damagePlayer(amount) {
  if (dead) return;
  player.health -= amount;
  player.lastHit = elapsed;
  damageFlash = 1;
  if (player.health <= 0) {
    player.health = 0;
    dead = true;
    if (net && (mode === 'pvp' || mode === 'multi')) {
      respawnTimer = mode === 'pvp' ? PVP_RESPAWN : MULTI_RESPAWN;
      net.send({ t: 'died', by: lastAttacker });
      lastAttacker = null;
    } else {
      document.exitPointerLock();
      updateOverlay();
    }
  }
}

function respawn() {
  const [x, z] = spawnPoints[Math.floor(Math.random() * spawnPoints.length)];
  player.health = MAX_HEALTH;
  player.feet = 0;
  player.vy = 0;
  player.lastHit = -Infinity;
  player.grounded = true;
  dead = false;
  camera.position.set(x, EYE_HEIGHT, z);
  weaponState = WEAPONS.map((w) => ({ mag: w.mag, reserve: w.reserve }));
  reloadTimer = 0;
  cooldown = 0;
  updateHud();
}

function updatePlayer(dt) {
  if (!isActive()) return;
  const sprint = keys.ShiftLeft || keys.ShiftRight;
  const speed = sprint ? 9 : 5;
  const yaw = camera.rotation.y;
  const forward = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
  let mx = 0;
  let mz = 0;
  if (keys.KeyW) { mx += forward.x; mz += forward.z; }
  if (keys.KeyS) { mx -= forward.x; mz -= forward.z; }
  if (keys.KeyD) { mx += right.x; mz += right.z; }
  if (keys.KeyA) { mx -= right.x; mz -= right.z; }
  const len = Math.hypot(mx, mz);
  if (len > 0) {
    mx = (mx / len) * speed * dt;
    mz = (mz / len) * speed * dt;
  }

  let px = camera.position.x;
  let pz = camera.position.z;
  const feet = player.feet;
  if (!blocked(px + mx, pz, feet)) px += mx;
  if (!blocked(px, pz + mz, feet)) pz += mz;
  px = Math.max(-WORLD_BOUNDS, Math.min(WORLD_BOUNDS, px));
  pz = Math.max(-WORLD_BOUNDS, Math.min(WORLD_BOUNDS, pz));

  if (keys.Space && player.grounded) {
    player.vy = JUMP_SPEED;
    player.grounded = false;
  }
  player.vy -= GRAVITY * dt;
  let newFeet = feet + player.vy * dt;
  const g = groundAt(px, pz, newFeet);
  if (newFeet <= g) {
    newFeet = g;
    player.vy = 0;
    player.grounded = true;
  } else {
    player.grounded = false;
  }
  player.feet = newFeet;
  camera.position.set(px, newFeet + EYE_HEIGHT, pz);
}

function updateTroops(dt) {
  const active = isActive();
  const px = camera.position.x;
  const pz = camera.position.z;
  for (const t of troops) {
    if (t.flash > 0) {
      t.flash -= dt;
      if (t.flash <= 0) t.torsoMaterial.emissive.setRGB(0, 0, 0);
    }
    if (!active || !t.alive) continue;
    const dx = px - t.group.position.x;
    const dz = pz - t.group.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist > ENEMY_RANGE) continue;

    t.group.rotation.y = Math.atan2(-dx, -dz);
    t.cooldown -= dt;
    if (t.cooldown > 0) continue;
    t.cooldown = ENEMY_FIRE_INTERVAL * (0.7 + Math.random() * 0.6);

    const from = new THREE.Vector3(t.group.position.x, 1.15, t.group.position.z);
    addTracer(from, camera.position.clone(), 0xff6644);
    const hitChance = 0.4 * (1 - dist / ENEMY_RANGE);
    if (Math.random() < hitChance) damagePlayer(ENEMY_DAMAGE);
  }
}

function checkMissionComplete() {
  if (!inGame || (mode !== 'mission' && mode !== 'multi') || missionComplete || troops.length === 0) return;
  if (troops.every((t) => !t.alive)) {
    missionComplete = true;
    addChat('Sector VI', `${OPERATIONS[opIndex].name} secured.`);
  }
}

function updateHud() {
  const w = WEAPONS[currentWeapon];
  const ws = weaponState[currentWeapon];
  document.getElementById('health').textContent = Math.ceil(player.health);
  document.getElementById('weapon').textContent = w.name;
  document.getElementById('ammo').textContent = `${ws.mag} / ${ws.reserve}`;

  const isRange = mode === 'range';
  document.getElementById('kills-label').textContent = isRange ? 'BOARDS ' : 'KILLS ';
  document.getElementById('kills').textContent = isRange ? `${rangeHits} / ${rangeTargets.length}` : kills.count;

  if (isRange) {
    document.getElementById('mission').textContent = `FIRING RANGE  shots ${rangeShots}  [F] reset`;
  } else if (mode === 'pvp') {
    const self = netRoster.find((p) => p.id === myId);
    document.getElementById('mission').textContent = `PVP ARENA  kills ${self?.kills ?? 0}  deaths ${self?.deaths ?? 0}`;
  } else if (inGame) {
    const op = OPERATIONS[opIndex];
    const alive = troops.filter((t) => t.alive).length;
    const label = mode === 'multi' ? `${op.name} (MULTIPLAYER)` : op.name;
    document.getElementById('mission').textContent = `${label}  hostiles ${alive}`;
  } else {
    document.getElementById('mission').textContent = '';
  }

  let status = '';
  if (net && dead) status = `RESPAWNING IN ${Math.ceil(respawnTimer)}`;
  else if (reloadTimer > 0) status = 'RELOADING...';
  else if (ws.mag === 0) status = 'EMPTY - press R';
  else if (missionComplete) status = 'OPERATION COMPLETE - Esc for menu';
  document.getElementById('status').textContent = status;
}

function updateEffects(dt) {
  for (let i = tracers.length - 1; i >= 0; i--) {
    tracers[i].life -= dt;
    if (tracers[i].life <= 0) {
      scene.remove(tracers[i].line);
      tracers[i].line.geometry.dispose();
      tracers[i].line.material.dispose();
      tracers.splice(i, 1);
    }
  }
  if (flashTimer > 0) {
    flashTimer -= dt;
    if (flashTimer <= 0) weaponFlash.visible = false;
  }
  kick = Math.max(0, kick - dt * 6);
  weaponRoot.position.z = -0.42 + kick * 0.04;
  weaponRoot.rotation.x = -kick * 0.05;
  weaponRoot.position.y = -0.22 - (reloadTimer > 0 ? 0.08 : 0);

  const w = WEAPONS[currentWeapon];
  const target = aiming && w.scope ? 25 : 75;
  if (Math.abs(camera.fov - target) > 0.1) {
    camera.fov += (target - camera.fov) * Math.min(1, dt * 12);
    camera.updateProjectionMatrix();
  }
  weaponRoot.visible = !(aiming && w.scope);

  damageFlash = Math.max(0, damageFlash - dt * 1.5);
  document.getElementById('damage').style.opacity = damageFlash;
}

function updateNet(dt) {
  if (net && inGame) {
    if (dead) {
      respawnTimer -= dt;
      if (respawnTimer <= 0) respawn();
    }
    netSendTimer += dt;
    if (netSendTimer >= SNAPSHOT_RATE) {
      netSendTimer = 0;
      net.send({
        t: 'state',
        s: {
          x: camera.position.x,
          y: player.feet,
          z: camera.position.z,
          yaw: camera.rotation.y,
          pitch: camera.rotation.x,
          hp: player.health,
          alive: !dead,
        },
      });
    }
  }
  const k = Math.min(1, dt * 12);
  for (const figure of remotePlayers.values()) {
    const g = figure.group;
    g.position.x += (figure.target.x - g.position.x) * k;
    g.position.y += (figure.target.y - g.position.y) * k;
    g.position.z += (figure.target.z - g.position.z) * k;
    g.rotation.y = figure.target.yaw;
  }
}

function updateHealth(dt) {
  if (!inGame || dead) return;
  if (elapsed - player.lastHit > REGEN_DELAY && player.health < MAX_HEALTH) {
    player.health = Math.min(MAX_HEALTH, player.health + REGEN_RATE * dt);
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

populateMenu();
buildMission(OPERATIONS[0]);
buildWeaponModel(WEAPONS[currentWeapon]);
addChat('Sector VI', 'Select a loadout and an operation to begin.');
updateOverlay();
updateHud();

let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  elapsed += dt;

  cooldown = Math.max(0, cooldown - dt);
  if (reloadTimer > 0) {
    reloadTimer -= dt;
    if (reloadTimer <= 0) {
      reloadTimer = 0;
      finishReload();
    }
  }
  if (mouseHeld && WEAPONS[currentWeapon].auto && locked) fire();

  updatePlayer(dt);
  updateTroops(dt);
  checkMissionComplete();
  updateHealth(dt);
  updateEffects(dt);
  updateNet(dt);
  updateHud();
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
