const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

describe('tabela de balanceamento', () => {
    const { game: g } = loadGame();

    test('e imutavel', () => {
        assert.ok(Object.isFrozen(g.BALANCE));
        assert.ok(Object.isFrozen(g.BALANCE.enemies.classes.comum));
    });

    test('jogador e habilidades usam a tabela', () => {
        const p = new g.Player(0, 0, 'cyan', {}, 'A', null);
        assert.equal(p.health, g.BALANCE.player.health);
        assert.equal(p.shotInterval, g.BALANCE.player.shotInterval);
        for (const [id, ms] of Object.entries(g.BALANCE.abilityIntervalMs)) {
            assert.equal(p.specialAbilities[id].interval, ms, id);
        }
        for (const [id, damage] of Object.entries(g.BALANCE.abilityDamage)) {
            assert.equal(g.calculateSpecialAbilityDamage(p, id), damage, id);
        }
    });

    test('faixas de surgimento e recarga das bugigangas', () => {
        assert.equal(g.getSpawnBandForWave(1).interval, 700);
        assert.equal(g.getSpawnBandForWave(2).batch, 2);
        assert.equal(g.getSpawnBandForWave(5).batch, 4);
        assert.equal(g.getSpawnBandForWave(49).interval, 500);
        assert.equal(g.getGadgetCooldownMs('asteroid_belt'), 13500);
        assert.equal(g.getGadgetCooldownMs('outra'), 12000);
    });
});

describe('nomes internos', () => {
    const { game: g } = loadGame();

    test('ids em snake_case e iguais aos do jogador', () => {
        const p = new g.Player(0, 0, 'cyan', {}, 'A', null);
        const tables = [
            [g.SPECIAL_ABILITIES, p.specialAbilities],
            [g.LEGENDARY_ABILITIES, p.legendaryAbilitiesLevels]
        ];
        for (const [table, owned] of tables) {
            for (const { id } of table) {
                assert.match(id, /^[a-z]+(_[a-z]+)*$/);
                assert.ok(id in owned, id);
            }
        }
        for (const { id } of g.COSMIC_GADGETS) assert.ok(id in p.gadgetLevels, id);
    });
});
