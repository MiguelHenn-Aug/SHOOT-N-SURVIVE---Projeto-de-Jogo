'use strict';
const { test, describe, before } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

// Nesta versao o dano das habilidades e uma tabela de valores fixos por habilidade
// (gameFunctions.js calculateSpecialAbilityDamage), NAO os multiplicadores 0.7x+2 etc. de Claude.md.
describe('calculateSpecialAbilityDamage (valores fixos)', () => {
    let g;
    before(() => { ({ game: g } = loadGame()); });
    const table = {
        lethal_shot: 35, plasma_explosion: 20, tactical_boomerang: 17, gravitational_orb: 4,
        laser_slash: 15, push: 20, tornado_grenade: 7, zap: 13
    };

    for (const [type, value] of Object.entries(table)) {
        test(`${type} = ${value}, independente do dano do jogador`, () => {
            for (const dmg of [1, 20, 25, 100]) {
                assert.equal(g.calculateSpecialAbilityDamage({ damage: dmg }, type), value);
            }
        });
    }

    test('habilidade desconhecida (ex.: venom_trail) usa o dano do jogador', () => {
        assert.equal(g.calculateSpecialAbilityDamage({ damage: 37 }, 'venom_trail'), 37);
        assert.equal(g.calculateSpecialAbilityDamage({ damage: 37 }, 'desconhecida'), 37);
    });

    test('hierarquia: letal > plasma > push > boomerang > laser > zap > tornado > orbe', () => {
        const d = (t) => table[t];
        const order = ['lethal_shot', 'plasma_explosion', 'push', 'tactical_boomerang', 'laser_slash', 'zap', 'tornado_grenade', 'gravitational_orb'];
        for (let i = 1; i < order.length; i++) assert.ok(d(order[i - 1]) >= d(order[i]), order[i]);
    });

    test('Player calcula danos no construtor e trailDamage segue o dano do jogador', () => {
        const p = new g.Player(0, 0, 'rgba(0, 255, 255, 0.8)', {}, 'T');
        g.setPlayers([p]);
        for (const [type, value] of Object.entries(table)) {
            assert.equal(p.specialAbilities[type].damage, value, type);
        }
        assert.equal(p.trailDamage, 20);
        p.damage = 45;
        p.updateSpecialAbilityDamages();
        assert.equal(p.trailDamage, 45);
        assert.equal(p.specialAbilities.zap.damage, 13);
    });

    test('habilidades comecam no nivel 0 com nivel maximo 10', () => {
        const p = new g.Player(0, 0, 'rgba(0, 255, 255, 0.8)', {}, 'T');
        for (const a of Object.values(p.specialAbilities)) {
            assert.equal(a.level, 0);
            assert.equal(a.maxLevel, 10);
        }
    });
});
