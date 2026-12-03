const { describe, test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

describe('cooperativo: queda e reanimacao', () => {
    let g, elements, p1, p2;
    beforeEach(() => {
        ({ game: g, elements } = loadGame());
        g.Game.start(false);
        [p1, p2] = g.players;
        p1.x = 100; p1.y = 100;
        p2.x = 1000; p2.y = 1000;
    });
    afterEach(() => g.Game.returnToMenu());

    test('vida zero derruba o jogador sem encerrar a partida', () => {
        p1.takeDamage(500);
        assert.equal(p1.isDowned, true);
        assert.equal(p1.health, 0);
        assert.equal(g.gameRunning, true);
        p1.takeDamage(500);
        assert.equal(p1.timesDowned, 1);
        p1.controls.right = true;
        p1.update(16);
        assert.equal(p1.x, 100);
    });

    test('reanima apos 3 s por perto, com metade da vida e invulneravel', () => {
        p1.takeDamage(500);
        p2.x = 150; p2.y = 100;
        g.updateCoopRevive(2999);
        assert.equal(p1.isDowned, true);
        g.updateCoopRevive(1);
        assert.equal(p1.isDowned, false);
        assert.equal(p1.health, 50);
        assert.equal(p1.invincible, true);
        assert.equal(p2.revivesGiven, 1);
        p1.update(2999);
        assert.equal(p1.invincible, true);
        p1.update(1);
        assert.equal(p1.invincible, false);
    });

    test('afastar zera o progresso', () => {
        p1.takeDamage(500);
        p2.x = 150; p2.y = 100;
        g.updateCoopRevive(2000);
        p2.x = 900;
        g.updateCoopRevive(16);
        assert.equal(p1.reviveProgress, 0);
    });

    test('os dois caidos: derrota', () => {
        p1.takeDamage(500);
        p2.takeDamage(500);
        assert.equal(g.gameRunning, false);
    });

    test('jogador caido nao usa bugiganga', () => {
        p1.takeDamage(500);
        p1.gadgetLastUsed = {};
        g.activateCosmicGadget(p1);
        assert.deepEqual(Object.keys(p1.gadgetLastUsed), []);
    });

    test('solo continua com derrota imediata', () => {
        g.Game.start(true);
        g.players[0].takeDamage(500);
        assert.equal(g.gameRunning, false);
    });
});
