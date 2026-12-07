const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, 'public')));

const rooms = new Map();

wss.on('connection', (ws, req) => {
    const url = new URL(req.url, 'http://localhost');
    const roomId = url.searchParams.get('room');
    const role = url.searchParams.get('role'); // 'agent' atau 'controller'

    if (!roomId || !role) return ws.close();

    if (!rooms.has(roomId)) {
        rooms.set(roomId, { agent: null, controller: null });
    }
    const room = rooms.get(roomId);

    if (role === 'agent') {
        room.agent = ws;
        console.log(`Agent masuk room: ${roomId}`);
    } else if (role === 'controller') {
        room.controller = ws;
        console.log(`Controller masuk room: ${roomId}`);
        if (room.agent && room.agent.readyState === WebSocket.OPEN) {
            room.agent.send(JSON.stringify({ type: 'controller_ready' }));
        }
    }

    ws.on('message', (message) => {
        if (role === 'agent' && room.controller && room.controller.readyState === WebSocket.OPEN) {
            room.controller.send(message);
        } else if (role === 'controller' && room.agent && room.agent.readyState === WebSocket.OPEN) {
            room.agent.send(message);
        }
    });

    ws.on('close', () => {
        if (role === 'agent' && room.agent === ws) room.agent = null;
        if (role === 'controller' && room.controller === ws) room.controller = null;
        if (!room.agent && !room.controller) rooms.delete(roomId);
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Relay server jalan di port ${PORT}`);
});