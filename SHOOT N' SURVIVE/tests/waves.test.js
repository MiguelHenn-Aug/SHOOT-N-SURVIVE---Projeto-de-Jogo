'use strict';
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

// Nesta versao as ondas sao baseadas em CONTAGEM de inimigos (nao em duracao de 35/30 s como diz Claude.md).
describe('ondas', () => {
    let g;
    beforeEach(() => {
        ({ game: g } = loadGame());
        g.setPlayers([]);
        g.setEnemies([]);
    });
    const goTo = (wave) => { g.waveLevel = wave - 1; g.nextWave(); };

    test('getWaveEnemyCount: ceil(12 * 1.1^(onda-1)) solo, base 17 com 2 jogadores', () => {
        for (const w of [1, 2, 5, 10, 20, 49]) {
            assert.equal(g.getWaveEnemyCount(w), Math.ceil(12 * Math.pow(1.1, w - 1)), `solo onda ${w}`);
        }
        g.singlePlayer = false;
        for (const w of [1, 5, 20]) {
            assert.equal(g.getWaveEnemyCount(w), Math.ceil(17 * Math.pow(1.1, w - 1)), `duo onda ${w}`);
        }
        assert.equal(g.getWaveEnemyCount(1), 17);
    });

    test('nextWave incrementa a onda e zera contadores', () => {
        g.enemiesSpawnedThisWave = 7;
        g.nextWave();
        assert.equal(g.waveLevel, 2);
        assert.equal(g.enemiesSpawnedThisWave, 0);
        assert.equal(g.currentWaveEnemyCount, g.getWaveEnemyCount(2));
    });

    test('lote e intervalo de spawn por faixa de onda: 1 / 2-4 / 5+', () => {
        goTo(1); assert.equal(g.currentEnemiesPerBatch, 1); assert.equal(g.enemySpawnInterval, 700);
        for (const w of [2, 4]) { goTo(w); assert.equal(g.currentEnemiesPerBatch, 2, `onda ${w}`); assert.equal(g.enemySpawnInterval, 600); }
        for (const w of [6, 14, 30, 49]) { goTo(w); assert.equal(g.currentEnemiesPerBatch, 4, `onda ${w}`); assert.equal(g.enemySpawnInterval, 500); }
    });

    test('chefe surge nas ondas multiplas de 5 (<50) e incrementa bossCount', () => {
        goTo(5);
        assert.equal(g.bossCount, 1);
        assert.equal(g.enemies.length, 1);
        assert.equal(g.enemies[0].isBoss, true);
        goTo(6);
        assert.equal(g.bossCount, 1);
        assert.equal(g.enemies.length, 1);
        goTo(10);
        assert.equal(g.bossCount, 2);
        assert.equal(g.enemies.length, 2);
    });

    test('onda 50: limpa tudo, spawna so o chefe final, intervalo infinito, bossCount intacto', () => {
        g.setEnemies([{ fake: true }, { fake: true }]);
        g.setProjectiles([{ fake: true }]);
        g.bossCount = 3;
        goTo(50);
        assert.equal(g.enemies.length, 1);
        assert.equal(g.enemies[0].isBoss, true);
        assert.equal(g.enemies[0].theme, 'chaosLord');
        assert.equal(g.projectiles.length, 0);
        assert.equal(g.enemySpawnInterval, Infinity);
        assert.equal(g.currentWaveEnemyCount, 0);
        assert.equal(g.bossCount, 3);
    });

    describe('update(): spawn e conclusao da onda', () => {
        test('spawna um lote quando o intervalo passa e conta apenas inimigos comuns', () => {
            goTo(5); // 18 inimigos, lote 4, intervalo 500, mais 1 chefe
            const before = g.enemies.length;
            g.update(499);
            assert.equal(g.enemies.length, before);
            g.update(1);
            assert.equal(g.enemies.length, before + 4);
            assert.equal(g.enemiesSpawnedThisWave, 4);
        });

        test('o ultimo lote e limitado ao que resta da onda', () => {
            goTo(5);
            g.enemiesSpawnedThisWave = g.currentWaveEnemyCount - 1;
            const before = g.enemies.length;
            g.update(500);
            assert.equal(g.enemies.length, before + 1);
            assert.equal(g.enemiesSpawnedThisWave, g.currentWaveEnemyCount);
        });

        test('onda so avanca apos todos spawnados e mortos + 1400 ms', () => {
            goTo(2);
            g.enemiesSpawnedThisWave = g.currentWaveEnemyCount;
            g.setEnemies([new g.Enemy(5000, 5000, false, 'normal')]);
            g.update(5000);
            assert.equal(g.waveLevel, 2); // ainda ha inimigo vivo
            g.setEnemies([]);
            g.update(1399);
            assert.equal(g.waveLevel, 2);
            g.update(1);
            assert.equal(g.waveLevel, 3);
        });
    });
});
