const { describe, test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { loadGame } = require('./helpers/loadGame');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8');

function fakeAudio() {
    const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
    const node = () => ({ connect() {}, start() {}, stop() {}, setPeriodicWave() {}, gain: param(), frequency: param(), detune: param(), pan: param() });
    const created = [];
    class Ctx {
        constructor() { this.currentTime = 0; this.sampleRate = 100; this.state = 'running'; this.destination = {}; created.push(this); }
        createGain() { return node(); }
        createOscillator() { return node(); }
        createBufferSource() { return node(); }
        createBiquadFilter() { return node(); }
        createStereoPanner() { return node(); }
        createPeriodicWave() { return {}; }
        createBuffer(c, length) { const data = new Float32Array(length); return { getChannelData: () => data }; }
        resume() { this.state = 'running'; }
        suspend() { this.state = 'suspended'; }
    }
    return { Ctx, created };
}

describe('receitas de efeitos sonoros', () => {
    let g;
    beforeEach(() => { ({ game: g } = loadGame()); });

    test('sem Web Audio nada quebra', () => {
        assert.equal(g.Sfx.unlock(), false);
        assert.equal(g.Sfx.play('shot_p1'), false);
        assert.equal(g.Sfx.playAt('enemy_hit', 0, 0), false);
        assert.doesNotThrow(() => { g.Sfx.stopAll(); g.Sfx.setPaused(true); g.Sfx.setEnabled(false); });
    });

    test('todo id usado no codigo existe', () => {
        const files = ['gameFunctions.js', 'player.js', 'enemy.js', 'bosses.js', 'fx.js'];
        const ids = new Set();
        for (const file of files) {
            for (const call of read(file).matchAll(/Sfx\.play(?:At)?\(([^;]*)/g)) {
                for (const m of call[1].matchAll(/'([a-z]+_[a-z0-9_]+|victory)'/g)) ids.add(m[1]);
            }
        }
        assert.ok(ids.size > 40, String(ids.size));
        for (const id of ids) assert.ok(g.SFX_RECIPES[id], id);
    });

    test('todo arquetipo e habilidade de chefe tem som', () => {
        for (const archetype of Object.keys(g.BOSS_ARCHETYPES)) {
            const stages = g.BOSS_STAGE_SFX[archetype];
            assert.ok(stages && stages.start, archetype);
            Object.values(stages).forEach((id) => assert.ok(g.SFX_RECIPES[id], id));
        }
        const kits = Object.values(g.BOSS_KITS).flatMap((kit) => (Array.isArray(kit) ? kit : kit.phases.flat()));
        const signatures = new Map();
        for (const entry of kits) {
            const voice = g.BOSS_SFX_VOICE[entry.id];
            assert.ok(voice, entry.id);
            if (voice.layer) assert.ok(g.SFX_RECIPES[voice.layer], voice.layer);
            signatures.set(entry.id, `${entry.archetype}|${voice.pitch}|${voice.layer}`);
        }
        assert.equal(new Set(signatures.values()).size, signatures.size);
    });

    test('formas de onda, volumes e duracoes validos', () => {
        for (const [id, recipe] of Object.entries(g.SFX_RECIPES)) {
            for (const layer of recipe.layers) {
                assert.ok(['sq', 'p25', 'p12', 'tri', 'saw', 'sin', 'noise', 'metal'].includes(layer.w), id);
                assert.ok(layer.t > 0 && layer.v > 0 && layer.v <= 0.35, id);
            }
            assert.ok(g.getSfxDuration(recipe) <= g.SFX_LIMITS.maxRecipeSec, id);
        }
    });
});

describe('motor de audio', () => {
    let g, loaded, audio;
    beforeEach(() => {
        loaded = loadGame();
        g = loaded.game;
        audio = fakeAudio();
        loaded.sandbox.window.AudioContext = audio.Ctx;
        g.Sfx.unlock();
    });

    test('intervalo minimo, vozes por id, teto geral e prioridade', () => {
        assert.equal(g.Sfx.play('shot_p1'), true);
        assert.equal(g.Sfx.play('shot_p1'), false);
        assert.equal(g.Sfx.stats.throttled, 1);
        g.Sfx.reset();
        let played = 0;
        for (const id of Object.keys(g.SFX_RECIPES).filter((k) => g.SFX_RECIPES[k].prio < 3)) {
            if (g.Sfx.play(id)) played++;
        }
        assert.ok(played >= g.SFX_LIMITS.maxVoices);
        assert.equal(g.Sfx.play('player_hurt'), true);
        assert.ok(g.Sfx.stats.stolen >= 1);
    });

    test('pausa cala a partida mas nao a interface; volume zero e desligado nao tocam', () => {
        g.Sfx.setPaused(true);
        assert.equal(g.Sfx.play('shot_p1'), false);
        assert.equal(g.Sfx.play('ui_preview'), true);
        g.Sfx.setPaused(false);
        g.Sfx.setVolume(0);
        assert.equal(g.Sfx.play('level_up'), false);
        g.Sfx.setVolume(5);
        assert.equal(g.Sfx.getVolume(), 1);
        g.Sfx.setEnabled(false);
        assert.equal(g.Sfx.play('level_up'), false);
        assert.equal(audio.created.length, 1);
    });

    test('sons fora da tela sao ignorados quando "cull"', () => {
        Object.assign(loaded.sandbox.window, { viewLeft: 0, viewRight: 800, viewTop: 0, viewBottom: 600 });
        assert.equal(g.Sfx.playAt('enemy_hit', 5000, 300), false);
        assert.equal(g.Sfx.playAt('boss_hit', 5000, 300), true);
    });

    test('volume e liga/desliga dos efeitos sao salvos e restaurados', () => {
        g.persistSettingsEnabled = true;
        g.Sfx.setVolume(0.3);
        g.Sfx.setEnabled(false);
        g.saveSettings();
        g.Sfx.setVolume(0.9);
        g.Sfx.setEnabled(true);
        g.loadSettings();
        assert.equal(g.Sfx.getVolume(), 0.3);
        assert.equal(g.Sfx.isEnabled(), false);
    });
});

describe('gatilhos de som na partida', () => {
    let g, loaded, player, heard;
    beforeEach(() => {
        loaded = loadGame();
        g = loaded.game;
        heard = [];
        g.Sfx.play = (id) => { heard.push(id); return true; };
        g.Sfx.playAt = (id) => { heard.push(id); return true; };
        g.Game.start(true);
        [player] = g.players;
        player.x = 1000; player.y = 1000;
        Object.assign(loaded.sandbox.window, { viewLeft: 0, viewRight: 2000, viewTop: 0, viewBottom: 2000 });
    });
    afterEach(() => g.Game.returnToMenu());

    test('tiro, falta de municao e dano recebido', () => {
        g.fireBasicProjectiles(player, 0);
        assert.ok(heard.includes('shot_p1'));
        player.ammo = 0;
        g.fireBasicProjectiles(player, 0);
        assert.ok(heard.includes('dry_fire'));
        player.takeDamage(5);
        assert.ok(heard.includes('player_hurt'));
    });

    test('quebra de escudo toca uma vez', () => {
        const enemy = new g.Enemy(100, 100, false, 'normal', { variant: 'escudeiro' });
        for (let i = 0; i < 20 && enemy.health > 0; i++) enemy.takeDamage(5);
        assert.equal(heard.filter((id) => id === 'shield_break').length, 1);
        assert.ok(heard.includes('enemy_hit'));
    });

    test('cada habilidade especial tem som ao ser usada', () => {
        const expected = {
            push: 'ab_push', plasma_explosion: 'ab_plasma_fire', lethal_shot: 'ab_lethal', zap: 'ab_zap',
            tactical_boomerang: 'ab_boomerang_throw', tornado_grenade: 'ab_grenade_throw',
            gravitational_orb: 'ab_orb', laser_slash: 'ab_slash'
        };
        for (const [type, id] of Object.entries(expected)) {
            g.Game.start(true);
            [player] = g.players;
            player.x = 1000; player.y = 1000;
            player.specialAbilities[type].level = 1;
            g.activateSpecialAbilityInstantly(player, type);
            g.setEnemies([new g.Enemy(1150, 1000, false, 'tank')]);
            heard.length = 0;
            for (let i = 0; i < 20; i++) player.update(50);
            assert.ok(heard.includes(id), `${type}: ${heard}`);
        }
    });

    test('bugigangas tocam ao ativar e avisam quando em recarga', () => {
        const expected = { impulse: 'gd_impulse', repair: 'gd_repair', asteroid_belt: 'gd_asteroid', temporal_dilator: 'gd_temporal' };
        for (const [gadget, id] of Object.entries(expected)) {
            player.activeGadget = gadget;
            player.gadgetLastUsed = {};
            heard.length = 0;
            g.activateCosmicGadget(player);
            g.activateCosmicGadget(player);
            assert.ok(heard.includes(id), `${gadget}: ${heard}`);
            assert.ok(heard.includes('gd_denied'), gadget);
        }
    });

    test('habilidades dos chefes tocam aviso e execucao', () => {
        for (const [theme, kit] of Object.entries(g.BOSS_KITS)) {
            for (const entry of (Array.isArray(kit) ? kit : kit.phases.flat())) {
                g.BossAbilities.reset();
                g.setProjectiles([]);
                player.x = 1000; player.y = 1000;
                const boss = new g.Enemy(700, 1000, true, 'normal', { theme });
                g.setEnemies([boss]);
                g.BossAbilities.ensureState(boss);
                heard.length = 0;
                g.BossAbilities.startCast(boss, entry);
                for (let i = 0; i < 400 && boss.bossAI.active; i++) {
                    g.BossAbilities.update(50);
                    player.invincible = false;
                    player.health = player.maxHealth;
                }
                assert.ok(heard.includes(g.BOSS_STAGE_SFX[entry.archetype].start), `${theme} ${entry.id}`);
                if (Object.keys(g.BOSS_STAGE_SFX[entry.archetype]).length > 1) assert.ok(new Set(heard).size > 1, `${theme} ${entry.id}: ${heard}`);
            }
        }
    });
});

describe('menus e volumes', () => {
    let g, loaded, heard;
    beforeEach(() => {
        loaded = loadGame();
        g = loaded.game;
        heard = [];
    });

    const listen = () => { g.Sfx.play = (id) => { heard.push(id); return true; }; };

    function fakeElement(id, classes, category) {
        const set = new Set(classes);
        const el = {
            id, tagName: 'DIV', scrollIntoView() {}, blur() {},
            classList: { contains: (c) => set.has(c), add: (c) => set.add(c), remove: (c) => set.delete(c) },
            getAttribute: (name) => (name === 'data-category' ? category : null)
        };
        el.closest = () => el;
        return el;
    }

    test('nenhuma receita fica abaixo do audivel', () => {
        for (const [id, recipe] of Object.entries(g.SFX_RECIPES)) {
            if (id.startsWith('bs_layer_')) continue;
            const loudest = Math.max(...recipe.layers.map((l) => l.v * (l.w === 'tri' || l.w === 'sin' ? 0.75 : 1)));
            assert.ok(loudest >= 0.095, `${id}: ${loudest}`);
        }
        assert.ok(g.SFX_LIMITS.headroom >= 0.7);
    });

    test('sons de interface tocam e continuam durante a pausa', () => {
        const audio = fakeAudio();
        let stops = 0;
        const original = audio.Ctx.prototype.createOscillator;
        audio.Ctx.prototype.createOscillator = function () { const node = original.call(this); node.stop = () => { stops++; }; return node; };
        loaded.sandbox.window.AudioContext = audio.Ctx;
        g.Sfx.unlock();
        assert.equal(g.Sfx.play('ui_confirm'), true);
        const scheduled = stops;
        g.Sfx.setPaused(true);
        assert.equal(stops, scheduled);
        for (const id of Object.keys(g.SFX_RECIPES).filter((k) => k.startsWith('ui_'))) assert.equal(g.SFX_RECIPES[id].ui, true, id);
        g.Sfx.setPaused(false);
        g.Sfx.reset();
        g.Sfx.play('shot_p1');
        const before = stops;
        g.Sfx.setPaused(true);
        assert.ok(stops > before);
    });

    test('cada tipo de botao tem o seu som', () => {
        const cases = [
            ['play-game-option', ['menu-option'], null, 'ui_confirm'],
            ['single-player', ['menu-option'], null, 'ui_start'],
            ['back-from-accessibility', ['menu-option', 'back-button'], null, 'ui_back'],
            ['resume-game-option', ['menu-option'], null, 'ui_resume'],
            ['pause-button', ['menu-option'], null, 'ui_pause'],
            ['proceed-end-session', ['menu-option'], null, 'ui_end_session'],
            ['toggle-high-contrast', ['menu-option', 'accessibility-item'], null, 'ui_toggle'],
            ['', ['ability-select-btn'], null, 'ui_select'],
            ['', ['upgrade-option-item'], 'basic', 'ui_pick'],
            ['', ['upgrade-option-item'], 'legendary', null],
            ['', ['menu-option', 'persist-option'], null, null],
            ['toggle-sfx', ['menu-button'], null, null]
        ];
        for (const [id, classes, category, expected] of cases) {
            assert.equal(g.menuClickSfxId(fakeElement(id, classes, category)), expected, `${id} ${classes}`);
        }
        assert.equal(g.menuClickSfxId({ closest: () => null }), null);
        Object.values(g.MENU_CLICK_SFX).filter(Boolean).forEach((id) => assert.ok(g.SFX_RECIPES[id], id));
    });

    test('mudar a selecao toca uma vez; abrir o menu e silencioso', () => {
        listen();
        const options = [fakeElement('a', ['menu-option']), fakeElement('b', ['menu-option'])];
        g.selectedMenuOptionIndex = 0;
        g.updateSelectedMenuOption(options, true);
        assert.deepEqual(heard, []);
        g.selectedMenuOptionIndex = 1;
        g.updateSelectedMenuOption(options);
        g.updateSelectedMenuOption(options);
        assert.deepEqual(heard, ['ui_move']);
    });
});

describe('tiros inimigos e etapas das habilidades', () => {
    let g, loaded, player, heard;
    beforeEach(() => {
        loaded = loadGame();
        g = loaded.game;
        heard = [];
        g.Sfx.play = (id) => { heard.push(id); return true; };
        g.Sfx.playAt = (id) => { heard.push(id); return true; };
        g.Game.start(true);
        [player] = g.players;
        player.x = 1000; player.y = 1000;
        Object.assign(loaded.sandbox.window, { viewLeft: 0, viewRight: 2000, viewTop: 0, viewBottom: 2000 });
    });
    afterEach(() => g.Game.returnToMenu());

    test('cada tipo de inimigo tem o seu som de tiro', () => {
        const cases = [
            ['normal', 'normal', 'enemy_shot'], ['tank', 'resistente', 'enemy_shot_heavy'],
            ['fragile', 'dispersor', 'enemy_shot_spread'], ['fragile', 'hiperativo', 'enemy_shot_burst'],
            ['fragile', 'atirador', 'enemy_shot']
        ];
        for (const [type, variant, id] of cases) {
            const enemy = new g.Enemy(700, 1000, false, type, { variant });
            heard.length = 0;
            enemy.fireAtTarget(player);
            assert.deepEqual(heard, [id], variant);
        }
    });

    test('bugigangas avisam quando o efeito acaba', () => {
        const past = Date.now() - 1;
        Object.assign(player.gadgetState, {
            impulseDashing: true, impulseEndTime: past, repairPulseActive: true, repairPulseEndTime: past,
            asteroidActive: true, asteroidEndTime: past
        });
        player.updateGadgetState(16);
        player.updateGadgetState(16);
        for (const id of ['gd_impulse_end', 'gd_repair_end', 'gd_asteroid_end']) assert.equal(heard.filter((h) => h === id).length, 1, id);
    });

    test('clonagem e potencializador tem som', () => {
        player.legendaryAbilitiesLevels.clone_shots = 1;
        g.fireBasicProjectiles(player, 0);
        assert.ok(heard.includes('lg_clone_shot'));
        player.legendaryAbilitiesLevels.potentializer = 1;
        player.specialAbilities.zap.level = 0;
        g.applySpecialUpgrade('zap', player);
        assert.ok(heard.includes('lg_potentializer'));
    });

    test('meteoro so toca no impacto', () => {
        const meteor = { type: 'meteor', x: 1000, y: 700, angle: 0, speed: 1, radius: 8, damage: 1, color: '#fff', player, enemiesHit: new Set(), homingRange: 400, trailPoints: [], spawnTime: Date.now() };
        g.setEnemies([new g.Enemy(1300, 700, false, 'tank')]);
        g.setProjectiles([meteor]);
        for (let i = 0; i < 5; i++) g.update(16);
        assert.equal(heard.includes('meteor_hit'), false);
        meteor.x = g.enemies[0].x; meteor.y = g.enemies[0].y;
        g.update(16);
        assert.ok(heard.includes('meteor_hit'), String(heard));
    });
});
