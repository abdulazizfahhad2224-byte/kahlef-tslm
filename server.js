const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

let players = {};
let answers = {};
let roundOpen = false;

const publicPlayers = () => Object.values(players);
const aliveIds = () => Object.keys(players).filter(id => players[id].alive);

io.on('connection', (socket) => {
  socket.on('join', (name) => {
    players[socket.id] = { name: String(name).slice(0, 20), alive: true };
    io.emit('players', publicPlayers());
  });

  socket.on('startRound', (cat) => {
    answers = {};
    roundOpen = true;
    io.emit('round', String(cat).slice(0, 40));
  });

  socket.on('answer', (text) => {
    if (!roundOpen || !players[socket.id] || !players[socket.id].alive) return;
    answers[socket.id] = String(text).trim().toLowerCase();
    io.emit('progress', { done: Object.keys(answers).length, total: aliveIds().length });
  });

  socket.on('reveal', () => {
    if (!roundOpen) return;
    roundOpen = false;
    const counts = {};
    Object.values(answers).forEach(a => { counts[a] = (counts[a] || 0) + 1; });
    const results = aliveIds().map(id => {
      const a = answers[id] || '';
      const lost = !a || counts[a] > 1;
      if (lost) players[id].alive = false;
      return { name: players[id].name, answer: a || '(ما كتب)', lost };
    });
    io.emit('results', results);
    io.emit('players', publicPlayers());
    const left = aliveIds();
    if (left.length === 1) io.emit('winner', players[left[0]].name);
    if (left.length === 0) io.emit('winner', 'ولا أحد');
  });

  socket.on('reset', () => {
    Object.values(players).forEach(p => { p.alive = true; });
    io.emit('players', publicPlayers());
  });

  socket.on('disconnect', () => {
    delete players[socket.id];
    io.emit('players', publicPlayers());
  });
});

server.listen(process.env.PORT || 3000);
