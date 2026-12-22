import { LogOut, Play, SlidersHorizontal, Trophy } from 'lucide-react';
import type { HudSnapshot } from '@/game/GameEngine';

interface ScoreboardModalProps {
  hud: HudSnapshot;
  onStartNextRound: () => void;
  onReturnLobby: () => void;
  onLeaveRoom: () => void;
}

export function ScoreboardModal({
  hud,
  onStartNextRound,
  onReturnLobby,
  onLeaveRoom,
}: ScoreboardModalProps) {
  if (!hud.roundEnd) return null;

  const isHost = hud.playerId !== null && hud.playerId === hud.hostId;
  const { winnerTitle, reason, scoreboard } = hud.roundEnd;

  return (
    <div className="cs-scoreboard-backdrop">
      <div className="cs-scoreboard-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Trophy size={28} className="text-accent" />
          <div>
            <div className="cs-kicker">Round {hud.roundNumber} Complete</div>
            <h2 className="cs-title" style={{ fontSize: 26 }}>
              {winnerTitle}
            </h2>
          </div>
        </div>
        <p className="text-muted" style={{ margin: '8px 0 0', fontSize: 13 }}>{reason}</p>

        <table className="cs-table">
          <thead>
            <tr>
              <th>Player</th>
              <th>Role</th>
              {hud.mode === 'shooter' ? (
                <>
                  <th>Kills</th>
                  <th>Deaths</th>
                </>
              ) : (
                <>
                  <th>Tags / Rescues</th>
                  <th>Survived</th>
                </>
              )}
              <th>Score</th>
            </tr>
          </thead>
          <tbody>
            {scoreboard.map((entry) => (
              <tr key={entry.id} className={entry.id === hud.playerId ? 'me' : ''}>
                <td style={{ fontWeight: entry.id === hud.playerId ? 800 : 600 }}>
                  {entry.name} {entry.id === hud.playerId ? '(You)' : ''}
                </td>
                <td
                  className={entry.role === 'seeker' ? 'text-danger' : 'text-info'}
                  style={{ fontWeight: 700, textTransform: 'uppercase', fontSize: 11 }}
                >
                  {entry.role}
                </td>
                {hud.mode === 'shooter' ? (
                  <>
                    <td>{entry.kills}</td>
                    <td>{entry.deaths}</td>
                  </>
                ) : (
                  <>
                    <td>{entry.catches + entry.rescues}</td>
                    <td>{entry.survivedSec}s</td>
                  </>
                )}
                <td className="text-accent" style={{ fontWeight: 700 }}>{entry.score}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="cs-actions">
          {isHost ? (
            <>
              <button className="cs-btn cs-btn-primary" onClick={onStartNextRound}>
                <Play size={14} /> Play Again
              </button>
              <button className="cs-btn cs-btn-secondary" onClick={onReturnLobby}>
                <SlidersHorizontal size={14} /> Change Mode / Map
              </button>
            </>
          ) : (
            <button className="cs-btn cs-btn-primary" disabled>
              Returning to Lobby...
            </button>
          )}
          <button className="cs-btn cs-btn-ghost" onClick={onLeaveRoom}>
            <LogOut size={14} /> Leave
          </button>
        </div>
      </div>
    </div>
  );
}
