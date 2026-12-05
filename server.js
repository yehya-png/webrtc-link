// سيرفر بسيط لـ WebRTC signaling
// وظيفته الوحيدة: تعريف جهازين ببعض (تبادل "عناوين الاتصال") عشان يقدروا يتواصلوا مباشرة بعد كده
// مفيش فيديو أو صوت أو صور بتعدي من على السيرفر ده أبدًا - كله بيعدي مباشرة بين الجهازين (peer-to-peer)

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// كل غرفة (room) فيها شخصين بالظبط - الشخص اللي عمل اللينك، والشخص اللي دخل بيه
const rooms = {};

io.on('connection', (socket) => {
  socket.on('join-room', (roomId) => {
    if (!rooms[roomId]) rooms[roomId] = [];
    if (rooms[roomId].length >= 2) {
      socket.emit('room-full');
      return;
    }
    rooms[roomId].push(socket.id);
    socket.join(roomId);

    // لو ده الشخص التاني اللي دخل، قوله إن فيه حد جاهز للاتصال
    const otherUsers = rooms[roomId].filter(id => id !== socket.id);
    socket.emit('other-users', otherUsers);

    socket.on('offer', (payload) => {
      io.to(payload.target).emit('offer', { sdp: payload.sdp, caller: socket.id });
    });

    socket.on('answer', (payload) => {
      io.to(payload.target).emit('answer', { sdp: payload.sdp, caller: socket.id });
    });

    socket.on('ice-candidate', (payload) => {
      io.to(payload.target).emit('ice-candidate', { candidate: payload.candidate, from: socket.id });
    });

    socket.on('disconnect', () => {
      rooms[roomId] = (rooms[roomId] || []).filter(id => id !== socket.id);
      socket.to(roomId).emit('peer-left');
      if (rooms[roomId] && rooms[roomId].length === 0) delete rooms[roomId];
    });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
