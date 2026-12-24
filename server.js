const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'scenario.db');
const DATA_DIR = path.dirname(DB_PATH);
const MEDIA_DIR = path.join(DATA_DIR, 'media');
const META_PATH = path.join(MEDIA_DIR, 'meta.json');
const MEDIA_LIMIT = Number(process.env.MEDIA_MAX_BYTES) || 150 * 1024 * 1024;
const MEDIA_KINDS = new Set(['audio', 'video']);

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(MEDIA_DIR, { recursive: true });

// Base de données SQLite
const db = new Database(DB_PATH);
db.exec(`
  CREATE TABLE IF NOT EXISTS state (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    completed TEXT DEFAULT '[]',
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  INSERT OR IGNORE INTO state (id, completed) VALUES (1, '[]');
`);

function getState() {
  const row = db.prepare('SELECT completed FROM state WHERE id = 1').get();
  return JSON.parse(row.completed || '[]');
}

function setState(completed) {
  db.prepare('UPDATE state SET completed = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1')
    .run(JSON.stringify(completed));
}

function readMediaMeta() {
  try {
    return JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function writeMediaMeta(meta) {
  fs.writeFileSync(META_PATH, JSON.stringify(meta, null, 2));
}

function publicMedia(meta = readMediaMeta()) {
  const media = {};
  for (const kind of MEDIA_KINDS) {
    const item = meta[kind];
    const filePath = path.join(MEDIA_DIR, kind);
    if (item && fs.existsSync(filePath)) {
      media[kind] = {
        name: item.name,
        type: item.type,
        size: item.size,
        url: `/api/media/${kind}`
      };
    }
  }
  return media;
}

function decodeFilename(rawName, fallback) {
  let name = rawName || fallback;
  try {
    name = decodeURIComponent(name);
  } catch {
    // Keep the raw header value when it is not URI-encoded.
  }
  name = path.basename(String(name)).replace(/[\r\n"]/g, '').slice(0, 180);
  return name || fallback;
}

// Servir le frontend
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// API
app.get('/api/state', (req, res) => {
  res.json({ completed: getState() });
});

app.post('/api/state', (req, res) => {
  const { completed } = req.body;
  if (!Array.isArray(completed)) {
    return res.status(400).json({ error: 'completed must be an array' });
  }
  setState(completed);
  io.emit('state', { completed });
  res.json({ ok: true });
});

app.post('/api/reset', (req, res) => {
  setState([]);
  io.emit('state', { completed: [] });
  res.json({ ok: true });
});

app.get('/api/media', (req, res) => {
  res.json(publicMedia());
});

app.get('/api/media/:kind', (req, res) => {
  const { kind } = req.params;
  if (!MEDIA_KINDS.has(kind)) {
    return res.status(404).json({ error: 'media not found' });
  }

  const item = readMediaMeta()[kind];
  const filePath = path.join(MEDIA_DIR, kind);
  if (!item || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'media not found' });
  }

  res.setHeader('Content-Type', item.type || 'application/octet-stream');
  res.setHeader('Content-Disposition', `inline; filename="${item.name}"`);
  fs.createReadStream(filePath).pipe(res);
});

app.post(
  '/api/media/:kind',
  express.raw({ type: () => true, limit: MEDIA_LIMIT }),
  (req, res) => {
    const { kind } = req.params;
    if (!MEDIA_KINDS.has(kind)) {
      return res.status(400).json({ error: 'invalid media kind' });
    }
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      return res.status(400).json({ error: 'empty file' });
    }

    const name = decodeFilename(req.get('x-filename'), `${kind}.bin`);
    const type = req.get('content-type') || 'application/octet-stream';
    fs.writeFileSync(path.join(MEDIA_DIR, kind), req.body);

    const meta = readMediaMeta();
    meta[kind] = { name, type, size: req.body.length };
    writeMediaMeta(meta);

    const media = publicMedia(meta);
    io.emit('media', media);
    res.json({ ok: true, media });
  }
);

// WebSocket pour le temps réel
io.on('connection', (socket) => {
  socket.emit('state', { completed: getState() });
  socket.emit('media', publicMedia());
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Scénario Noël 2026 en écoute sur le port ${PORT}`);
});
