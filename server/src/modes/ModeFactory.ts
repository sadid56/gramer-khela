import type { GameModeId } from '@shared/protocol';
import { BorofPaniMode } from '@/modes/BorofPaniMode';
import type { GameMode } from '@/modes/GameMode';
import { HideSeekMode } from '@/modes/HideSeekMode';
import { KanaMachiMode } from '@/modes/KanaMachiMode';
import { OverloadMode } from '@/modes/OverloadMode';
import { ShooterMode } from '@/modes/ShooterMode';

export function createGameMode(id: GameModeId): GameMode {
  switch (id) {
    case 'overload':
      return new OverloadMode();
    case 'borof_pani':
      return new BorofPaniMode();
    case 'kana_machi':
      return new KanaMachiMode();
    case 'shooter':
      return new ShooterMode();
    case 'hide_seek':
    default:
      return new HideSeekMode();
  }
}
