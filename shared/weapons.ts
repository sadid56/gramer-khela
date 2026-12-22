export type WeaponId = 'rifle' | 'shotgun' | 'sniper';

export interface WeaponSpec {
  id: WeaponId;
  name: string;
  slot: 1 | 2 | 3;
  damage: number;
  fireRateMs: number;
  magSize: number;
  reloadMs: number;
  pellets: number;
  spread: number;
  range: number;
  automatic: boolean;
  tracerColor: number;
}

export const WEAPONS: Record<WeaponId, WeaponSpec> = {
  rifle: {
    id: 'rifle',
    name: 'MK-14 Assault',
    slot: 1,
    damage: 34,
    fireRateMs: 145,
    magSize: 24,
    reloadMs: 1400,
    pellets: 1,
    spread: 0.012,
    range: 62,
    automatic: true,
    tracerColor: 0xffb347,
  },
  shotgun: {
    id: 'shotgun',
    name: 'M870 Breacher',
    slot: 2,
    damage: 20,
    fireRateMs: 720,
    magSize: 6,
    reloadMs: 1700,
    pellets: 6,
    spread: 0.068,
    range: 26,
    automatic: false,
    tracerColor: 0xff7b29,
  },
  sniper: {
    id: 'sniper',
    name: 'AWP-9 Rail',
    slot: 3,
    damage: 100,
    fireRateMs: 1100,
    magSize: 5,
    reloadMs: 1850,
    pellets: 1,
    spread: 0.002,
    range: 90,
    automatic: false,
    tracerColor: 0x5be3ff,
  },
};

export const WEAPON_LIST: readonly WeaponSpec[] = [
  WEAPONS.rifle,
  WEAPONS.shotgun,
  WEAPONS.sniper,
] as const;

export function getWeapon(id: WeaponId): WeaponSpec {
  return WEAPONS[id] ?? WEAPONS.rifle;
}
