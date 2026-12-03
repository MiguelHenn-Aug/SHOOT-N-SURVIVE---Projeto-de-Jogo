const { describe, test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { loadGame } = require('./helpers/loadGame');

describe('correcoes e decisoes de jogo', () => {
    let loaded, g, p;
    beforeEach(() => {
        loaded = loadGame();
        g = loaded.game;
        p = new g.Player(100, 100, 'cyan', {}, 'A', null);
        g.setPlayers([p]);
    });

    test('desbloquear habilidade especial nao lanca erro', () => {
        assert.doesNotThrow(() => g.applySpecialUpgrade('zap', p));
        assert.equal(p.specialAbilities.zap.level, 1);
        assert.equal(p.specialAbilities.zap.maxTargets, 3);
    });

    test('habilidade recem desbloqueada dispara no proximo quadro sem quebrar o update', () => {
        const date = vm.runInContext('Date', loaded.context);
        const original = date.now;
        let now = 1000000;
        date.now = () => now;
        const errors = [];
        const consoleInGame = vm.runInContext('console', loaded.context);
        const originalError = consoleInGame.error;
        consoleInGame.error = (...args) => errors.push(args.join(' '));
        try {
            g.Game.start(false);
            const player = g.players[0];
            const enemy = new g.Enemy(player.x + 90, player.y, false, 'tank');
            enemy.health = enemy.maxHealth = 1e9;
            g.setEnemies([enemy]);
            for (const type of Object.keys(player.specialAbilities)) g.applySpecialUpgrade(type, player);
            for (let i = 0; i < 120; i++) { now += 16; assert.doesNotThrow(() => g.update(16)); }
            assert.ok(player.specialAbilities.push.timer < player.specialAbilities.push.interval);
        } finally {
            date.now = original;
            consoleInGame.error = originalError;
            g.Game.returnToMenu();
        }
        assert.deepEqual(errors, []);
    });

    test('+1 projetil deixa de ser oferecido com 5', () => {
        const options = [{ id: 'projectile' }, { id: 'damage' }];
        p.projectileCount = 4;
        assert.equal(g.filterAvailableBasicUpgrades(options, p).length, 2);
        p.projectileCount = 5;
        assert.deepEqual(Array.from(g.filterAvailableBasicUpgrades(options, p), (o) => o.id), ['damage']);
    });

    test('pausa nao consome o tempo das bugigangas', () => {
        const date = vm.runInContext('Date', loaded.context);
        const original = date.now;
        let now = 1000000;
        date.now = () => now;
        try {
            p.gadgetLastUsed.impulse = 500;
            p.gadgetState.temporalDilatorEndTime = 2000000;
            g.showPauseMenu();
            now += 4000;
            g.showPauseMenu();
            now += 6000;
            g.hidePauseMenu();
        } finally { date.now = original; }
        assert.equal(p.gadgetLastUsed.impulse, 10500);
        assert.equal(p.gadgetState.temporalDilatorEndTime, 2010000);
    });

    test('cura unica de 15 aos 35 abates', () => {
        p.health = 50;
        p.kills = 34;
        const enemy = new g.Enemy(0, 0, false, 'normal');
        enemy.isDead = true;
        g.handleEnemyDefeat(enemy, p);
        assert.equal(p.health, 65);
        g.handleEnemyDefeat(enemy, p);
        assert.equal(p.health, 65);
    });
});

describe('opcao de salvar em varios menus', () => {
    test('liga e desliga a persistencia sincronizando as caixas', () => {
        const loaded = loadGame();
        const box = (id) => loaded.sandbox.document.getElementById(id);
        loaded.game.setPersistSettingsEnabled(true);
        assert.equal(box('persist-settings-checkbox').checked, true);
        assert.equal(box('persist-settings-checkbox-music').checked, true);
        assert.ok(loaded.sandbox.localStorage.getItem('snsSettings'));
        loaded.game.setPersistSettingsEnabled(false);
        assert.equal(box('persist-settings-checkbox-accessibility').checked, false);
        assert.ok(!loaded.sandbox.localStorage.getItem('snsSettings'));
    });
});
