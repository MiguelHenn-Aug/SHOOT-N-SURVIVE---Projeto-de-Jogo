const { describe, test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

describe('ciclo de vida da partida', () => {
    let g;
    beforeEach(() => { ({ game: g } = loadGame()); });

    test('uma nova partida nao herda estado da anterior', () => {
        g.Game.start(true);
        const token = g.Game.loopToken;
        g.waveLevel = 30;
        g.bossCount = 5;
        g.floatingDamagePopups.push({});
        g.upgradingPlayer = g.players[0];
        g.controls.player1.up = true;
        g.Game.start(true);
        assert.equal(g.waveLevel, 1);
        assert.equal(g.bossCount, 0);
        assert.equal(g.floatingDamagePopups.length, 0);
        assert.equal(g.upgradingPlayer, null);
        assert.equal(g.controls.player1.up, false);
        assert.equal(g.currentWaveEnemyCount, 12);
        assert.equal(g.Game.loopToken, token + 1);
        g.Game.returnToMenu();
    });

    test('cria 1 ou 2 jogadores com habilidade no nivel 5 e bugiganga', () => {
        g.Game.start(false);
        assert.equal(g.players.length, 2);
        assert.equal(g.currentWaveEnemyCount, 17);
        for (const p of g.players) {
            assert.equal(Object.values(p.specialAbilities).filter((a) => a.level === 5).length, 1);
            assert.ok(p.activeGadget);
        }
        g.Game.start(true);
        assert.equal(g.players.length, 1);
        g.Game.returnToMenu();
    });

    test('pausar, retomar, encerrar e voltar ao menu', () => {
        g.startGame();
        g.Game.pause();
        assert.equal(g.gamePaused, true);
        g.Game.resume();
        assert.equal(g.gamePaused, false);
        g.endGameSession('end_session');
        assert.equal(g.gameRunning, false);
        g.resetGame();
        assert.equal(g.players.length, 0);
    });
});
