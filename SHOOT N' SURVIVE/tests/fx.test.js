const { describe, test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

const THEMES = ['drone', 'robotSentinel', 'spaceThief', 'galacticPirate', 'invaderAlien', 'otherworldlyBeast',
    'intergalacticHunter', 'universeSentinel', 'voidWarrior', 'voidBeast', 'chaosLord'];

describe('reacao a dano e derrota dos chefes', () => {
    let g, loaded, player;
    beforeEach(() => {
        loaded = loadGame();
        g = loaded.game;
        g.Game.start(true);
        [player] = g.players;
        player.x = 1000; player.y = 1000;
        Object.assign(loaded.sandbox.window, { viewLeft: 0, viewRight: 2000, viewTop: 0, viewBottom: 2000 });
    });
    afterEach(() => g.Game.returnToMenu());

    test('inimigo atingido reage, pisca e volta ao normal', () => {
        const enemy = new g.Enemy(900, 1000, false, 'tank', { variant: 'normal' });
        enemy.takeDamage(1);
        assert.ok(g.HitFx.enemyPose(enemy).flash);
        assert.ok(enemy.hitT > 0);
        g.HitFx.tickEnemy(enemy, 500);
        assert.deepEqual({ ...g.HitFx.enemyPose(enemy) }, { dx: 0, dy: 0, squashW: 0, squashH: 0, flash: null });
    });

    test('acertos seguidos piscam no maximo 6 vezes por segundo', () => {
        const enemy = new g.Enemy(900, 1000, false, 'tank', { variant: 'normal' });
        let flashes = 0;
        for (let t = 0; t < 1000; t += 10) {
            const before = enemy.hitFlashT || 0;
            g.HitFx.enemyHit(enemy);
            if (enemy.hitFlashT > before) flashes++;
            g.HitFx.tickEnemy(enemy, 10);
        }
        assert.ok(flashes <= 7, String(flashes));
    });

    test('faiscas respeitam o limite por quadro', () => {
        g.HitFx.beginFrame();
        const before = g.particles.length;
        for (let i = 0; i < 100; i++) g.HitFx.sparks(0, 0, 5, '#FFFFFF');
        assert.equal(g.particles.length - before, g.DAMAGE_FX.sparkBudgetPerFrame);
    });

    test('jogador so reage a dano de verdade', () => {
        player.invincible = true;
        player.takeDamage(5);
        assert.ok(!(player.hurtT > 0));
        player.invincible = false;
        player.takeDamage(5);
        assert.ok(player.hurtT > 0);
        assert.doesNotThrow(() => g.draw());
    });

    test('cada tema de chefe tem animacao de derrota que desenha ate o fim', () => {
        for (const theme of THEMES) {
            g.BossDefeatFx.reset();
            const boss = new g.Enemy(900, 1000, true, 'normal', { theme });
            g.setEnemies([]);
            const state = [boss.expValue, boss.health];
            g.BossDefeatFx.start(boss);
            assert.ok(g.BOSS_DEFEAT_FX.styles[theme], theme);
            while (g.BossDefeatFx.active) { g.BossDefeatFx.update(100); g.draw(); }
            assert.deepEqual([boss.expValue, boss.health], state);
        }
        g.BossDefeatFx.start(new g.Enemy(900, 1000, true, 'normal', { theme: 'voidBeast' }), { echo: true });
        assert.doesNotThrow(() => g.draw());
    });

    test('derrotar um chefe comum inicia a animacao', () => {
        const boss = new g.Enemy(900, 1000, true, 'normal', { theme: 'drone' });
        g.setEnemies([boss]);
        boss.health = 0;
        boss.isDead = true;
        g.handleEnemyDefeat(boss, player);
        assert.equal(g.BossDefeatFx.active, true);
        g.Game.returnToMenu();
        assert.equal(g.BossDefeatFx.active, false);
    });

    function killFinalBoss() {
        g.waveLevel = 50;
        const boss = new g.Enemy(900, 1000, true, 'normal', { theme: 'chaosLord' });
        g.setEnemies([boss]);
        boss.health = 0;
        boss.isDead = true;
        g.handleEnemyDefeat(boss, player);
    }

    test('a vitoria espera a animacao do chefe final', () => {
        killFinalBoss();
        assert.equal(g.victoryPendingMs, g.BOSS_DEFEAT_FX.finalDurationMs);
        assert.equal(g.gameRunning, true);
        assert.equal(g.upgradeSelectionMenuVisible, false);
        assert.equal(g.gamePaused, false);
        player.invincible = false;
        player.takeDamage(99999);
        assert.equal(g.gameRunning, true);
        for (let t = 0; t < g.BOSS_DEFEAT_FX.finalDurationMs + 100; t += 100) {
            g.update(100);
            g.draw();
        }
        assert.equal(g.gameRunning, false);
        assert.equal(g.victoryPendingMs, 0);
    });

    test('encerrar a sessao durante a animacao conta como vitoria', () => {
        killFinalBoss();
        g.endGameSession('end_session');
        assert.equal(g.gameRunning, false);
        assert.match(loaded.elements.get('final-screen-title').textContent, /FIM DE JOGO/);
    });
});
