const { describe, test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

describe('correcoes nas habilidades', () => {
    let g, loaded, player;
    beforeEach(() => {
        loaded = loadGame();
        g = loaded.game;
        g.Game.start(true);
        [player] = g.players;
        player.x = 1000; player.y = 1000;
        // sem habilidades nem tiro automatico que interfiram nas medidas
        Object.values(player.specialAbilities).forEach((ability) => { ability.level = 0; });
        player.ammo = 0;
        Object.assign(loaded.sandbox.window, { viewLeft: 600, viewRight: 1400, viewTop: 700, viewBottom: 1300 });
    });
    afterEach(() => g.Game.returnToMenu());

    const meteorOn = (enemy, damage) => ({
        type: 'meteor', x: enemy.x, y: enemy.y, angle: 0, speed: 0, radius: 8, damage, color: '#fff',
        player, enemiesHit: new Set(), homingRange: 400, trailPoints: [], spawnTime: Date.now()
    });

    test('meteoro causa dano uma vez', () => {
        const enemy = new g.Enemy(1300, 700, false, 'normal', { variant: 'normal' });
        enemy.health = 500;
        g.setEnemies([enemy]);
        g.setProjectiles([meteorOn(enemy, 10)]);
        g.update(16);
        assert.equal(enemy.health, 490);
    });

    test('derrota por meteoro conta uma vez', () => {
        const enemy = new g.Enemy(1300, 700, false, 'normal', { variant: 'normal' });
        enemy.health = 1;
        g.setEnemies([enemy]);
        g.setProjectiles([meteorOn(enemy, 50)]);
        const before = g.enemiesDefeated;
        g.update(16);
        assert.equal(g.enemiesDefeated, before + 1);
    });

    test('cinturao de asteroides destroi o tiro inimigo', () => {
        player.activeGadget = 'asteroid_belt';
        player.gadgetLastUsed = {};
        g.activateCosmicGadget(player);
        const belt = g.specialEffects.find((e) => e.type === 'asteroid_belt');
        g.setProjectiles([{
            type: 'enemy_projectile', x: belt.x, y: belt.y, angle: 0, speed: 0, radius: 8, damage: 30, color: '#f00',
            player: null, enemiesHit: new Set(), trailPoints: [], maxTrailPoints: 4, spawnTime: Date.now()
        }]);
        const health = player.health;
        g.update(16);
        assert.equal(g.projectiles.some((p) => p.type === 'enemy_projectile'), false);
        assert.equal(player.health, health);
    });

    test('granada tornado no nivel maximo lanca uma segunda granada espelhada', () => {
        const ability = player.specialAbilities.tornado_grenade;
        ability.level = ability.maxLevel;
        ability.timer = ability.interval;
        g.setEnemies([new g.Enemy(1200, 1100, false, 'tank')]);
        g.setProjectiles([]);
        player.update(16);
        const grenades = g.projectiles.filter((p) => p.type === 'tornado_grenade_launcher');
        assert.equal(grenades.length, 2);
        assert.ok(Math.abs(grenades[0].targetX + grenades[1].targetX - 2000) < 1e-6);
        assert.ok(Math.abs(grenades[0].targetY + grenades[1].targetY - 2000) < 1e-6);
    });

    test('orbe aplica o dano de soltura uma unica vez e nao recaptura', () => {
        const enemy = new g.Enemy(1100, 1000, false, 'normal', { variant: 'normal' });
        enemy.health = 500;
        g.setEnemies([enemy]);
        const orb = {
            type: 'gravitational_orb', x: enemy.x, y: enemy.y, radius: 60, orbitRadius: 100, angle: 0,
            angularVelocity: 0, damage: 4, timer: 4000, duration: 4000, damageInterval: 500,
            lastDamageTime: Date.now(), player, level: 1, subOrbs: [],
            attachedEnemies: [{ enemy, offsetAngle: 0, distance: 0 }]
        };
        enemy.isOrbCaptured = true;
        g.specialEffects.push(orb);
        for (let i = 0; i < 10; i++) g.update(16);
        assert.equal(enemy.health, 496);
        assert.equal(enemy.isOrbCaptured, false);
    });
});
