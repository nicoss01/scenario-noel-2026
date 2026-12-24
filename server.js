const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const Database = require('better-sqlite3');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'scenario.db');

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

// WebSocket pour le temps réel
io.on('connection', (socket) => {
  socket.emit('state', { completed: getState() });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Scénario Noël 2026 en écoute sur le port ${PORT}`);
});