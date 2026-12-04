const { describe, test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

const EFFECTS = ['push', 'gadget_impulse', 'gadget_repair', 'asteroid_belt', 'plasma_explosion', 'meteor_explosion',
    'bossDeathDamage', 'tornado_grenade', 'plasma', 'venom_trail', 'gravitational_orb', 'laser_slash', 'enemyAttack'];
const PROJECTILES = ['basic', 'laser_slash_projectile', 'tactical_boomerang', 'explosive', 'lethal_shot', 'zap',
    'tornado_grenade_launcher', 'meteor', 'enemy_projectile'];

describe('desenho da cena', () => {
    let g;
    beforeEach(() => { ({ game: g } = loadGame()); g.Game.start(false); });
    afterEach(() => g.Game.returnToMenu());

    test('todos os temas, classes e chefes desenham sem erro', () => {
        for (const wave of [0, 3, 8, 13, 18, 23, 28, 33, 38, 43, 47, 50]) {
            g.waveLevel = wave;
            const list = ['normal', 'tank', 'fragil'].map((s) => new g.Enemy(100, 100, false, s));
            list.push(new g.Enemy(200, 200, true));
            list[0].paralyzed = true;
            list[1].damagePopup = { value: 5, timer: 10, duration: 700 };
            g.setEnemies(list);
            assert.doesNotThrow(() => g.draw(), `onda ${wave}`);
        }
    });

    test('efeitos, projeteis, particulas, textos e fundos desenham sem erro', () => {
        const [p1, p2] = g.players;
        p1.isDowned = true;
        p1.reviveProgress = 1500;
        p2.invincible = true;
        p2.weaponAnimationTimer = 50;
        p2.legendaryAbilitiesLevels.clone_shots = 1;
        for (const type of EFFECTS) {
            g.specialEffects.push({ type, x: 10, y: 10, radius: 80, timer: 100, duration: 1000, player: p2, level: 2,
                distanceTraveled: 5, maxDistance: 100, barrierLength: 120, barrierHalfThickness: 10, direction: 1,
                orbitRadius: 100, sweepStart: 0, sweepDirection: -1, arcWidth: 2, range: 200 });
        }
        g.setProjectiles(PROJECTILES.map((type) => ({ type, x: 20, y: 20, radius: 8, angle: 1, color: 'rgba(255,0,0,1)',
            maxTrailPoints: 3, trailPoints: [{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 20, y: 20 }], zapRotation: 0, zapCurrentScale: 1 })));
        g.particles.push({ x: 1, y: 1, radius: 2, color: 'rgba(1,2,3,0.5)', alpha: 0.8 });
        g.floatingDamagePopups.push({ x: 1, y: 1, value: 9, timer: 1, duration: 700 });
        g.ammoDrops.push({ x: 5, y: 5, radius: 35, borderColor: '#fff', valueLabel: '+10', spawnTime: Date.now(), duration: 15000 });
        for (const variant of ['planet', 'galaxy', 'blackhole']) {
            g.backgroundVariant = variant;
            assert.doesNotThrow(() => g.draw(), variant);
        }
        g.waveLevel = 50;
        assert.doesNotThrow(() => g.draw());
    });
});

describe('tempo parado do dilatador', () => {
    let g;
    beforeEach(() => { ({ game: g } = loadGame()); g.Game.start(true); });
    afterEach(() => g.Game.returnToMenu());

    const activate = () => {
        const [player] = g.players;
        player.activeGadget = 'temporal_dilator';
        player.gadgetLastUsed = {};
        g.activateCosmicGadget(player);
        return g.specialEffects.find((effect) => effect.type === 'temporal_dilator');
    };

    test('desenha a expansao, a parada e o retorno sem erro', () => {
        const effect = activate();
        g.specialEffects.push({ ...effect, timer: 100 });
        for (const reduced of [false, true]) {
            g.reduceEffects = reduced;
            for (const state of [{ timer: 100 }, { timer: 450 }, { timer: 2100 }, { timer: 5200, fading: true, fadeTimer: 300, fadeDuration: 800 }]) {
                Object.assign(effect, { fading: false }, state);
                assert.doesNotThrow(() => g.draw(), `${reduced} ${state.timer}`);
            }
        }
        g.reduceEffects = false;
    });

    test('o circulo cresce do jogador ate passar da tela e volta no fim', () => {
        const [player] = g.players;
        const effect = activate();
        const offsetX = 500 - player.x;
        const offsetY = 300 - player.y;
        const reach = g.timeStopReach(player, offsetX, offsetY);
        assert.ok(reach > Math.hypot(500, 300));
        const grey = (state) => g.timeStopShape(Object.assign(effect, { fading: false }, state), reach).grey;
        assert.equal(grey({ timer: 0 }), 0);
        assert.ok(grey({ timer: 100 }) > 0 && grey({ timer: 100 }) < reach);
        assert.equal(grey({ timer: 2000 }), reach);
        assert.ok(grey({ timer: 5000, fading: true, fadeTimer: 400, fadeDuration: 800 }) < reach);
        assert.equal(grey({ timer: 5000, fading: true, fadeTimer: 800, fadeDuration: 800 }), 0);
    });

    test('o relogio faz um tique por segundo', () => {
        const effect = activate();
        g.setEnemies([]);
        for (let i = 0; i < 190; i++) g.update(16);
        assert.equal(effect.lastTick, 3);
        assert.ok(g.SFX_RECIPES.gd_temporal_tick);
    });
});

describe('pixel art', () => {
    const { game: g } = loadGame();
    const P = g.PixelArt;

    test('cores em hex, rgb e rgba', () => {
        assert.deepEqual(Array.from(P.parseColor('#ff8000')), [255, 128, 0, 1]);
        assert.deepEqual(Array.from(P.parseColor('rgba(1, 2, 3, 0.5)')), [1, 2, 3, 0.5]);
        assert.equal(P.rgba('#000000', 0.5), 'rgba(0,0,0,0.5)');
    });

    test('disco em celulas e simetrico', () => {
        const spans = Array.from(P.diskSpans(6));
        assert.equal(spans.length, 13);
        assert.deepEqual(spans, [...spans].reverse());
    });

    test('grades dos sprites sao retangulares', () => {
        for (const [name, rows] of Object.entries(P.GRIDS)) {
            for (const row of rows) assert.equal(row.length, rows[0].length, name);
        }
    });

    test('limpeza remove anti-aliasing e cria contorno', () => {
        const data = new Uint8ClampedArray(3 * 3 * 4);
        data.set([200, 10, 10, 255], 16);
        data.set([200, 10, 10, 40], 0);
        P.cleanPixels(data, 3, 3, ['#C80A0A'], '#010203');
        assert.equal(data[3], 0);
        assert.deepEqual(Array.from(data.slice(4, 8)), [1, 2, 3, 255]);
        assert.equal(data[19], 255);
    });
});

test('todo tema de inimigo tem alcance visual definido', () => {
    const { game: g } = loadGame();
    for (let wave = 0; wave <= 51; wave++) {
        const theme = g.getEnemyThemeForWave(wave);
        assert.ok(g.ENEMY_VISUAL_EXTENT[theme] > 0, theme);
    }
});
