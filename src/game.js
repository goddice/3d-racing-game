import * as THREE from 'three';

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

const WEAPONS = [
  { name: 'M4A1', auto: true, rate: 0.085, damage: 22, mag: 30, reserve: 120, spread: 0.012, reload: 2.0, color: 0x3a3d33, barrel: 0.45, stock: 0.25 },
  { name: 'AK-47', auto: true, rate: 0.1, damage: 30, mag: 30, reserve: 120, spread: 0.025, reload: 2.2, color: 0x4a4536, barrel: 0.5, stock: 0.3, wood: true },
  { name: 'AWM', auto: false, rate: 1.4, damage: 150, mag: 5, reserve: 20, spread: 0.001, reload: 3.2, color: 0x2e3328, barrel: 0.7, stock: 0.35, scope: true },
  { name: 'Glock 19', auto: false, rate: 0.18, damage: 18, mag: 15, reserve: 90, spread: 0.015, reload: 1.4, color: 0x1c1c1c, barrel: 0.2, stock: 0 },
  { name: 'M17', auto: false, rate: 0.22, damage: 20, mag: 17, reserve: 85, spread: 0.015, reload: 1.5, color: 0x4a4d45, barrel: 0.22, stock: 0 },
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

const colliders = [];
const hittables = [];

function addBox(size, pos, color, { solid = true } = {}) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(...size),
    new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
  );
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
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

const BUILDING = { x: 60, z: -40, width: 24, depth: 18, height: 14, band: 2, doorWidth: 3 };

function buildBuilding() {
  const { x: cx, z: cz, width: W, depth: D, height: H, band: BAND, doorWidth: DOOR_W } = BUILDING;
  const DOOR_H = BAND;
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
    if (y0 < DOOR_H) {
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

function buildSandbags() {
  for (let layer = 0; layer < 2; layer++) {
    for (let i = -6; i <= 6; i++) {
      addBox([1.2, 0.6, 0.6], [i * 1.2, 0.3 + layer * 0.6, -12], 0x9c8a5a);
    }
  }
}

function buildCacti(count) {
  for (let i = 0; i < count; i++) {
    const x = (Math.random() * 2 - 1) * 200;
    const z = (Math.random() * 2 - 1) * 200;
    if (Math.hypot(x, z - 20) < 20) continue;
    addBox([0.5, 3, 0.5], [x, 1.5, z], 0x4f7a3a);
    addBox([0.9, 0.3, 0.3], [x + 0.35, 1.9, z], 0x4f7a3a, { solid: false });
    addBox([0.3, 0.9, 0.3], [x + 0.6, 2.3, z], 0x4f7a3a, { solid: false });
  }
}

const duneMaterial = new THREE.MeshStandardMaterial({ color: 0xd6b27e, roughness: 1 });
function buildDunes(count) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 130 + Math.random() * 130;
    const r = 8 + Math.random() * 17;
    const dune = new THREE.Mesh(
      new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      duneMaterial
    );
    dune.scale.y = 0.25;
    dune.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
    dune.receiveShadow = true;
    scene.add(dune);
  }
}

buildBuilding();
buildSandbags();
buildCacti(14);
buildDunes(30);

const camoMaterials = [0xb8a070, 0x8c7550, 0x6e5a3c, 0xd4b98c].map(
  (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.9 })
);
const gearMaterial = new THREE.MeshStandardMaterial({ color: 0x4b4a36, roughness: 0.9 });
const skinMaterial = new THREE.MeshStandardMaterial({ color: 0x9a6b45, roughness: 0.8 });
const gunMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 });
const randomCamo = () => camoMaterials[Math.floor(Math.random() * camoMaterials.length)];

const troops = [];
const kills = { count: 0 };

function makeTroop(x, z, yaw) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = yaw;
  scene.add(group);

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

[
  [-12, -30, 0.3], [-4, -45, 0.1], [8, -38, -0.2], [18, -52, 0.4],
  [30, -30, -0.5], [36, -62, 0.2], [-20, -60, 0.6], [45, -80, 0],
  [70, -75, 0.1], [78, -30, -0.3], [10, -70, 0.5], [-30, -40, 0.8],
].forEach(([x, z, yaw]) => makeTroop(x, z, yaw));

const player = { health: MAX_HEALTH, feet: 0, vy: 0, lastHit: -Infinity, grounded: true };
const weaponState = WEAPONS.map((w) => ({ mag: w.mag, reserve: w.reserve }));
let currentWeapon = 0;
let cooldown = 0;
let reloadTimer = 0;
let kick = 0;
let flashTimer = 0;
let aiming = false;
let mouseHeld = false;
let locked = false;
let chatOpen = false;
let dead = false;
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
const shotDir = new THREE.Vector3();
const shotOrigin = new THREE.Vector3();
const tmpVec = new THREE.Vector3();

const chatLog = document.getElementById('chat-log');
const chatBox = document.getElementById('chat');
const chatInput = document.getElementById('chat-input');
const overlay = document.getElementById('overlay');
const overlayMsg = document.getElementById('overlay-msg');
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
    if (text) addChat('You', text);
    chatInput.value = '';
    closeChat();
  } else if (e.code === 'Escape') {
    chatInput.value = '';
    closeChat();
  }
  e.stopPropagation();
});

function updateOverlay() {
  overlay.style.display = locked || chatOpen ? 'none' : 'flex';
  overlayMsg.textContent = dead ? 'MISSION FAILED - click to retry' : 'Click to play';
}

overlay.addEventListener('click', () => {
  if (dead) location.reload();
  else canvas.requestPointerLock();
});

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
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (e.code === 'KeyR') startReload();
  if (/^Digit[1-9]$/.test(e.code)) switchWeapon(Number(e.code.slice(5)) - 1);
});
document.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

function switchWeapon(index) {
  if (index < 0 || index >= WEAPONS.length || index === currentWeapon) return;
  currentWeapon = index;
  reloadTimer = 0;
  cooldown = 0;
  buildWeaponModel(WEAPONS[index]);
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

  camera.getWorldDirection(shotDir);
  shotDir.x += (Math.random() * 2 - 1) * w.spread;
  shotDir.y += (Math.random() * 2 - 1) * w.spread;
  shotDir.normalize();
  camera.getWorldPosition(shotOrigin);
  raycaster.set(shotOrigin, shotDir);
  raycaster.far = SHOT_RANGE;

  const hit = raycaster.intersectObjects(hittables, false)[0];
  const start = weaponFlash.getWorldPosition(tmpVec).clone();
  const end = hit ? hit.point.clone() : shotOrigin.clone().addScaledVector(shotDir, SHOT_RANGE);
  addTracer(start, end, 0xffe08a);

  if (hit && hit.object.userData.troop) {
    const headshot = hit.object.userData.part === 'head';
    hitTroop(hit.object.userData.troop, w.damage * (headshot ? 2 : 1));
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
    document.exitPointerLock();
    updateOverlay();
  }
}

function updatePlayer(dt) {
  if (dead) return;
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
  const px = camera.position.x;
  const pz = camera.position.z;
  for (const t of troops) {
    if (t.flash > 0) {
      t.flash -= dt;
      if (t.flash <= 0) t.torsoMaterial.emissive.setRGB(0, 0, 0);
    }
    if (!t.alive || dead) continue;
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

function updateHud() {
  const w = WEAPONS[currentWeapon];
  const ws = weaponState[currentWeapon];
  document.getElementById('health').textContent = Math.ceil(player.health);
  document.getElementById('kills').textContent = kills.count;
  document.getElementById('weapon').textContent = w.name;
  document.getElementById('ammo').textContent = `${ws.mag} / ${ws.reserve}`;
  document.getElementById('status').textContent = reloadTimer > 0 ? 'RELOADING...' : ws.mag === 0 ? 'EMPTY - press R' : '';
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

  const target = aiming && WEAPONS[currentWeapon].scope ? 25 : 75;
  if (Math.abs(camera.fov - target) > 0.1) {
    camera.fov += (target - camera.fov) * Math.min(1, dt * 12);
    camera.updateProjectionMatrix();
  }
  weaponRoot.visible = !(aiming && WEAPONS[currentWeapon].scope);

  damageFlash = Math.max(0, damageFlash - dt * 1.5);
  document.getElementById('damage').style.opacity = damageFlash;
}

function updateHealth(dt) {
  if (dead) return;
  if (elapsed - player.lastHit > REGEN_DELAY && player.health < MAX_HEALTH) {
    player.health = Math.min(MAX_HEALTH, player.health + REGEN_RATE * dt);
  }
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

buildWeaponModel(WEAPONS[currentWeapon]);
addChat('Sector VI', 'Channel open. Hostiles in the area.');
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
  updateHealth(dt);
  updateEffects(dt);
  updateHud();
  renderer.render(scene, camera);
}
requestAnimationFrame(animate);
