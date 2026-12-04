const { describe, test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

const THEMES = ['drone', 'robotSentinel', 'spaceThief', 'galacticPirate', 'invaderAlien', 'otherworldlyBeast',
    'intergalacticHunter', 'universeSentinel', 'voidWarrior', 'voidBeast', 'chaosLord'];
const VARIANTS = { normal: ['normal', 'escudeiro'], tank: ['normal', 'resistente'], fragil: ['atirador', 'dispersor', 'hiperativo'] };

describe('aparencia dos inimigos', () => {
    let g;
    beforeEach(() => { ({ game: g } = loadGame()); g.Game.start(false); });
    afterEach(() => g.Game.returnToMenu());

    test('paleta: mesma semente repete, classe e semente mudam a cor', () => {
        const a = g.makeEnemyPalette('drone', 'comum', 'normal', 0.3, false);
        assert.deepEqual({ ...g.makeEnemyPalette('drone', 'comum', 'normal', 0.3, false) }, { ...a });
        assert.notEqual(g.makeEnemyPalette('drone', 'tanque', 'normal', 0.3, false).hullColor, a.hullColor);
        assert.notEqual(g.makeEnemyPalette('drone', 'comum', 'normal', 0.9, false).hullColor, a.hullColor);
    });

    test('options.theme vale mesmo na onda 50', () => {
        g.waveLevel = 50;
        const boss = new g.Enemy(0, 0, true, 'normal', { theme: 'voidBeast', summon: true });
        assert.equal(boss.theme, 'voidBeast');
        assert.equal(boss.expValue, 0);
    });

    test('todo tema, classe, variante, chefe e pose desenha sem erro', () => {
        const poses = new Set(['idle']);
        THEMES.forEach((theme) => {
            const kit = theme === 'chaosLord' ? g.BOSS_KITS.chaosLord.phases.flat() : g.BOSS_KITS[theme];
            kit.forEach((entry) => poses.add(entry.pose));
            const list = [];
            for (const [subtype, variants] of Object.entries(VARIANTS)) {
                for (const variant of variants) list.push(new g.Enemy(100, 100, false, subtype, { theme, variant }));
            }
            list.push(new g.Enemy(100, 100, false, 'normal', { theme, model: 'egg', isStatic: true }));
            list.push(new g.Enemy(100, 100, false, 'normal', { theme, model: 'pylon', isStatic: true }));
            for (const state of ['windup', 'strike', 'recover']) {
                list.forEach((e) => { e.anim.state = state; e.anim.t = 50; });
                g.setEnemies(list);
                assert.doesNotThrow(() => g.draw(), `${theme} ${state}`);
            }
            const boss = new g.Enemy(100, 100, true, 'normal', { theme });
            for (const pose of poses) assert.doesNotThrow(() => boss.getBodySprite(pose), `${theme} ${pose}`);
        });
    });

    test('animacao de ataque nao muda o momento do disparo', () => {
        const enemy = new g.Enemy(0, 0, false, 'normal', { variant: 'normal' });
        const target = { x: 500, y: 0, health: 100, radius: 20 };
        enemy.update([target], enemy.attackCooldown - 1);
        assert.equal(g.projectiles.length, 0);
        assert.equal(enemy.anim.state, 'windup');
        enemy.update([target], 1);
        assert.equal(g.projectiles.length, 1);
        assert.equal(enemy.anim.state, 'strike');
    });
});

describe('habilidades dos chefes', () => {
    let g, loaded, player, rules;
    beforeEach(() => {
        loaded = loadGame();
        g = loaded.game;
        g.Game.start(true);
        [player] = g.players;
        player.x = 1000; player.y = 1000;
        rules = g.BALANCE.bossAbilities;
        Object.assign(loaded.sandbox.window, { viewLeft: 0, viewRight: 2000, viewTop: 0, viewBottom: 2000 });
    });
    afterEach(() => g.Game.returnToMenu());

    function makeBoss(theme, x = 700, y = 1000) {
        const boss = new g.Enemy(x, y, true, 'normal', { theme });
        g.setEnemies([boss]);
        g.BossAbilities.ensureState(boss);
        return boss;
    }
    function runCast(boss, entry, onStep) {
        g.BossAbilities.startCast(boss, entry);
        for (let i = 0; i < 400 && boss.bossAI.active; i++) {
            g.BossAbilities.update(50);
            player.invincible = false;
            player.health = player.maxHealth;
            if (onStep) onStep();
        }
        assert.equal(boss.bossAI.active, null, `${entry.id} nao terminou`);
    }

    test('todo chefe tem kit com numeros na tabela e aviso minimo', () => {
        for (const theme of THEMES) {
            const kit = theme === 'chaosLord' ? g.BOSS_KITS.chaosLord.phases.flat() : g.BOSS_KITS[theme];
            assert.ok(kit.length >= (theme === 'chaosLord' ? 4 : 2), theme);
            for (const entry of kit) {
                const cfg = rules[entry.cfg];
                assert.ok(cfg, entry.cfg);
                assert.ok(cfg.telegraphMs >= rules.minTelegraphMs, entry.cfg);
            }
        }
        assert.ok(Object.isFrozen(g.BOSS_KITS.drone));
    });

    test('cada habilidade executa ate o fim e desenha em todas as etapas', () => {
        for (const theme of THEMES) {
            const kit = theme === 'chaosLord' ? g.BOSS_KITS.chaosLord.phases.flat() : g.BOSS_KITS[theme];
            for (const entry of kit) {
                g.BossAbilities.reset();
                g.setProjectiles([]);
                player.x = 1000; player.y = 1000;
                const boss = makeBoss(theme);
                boss.health = boss.maxHealth * 0.4; // permite os saltos encadeados
                if (theme === 'chaosLord') boss.bossAI.phase = 2;
                assert.doesNotThrow(() => runCast(boss, entry, () => g.draw()), `${theme} ${entry.id}`);
            }
        }
    });

    test('agendador espera a abertura, a tela, o tempo e um jogador de pe', () => {
        const boss = makeBoss('drone');
        g.BossAbilities.update(rules.openingDelayMs - 100);
        assert.equal(boss.bossAI.active, null);
        loaded.sandbox.window.viewLeft = 5000;
        loaded.sandbox.window.viewRight = 6000;
        g.BossAbilities.update(10000);
        assert.equal(boss.bossAI.active, null);
        Object.assign(loaded.sandbox.window, { viewLeft: 0, viewRight: 2000 });
        player.isDowned = true;
        g.BossAbilities.update(10000);
        assert.equal(boss.bossAI.active, null);
        player.isDowned = false;
        boss.paralyzed = true;
        g.BossAbilities.update(10000);
        assert.equal(boss.bossAI.active, null);
        boss.paralyzed = false;
        g.BossAbilities.update(100);
        g.BossAbilities.update(100);
        assert.ok(boss.bossAI.active);
    });

    test('invocacoes nao dao EXP nem contam na onda, tem limite e somem com o chefe', () => {
        const boss = makeBoss('drone');
        runCast(boss, g.BOSS_KITS.drone[0]);
        const summons = g.enemies.filter((e) => e.isSummon);
        assert.equal(summons.length, rules.droneSwarm.count);
        const before = [player.exp, player.kills, g.enemiesDefeated, g.enemiesDefeatedThisWave];
        g.handleEnemyDefeat(summons[0], player);
        assert.deepEqual([player.exp, player.kills, g.enemiesDefeated, g.enemiesDefeatedThisWave], before);
        runCast(boss, g.BOSS_KITS.drone[0]);
        assert.ok(g.enemies.filter((e) => e.isSummon && !e.isDead).length <= rules.droneSwarm.cap);
        g.BossAbilities.onBossDefeated(boss);
        assert.equal(g.enemies.filter((e) => e.isSummon && !e.isDead).length, 0);
    });

    test('torres do bastiao reduzem o dano ate cairem', () => {
        const boss = makeBoss('robotSentinel');
        runCast(boss, g.BOSS_KITS.robotSentinel[0]);
        assert.equal(g.BossAbilities.damageTakenMultiplier(boss), rules.bastion.multiplier);
        g.enemies.filter((e) => e.model === 'pylon').forEach((e) => { e.isDead = true; });
        assert.equal(g.BossAbilities.damageTakenMultiplier(boss), 1);
    });

    test('ovos chocam em filhotes', () => {
        const boss = makeBoss('otherworldlyBeast');
        runCast(boss, g.BOSS_KITS.otherworldlyBeast[0]);
        g.BossAbilities.update(rules.brood.hatchMs);
        const alive = g.enemies.filter((e) => e.isSummon && !e.isDead);
        assert.ok(alive.length > 0);
        assert.ok(alive.every((e) => e.model === null && e.health === rules.brood.cubHealth));
    });

    test('um golpe por conjuracao; jogador caido e ignorado', () => {
        const boss = makeBoss('robotSentinel');
        player.y = 1000;
        g.BossAbilities.startCast(boss, g.BOSS_KITS.robotSentinel[1]);
        let hits = 0;
        for (let i = 0; i < 100 && boss.bossAI.active; i++) {
            const health = player.health;
            g.BossAbilities.update(50);
            if (player.health < health) hits++;
            player.invincible = false;
        }
        assert.equal(hits, 1);
        player.isDowned = true;
        const health = player.health;
        runCast(boss, g.BOSS_KITS.robotSentinel[1], () => {});
        assert.ok(player.health >= health);
    });

    test('gancho rouba municao, devolvida quando o chefe cai', () => {
        const boss = makeBoss('spaceThief');
        const ammo = player.ammo;
        g.BossAbilities.onProjectileHitPlayer({ onHitPlayer: 'steal_ammo', owner: boss }, player);
        assert.ok(player.ammo < ammo);
        assert.equal(boss.bossAI.stolenAmmo, ammo - player.ammo);
        g.BossAbilities.onBossDefeated(boss);
        assert.equal(g.ammoDrops.length, 1);
        assert.equal(g.ammoDrops[0].valueType, 'full');
    });

    test('chefe final: imune na troca de fase e invoca o eco uma unica vez', () => {
        const boss = makeBoss('chaosLord');
        boss.health = boss.maxHealth * 0.2;
        g.BossAbilities.update(16);
        assert.equal(boss.bossAI.phase, 2);
        assert.equal(boss.takeDamage(100), false);
        assert.equal(boss.health, boss.maxHealth * 0.2);
        g.BossAbilities.update(rules.chaos.transitionMs);
        g.BossAbilities.update(16);
        assert.equal(g.enemies.filter((e) => e.isSummon && e.isBoss).length, 1);
        assert.equal(g.getBossKit(boss).length, 5);
    });

    test('reinicio e onda 50 limpam os perigos', () => {
        const boss = makeBoss('galacticPirate');
        g.BossAbilities.startCast(boss, g.BOSS_KITS.galacticPirate[0]);
        assert.ok(g.bossHazards.length > 0);
        g.Game.start(true);
        assert.equal(g.bossHazards.length, 0);
        const other = makeBoss('galacticPirate');
        g.BossAbilities.startCast(other, g.BOSS_KITS.galacticPirate[0]);
        g.waveLevel = g.BALANCE.waves.finalWave - 1;
        g.nextWave();
        assert.equal(g.bossHazards.length, 0);
    });
});

test('o chefe final usa o modelo proprio em camadas', () => {
    const { game: g } = loadGame();
    g.waveLevel = 50;
    const boss = new g.Enemy(0, 0, true);
    assert.equal(boss.usesBossModel(), true);
    assert.equal(boss.getVisualExtent(), g.BOSS_VISUAL_EXTENT.chaosLord);
});

test('chefes surgem com 90% de resistencia e perdem 5 pontos a cada 3 s', () => {
    const { game: g } = loadGame();
    g.waveLevel = 5;
    const boss = new g.Enemy(0, 0, true);
    assert.equal(boss.resistance, 90);
    const health = boss.health;
    boss.takeDamage(100);
    assert.equal(boss.health, health - 10);
    boss.update([], 2999);
    assert.equal(boss.resistance, 90);
    boss.paralyzed = true;
    boss.update([], 1);
    assert.equal(boss.resistance, 85);
    boss.update([], 60000);
    assert.equal(boss.resistance, 0);
    assert.equal(new g.Enemy(0, 0, false).resistance, 0);
});
