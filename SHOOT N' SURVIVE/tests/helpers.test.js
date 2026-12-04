'use strict';
const { test, describe, before, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

const CYAN = 'rgba(0, 255, 255, 0.8)';

describe('escapeHTML / sanitizePlayerName', () => {
    let g;
    before(() => { ({ game: g } = loadGame()); });

    test('escapeHTML escapa os cinco caracteres perigosos', () => {
        assert.equal(g.escapeHTML('<img src="x" onerror=\'a&b\'>'),
            '&lt;img src=&quot;x&quot; onerror=&#39;a&amp;b&#39;&gt;');
    });
    test('escapeHTML converte nao-strings', () => {
        assert.equal(g.escapeHTML(42), '42');
        assert.equal(g.escapeHTML(null), 'null');
    });
    test('sanitizePlayerName: trim e limite de 16 caracteres', () => {
        assert.equal(g.sanitizePlayerName('  Ana  ', 1), 'Ana');
        assert.equal(g.sanitizePlayerName('A'.repeat(30), 1), 'A'.repeat(16));
    });
    test('sanitizePlayerName: vazio/invalido usa o nome padrao', () => {
        assert.equal(g.sanitizePlayerName('', 1), 'ATIRADOR 1');
        assert.equal(g.sanitizePlayerName('   ', 2), 'ATIRADOR 2');
        assert.equal(g.sanitizePlayerName(undefined, 2), 'ATIRADOR 2');
        assert.equal(g.sanitizePlayerName(123, 1), 'ATIRADOR 1');
    });
    test('sanitizePlayerName nao escapa HTML (escape e feito na renderizacao)', () => {
        assert.equal(g.sanitizePlayerName('<b>', 1), '<b>');
    });
});

describe('indicador de dificuldade', () => {
    let L, g;
    beforeEach(() => {
        L = loadGame();
        g = L.game;
        g.lastDifficultyText = '';
    });
    const el = () => L.sandbox.document.getElementById('difficulty-level');
    const text = () => el().textContent;
    const run = (wave, damage) => {
        const p = new g.Player(0, 0, CYAN, {}, 'T');
        p.damage = damage;
        g.setPlayers([p]);
        g.waveLevel = wave;
        g.lastDifficultyText = '';
        g.updateDifficultyIndicator();
        return text();
    };

    test('mostra vida/dano de estimateCommonEnemyStats', () => {
        const t = run(1, 20);
        const est = g.estimateCommonEnemyStats(1, 1);
        assert.equal(t, `MODERADA · VIDA ~${est.health} · DANO ~${est.damage} · 1 a cada 0.7s`);
        assert.match(run(3, 20), /2 a cada 0.6s$/);
        assert.match(run(6, 20), /4 a cada 0.5s$/);
    });

    test('limites dos rotulos (golpes para matar: <=1, <=3, <=6, acima) com vida 33 (onda 3)', () => {
        assert.equal(g.estimateCommonEnemyStats(3, 1).health, 33);
        assert.match(run(3, 33), /^BAIXA/);
        assert.match(run(3, 32), /^MODERADA/);
        assert.match(run(3, 11), /^MODERADA/);   // 3 golpes
        assert.match(run(3, 10), /^ALTA/);
        assert.match(run(3, 5.5), /^ALTA/);      // 6 golpes
        assert.match(run(3, 5), /^EXTREMA/);
    });

    test('onda 50 mostra CHEFE FINAL', () => {
        g.waveLevel = 50;
        g.updateDifficultyIndicator();
        assert.equal(text(), 'CHEFE FINAL');
    });

    test('sem jogadores (e fora da onda 50) nao altera o texto', () => {
        el().textContent = 'antigo';
        g.setPlayers([]);
        g.waveLevel = 3;
        g.updateDifficultyIndicator();
        assert.equal(text(), 'antigo');
    });

    test('usa o jogador de maior dano', () => {
        const a = new g.Player(0, 0, CYAN, {}, 'A'); a.damage = 5;
        const b = new g.Player(0, 0, 'rgba(128, 0, 128, 0.8)', {}, 'B'); b.damage = 40;
        g.setPlayers([a, b]);
        g.waveLevel = 3;
        g.updateDifficultyIndicator();
        assert.match(text(), /^BAIXA/);
    });
});

describe('debugLog', () => {
    test('silencioso por padrao, ativo com ?debug', () => {
        const logs = [];
        const spy = { log: (...a) => logs.push(a), warn() {}, error() {}, info() {}, debug() {} };
        loadGame({ console: spy }).game.debugLog('x');
        assert.equal(logs.length, 0);
        loadGame({ console: spy, search: '?debug=1' }).game.debugLog('y');
        assert.deepEqual(logs, [['y']]);
    });

    test('carregar o jogo e criar um Player nao gera console.log por padrao', () => {
        const logs = [];
        const spy = { log: (...a) => logs.push(a), warn() {}, error() {}, info() {}, debug() {} };
        const { game: g } = loadGame({ console: spy });
        g.setPlayers([new g.Player(0, 0, CYAN, {}, 'T')]);
        g.waveLevel = 1;
        g.nextWave();
        assert.equal(logs.length, 0);
    });
});

describe('persistencia de configuracoes', () => {
    const KEY = 'snsSettings';
    let L, g, elements, storage;
    beforeEach(() => {
        L = loadGame();
        ({ game: g, elements, storage } = L);
    });
    const volume = () => elements.get('music-volume').value;

    test('por padrao nada e salvo (persistencia desligada)', () => {
        assert.equal(g.persistSettingsEnabled, false);
        g.saveSettings();
        assert.equal(storage.size, 0);
    });

    test('collectSettings devolve valores validados', () => {
        elements.get('music-volume').value = '0.4';
        elements.get('toggle-music').textContent = 'DESLIGAR MÚSICA';
        g.player1CustomName = '  Ana  ';
        g.player2CustomName = '';
        assert.deepEqual({ ...g.collectSettings() }, {
            volume: 0.4, musicEnabled: true, player1Name: 'Ana', player2Name: 'ATIRADOR 2',
            highContrast: false, hudLarge: false, reduceEffects: false, sfxVolume: 0.6, sfxEnabled: true
        });
    });

    test('collectSettings limita o volume a 0..1 e trata valor invalido como 0', () => {
        elements.get('music-volume').value = '7';
        assert.equal(g.collectSettings().volume, 1);
        elements.get('music-volume').value = '-3';
        assert.equal(g.collectSettings().volume, 0);
        elements.get('music-volume').value = 'abc';
        assert.equal(g.collectSettings().volume, 0);
    });

    test('com persistencia ligada, saveSettings grava JSON na chave snsSettings', () => {
        g.persistSettingsEnabled = true;
        elements.get('music-volume').value = '0.3';
        g.saveSettings();
        const saved = JSON.parse(storage.get(KEY));
        assert.equal(saved.volume, 0.3);
        assert.equal(typeof saved.musicEnabled, 'boolean');
        g.clearSavedSettings();
        assert.equal(storage.has(KEY), false);
    });

    test('saveSettings sobrevive a localStorage que lanca excecao', () => {
        g.persistSettingsEnabled = true;
        L.sandbox.localStorage.setItem = () => { throw new Error('quota'); };
        assert.doesNotThrow(() => g.saveSettings());
    });

    test('loadSettings sem dados nao ativa a persistencia', () => {
        g.loadSettings();
        assert.equal(g.persistSettingsEnabled, false);
    });

    test('loadSettings aplica valores validos e ativa a persistencia', () => {
        storage.set(KEY, JSON.stringify({
            volume: 0.25, musicEnabled: false, player1Name: '  Zed ', player2Name: 'Kai',
            highContrast: true, hudLarge: true, reduceEffects: true
        }));
        g.loadSettings();
        assert.equal(g.persistSettingsEnabled, true);
        assert.equal(volume(), 0.25);
        assert.equal(elements.get('mainMenuMusic').volume, 0.25);
        assert.equal(elements.get('gameMusic').volume, 0.25);
        assert.equal(elements.get('gameOverMusic').volume, 0.25);
        assert.equal(elements.get('toggle-music').textContent, 'LIGAR MÚSICA');
        assert.equal(g.player1CustomName, 'Zed');
        assert.equal(g.player2CustomName, 'Kai');
        assert.equal(g.reduceEffects, true);
        assert.equal(elements.get('toggle-high-contrast').textContent, 'ALTO CONTRASTE: LIGADO');
        assert.equal(elements.get('toggle-hud-size').textContent, 'TAMANHO DA HUD: GRANDE');
        assert.equal(elements.get('toggle-reduce-effects').textContent, 'REDUZIR EFEITOS: LIGADO');
    });

    test('loadSettings limita volume fora da faixa', () => {
        storage.set(KEY, JSON.stringify({ volume: 5 }));
        g.loadSettings();
        assert.equal(volume(), 1);
        storage.set(KEY, JSON.stringify({ volume: -2 }));
        g.loadSettings();
        assert.equal(volume(), 0);
    });

    test('loadSettings ignora tipos invalidos campo a campo', () => {
        elements.get('music-volume').value = '0.9';
        storage.set(KEY, JSON.stringify({
            volume: 'alto', musicEnabled: 'sim', player1Name: 42, player2Name: null,
            highContrast: 'x', hudLarge: 1, reduceEffects: 'true'
        }));
        g.loadSettings();
        assert.equal(volume(), '0.9');
        assert.equal(g.player1CustomName, 'ATIRADOR 1');
        assert.equal(g.player2CustomName, 'ATIRADOR 2');
        assert.equal(g.reduceEffects, false);
    });

    test('loadSettings: nome vazio ou longo e saneado', () => {
        storage.set(KEY, JSON.stringify({ player1Name: '   ', player2Name: 'B'.repeat(40) }));
        g.loadSettings();
        assert.equal(g.player1CustomName, 'ATIRADOR 1');
        assert.equal(g.player2CustomName, 'B'.repeat(16));
    });

    test('loadSettings ignora JSON invalido e valores nao-objeto', () => {
        for (const raw of ['{nao json', '5', 'null', '"texto"']) {
            const l = loadGame({ storage: { [KEY]: raw } });
            assert.doesNotThrow(() => l.game.loadSettings(), raw);
            assert.equal(l.game.persistSettingsEnabled, false, raw);
        }
    });

    test('dados salvos no carregamento inicial (window.onload) sao aplicados', () => {
        const l = loadGame({ storage: { [KEY]: JSON.stringify({ player1Name: 'Boot' }) } });
        l.game.loadSettings(); // idempotente
        assert.equal(l.game.player1CustomName, 'Boot');
    });
});

describe('estado global e menus', () => {
    test('updateUI funciona antes da primeira partida', () => {
        const L = loadGame();
        const g = L.game;
        const p = new g.Player(0, 0, 'cyan', {}, 'T');
        g.setPlayers([p]);
        assert.doesNotThrow(() => g.updateUI());
        assert.equal(g.enemiesDefeated, 0);
        assert.equal(g.gameTime, 0);
    });

    test('hideAllMenus esconde o menu de equipamentos', () => {
        const L = loadGame();
        const menu = L.sandbox.document.getElementById('equipments-menu');
        menu.style.display = 'flex';
        L.game.hideAllMenus();
        assert.equal(menu.style.display, 'none');
    });

    test('spawnEnemy gera coordenadas validas antes de updateCamera', () => {
        const { game: g } = loadGame();
        g.setPlayers([new g.Player(400, 300, 'cyan', {}, 'T')]);
        g.waveLevel = 1;
        g.spawnEnemy();
        const e = g.enemies[g.enemies.length - 1];
        assert.ok(e, 'nenhum inimigo criado');
        assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y));
        assert.ok(e.x >= 10 && e.x <= g.worldWidth - 10);
        assert.ok(e.y >= 10 && e.y <= g.worldHeight - 10);
    });
});
