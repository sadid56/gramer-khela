import { useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crosshair,
  Crown,
  EyeOff,
  Flame,
  LogIn,
  LogOut,
  Minus,
  Play,
  Plus,
  Radio,
  Snowflake,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  GAME_CONFIG,
  MAP_LIST,
  MODE_LIST,
  type GameModeId,
  type MapId,
} from '@shared/protocol';
import type { HudSnapshot } from '@/game/GameEngine';

interface LobbyOverlayProps {
  hud: HudSnapshot;
  onCreateRoom: (name: string) => void;
  onJoinRoom: (code: string, name: string) => void;
  onConfigureRoom: (opts: { mode?: GameModeId; mapId?: MapId; botCount?: number }) => void;
  onPreviewMap: (mapId: MapId) => void;
  onStartRound: () => void;
  onQuickPlaySolo: (name: string, mode: GameModeId, mapId: MapId, botCount: number) => void;
  onLeaveRoom: () => void;
}

function ModeIcon({ id }: { id: GameModeId }) {
  switch (id) {
    case 'shooter':
      return <Crosshair size={13} />;
    case 'overload':
      return <Flame size={13} />;
    case 'borof_pani':
      return <Snowflake size={13} />;
    case 'kana_machi':
      return <Radio size={13} />;
    default:
      return <EyeOff size={13} />;
  }
}

export function LobbyOverlay({
  hud,
  onCreateRoom,
  onJoinRoom,
  onConfigureRoom,
  onPreviewMap,
  onStartRound,
  onQuickPlaySolo,
  onLeaveRoom,
}: LobbyOverlayProps) {
  const [name, setName] = useState('Runner');
  const [joinCode, setJoinCode] = useState('');
  const [showJoin, setShowJoin] = useState(false);
  const [quickMode, setQuickMode] = useState<GameModeId>('shooter');
  const [quickMap, setQuickMap] = useState<MapId>('sector_09');
  const [quickBots, setQuickBots] = useState(3);
  const [copied, setCopied] = useState(false);

  const isHost = hud.playerId !== null && hud.playerId === hud.hostId;
  const lockedByHost = hud.roomCode !== null && !isHost;
  const activeMode = hud.roomCode ? hud.mode : quickMode;
  const activeMap = hud.roomCode ? hud.mapId : quickMap;
  const activeBots = hud.roomCode ? hud.botCount : quickBots;

  const handleCopy = () => {
    if (!hud.roomCode) return;
    void navigator.clipboard?.writeText(hud.roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const selectMode = (mode: GameModeId) => {
    if (hud.roomCode) {
      if (isHost) onConfigureRoom({ mode });
    } else {
      setQuickMode(mode);
    }
  };

  const selectMap = (mapId: MapId) => {
    if (hud.roomCode) {
      if (isHost) onConfigureRoom({ mapId });
    } else {
      setQuickMap(mapId);
      onPreviewMap(mapId);
    }
  };

  const stepBots = (delta: number) => {
    const next = Math.max(0, Math.min(GAME_CONFIG.MAX_BOTS, activeBots + delta));
    if (hud.roomCode) {
      if (isHost) onConfigureRoom({ botCount: next });
    } else {
      setQuickBots(next);
    }
  };

  return (
    <div className="ml-shell">
      <header className="ml-header">
        <div className="ml-brand">
          <h1 className="cs-title" style={{ margin: 0, fontSize: 28 }}>
            GRAMER <span className="text-accent">KHELA</span>
          </h1>
          <div className={`cs-status ${hud.connectionStatus}`}>
            {hud.connectionStatus === 'connected' ? <Wifi size={11} /> : <WifiOff size={11} />}
            <span>{hud.connectionStatus === 'connected' ? 'ONLINE' : hud.connectionStatus}</span>
          </div>
        </div>

        <div className="ml-top-right">
          {!hud.roomCode ? (
            <>
              <div className="ml-field-pill">
                <User size={13} className="text-muted" />
                <input
                  className="ml-inline-input"
                  maxLength={16}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Callsign"
                />
              </div>

              {showJoin ? (
                <div className="ml-field-pill">
                  <input
                    className="ml-inline-input ml-code"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="CODE"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && joinCode.trim().length >= 4) {
                        onJoinRoom(joinCode.trim(), name);
                      }
                    }}
                  />
                  <button
                    className="ml-icon-btn text-accent"
                    disabled={hud.connectionStatus !== 'connected' || joinCode.trim().length < 4}
                    onClick={() => onJoinRoom(joinCode.trim(), name)}
                  >
                    <LogIn size={14} />
                  </button>
                </div>
              ) : (
                <button className="cs-btn cs-btn-secondary" onClick={() => setShowJoin(true)}>
                  <LogIn size={13} /> Join Code
                </button>
              )}
            </>
          ) : (
            <div className="ml-room-strip">
              <div className="ml-squad-chips">
                {hud.players.map((p) => (
                  <span key={p.id} className={`ml-player-chip ${p.id === hud.playerId ? 'me' : ''}`}>
                    {p.id === hud.hostId && <Crown size={11} className="text-accent" />}
                    {p.name}
                  </span>
                ))}
              </div>
              <button className="ml-code-pill" onClick={handleCopy}>
                <span className="font-display">{hud.roomCode}</span>
                {copied ? <Check size={13} className="text-success" /> : <Copy size={13} />}
              </button>
            </div>
          )}
        </div>
      </header>

      {hud.errorMessage && <div className="ml-error">{hud.errorMessage}</div>}

      <footer className="ml-footer">
        <div className="ml-dock">
          <div className="ml-dock-group">
            <span className="ml-dock-label">Mode</span>
            <div className="ml-row">
              {MODE_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`ml-pill ${activeMode === m.id ? 'active' : ''}`}
                  disabled={lockedByHost}
                  onClick={() => selectMode(m.id)}
                >
                  <ModeIcon id={m.id} />
                  <span>{m.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="ml-dock-group">
            <span className="ml-dock-label">Map &amp; Bots</span>
            <div className="ml-row">
              {MAP_LIST.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`ml-pill subtle ${activeMap === m.id ? 'active' : ''}`}
                  disabled={lockedByHost}
                  onClick={() => selectMap(m.id)}
                >
                  <span>{m.name}</span>
                </button>
              ))}

              <div className="ml-stepper">
                <Bot size={13} className="text-muted" />
                <button
                  type="button"
                  className="ml-step-btn"
                  disabled={lockedByHost || activeBots <= 0}
                  onClick={() => stepBots(-1)}
                >
                  <Minus size={12} />
                </button>
                <span className="ml-step-val">
                  {activeBots === 0 ? 'NO BOTS' : `${activeBots} BOT${activeBots > 1 ? 'S' : ''}`}
                </span>
                <button
                  type="button"
                  className="ml-step-btn"
                  disabled={lockedByHost || activeBots >= GAME_CONFIG.MAX_BOTS}
                  onClick={() => stepBots(1)}
                >
                  <Plus size={12} />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="ml-play-cluster">
          {!hud.roomCode ? (
            <>
              <button
                className="cs-btn cs-btn-secondary"
                disabled={hud.connectionStatus !== 'connected'}
                onClick={() => onCreateRoom(name)}
              >
                <Plus size={14} /> Squad Room
              </button>
              <button
                className="cs-btn cs-btn-primary ml-play-btn"
                disabled={hud.connectionStatus !== 'connected'}
                onClick={() => onQuickPlaySolo(name, quickMode, quickMap, Math.max(1, quickBots))}
              >
                <Play size={16} /> PLAY
              </button>
            </>
          ) : (
            <>
              <button className="cs-btn cs-btn-ghost" onClick={onLeaveRoom}>
                <LogOut size={14} /> Leave
              </button>
              {isHost ? (
                <button className="cs-btn cs-btn-primary ml-play-btn" onClick={onStartRound}>
                  <Play size={16} /> START MATCH
                </button>
              ) : (
                <button className="cs-btn cs-btn-primary ml-play-btn" disabled>
                  WAITING FOR HOST
                </button>
              )}
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
