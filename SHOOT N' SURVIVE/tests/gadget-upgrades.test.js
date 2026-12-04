const { describe, test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

describe('melhorias de bugigangas e coleta de municao', () => {
    let g, loaded, player;
    beforeEach(() => {
        loaded = loadGame();
        g = loaded.game;
        g.Game.start(true);
        [player] = g.players;
        player.x = 1000; player.y = 1000;
        Object.values(player.specialAbilities).forEach((ability) => { ability.level = 0; });
        player.activeGadget = 'impulse';
        player.gadgetLastUsed = {};
    });
    afterEach(() => g.Game.returnToMenu());

    const dash = () => { player.gadgetLastUsed = {}; g.activateCosmicGadget(player); };

    test('cada melhoria so pode ser coletada uma vez', () => {
        for (const gadget of Object.keys(g.GADGET_UPGRADE_POOLS)) {
            player.activeGadget = gadget;
            const pool = g.GADGET_UPGRADE_POOLS[gadget];
            pool.forEach((option, i) => {
                assert.equal(g.getAvailableGadgetUpgrades(player).length, pool.length - i, gadget);
                g.applyGadgetUpgrade(option.id, player);
                const choices = JSON.stringify(player.gadgetUpgradeChoices[gadget]);
                g.applyGadgetUpgrade(option.id, player);
                assert.equal(JSON.stringify(player.gadgetUpgradeChoices[gadget]), choices, option.id);
            });
            assert.equal(g.getAvailableGadgetUpgrades(player).length, 0, gadget);
        }
    });

    test('sem melhoria restante o menu volta ao comum; lendaria tem prioridade', () => {
        player.level = 12;
        assert.equal(g.getUpgradeMenuKind(player), 'gadget');
        g.GADGET_UPGRADE_POOLS.impulse.forEach((option) => g.applyGadgetUpgrade(option.id, player));
        player.level = 24;
        assert.equal(g.getUpgradeMenuKind(player), 'normal');
        player.level = 60;
        assert.equal(g.getUpgradeMenuKind(player), 'legendary');
    });

    test('melhoria de um jogador nao afeta o parceiro', () => {
        g.Game.start(false);
        const [one, two] = g.players;
        one.activeGadget = two.activeGadget = 'impulse';
        g.applyGadgetUpgrade('impulse_steering', one);
        assert.equal(g.getAvailableGadgetUpgrades(two).length, g.GADGET_UPGRADE_POOLS.impulse.length);
    });

    test('voo melhorado: 5x mais longo, atira mais rapido e sem gastar municao', () => {
        dash();
        const normal = player.gadgetState.impulseEndTime - Date.now();
        assert.ok(normal <= 500 && normal > 400, String(normal));
        const interval = g.getEffectiveShotInterval(player);
        g.applyGadgetUpgrade('impulse_duration_bonus', player);
        dash();
        const boosted = player.gadgetState.impulseEndTime - Date.now();
        assert.ok(boosted <= 2500 && boosted > 2400, String(boosted));
        assert.ok(Math.abs(g.getEffectiveShotInterval(player) - interval / 2) <= 1);
        player.ammo = 0;
        assert.equal(g.fireBasicProjectiles(player, 0), true);
        assert.equal(player.ammo, 0);
        player.gadgetState.impulseDashing = false;
        assert.equal(g.getEffectiveShotInterval(player), interval);
        assert.equal(g.fireBasicProjectiles(player, 0), false);
    });

    test('impulso guiado corrige a trajetoria aos poucos', () => {
        player.controls = { up: false, down: false, left: false, right: false };
        dash();
        player.gadgetState.impulseDashAngle = 0;
        player.controls.up = true;
        player.update(16);
        assert.equal(player.gadgetState.impulseDashAngle, 0);
        g.applyGadgetUpgrade('impulse_steering', player);
        player.update(16);
        const first = player.gadgetState.impulseDashAngle;
        assert.ok(first < 0 && first >= -2.4 * 0.016 - 1e-9, String(first));
        for (let i = 0; i < 200; i++) player.steerImpulse(16);
        assert.ok(Math.abs(player.gadgetState.impulseDashAngle + Math.PI / 2) < 1e-9);
    });

    const walk = () => {
        const x = player.x;
        player.controls = { up: false, down: false, left: false, right: true };
        player.update(16);
        return player.x - x;
    };

    test('velocidade pos-impulso vale por 2 s a partir do fim do voo', () => {
        const base = walk();
        g.applyGadgetUpgrade('impulse_duration_bonus', player);
        g.applyGadgetUpgrade('impulse_post_speed', player);
        dash();
        player.gadgetState.impulseEndTime = Date.now();
        player.update(16);
        const left = player.gadgetState.impulseSpeedBoostEndTime - Date.now();
        assert.ok(left <= 2000 && left > 1900, String(left));
        assert.ok(Math.abs(walk() - base * 1.25) < 1e-9);
        player.gadgetState.impulseSpeedBoostEndTime = Date.now();
        player.update(16);
        assert.ok(Math.abs(walk() - base) < 1e-9);
    });

    test('impulso sem a melhoria nao deixa velocidade extra', () => {
        const base = walk();
        dash();
        player.gadgetState.impulseEndTime = Date.now();
        player.update(16);
        assert.equal(player.gadgetState.impulseSpeedBoostActive, false);
        assert.ok(Math.abs(walk() - base) < 1e-9);
    });

    test('dilatador temporal com velocidade fantasmagorica acelera o jogador', () => {
        player.activeGadget = 'temporal_dilator';
        const base = walk();
        g.activateCosmicGadget(player);
        assert.ok(Math.abs(walk() - base) < 1e-9);
        g.applyGadgetUpgrade('temporal_speed_boost', player);
        assert.ok(Math.abs(walk() - base * 1.75) < 1e-9);
        player.gadgetState.temporalDilatorEndTime = Date.now();
        player.update(16);
        assert.ok(Math.abs(walk() - base) < 1e-9);
    });

    test('coleta de municao restaura 1 por inimigo derrotado, ate o maximo', () => {
        const defeat = (target = new g.Enemy(1300, 700, false, 'normal')) => { target.isDead = true; g.handleEnemyDefeat(target, player); };
        player.ammo = 5;
        defeat();
        assert.equal(player.ammo, 5);
        g.applyLegendaryCommand('ammo_collector', player);
        defeat();
        assert.equal(player.ammo, 6);
        const summon = new g.Enemy(1300, 700, false, 'normal');
        summon.isSummon = true;
        defeat(summon);
        assert.equal(player.ammo, 6);
        player.ammo = player.maxAmmo;
        defeat();
        assert.equal(player.ammo, player.maxAmmo);
        assert.equal(g.getAbilityColor('ammo_collector'), '#FFD700');
        assert.equal(g.getAbilityDisplayName('ammo_collector'), 'COLETA DE MUNIÇÃO');
        assert.ok(g.SFX_RECIPES.lg_ammo_collect);
    });
});
