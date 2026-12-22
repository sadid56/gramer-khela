import { useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  Pause,
  X,
  ChevronLeft,
  ChevronRight,
  MapPin,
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
import { GAME_CONFIG, MAP_LIST, MODE_LIST, type GameModeId, type MapId } from '@shared/protocol';
import type { HudSnapshot } from '@/game/GameEngine';

interface LobbyOverlayProps {
  paused: boolean;
  onTogglePreview: () => void;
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

const objectives: Record<GameModeId, string> = {
  hide_seek: 'Hide until time runs out or track down every hider.',
  overload: 'Tag another player to pass the bomb before it explodes.',
  borof_pani: 'Freeze the runners or rescue your frozen teammates.',
  kana_machi: 'Follow the sound of footsteps to catch the runners.',
  shooter: `First to ${GAME_CONFIG.SHOOTER_WIN_KILLS} kills wins. Every player for themselves.`,
};

export function LobbyOverlay({
  paused,
  onTogglePreview,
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

  const mapIndex = MAP_LIST.findIndex((map) => map.id === activeMap);
  const cycleMap = (delta: number) => {
    selectMap(MAP_LIST[(mapIndex + delta + MAP_LIST.length) % MAP_LIST.length].id);
  };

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
    const next = Math.max(hud.roomCode ? 0 : 1, Math.min(GAME_CONFIG.MAX_BOTS, activeBots + delta));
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
          <img src="/brand/kite.svg" alt="" width="44" height="44" />
          <h1 className="cs-title">
            Gramer <span className="text-accent">Khela</span>
          </h1>
          <div className={`cs-status ${hud.connectionStatus}`}>
            {hud.connectionStatus === 'connected' ? <Wifi size={11} /> : <WifiOff size={11} />}
            <span>{hud.connectionStatus === 'connected' ? 'Online' : hud.connectionStatus}</span>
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
                  aria-label="Player name"
                  placeholder="Callsign"
                />
              </div>

              {showJoin ? (
                <div className="ml-field-pill ml-join">
                  <input
                    className="ml-inline-input ml-code"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    aria-label="Room code"
                    placeholder="Code"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setShowJoin(false);
                      if (
                        e.key === 'Enter' &&
                        hud.connectionStatus === 'connected' &&
                        joinCode.trim().length >= 4
                      ) {
                        onJoinRoom(joinCode.trim(), name);
                      }
                    }}
                  />
                  <button
                    aria-label="Join room"
                    className="ml-icon-btn text-accent"
                    disabled={hud.connectionStatus !== 'connected' || joinCode.trim().length < 4}
                    onClick={() => onJoinRoom(joinCode.trim(), name)}
                  >
                    <LogIn size={17} />
                  </button>
                  <button
                    className="ml-icon-btn text-muted"
                    aria-label="Cancel join"
                    onClick={() => setShowJoin(false)}
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <button className="cs-btn cs-btn-secondary" onClick={() => setShowJoin(true)}>
                  <LogIn size={13} /> Join room
                </button>
              )}
            </>
          ) : (
            <div className="ml-room-strip">
              <div className="ml-squad-chips">
                {hud.players.map((p) => (
                  <span
                    key={p.id}
                    className={`ml-player-chip ${p.id === hud.playerId ? 'me' : ''}`}
                  >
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

      <div className="ml-home">
        <section className="ml-preview" aria-label="Match preview">
          <div className="ml-intro" aria-live="polite">
            <div className="ml-location">
              <MapPin size={15} />
              {MAP_LIST[mapIndex]?.name}
            </div>
            <h2>{MODE_LIST.find((m) => m.id === activeMode)?.name}</h2>
            <p>{objectives[activeMode]}</p>
          </div>
          <div className="ml-camera">
            {!lockedByHost && (
              <>
                <button aria-label="Previous map" title="Previous map" onClick={() => cycleMap(-1)}>
                  <ChevronLeft size={18} />
                </button>
                <span>
                  {String(mapIndex + 1).padStart(2, '0')} <i>/</i>{' '}
                  {String(MAP_LIST.length).padStart(2, '0')}
                </span>
                <button aria-label="Next map" title="Next map" onClick={() => cycleMap(1)}>
                  <ChevronRight size={18} />
                </button>
              </>
            )}
            <button
              aria-label={paused ? 'Resume camera' : 'Pause camera'}
              title={paused ? 'Resume camera' : 'Pause camera'}
              onClick={onTogglePreview}
            >
              {paused ? (
                <Play size={16} fill="currentColor" />
              ) : (
                <Pause size={16} fill="currentColor" />
              )}
            </button>
          </div>
        </section>
        <footer className="ml-footer">
          <div className="ml-dock">
            <div className="ml-dock-group">
              <span className="ml-dock-label">Mode</span>
              <label className="ml-picker">
                <ModeIcon id={activeMode} />
                <span>{MODE_LIST.find((m) => m.id === activeMode)?.name}</span>
                <ChevronDown size={15} />
                <select
                  aria-label="Game mode"
                  value={activeMode}
                  disabled={lockedByHost}
                  onChange={(e) => selectMode(e.target.value as GameModeId)}
                >
                  {MODE_LIST.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="ml-row">
                {MODE_LIST.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`ml-pill ${activeMode === m.id ? 'active' : ''}`}
                    disabled={lockedByHost}
                    aria-pressed={activeMode === m.id}
                    onClick={() => selectMode(m.id)}
                  >
                    <ModeIcon id={m.id} />
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="ml-dock-group">
              <span className="ml-dock-label">Map</span>
              <label className="ml-picker">
                <MapPin size={14} />
                <span>{MAP_LIST.find((m) => m.id === activeMap)?.name}</span>
                <ChevronDown size={15} />
                <select
                  aria-label="Map"
                  value={activeMap}
                  disabled={lockedByHost}
                  onChange={(e) => selectMap(e.target.value as MapId)}
                >
                  {MAP_LIST.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="ml-row">
                {MAP_LIST.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`ml-pill subtle ${activeMap === m.id ? 'active' : ''}`}
                    disabled={lockedByHost}
                    aria-pressed={activeMap === m.id}
                    onClick={() => selectMap(m.id)}
                  >
                    <span>{m.name}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="ml-bots">
              <span className="ml-dock-label">Bots</span>
              <div className="ml-stepper">
                <Bot size={13} className="text-muted" />
                <button
                  type="button"
                  className="ml-step-btn"
                  disabled={lockedByHost || activeBots <= (hud.roomCode ? 0 : 1)}
                  aria-label="Remove bot"
                  onClick={() => stepBots(-1)}
                >
                  <Minus size={12} />
                </button>
                <span className="ml-step-val">{activeBots}</span>
                <button
                  type="button"
                  className="ml-step-btn"
                  disabled={lockedByHost || activeBots >= GAME_CONFIG.MAX_BOTS}
                  aria-label="Add bot"
                  onClick={() => stepBots(1)}
                >
                  <Plus size={12} />
                </button>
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
                  <Plus size={14} /> Create room
                </button>
                <button
                  className="cs-btn cs-btn-primary ml-play-btn"
                  disabled={hud.connectionStatus !== 'connected'}
                  onClick={() => onQuickPlaySolo(name, quickMode, quickMap, Math.max(1, quickBots))}
                >
                  <Play size={16} fill="currentColor" /> Play
                </button>
              </>
            ) : (
              <>
                <button className="cs-btn cs-btn-ghost" onClick={onLeaveRoom}>
                  <LogOut size={14} /> Leave
                </button>
                {isHost ? (
                  <button className="cs-btn cs-btn-primary ml-play-btn" onClick={onStartRound}>
                    <Play size={16} /> Start match
                  </button>
                ) : (
                  <button className="cs-btn cs-btn-primary ml-play-btn" disabled>
                    Waiting for host
                  </button>
                )}
              </>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
