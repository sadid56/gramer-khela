import assert from 'node:assert/strict';
import test from 'node:test';
import { MAPS, type MapDefinition } from '@shared/maps/index';
import type { Vec3 } from '@shared/protocol';
import { BotController } from '../server/src/ai/BotController';
import { Player } from '../server/src/entities/Player';
import type { ModeContext, GameMode } from '../server/src/modes/GameMode';

function setup(map: MapDefinition, from: Vec3, to: Vec3, shooter = false) {
  const ai = new BotController();
  const bot = new Player('bot', 'Bot', null, from, true);
  const human = new Player('player', 'Player', null, to);
  bot.role = shooter ? 'fighter' : 'seeker';
  human.role = shooter ? 'fighter' : 'hider';
  const ctx = {
    map,
    players: new Map([
      [bot.id, bot],
      [human.id, human],
    ]),
    randomSpawn: () => map.spawns[0],
  } as ModeContext;
  let shots = 0;
  const mode = {
    id: shooter ? 'shooter' : 'hide_seek',
    onSecondaryAction() {},
    onPrimaryAction() {
      shots++;
    },
  } as unknown as GameMode;
  return {
    bot,
    human,
    shots: () => shots,
    tick: (i: number) => ai.updateBots(ctx, mode, 100000 + i * 50, 0.05),
  };
}
for (const map of Object.values(MAPS)) {
  test(map.id + ' routes to spawns, including ramps', () => {
    const failures = [];
    for (const from of [map.seekerSpawn, ...map.spawns])
      for (const to of map.spawns) {
        if (from === to) continue;
        const { bot, tick } = setup(map, from, to);
        for (let i = 0; i < 300; i++) {
          const prev = bot.pos;
          tick(i);
          assert.ok(Math.hypot(bot.pos.x - prev.x, bot.pos.z - prev.z) < 0.35, 'unexpected jump');
          if (Math.hypot(bot.pos.x - to.x, bot.pos.z - to.z, bot.pos.y - to.y) < 1) break;
          if (i === 299) failures.push({ from, to, at: bot.pos });
        }
      }
    assert.deepEqual(failures, []);
  });
}
test('shooter faces its target while sidestepping', () => {
  const { bot, human, tick } = setup(
    MAPS.sector_09,
    { x: 0, y: 0, z: 2 },
    { x: 0, y: 0, z: -2 },
    true
  );
  for (let i = 0; i < 35; i++) {
    tick(i);
    const x = human.pos.x - bot.pos.x,
      z = human.pos.z - bot.pos.z;
    assert.ok((-Math.sin(bot.yaw) * x - Math.cos(bot.yaw) * z) / Math.hypot(x, z) > 0.97);
  }
});
test('shooter does not fire through the central cover', () => {
  const { tick, shots } = setup(MAPS.sector_09, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 11 }, true);
  tick(0);
  assert.equal(shots(), 0);
});
