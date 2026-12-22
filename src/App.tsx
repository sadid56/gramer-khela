import { useEffect, useRef, useState } from 'react';
import { Maximize2, Smartphone } from 'lucide-react';
import { GAME_CONFIG } from '@shared/protocol';
import { GameEngine, type HudSnapshot } from '@/game/GameEngine';
import { GameHud } from '@/components/GameHud';
import { LobbyOverlay } from '@/components/LobbyOverlay';
import { MobileControls } from '@/components/MobileControls';
import { ScoreboardModal } from '@/components/ScoreboardModal';

const INITIAL_HUD: HudSnapshot = {
  connectionStatus: 'connecting',
  roomCode: null,
  playerId: null,
  hostId: null,
  mode: 'hide_seek',
  mapId: 'sector_09',
  botCount: 0,
  phase: 'lobby',
  roundNumber: 0,
  timeLeftSec: GAME_CONFIG.ROUND_DURATION_SEC,
  countdownSec: 0,
  blackout: false,
  bombTimerSec: 0,
  bombCarrierId: null,
  role: 'hider',
  pointerLocked: false,
  bloomEnabled: true,
  quality: 'AUTO',
  muted: false,
  cloaked: false,
  cloakAlpha: 1,
  frozen: false,
  hasBomb: false,
  hp: GAME_CONFIG.MAX_HP,
  maxHp: GAME_CONFIG.MAX_HP,
  weaponId: 'rifle',
  ammo: 24,
  maxAmmo: 24,
  reloading: false,
  adsActive: false,
  sniperScoped: false,
  respawning: false,
  respawnSecLeft: 0,
  hitMarker: false,
  eliminatedBy: null,
  kills: 0,
  dashActive: false,
  scanCooldownMs: 0,
  scanCooldownMaxMs: GAME_CONFIG.PULSE_SCAN_COOLDOWN_MS,
  dashCooldownMs: 0,
  dashCooldownMaxMs: GAME_CONFIG.DASH_COOLDOWN_MS,
  decoyCooldownMs: 0,
  decoyCooldownMaxMs: GAME_CONFIG.DECOY_COOLDOWN_MS,
  hidersAlive: 0,
  hidersTotal: 0,
  targetInActionRange: false,
  spectatingName: null,
  players: [],
  feed: [],
  roundEnd: null,
  errorMessage: null,
};

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [paused, setPaused] = useState(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      return reduced || localStorage.getItem('gramer.previewPaused') === 'true';
    } catch {
      return reduced;
    }
  });
  const previewPaused = useRef(paused);
  const togglePreview = () => {
    const next = !previewPaused.current;
    previewPaused.current = next;
    engineRef.current?.setPreviewPaused(next);
    setPaused(next);
    try {
      localStorage.setItem('gramer.previewPaused', String(next));
    } catch {
      // Private browsing can limit storage. The current session still works.
    }
  };
  const [rotateDismissed, setRotateDismissed] = useState(false);
  const [isPortrait, setIsPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  );
  const [isTouch] = useState(
    () =>
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || window.matchMedia?.('(pointer: coarse)').matches)
  );

  const requestMobileFullscreen = () => {
    const el = document.documentElement;
    const req = el.requestFullscreen?.();
    if (req && typeof req.then === 'function') {
      void req
        .then(() => {
          const orient = screen.orientation as unknown as {
            lock?: (mode: string) => Promise<void>;
          };
          return orient.lock?.('landscape');
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    if (!isTouch) return;
    const onOrient = () => setIsPortrait(window.innerHeight > window.innerWidth);
    window.addEventListener('resize', onOrient);
    window.addEventListener('orientationchange', onOrient);
    return () => {
      window.removeEventListener('resize', onOrient);
      window.removeEventListener('orientationchange', onOrient);
    };
  }, [isTouch]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    // Only initialize WebGL and the socket if this mount survives to the next frame.
    const start = requestAnimationFrame(() => {
      engineRef.current = new GameEngine(el, (snapshot) => {
        if (snapshot.phase !== 'playing') setMobileMenuOpen(false);
        setHud(snapshot);
      });
      engineRef.current.setPreviewPaused(previewPaused.current);
    });

    return () => {
      cancelAnimationFrame(start);
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const showLobby = !hud.roomCode || hud.phase === 'lobby';
  const showHud = hud.roomCode !== null && (hud.phase === 'countdown' || hud.phase === 'playing');
  const showScoreboard =
    hud.roomCode !== null && hud.phase === 'round_end' && hud.roundEnd !== null;

  useEffect(() => {
    if (!showHud) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [showHud]);

  return (
    <div className="app-root">
      <div ref={mountRef} className="canvas-mount" />

      {showLobby && (
        <LobbyOverlay
          paused={paused}
          onTogglePreview={togglePreview}
          hud={hud}
          onCreateRoom={(name) => engineRef.current?.createRoom(name)}
          onJoinRoom={(code, name) => engineRef.current?.joinRoom(code, name)}
          onConfigureRoom={(opts) => engineRef.current?.configureRoom(opts)}
          onPreviewMap={(mapId) => engineRef.current?.previewMap(mapId)}
          onStartRound={() => {
            if (isTouch) requestMobileFullscreen();
            else engineRef.current?.requestPointerLock();
            engineRef.current?.startRound();
          }}
          onQuickPlaySolo={(name, mode, mapId, botCount) => {
            if (isTouch) requestMobileFullscreen();
            else engineRef.current?.requestPointerLock();
            engineRef.current?.quickPlaySolo(name, mode, mapId, botCount);
          }}
          onLeaveRoom={() => engineRef.current?.leaveRoom()}
        />
      )}

      {showHud && (
        <>
          <GameHud
            hud={hud}
            isTouch={isTouch}
            mobileMenuOpen={mobileMenuOpen}
            onLockPointer={() => engineRef.current?.requestPointerLock()}
            onCloseMobileMenu={() => setMobileMenuOpen(false)}
            onReturnLobby={() => engineRef.current?.returnToLobby()}
            onToggleBloom={() => engineRef.current?.toggleBloom()}
            onToggleQuality={() => engineRef.current?.toggleQuality()}
            onToggleMute={() => engineRef.current?.toggleMute()}
          />
          {isTouch && !mobileMenuOpen && (
            <MobileControls
              hud={hud}
              onMove={(x, y, sprint) => engineRef.current?.setVirtualMove(x, y, sprint)}
              onLook={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
              onJump={() => engineRef.current?.triggerJump()}
              onPrimaryChange={(held) => engineRef.current?.setPrimaryHeld(held)}
              onToggleAds={() => engineRef.current?.toggleAds()}
              onSecondary={() => engineRef.current?.triggerSecondary()}
              onUtility={() => engineRef.current?.triggerUtility()}
              onReload={() => engineRef.current?.triggerReload()}
              onGrenade={() => engineRef.current?.triggerGrenade()}
              onSwitchWeapon={(w) => engineRef.current?.switchWeapon(w)}
              onOpenMenu={() => {
                engineRef.current?.setVirtualMove(0, 0, false);
                engineRef.current?.setPrimaryHeld(false);
                setMobileMenuOpen(true);
              }}
              onRequestFullscreen={requestMobileFullscreen}
            />
          )}
          {isTouch && isPortrait && !rotateDismissed && (
            <div className="rotate-overlay">
              <Smartphone size={44} className="text-accent rotate-phone-icon" />
              <div className="cs-title" style={{ fontSize: 22, marginTop: 12 }}>
                ROTATE PHONE
              </div>
              <div className="text-muted" style={{ fontSize: 13, marginTop: 4 }}>
                Landscape mode gives the best controls &amp; view
              </div>
              <div className="cs-actions" style={{ marginTop: 18 }}>
                <button className="cs-btn cs-btn-primary" onClick={requestMobileFullscreen}>
                  <Maximize2 size={14} /> Fullscreen Landscape
                </button>
                <button className="cs-btn cs-btn-ghost" onClick={() => setRotateDismissed(true)}>
                  Continue
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {showScoreboard && (
        <ScoreboardModal
          hud={hud}
          onStartNextRound={() => engineRef.current?.startRound()}
          onReturnLobby={() => engineRef.current?.returnToLobby()}
          onLeaveRoom={() => engineRef.current?.leaveRoom()}
        />
      )}
    </div>
  );
}

export default App;
