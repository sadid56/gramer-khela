import { useRef } from 'react';
import {
  ArrowUp,
  Bomb,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Maximize2,
  Menu,
  Radar,
  RotateCcw,
  Scan,
  Zap,
} from 'lucide-react';
import { WEAPON_LIST, type WeaponId } from '@shared/weapons';
import type { HudSnapshot } from '@/game/GameEngine';

interface MobileControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number, sprint: boolean) => void;
  onLook: (dx: number, dy: number) => void;
  onJump: () => void;
  onPrimaryChange: (held: boolean) => void;
  onToggleAds: () => void;
  onSecondary: () => void;
  onUtility: () => void;
  onReload: () => void;
  onGrenade: () => void;
  onSwitchWeapon: (weaponId: WeaponId) => void;
  onOpenMenu: () => void;
  onRequestFullscreen: () => void;
}

const JOY_MAX_RADIUS = 44;

export function MobileControls({
  hud,
  onMove,
  onLook,
  onJump,
  onPrimaryChange,
  onToggleAds,
  onSecondary,
  onUtility,
  onReload,
  onGrenade,
  onSwitchWeapon,
  onOpenMenu,
  onRequestFullscreen,
}: MobileControlsProps) {
  const knob = useRef<HTMLDivElement>(null);
  const moveKnob = (x: number, y: number) => {
    if (knob.current) knob.current.style.transform = `translate3d(${x}px,${y}px,0)`;
  };
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const firePointerId = useRef<number | null>(null);
  const fireLast = useRef({ x: 0, y: 0 });

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyCenter.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    moveKnob(0, 0);
    onMove(0, 0, false);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyCenter.current.x;
    const dy = clientY - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(JOY_MAX_RADIUS, dist);
    const nx = dist > 0 ? (dx / dist) * clamped : 0;
    const ny = dist > 0 ? (dy / dist) * clamped : 0;
    moveKnob(nx, ny);

    const normX = nx / JOY_MAX_RADIUS;
    const normY = -ny / JOY_MAX_RADIUS;
    onMove(normX, normY, clamped / JOY_MAX_RADIUS > 0.78);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    onLook(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== e.pointerId) return;
    lookPointerId.current = null;
  };

  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    firePointerId.current = e.pointerId;
    fireLast.current = { x: e.clientX, y: e.clientY };
    onPrimaryChange(true);
  };

  const handleFireMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    const dx = e.clientX - fireLast.current.x;
    const dy = e.clientY - fireLast.current.y;
    fireLast.current = { x: e.clientX, y: e.clientY };
    onLook(dx, dy);
  };

  const handleFireUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (firePointerId.current !== e.pointerId) return;
    e.stopPropagation();
    firePointerId.current = null;
    onPrimaryChange(false);
  };

  const secondaryCd = hud.role === 'seeker' ? hud.scanCooldownMs : hud.dashCooldownMs;

  if (hud.role === 'spectator') {
    return (
      <div className="mc-layer">
        <div className="mc-top-left">
          <button className="mc-menu-btn" aria-label="Menu" onClick={onOpenMenu}>
            <Menu size={16} />
          </button>
          <button className="mc-menu-btn" aria-label="Fullscreen" onClick={onRequestFullscreen}>
            <Maximize2 size={15} />
          </button>
        </div>
        <div className="mc-spec-btns">
          <button className="mc-btn" onClick={() => onSecondary()}>
            <ChevronLeft size={20} />
          </button>
          <button className="mc-btn primary" onClick={() => onPrimaryChange(true)}>
            <ChevronRight size={22} />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mc-layer">
      <div
        className="mc-look-zone"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        onLostPointerCapture={handleLookUp}
      />

      <div className="mc-top-left">
        <button className="mc-menu-btn" aria-label="Menu" onClick={onOpenMenu}>
          <Menu size={16} />
        </button>
        <button className="mc-menu-btn" aria-label="Fullscreen" onClick={onRequestFullscreen}>
          <Maximize2 size={15} />
        </button>
      </div>

      <div
        className="mc-joy-base"
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        onLostPointerCapture={handleJoyUp}
      >
        <div className="mc-joy-knob" ref={knob} />
      </div>

      {hud.mode === 'shooter' && (
        <div className="mc-bottom-center">
          <div className="mc-ammo-pill">
            <span className="font-display text-accent" style={{ fontSize: 17, fontWeight: 700 }}>
              {hud.reloading ? '...' : `${hud.ammo}/${hud.maxAmmo}`}
            </span>
          </div>
          <div className="mc-weapon-row">
            {WEAPON_LIST.map((w) => (
              <button
                key={w.id}
                aria-label={w.name}
                type="button"
                className={`mc-weapon-btn ${hud.weaponId === w.id ? 'active' : ''}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onSwitchWeapon(w.id);
                }}
              >
                {w.slot}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mc-actions">
        <div className="mc-grid">
          {hud.mode === 'shooter' && (
            <>
              <button
                aria-label="Aim"
                type="button"
                className={`mc-btn sm ${hud.adsActive ? 'active' : ''}`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onToggleAds();
                }}
              >
                <Scan size={16} />
              </button>

              <button
                aria-label="Reload"
                type="button"
                className="mc-btn sm"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onReload();
                }}
              >
                <RotateCcw size={16} />
              </button>

              <button
                aria-label="Scan"
                type="button"
                className="mc-btn sm"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onUtility();
                }}
              >
                {hud.scanCooldownMs > 0 ? (
                  <span className="mc-cd">{Math.ceil(hud.scanCooldownMs / 1000)}</span>
                ) : (
                  <Radar size={16} />
                )}
              </button>
            </>
          )}

          <button
            aria-label="Grenade"
            type="button"
            className="mc-btn sm"
            onPointerDown={(e) => {
              e.stopPropagation();
              onGrenade();
            }}
          >
            <Bomb size={16} />
          </button>
        </div>

        <div className="mc-main-row">
          <button
            aria-label="Ability"
            type="button"
            className="mc-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSecondary();
            }}
          >
            {secondaryCd > 0 ? (
              <span className="mc-cd">{Math.ceil(secondaryCd / 1000)}</span>
            ) : hud.role === 'seeker' ? (
              <Radar size={18} />
            ) : (
              <Zap size={18} />
            )}
          </button>

          <button
            aria-label="Jump"
            type="button"
            className="mc-btn"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
          >
            <ArrowUp size={20} />
          </button>

          <button
            type="button"
            className="mc-btn primary"
            aria-label="Primary action"
            onPointerDown={handleFireDown}
            onPointerMove={handleFireMove}
            onPointerUp={handleFireUp}
            onPointerCancel={handleFireUp}
            onLostPointerCapture={handleFireUp}
          >
            <Crosshair size={26} />
          </button>
        </div>
      </div>
    </div>
  );
}
