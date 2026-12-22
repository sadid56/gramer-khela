import crypto from 'node:crypto';
import { WebSocket } from 'ws';
import { getMap } from '@shared/maps/index';
import {
  GAME_CONFIG,
  type ClientMessage,
  type ServerMessage,
} from '@shared/protocol';
import { Logger } from '@/core/Logger';
import { Player } from '@/entities/Player';
import { Room } from '@/core/Room';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class RoomManager {
  private rooms = new Map<string, Room>();
  private socketLinks = new Map<WebSocket, { roomCode: string; playerId: string }>();

  public getRoomCount(): number {
    return this.rooms.size;
  }

  public handleMessage(ws: WebSocket, msg: ClientMessage): void {
    if (msg.type === 'create_room') {
      this.disconnectSocket(ws);
      const code = this.generateCode();
      const playerId = this.makeId('p');
      const spawn = getMap('sector_09').spawns[0];
      const host = new Player(playerId, this.sanitizeName(msg.name), ws, spawn);
      const room = new Room(code, host, (emptyCode) => {
        this.rooms.delete(emptyCode);
        Logger.room(emptyCode, 'Closed (empty)');
      });

      this.rooms.set(code, room);
      this.socketLinks.set(ws, { roomCode: code, playerId });
      this.send(ws, { type: 'room_joined', roomCode: code, playerId, hostId: room.hostId });
      Logger.room(code, `Created by ${host.name}`);
      room.emitFeed('join', `${host.name} created room ${code}.`);
      return;
    }

    if (msg.type === 'join_room') {
      this.disconnectSocket(ws);
      const code = msg.code.trim().toUpperCase();
      const room = this.rooms.get(code);
      if (!room) {
        this.send(ws, { type: 'error', message: `Room "${code}" not found.` });
        return;
      }
      if (room.isFull()) {
        this.send(ws, {
          type: 'error',
          message: `Room "${code}" is full (max ${GAME_CONFIG.MAX_PLAYERS}).`,
        });
        return;
      }

      const playerId = this.makeId('p');
      const spawns = getMap(room.mapId).spawns;
      const spawn = spawns[room.getHumanCount() % spawns.length];
      const player = new Player(playerId, this.sanitizeName(msg.name), ws, spawn);

      room.addPlayer(player);
      this.socketLinks.set(ws, { roomCode: code, playerId });
      this.send(ws, { type: 'room_joined', roomCode: code, playerId, hostId: room.hostId });
      return;
    }

    if (msg.type === 'leave_room') {
      this.disconnectSocket(ws);
      return;
    }

    const link = this.socketLinks.get(ws);
    if (!link) return;
    const room = this.rooms.get(link.roomCode);
    if (!room) return;

    room.handlePlayerMessage(link.playerId, msg);
  }

  public disconnectSocket(ws: WebSocket): void {
    const link = this.socketLinks.get(ws);
    if (!link) return;
    this.socketLinks.delete(ws);
    this.rooms.get(link.roomCode)?.removePlayer(link.playerId);
  }

  private generateCode(): string {
    for (let i = 0; i < 50; i++) {
      let code = '';
      for (let j = 0; j < 4; j++) {
        code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return crypto.randomBytes(2).toString('hex').toUpperCase();
  }

  private sanitizeName(raw: string): string {
    const cleaned = raw.trim().replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 16);
    return cleaned.length > 0 ? cleaned : `Agent-${Math.floor(100 + Math.random() * 900)}`;
  }

  private makeId(prefix: string): string {
    return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }
}
