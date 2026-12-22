import {
  AlertTriangle,
  Bomb,
  Crosshair,
  Eye,
  EyeOff,
  Flame,
  Play,
  Radar,
  RotateCcw,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { MODE_LIST } from '@shared/protocol';
import { getWeapon, WEAPON_LIST } from '@shared/weapons';
import type { HudSnapshot } from '@/game/GameEngine';

interface GameHudProps {
  hud: HudSnapshot;
  isTouch: boolean;
  mobileMenuOpen: boolean;
  onLockPointer: () => void;
  onCloseMobileMenu: () => void;
  onReturnLobby: () => void;
  onToggleBloom: () => void;
  onToggleQuality: () => void;
  onToggleMute: () => void;
}

function formatClock(sec: number): string {
  const clamped = Math.max(0, Math.ceil(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function GameHud({
  hud,
  isTouch,
  mobileMenuOpen,
  onLockPointer,
  onCloseMobileMenu,
  onReturnLobby,
  onToggleBloom,
  onToggleQuality,
  onToggleMute,
}: GameHudProps) {
  const isHost = hud.playerId !== null && hud.playerId === hud.hostId;
  const modeMeta = MODE_LIST.find((m) => m.id === hud.mode);
  const bombCarrier = hud.players.find((p) => p.id === hud.bombCarrierId);

  const actionPrompt = (() => {
    if (!hud.targetInActionRange) return null;
    if (hud.mode === 'overload' && hud.hasBomb) return 'LMB / E — PASS BOMB';
    if (hud.mode === 'borof_pani' && hud.role === 'hider') return 'LMB / E — RESCUE (PANI)';
    if (hud.mode === 'borof_pani' && hud.role === 'seeker') return 'LMB / E — FREEZE (BOROF)';
    return 'LMB / E — TAG TARGET';
  })();

  return (
    <div className="hud-layer">
      {hud.frozen && <div className="frozen-vignette" />}
      {hud.hasBomb && <div className="bomb-vignette" />}

      <div className="hud-top-bar">
        <div className={`cs-match-strip ${hud.blackout || hud.hasBomb ? 'alert' : ''}`}>
          <div className="cs-strip-cell">
            <span className="cs-strip-label">{modeMeta?.name}</span>
            <span className="cs-strip-val">R{hud.roundNumber} · {hud.roomCode}</span>
          </div>
          <div className="cs-clock">{formatClock(hud.timeLeftSec)}</div>
          <div className="cs-strip-cell">
            {hud.mode === 'shooter' ? (
              <>
                <span className="cs-strip-label">Kills</span>
                <span className="cs-strip-val text-accent">{hud.kills}</span>
              </>
            ) : hud.mode === 'overload' ? (
              <>
                <span className="cs-strip-label">Core Fuse</span>
                <span className="cs-strip-val text-danger">{hud.bombTimerSec.toFixed(1)}s</span>
              </>
            ) : (
              <>
                <span className="cs-strip-label">Alive</span>
                <span className="cs-strip-val">
                  {hud.hidersAlive}/{hud.hidersTotal}
                </span>
              </>
            )}
          </div>
        </div>

        {hud.blackout && (
          <div className="cs-alert-banner">
            <AlertTriangle size={13} /> BLACKOUT OVERDRIVE — SEEKER BOOSTED
          </div>
        )}
        {hud.mode === 'overload' && bombCarrier && (
          <div className="cs-alert-banner">
            <Flame size={13} />
            {hud.hasBomb
              ? `YOU HOLD THE BOMB (${hud.bombTimerSec.toFixed(1)}s) — PASS IT!`
              : `${bombCarrier.name} HOLDS THE BOMB (${hud.bombTimerSec.toFixed(1)}s)`}
          </div>
        )}
        {hud.mode === 'kana_machi' && hud.role === 'seeker' && (
          <div className="cs-alert-banner">
            <EyeOff size={13} /> BLINDFOLDED — TRACK SOUND RIPPLES
          </div>
        )}
      </div>

      {hud.feed.length > 0 && (
        <div className="cs-feed">
          {hud.feed.map((ev) => (
            <div key={ev.id} className={`cs-feed-row ${ev.type}`}>
              {ev.type === 'kill' || ev.type === 'catch' ? (
                <Skull size={13} className="text-danger" />
              ) : ev.type === 'freeze' ? (
                <Snowflake size={13} className="text-info" />
              ) : ev.type === 'bomb' ? (
                <Flame size={13} className="text-danger" />
              ) : (
                <Crosshair size={13} className="text-accent" />
              )}
              <span>{ev.message}</span>
            </div>
          ))}
        </div>
      )}

      {hud.sniperScoped && (
        <div className="sniper-scope">
          <div className="scope-ring" />
          <div className="scope-line-h" />
          <div className="scope-line-v" />
          <div className="scope-center-dot" />
          <div className="scope-label">AWP-9 RAIL // 3.5X</div>
        </div>
      )}

      {hud.phase === 'playing' &&
        hud.role !== 'spectator' &&
        !hud.respawning &&
        !hud.sniperScoped && (
          <>
            <div className={`cs-crosshair ${actionPrompt ? 'ready' : ''}`}>
              <div className="cs-ch-line cs-ch-top" />
              <div className="cs-ch-line cs-ch-bottom" />
              <div className="cs-ch-line cs-ch-left" />
              <div className="cs-ch-line cs-ch-right" />
              {hud.hitMarker && (
                <div className="cs-hitmarker">
                  <span className="cs-hm-a" />
                  <span className="cs-hm-b" />
                </div>
              )}
            </div>
            {actionPrompt && <div className="cs-action-prompt">{actionPrompt}</div>}
          </>
        )}

      {hud.phase === 'countdown' && (
        <div className="cs-countdown-float" key={hud.countdownSec}>
          <div className="cs-countdown-big">{hud.countdownSec}</div>
          <div className="cs-countdown-mode">{modeMeta?.name}</div>
        </div>
      )}

      {hud.respawning && (
        <div className="cs-elim-overlay">
          <div className="cs-elim-card">
            <div className="cs-elim-badge">
              <Skull size={26} />
            </div>
            <div className="cs-elim-title">ELIMINATED</div>
            <div className="cs-elim-sub">
              {hud.eliminatedBy ? (
                <>
                  by <strong className="text-accent">{hud.eliminatedBy.killerName}</strong> ·{' '}
                  <span>{hud.eliminatedBy.weaponName}</span>
                </>
              ) : (
                'Downed in action'
              )}
            </div>
            <div className="cs-elim-bar-track">
              <div
                className="cs-elim-bar-fill"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.respawnSecLeft / 2.4) * 100))}%`,
                }}
              />
            </div>
            <div className="cs-elim-timer">
              RESPAWNING IN {Math.max(0.1, hud.respawnSecLeft).toFixed(1)}s
            </div>
          </div>
        </div>
      )}

      {hud.phase === 'playing' &&
        hud.role !== 'spectator' &&
        ((!isTouch && !hud.pointerLocked) || (isTouch && mobileMenuOpen)) &&
        !hud.respawning && (
          <div className="cs-center-modal">
            <div className="cs-kicker">Match Paused</div>
            <div style={{ fontSize: 20, fontWeight: 900, margin: '6px 0 4px' }}>
              {isTouch ? 'GAME MENU' : 'CURSOR UNLOCKED'}
            </div>
            <div className="text-muted" style={{ fontSize: 12 }}>
              {isTouch ? 'Touch controls active' : 'ESC to pause · B for Bloom · RMB to Zoom'}
            </div>
            <div className="cs-actions" style={{ marginTop: 16, flexWrap: 'wrap' }}>
              <button
                className="cs-btn cs-btn-primary"
                onClick={isTouch ? onCloseMobileMenu : onLockPointer}
              >
                <Play size={14} /> Resume
              </button>
              <button className="cs-btn cs-btn-secondary" onClick={onToggleQuality}>
                <Sun size={14} /> {hud.highQuality ? 'GFX: HIGH' : 'GFX: LOW'}
              </button>
              <button className="cs-btn cs-btn-secondary" onClick={onToggleBloom}>
                <Sparkles size={14} /> Bloom: {hud.bloomEnabled ? 'ON' : 'OFF'}
              </button>
              <button className="cs-btn cs-btn-secondary" onClick={onToggleMute}>
                {hud.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                <span>{hud.muted ? 'MUTED' : 'AUDIO'}</span>
              </button>
              {isHost && (
                <button
                  className="cs-btn cs-btn-ghost"
                  onClick={() => {
                    onCloseMobileMenu();
                    onReturnLobby();
                  }}
                >
                  Lobby
                </button>
              )}
            </div>
          </div>
        )}

      {hud.role !== 'spectator' && (
        <>
          <div className="cs-hud-bl">
            <div className="cs-vitals-box">
              <Shield
                size={24}
                className={
                  hud.frozen
                    ? 'text-info'
                    : hud.hasBomb || (hud.mode === 'shooter' && hud.hp <= 40)
                      ? 'text-danger'
                      : 'text-accent'
                }
              />
              <div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  {hud.mode === 'shooter' && (
                    <span className="cs-hp-num">{hud.hp}</span>
                  )}
                  <span className="cs-kicker" style={{ fontSize: 11 }}>
                    {hud.frozen
                      ? 'FROZEN (BOROF)'
                      : hud.hasBomb
                        ? 'BOMB CARRIER'
                        : hud.cloaked
                          ? 'CLOAKED'
                          : hud.role.toUpperCase()}
                  </span>
                </div>
                {hud.mode === 'shooter' && (
                  <div className="cs-hp-bar">
                    <div
                      className="cs-hp-fill"
                      style={{ width: `${Math.round((hud.hp / hud.maxHp) * 100)}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="cs-hud-br">
            {hud.mode === 'shooter' && (
              <>
                <div className="cs-slot-strip">
                  {WEAPON_LIST.map((w) => (
                    <div
                      key={w.id}
                      className={`cs-slot-pill ${w.id === hud.weaponId ? 'active' : ''}`}
                    >
                      {w.slot} · {w.id}
                    </div>
                  ))}
                </div>
                <div className="cs-weapon-box">
                  <div style={{ textAlign: 'right' }}>
                    <div className="cs-kicker">{getWeapon(hud.weaponId).name}</div>
                    <div className="text-muted" style={{ fontSize: 11, marginTop: 2 }}>
                      {hud.reloading ? 'RELOADING...' : hud.adsActive ? 'SCOPED' : 'RMB ZOOM · R RELOAD'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                    <span className="cs-ammo-big">
                      {hud.reloading ? <RotateCcw size={24} /> : hud.ammo}
                    </span>
                    <span className="cs-ammo-max">/{hud.maxAmmo}</span>
                  </div>
                </div>
              </>
            )}

            <div className="cs-ability-row">
              {hud.mode === 'shooter' ? (
                <>
                  <div className={`cs-ability-chip ${hud.dashActive ? 'active' : ''}`}>
                    <Zap size={13} />
                    <span>
                      {hud.dashCooldownMs > 0
                        ? `${(hud.dashCooldownMs / 1000).toFixed(1)}s`
                        : 'Dash'}
                    </span>
                    <span className="cs-keycap">Q</span>
                  </div>
                  <div className="cs-ability-chip">
                    <Radar size={13} />
                    <span>
                      {hud.scanCooldownMs > 0
                        ? `${(hud.scanCooldownMs / 1000).toFixed(1)}s`
                        : 'Radar'}
                    </span>
                    <span className="cs-keycap">E</span>
                  </div>
                  <div className="cs-ability-chip">
                    <Bomb size={13} />
                    <span>Grenade</span>
                    <span className="cs-keycap">G</span>
                  </div>
                </>
              ) : hud.role === 'seeker' ? (
                <>
                  <div className="cs-ability-chip">
                    <Crosshair size={13} />
                    <span>{hud.mode === 'borof_pani' ? 'Freeze' : 'Tag'}</span>
                    <span className="cs-keycap">LMB</span>
                  </div>
                  <div className="cs-ability-chip">
                    <Radar size={13} />
                    <span>
                      {hud.scanCooldownMs > 0
                        ? `${(hud.scanCooldownMs / 1000).toFixed(1)}s`
                        : 'Scan'}
                    </span>
                    <span className="cs-keycap">Q</span>
                  </div>
                </>
              ) : (
                <>
                  <div className={`cs-ability-chip ${hud.dashActive ? 'active' : ''}`}>
                    <Zap size={13} />
                    <span>
                      {hud.dashCooldownMs > 0
                        ? `${(hud.dashCooldownMs / 1000).toFixed(1)}s`
                        : 'Dash'}
                    </span>
                    <span className="cs-keycap">Q</span>
                  </div>
                  <div className="cs-ability-chip">
                    <Crosshair size={13} />
                    <span>
                      {hud.mode === 'overload'
                        ? 'Pass Bomb'
                        : hud.mode === 'borof_pani'
                          ? 'Rescue'
                          : hud.mode === 'kana_machi'
                            ? 'Clap'
                            : hud.decoyCooldownMs > 0
                              ? `${(hud.decoyCooldownMs / 1000).toFixed(1)}s`
                              : 'Decoy'}
                    </span>
                    <span className="cs-keycap">LMB</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}

      {hud.role === 'spectator' && (
        <div className="cs-spectator-pill">
          <Eye size={16} className="text-info" />
          <div>
            <div className="cs-kicker text-info">Spectating</div>
            <div style={{ fontSize: 14, fontWeight: 800 }}>
              {hud.spectatingName ?? 'Arena Orbit'}
            </div>
          </div>
          <span className="cs-keycap">LMB / RMB Switch</span>
        </div>
      )}
    </div>
  );
}
