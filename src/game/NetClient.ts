import type { ClientMessage, ServerMessage } from '@shared/protocol';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected';

export interface NetClientCallbacks {
  onStatusChange?: (status: ConnectionStatus) => void;
  onMessage?: (msg: ServerMessage) => void;
}

export class NetClient {
  private ws: WebSocket | null = null;
  private url: string;
  private callbacks: NetClientCallbacks;
  private status: ConnectionStatus = 'disconnected';
  private pendingQueue: ClientMessage[] = [];

  constructor(callbacks: NetClientCallbacks = {}, url?: string) {
    this.callbacks = callbacks;
    const envUrl = import.meta.env.VITE_WS_URL as string | undefined;
    if (url) {
      this.url = url;
    } else if (envUrl) {
      this.url = envUrl;
    } else {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = window.location.hostname || 'localhost';
      this.url = `${proto}//${host}:8080`;
    }
  }

  public getStatus(): ConnectionStatus {
    return this.status;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.setStatus('connecting');
    const ws = new WebSocket(this.url);
    this.ws = ws;

    ws.onopen = () => {
      this.setStatus('connected');
      while (this.pendingQueue.length > 0) {
        const msg = this.pendingQueue.shift();
        if (msg) this.send(msg);
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as ServerMessage;
        this.callbacks.onMessage?.(msg);
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = () => {
      if (this.ws === ws) {
        this.ws = null;
        this.setStatus('disconnected');
      }
    };

    ws.onerror = () => {
      // close handler will follow
    };
  }

  public disconnect(): void {
    this.pendingQueue = [];
    if (this.ws) {
      const ws = this.ws;
      this.ws = null;
      ws.close();
    }
    this.setStatus('disconnected');
  }

  public send(msg: ClientMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      if (!this.ws) this.connect();
      if (msg.type !== 'input') {
        this.pendingQueue.push(msg);
      }
    }
  }

  private setStatus(next: ConnectionStatus): void {
    if (this.status === next) return;
    this.status = next;
    this.callbacks.onStatusChange?.(next);
  }
}
