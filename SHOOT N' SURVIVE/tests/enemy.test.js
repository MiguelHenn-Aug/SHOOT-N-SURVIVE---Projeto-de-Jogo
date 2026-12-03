'use strict';
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame, withRandom } = require('./helpers/loadGame');

describe('tema por onda', () => {
    let g;
    beforeEach(() => { ({ game: g } = loadGame()); });

    test('limites de cada tema; onda < 1 e > 50 usam defaultSpace', () => {
        const expected = [
            [-3, 'defaultSpace'], [0, 'defaultSpace'],
            [1, 'drone'], [5, 'drone'], [6, 'robotSentinel'], [10, 'robotSentinel'],
            [11, 'spaceThief'], [15, 'spaceThief'], [16, 'galacticPirate'], [20, 'galacticPirate'],
            [21, 'invaderAlien'], [25, 'invaderAlien'], [26, 'otherworldlyBeast'], [30, 'otherworldlyBeast'],
            [31, 'intergalacticHunter'], [35, 'intergalacticHunter'], [36, 'universeSentinel'], [40, 'universeSentinel'],
            [41, 'voidWarrior'], [45, 'voidWarrior'], [46, 'voidBeast'], [49, 'voidBeast'],
            [50, 'chaosLord'], [51, 'defaultSpace']
        ];
        for (const [wave, theme] of expected) assert.equal(g.getEnemyThemeForWave(wave), theme, `onda ${wave}`);
    });

    test('o construtor de Enemy usa o mesmo tema que getEnemyThemeForWave', () => {
        for (let w = 1; w <= 50; w++) {
            g.waveLevel = w;
            assert.equal(new g.Enemy(0, 0, false, 'normal').theme, g.getEnemyThemeForWave(w), `onda ${w}`);
        }
    });
});

describe('getEnemyClassBaseStats', () => {
    let g;
    beforeEach(() => { ({ game: g } = loadGame()); });
    const s = (c, w) => ({ ...g.getEnemyClassBaseStats(c, w) });

    test('comum: ondas 1, 10, 11', () => {
        assert.deepEqual(s('comum', 1), { health: 25, damage: 15, speed: 1, attackCooldown: 2500, projectileSpeed: 2.8 });
        assert.deepEqual(s('comum', 10), { health: 25 + 36, damage: 15 + 3, speed: 1, attackCooldown: 2500, projectileSpeed: 2.8 });
        assert.deepEqual(s('comum', 11), { health: 25 + 36 + 6, damage: 15 + 6, speed: 1, attackCooldown: 2500, projectileSpeed: 2.8 });
    });

    test('tanque: ondas 1 e 12', () => {
        assert.deepEqual(s('tanque', 1), { health: 40, damage: 18, speed: 0.7, attackCooldown: 3000, projectileSpeed: 2.4 });
        assert.deepEqual(s('tanque', 12), { health: 40 + 90 + 28, damage: 18 + 2 * 4, speed: 0.7, attackCooldown: 3000, projectileSpeed: 2.4 });
    });

    test('fragil: ondas 1 e 30', () => {
        assert.deepEqual(s('fragil', 1), { health: 20, damage: 17, speed: 1.2, attackCooldown: 1500, projectileSpeed: 5.4 });
        assert.deepEqual(s('fragil', 30), { health: 20 + 36 + 100, damage: 17 + 5 * 5, speed: 1.2, attackCooldown: 1500, projectileSpeed: 5.4 });
    });

    test('classe desconhecida cai em comum; onda 0 nao gera bonus negativo', () => {
        assert.deepEqual(s('xyz', 5), s('comum', 5));
        assert.deepEqual(s('comum', 0), s('comum', 1));
    });

    test('saltos de dano a cada 5 ondas (floor((onda-1)/5))', () => {
        assert.equal(s('comum', 5).damage, 15);
        assert.equal(s('comum', 6).damage, 18);
        assert.equal(s('tanque', 6).damage, 22);
        assert.equal(s('fragil', 6).damage, 22);
    });
});

describe('scaleEnemyHealth / scaleEnemyDamage', () => {
    let g;
    beforeEach(() => { ({ game: g } = loadGame()); });

    test('scaleEnemyHealth: piso de 25, floor e contribuicao adicional', () => {
        assert.equal(g.scaleEnemyHealth(100, 0), 100);
        assert.equal(g.scaleEnemyHealth(100), 100);
        assert.equal(g.scaleEnemyHealth(10, 0), 25);
        assert.equal(g.scaleEnemyHealth(30.9, 0), 30);
        assert.equal(g.scaleEnemyHealth(30, 5.5), 35);
        assert.equal(g.scaleEnemyHealth(0, 0), 25);
    });

    test('scaleEnemyDamage = floor', () => {
        assert.equal(g.scaleEnemyDamage(15), 15);
        assert.equal(g.scaleEnemyDamage(15.9), 15);
    });
});

describe('estimateCommonEnemyStats', () => {
    let g;
    beforeEach(() => { ({ game: g } = loadGame()); g.setPlayers([]); });

    test('igual a um Enemy comum real (Math.random fixo) em todas as ondas 1-49', () => {
        const loaded = loadGame();
        const gg = loaded.game;
        gg.setPlayers([]);
        for (let w = 1; w <= 49; w++) {
            gg.waveLevel = w;
            const e = withRandom(loaded, 0.9, () => new gg.Enemy(0, 0, false, 'normal'));
            const est = gg.estimateCommonEnemyStats(w, 1);
            assert.equal(e.enemyClass, 'comum');
            assert.equal(e.health, est.health, `vida onda ${w}`);
            assert.equal(e.damage, est.damage, `dano onda ${w}`);
        }
    });

    test('nao depende do nivel do jogador', () => {
        assert.deepEqual({ ...g.estimateCommonEnemyStats(5, 1) }, { ...g.estimateCommonEnemyStats(5, 30) });
        assert.deepEqual({ ...g.estimateCommonEnemyStats(5, 1) }, { ...g.estimateCommonEnemyStats(5, undefined) });
    });

    test('valores conhecidos', () => {
        assert.deepEqual({ ...g.estimateCommonEnemyStats(1, 1) }, { health: 25, damage: 15 });
        assert.deepEqual({ ...g.estimateCommonEnemyStats(11, 1) }, { health: 67, damage: 21 });
    });
});

describe('classes, variantes e atributos de Enemy', () => {
    let loaded, g;
    beforeEach(() => { loaded = loadGame(); g = loaded.game; g.setPlayers([]); g.waveLevel = 3; });
    const make = (sub, r) => withRandom(loaded, r, () => new g.Enemy(0, 0, false, sub));

    test('subtipo -> classe: normal=comum, tank=tanque, fragil=fragil', () => {
        assert.equal(make('normal', 0.9).enemyClass, 'comum');
        assert.equal(make('tank', 0.9).enemyClass, 'tanque');
        assert.equal(make('fragil', 0.9).enemyClass, 'fragil');
        assert.equal(make('qualquer', 0.9).enemyClass, 'comum');
    });

    test('variantes por sorteio', () => {
        assert.equal(make('normal', 0.1).variant, 'escudeiro');
        assert.equal(make('normal', 0.9).variant, 'normal');
        assert.equal(make('tank', 0.1).variant, 'resistente');
        assert.equal(make('tank', 0.9).variant, 'normal');
        assert.equal(make('fragil', 0.1).variant, 'atirador');
        assert.equal(make('fragil', 0.6).variant, 'dispersor');
        assert.equal(make('fragil', 0.9).variant, 'hiperativo');
        assert.equal(make('normal', 0.1).shieldActive, true);
        assert.equal(make('normal', 0.9).shieldActive, false);
    });

    test('vida e dano seguem getEnemyClassBaseStats (onda 3)', () => {
        for (const [sub, cls] of [['normal', 'comum'], ['tank', 'tanque'], ['fragil', 'fragil']]) {
            const e = make(sub, 0.9);
            const b = g.getEnemyClassBaseStats(cls, 3);
            assert.equal(e.health, g.scaleEnemyHealth(b.health, 0), cls);
            assert.equal(e.maxHealth, e.health);
            assert.equal(e.damage, g.scaleEnemyDamage(b.damage), cls);
        }
    });

    test('velocidade = (base * mult. de tema + onda*0.015) * 1.25', () => {
        const e = make('normal', 0.9); // drone x0.95
        assert.ok(Math.abs(e.speed - ((1 * 0.95) + 3 * 0.015) * 1.25) < 1e-12);
        const t = make('tank', 0.9);
        assert.ok(Math.abs(t.speed - ((0.7 * 0.95) + 3 * 0.015) * 1.25) < 1e-12);
    });

    test('raio: comum 22.5, tanque 45 (x1.25 se resistente), fragil 16.875', () => {
        assert.equal(make('normal', 0.9).radius, 22.5);
        assert.equal(make('tank', 0.9).radius, 45);
        assert.equal(make('tank', 0.1).radius, 45 * 1.25);
        assert.equal(make('fragil', 0.9).radius, 15 * 1.5 * 0.75);
    });

    test('atributos comuns: exp 1, tipo normal, vivo, id unico', () => {
        const a = make('normal', 0.9);
        const b = new g.Enemy(0, 0, false, 'normal');
        assert.equal(a.expValue, 1);
        assert.equal(a.type, 'normal');
        assert.equal(a.isBoss, false);
        assert.equal(a.isDead, false);
        assert.equal(typeof b.id, 'number');
        assert.ok(b.id > 0);
    });

    test('vida do inimigo nao depende do nivel do jogador (Claude.md diz +2/nivel: divergencia)', () => {
        const base = make('normal', 0.9).health;
        const p = new g.Player(0, 0, 'rgba(0, 255, 255, 0.8)', {}, 'T');
        p.level = 11;
        g.setPlayers([p]);
        assert.equal(make('normal', 0.9).health, base);
    });
});

describe('Enemy.takeDamage', () => {
    let loaded, g;
    beforeEach(() => { loaded = loadGame(); g = loaded.game; g.setPlayers([]); g.waveLevel = 3; });
    const make = (sub, r) => withRandom(loaded, r, () => new g.Enemy(0, 0, false, sub));

    test('retorna true so quando a vida zera; vida nunca negativa', () => {
        const e = make('normal', 0.9);
        const hp = e.health;
        assert.equal(e.takeDamage(5), false);
        assert.equal(e.health, hp - 5);
        assert.equal(e.takeDamage(1e9), true);
        assert.equal(e.health, 0);
    });

    test('escudeiro: o escudo absorve o primeiro golpe', () => {
        const e = make('normal', 0.1);
        const hp = e.health;
        assert.equal(e.takeDamage(10), false);
        assert.equal(e.health, hp);
        assert.equal(e.shieldActive, false);
        e.takeDamage(10);
        assert.equal(e.health, hp - 10);
    });

    test('resistente: dano pela metade (min 1)', () => {
        const e = make('tank', 0.1);
        const hp = e.health;
        e.takeDamage(11);
        assert.equal(e.health, hp - 5);
        e.takeDamage(1);
        assert.equal(e.health, hp - 6);
    });

    test('orbe gravitacional capturado ignora dano de outras fontes', () => {
        const e = make('normal', 0.9);
        e.isOrbCaptured = true;
        const hp = e.health;
        assert.equal(e.takeDamage(10), false);
        assert.equal(e.health, hp);
        e.takeDamage(10, 'gravitational_orb');
        assert.equal(e.health, hp - 10);
    });
});

describe('chefes', () => {
    let g;
    beforeEach(() => { ({ game: g } = loadGame()); g.setPlayers([]); });

    test('vida: 700 + 700*bossCount, sem escalamento por onda', () => {
        for (const [w, bc] of [[5, 1], [10, 2], [45, 9], [20, 4]]) {
            g.waveLevel = w; g.bossCount = bc;
            assert.equal(new g.Enemy(0, 0, true).health, 700 + 700 * bc, `onda ${w}`);
        }
    });

    test('atributos: dano 35 + 4 por 5 ondas, EXP 50, tipo/subtipo boss, titulo, raio, velocidade', () => {
        g.waveLevel = 5; g.bossCount = 1;
        const b = new g.Enemy(0, 0, true, 'tank');
        assert.equal(b.damage, 35);       // Claude.md diz 30
        g.waveLevel = 11;
        assert.equal(new g.Enemy(0, 0, true).damage, 35 + 2 * 4);
        g.waveLevel = 5;
        assert.equal(b.expValue, 50);
        assert.equal(b.type, 'boss');
        assert.equal(b.subtype, 'boss');
        assert.equal(b.enemyClass, 'boss');
        assert.equal(b.bossTitle, 'NÚCLEO DRONE MESTRE');
        assert.ok(Math.abs(b.speed - (0.7 * 1.35 + 5 * 0.015) * 1.25) < 1e-12);
        assert.ok(Math.abs(b.radius - 25 * 3.5 * 0.8 * 1.2) < 1e-9);
    });

    test('titulo por tema', () => {
        g.bossCount = 1;
        const titles = { 5: 'NÚCLEO DRONE MESTRE', 10: 'LÍDER DA GUARDA ROBÓTICA', 15: 'CHEFE DA GANGUE ESPACIAL', 20: 'CAPITÃO GALAXY', 50: 'O SENHOR DO CAOS' };
        for (const [w, t] of Object.entries(titles)) {
            g.waveLevel = Number(w);
            assert.equal(new g.Enemy(0, 0, true).bossTitle, t, `onda ${w}`);
        }
    });

    test('onda 50: tema chaosLord e titulo O SENHOR DO CAOS', () => {
        g.waveLevel = 50;
        const b = new g.Enemy(0, 0, true);
        assert.equal(b.theme, 'chaosLord');
        assert.equal(b.isBoss, true);
    });

    test('onda 50: vida 15000 e dano 50 (Claude.md)', { todo: 'BUG: Claude.md diz vida base 15000/dano base 50 para o Senhor do Caos, mas o construtor usa 700+700*bossCount e dano 35+bonus para todo chefe (enemy.js ~L141-146)' }, () => {
        g.waveLevel = 50; g.bossCount = 9;
        const b = new g.Enemy(0, 0, true);
        assert.equal(b.health, 15000);
        assert.equal(b.damage, 50);
    });
});

describe('Enemy.update', () => {
    let g;
    beforeEach(() => { ({ game: g } = loadGame()); g.setPlayers([]); g.waveLevel = 1; });

    test('persegue o jogador vivo mais proximo', () => {
        const e = new g.Enemy(10, 10, false, 'normal');
        const far = { x: 10, y: 500, health: 10 };
        const near = { x: 110, y: 10, health: 10 };
        const dead = { x: 11, y: 10, health: 0 };
        e.update([far, near, dead], 16);
        assert.ok(Math.abs(e.x - (10 + e.speed)) < 1e-9);
        assert.ok(Math.abs(e.y - 10) < 1e-9);
    });

    test('sem alvos validos nao se move', () => {
        const e = new g.Enemy(10, 10, false, 'normal');
        e.update([], 16);
        e.update(null, 16);
        assert.equal(e.x, 10);
    });

    test('paralisado nao se move e recupera apos 1500 ms', () => {
        const e = new g.Enemy(10, 10, false, 'normal');
        e.paralyzed = true;
        e.update([{ x: 100, y: 10, health: 10 }], 1000);
        assert.equal(e.x, 10);
        assert.equal(e.paralyzed, true);
        e.update([{ x: 100, y: 10, health: 10 }], 500);
        assert.equal(e.paralyzed, false);
    });

    test('fora da viewport o inimigo anda 2.6x mais rapido', () => {
        const inside = new g.Enemy(10, 10, false, 'normal');
        const outside = new g.Enemy(-100, 10, false, 'normal');
        const t = [{ x: 700, y: 10, health: 10 }];
        inside.update(t, 16);
        outside.update(t, 16);
        assert.ok(Math.abs((inside.x - 10) - inside.speed) < 1e-9);
        assert.ok(Math.abs((outside.x + 100) - outside.speed * 2.6) < 1e-9);
    });

    test('a partir da onda 15 comuns ficam 20% mais rapidos, chefes nao', () => {
        g.waveLevel = 15;
        const e = new g.Enemy(10, 10, false, 'normal');
        const b = new g.Enemy(10, 10, true);
        const t = [{ x: 700, y: 10, health: 10 }];
        e.update(t, 16); b.update(t, 16);
        assert.ok(Math.abs((e.x - 10) - e.speed * 1.2) < 1e-9);
        assert.ok(Math.abs((b.x - 10) - b.speed) < 1e-9);
    });

    test('lentidao (slowed) reduz a velocidade pelo fator', () => {
        const e = new g.Enemy(10, 10, false, 'normal');
        e.slowed = true; e.slowFactor = 0.5; e.slowDuration = 1000;
        e.update([{ x: 700, y: 10, health: 10 }], 16);
        assert.ok(Math.abs((e.x - 10) - e.speed * 0.5) < 1e-9);
    });
});
