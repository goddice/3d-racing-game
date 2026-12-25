import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT) || 8080;
const ROOM_PATTERN = /^(pvp|op-[1-8])$/;
const MAX_PER_ROOM = 16;
const MAX_PAYLOAD = 4096;
const MAX_DAMAGE = 150;
const SNAPSHOT_INTERVAL_MS = 100;

const rooms = new Map();
const wss = new WebSocketServer({ port: PORT, maxPayload: MAX_PAYLOAD });
let nextId = 1;

const finite = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const cleanName = (value) => String(value ?? '').replace(/[^\w .-]/g, '').trim().slice(0, 20) || 'Operator';
const cleanText = (value) => String(value ?? '').slice(0, 200);

function send(client, msg) {
  if (client.ws.readyState === client.ws.OPEN) client.ws.send(JSON.stringify(msg));
}

function roomClients(name) {
  return rooms.get(name) ?? new Map();
}

function broadcast(name, msg) {
  for (const client of roomClients(name).values()) send(client, msg);
}

function leaveRoom(client) {
  if (!client.room) return;
  const members = rooms.get(client.room);
  members?.delete(client.id);
  if (members && members.size === 0) rooms.delete(client.room);
  client.room = null;
  client.state = null;
}

function join(client, msg) {
  const room = typeof msg.room === 'string' ? msg.room : '';
  if (!ROOM_PATTERN.test(room)) {
    send(client, { t: 'error', message: 'Unknown room.' });
    return;
  }
  if (client.room === room) return;
  leaveRoom(client);
  const members = roomClients(room);
  if (members.size >= MAX_PER_ROOM) {
    send(client, { t: 'error', message: 'Room is full.' });
    return;
  }
  client.name = cleanName(msg.name);
  client.room = room;
  client.kills = 0;
  client.deaths = 0;
  if (!rooms.has(room)) rooms.set(room, members);
  members.set(client.id, client);
  send(client, { t: 'welcome', id: client.id, room });
}

function sanitizeState(s) {
  if (!s || typeof s !== 'object') return null;
  return {
    x: finite(s.x),
    y: finite(s.y),
    z: finite(s.z),
    yaw: finite(s.yaw),
    pitch: finite(s.pitch),
    hp: Math.max(0, Math.min(100, finite(s.hp))),
    alive: s.alive !== false,
  };
}

function handleHit(attacker, msg) {
  if (attacker.room !== 'pvp') return;
  const target = roomClients(attacker.room).get(Number(msg.target));
  if (!target || target.id === attacker.id) return;
  const dmg = Math.max(0, Math.min(MAX_DAMAGE, finite(msg.dmg)));
  send(target, { t: 'hit', from: attacker.id, fromName: attacker.name, dmg });
}

function handleDeath(client, msg) {
  client.deaths++;
  const killer = roomClients(client.room).get(Number(msg.by));
  if (killer && killer.id !== client.id && client.room === 'pvp') {
    killer.kills++;
    broadcast(client.room, { t: 'kill', killer: killer.name, victim: client.name });
  }
}

wss.on('connection', (ws) => {
  const client = { id: nextId++, ws, name: 'Operator', room: null, state: null, kills: 0, deaths: 0 };

  ws.on('message', (data) => {
    let msg;
    try {
      msg = JSON.parse(data.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.t !== 'string') return;
    switch (msg.t) {
      case 'join':
        join(client, msg);
        break;
      case 'state':
        if (client.room) client.state = sanitizeState(msg.s);
        break;
      case 'hit':
        handleHit(client, msg);
        break;
      case 'died':
        if (client.room) handleDeath(client, msg);
        break;
      case 'chat':
        if (client.room) broadcast(client.room, { t: 'chat', name: client.name, text: cleanText(msg.text) });
        break;
      default:
        break;
    }
  });

  ws.on('close', () => leaveRoom(client));
});

setInterval(() => {
  for (const [name, members] of rooms) {
    const list = [...members.values()].map((c) => ({
      id: c.id,
      name: c.name,
      kills: c.kills,
      deaths: c.deaths,
      ...(c.state ?? {}),
    }));
    broadcast(name, { t: 'players', list });
  }
}, SNAPSHOT_INTERVAL_MS);

console.log(`Sector VI relay listening on ws://localhost:${PORT}`);
