/**
 * server.js
 * ──────────────────────────────────────────────────────────────────────────────
 * Water Treatment Plant SCADA — Main Backend Server
 *
 * Exposes:
 *   HTTP  → REST API  (Express)   on PORT (default 3001)
 *   WS    → Real-time data push   on the same port (ws upgrade)
 *
 * WebSocket protocol (JSON messages):
 *
 *   Server → Client (broadcast every 1 second):
 *     { type: 'update', ts, tags: { [tagId]: { value, quality, timestamp } },
 *       alarms: { active: [...], unackedCount: n } }
 *
 *   Client → Server:
 *     { type: 'control',     tagId, value }          — set tag value
 *     { type: 'ackAlarm',    alarmId }               — acknowledge alarm ('ALL' for all)
 *     { type: 'getHistory',  tags:[], startTs, endTs } — fetch historian data
 *
 *   Server → Client (response to getHistory):
 *     { type: 'historyData', tags:[], data: [...] }
 */

require('dotenv').config();
const express   = require('express');
const cors      = require('cors');
const http      = require('http');
const { WebSocketServer } = require('ws');
const path      = require('path');

const { buildLiveTagMap } = require('./src/tagDatabase');
const ProcessSimulator    = require('./src/simulator');
const { AlarmEngine }     = require('./src/alarmEngine');
const Historian           = require('./src/historian');

const PORT = parseInt(process.env.PORT ?? '3001', 10);

// ── Initialise core subsystems ─────────────────────────────────────────────

const liveTags  = buildLiveTagMap();
const simulator = new ProcessSimulator(liveTags);
const alarms    = new AlarmEngine(liveTags);
const historian = new Historian();

// ── Express REST API ───────────────────────────────────────────────────────

const app = express();
app.use(cors());
app.use(express.json());

// GET /api/tags  — return full tag catalog with current live values
app.get('/api/tags', (_req, res) => {
  res.json(
    Object.values(liveTags).map(t => ({
      id:           t.id,
      description:  t.description,
      area:         t.area,
      type:         t.type,
      unit:         t.unit,
      value:        t.value,
      quality:      t.quality,
      states:       t.states,
      min:          t.min,
      max:          t.max,
      hihi:         t.hihi,
      hi:           t.hi,
      lo:           t.lo,
      lolo:         t.lolo,
    }))
  );
});

// GET /api/tags/:id  — single tag details
app.get('/api/tags/:id', (req, res) => {
  const tag = liveTags[req.params.id];
  if (!tag) return res.status(404).json({ error: 'Tag not found' });
  res.json(tag);
});

// GET /api/history?tags=FIT-101,LIT-101&duration=3600
//   duration: seconds from now going back (default 3600 = 1 hour)
app.get('/api/history', (req, res) => {
  const tagIds = String(req.query.tags ?? '').split(',').map(s => s.trim()).filter(Boolean);
  const duration = parseInt(req.query.duration ?? '3600', 10);
  const maxPoints = parseInt(req.query.maxPoints ?? '500', 10);

  if (tagIds.length === 0) return res.status(400).json({ error: 'tags parameter required' });

  const endTs   = Date.now();
  const startTs = endTs - duration * 1000;
  const data    = historian.query(tagIds, startTs, endTs, maxPoints);
  res.json({ tags: tagIds, data });
});

// GET /api/alarms/active
app.get('/api/alarms/active', (_req, res) => {
  res.json(alarms.getActiveAlarms());
});

// GET /api/alarms/history
app.get('/api/alarms/history', (req, res) => {
  const limit = parseInt(req.query.limit ?? '100', 10);
  res.json(alarms.getHistory(limit));
});

// POST /api/alarms/:id/ack  — acknowledge a single alarm
app.post('/api/alarms/:id/ack', (req, res) => {
  const ok = alarms.acknowledge(req.params.id);
  broadcastAlarms();
  res.json({ ok });
});

// POST /api/alarms/ack-all
app.post('/api/alarms/ack-all', (_req, res) => {
  alarms.acknowledge('ALL');
  broadcastAlarms();
  res.json({ ok: true });
});

// POST /api/control  — direct REST control (for non-WS clients / testing)
app.post('/api/control', (req, res) => {
  const { tagId, value } = req.body;
  if (!tagId || value === undefined) return res.status(400).json({ error: 'tagId and value required' });
  const ok = simulator.applyCommand(tagId, value);
  res.json({ ok });
});

// ── HTTP + WebSocket server ────────────────────────────────────────────────

const server = http.createServer(app);
const wss    = new WebSocketServer({ server });

/** Send a JSON-serialisable object to a WebSocket client */
function wsSend(ws, obj) {
  if (ws.readyState === 1 /* OPEN */) {
    ws.send(JSON.stringify(obj));
  }
}

/** Broadcast alarms to all connected clients */
function broadcastAlarms() {
  const payload = {
    type:         'alarmUpdate',
    active:       alarms.getActiveAlarms(),
    history:      alarms.getHistory(50),
    unackedCount: alarms.getUnackedCount(),
  };
  for (const ws of wss.clients) {
    wsSend(ws, payload);
  }
}

// WebSocket connection handler
wss.on('connection', (ws, req) => {
  const ip = req.socket.remoteAddress;
  console.log(`[WS] Client connected — ${ip} (${wss.clients.size} total)`);

  // Send initial snapshot immediately on connection
  wsSend(ws, {
    type: 'snapshot',
    ts:   Date.now(),
    tags: buildTagSnapshot(),
    alarms: {
      active:       alarms.getActiveAlarms(),
      history:      alarms.getHistory(50),
      unackedCount: alarms.getUnackedCount(),
    },
  });

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    switch (msg.type) {
      case 'control': {
        if (!msg.tagId || msg.value === undefined) break;
        simulator.applyCommand(msg.tagId, Number(msg.value));
        break;
      }
      case 'ackAlarm': {
        alarms.acknowledge(msg.alarmId ?? 'ALL');
        broadcastAlarms();
        break;
      }
      case 'getHistory': {
        const { tags: tagIds = [], startTs, endTs, maxPoints = 500 } = msg;
        const data = historian.query(tagIds, startTs, endTs, maxPoints);
        wsSend(ws, { type: 'historyData', tags: tagIds, data });
        break;
      }
    }
  });

  ws.on('close', () => {
    console.log(`[WS] Client disconnected — ${ip} (${wss.clients.size} remaining)`);
  });
  ws.on('error', err => console.error('[WS] Error:', err.message));
});

// ── Simulator tick integration ─────────────────────────────────────────────

function buildTagSnapshot() {
  const snap = {};
  for (const [id, tag] of Object.entries(liveTags)) {
    snap[id] = { value: tag.value, quality: tag.quality ?? 'GOOD' };
  }
  return snap;
}

simulator.onTick((tags) => {
  // 1. Evaluate alarms
  alarms.evaluate();

  // 2. Log to historian
  historian.record(tags);

  // 3. Broadcast real-time update to all WebSocket clients
  if (wss.clients.size === 0) return;

  const msg = JSON.stringify({
    type:   'update',
    ts:     Date.now(),
    tags:   buildTagSnapshot(),
    alarms: {
      active:       alarms.getActiveAlarms(),
      unackedCount: alarms.getUnackedCount(),
    },
  });

  for (const ws of wss.clients) {
    if (ws.readyState === 1) ws.send(msg);
  }
});

// ── Start everything ───────────────────────────────────────────────────────

server.listen(PORT, () => {
  console.log('');
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║   Water Treatment Plant — SCADA Backend                  ║');
  console.log(`║   HTTP  →  http://localhost:${PORT}                         ║`);
  console.log(`║   WS    →  ws://localhost:${PORT}                           ║`);
  console.log('╚══════════════════════════════════════════════════════════╝');
  console.log('');
  simulator.start();
});

// Graceful shutdown
function shutdown() {
  console.log('\n[Server] Shutting down...');
  simulator.stop();
  historian.close();
  server.close(() => process.exit(0));
}
process.on('SIGINT',  shutdown);
process.on('SIGTERM', shutdown);
