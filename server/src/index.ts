import http from 'node:http';
import os from 'node:os';
import { WebSocketServer } from 'ws';
import type { ClientMessage } from '@shared/protocol';
import { Logger } from '@/core/Logger';
import { RoomManager } from '@/core/RoomManager';

const PORT = Number(process.env.PORT ?? 8080);
const manager = new RoomManager();

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, rooms: manager.getRoomCount() }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('GRAMER KHELA Server');
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  Logger.ws(`Client connected (active rooms: ${manager.getRoomCount()})`);
  ws.on('message', (raw) => {
    try {
      const parsed = JSON.parse(raw.toString()) as ClientMessage;
      if (parsed && typeof parsed.type === 'string') {
        manager.handleMessage(ws, parsed);
      }
    } catch {
      Logger.warn('Received malformed WebSocket packet');
      ws.send(JSON.stringify({ type: 'error', message: 'Malformed message.' }));
    }
  });

  ws.on('close', () => {
    Logger.ws('Client disconnected');
    manager.disconnectSocket(ws);
  });
  ws.on('error', (err) => {
    Logger.error(`Socket error: ${err.message}`);
    manager.disconnectSocket(ws);
  });
});

function getLanIp(): string | null {
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

server.listen(PORT, '0.0.0.0', () => {
  const lanIp = getLanIp();
  Logger.server(`GRAMER KHELA local   → ws://localhost:${PORT}`);
  if (lanIp) {
    Logger.server(`GRAMER KHELA network → ws://${lanIp}:${PORT}`);
  }
});
