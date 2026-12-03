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
