'use strict';
// Carrega enemy.js -> player.js -> gameFunctions.js em um unico vm.Script
// (para compartilhar let/const/class de nivel superior) com stubs de navegador.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');
const SCRIPTS = ['js/balance.js', 'js/sfx.js', 'js/pixelart.js', 'js/enemyart.js', 'js/enemy.js', 'js/player.js', 'js/pixelscene.js', 'js/bosses.js', 'js/fx.js', 'js/gameFunctions.js'];

const noop = function () {};

function makeCtx2d() {
    const gradient = { addColorStop: noop };
    return new Proxy({}, {
        get(t, prop) {
            if (prop in t) return t[prop];
            if (prop === 'measureText') return () => ({ width: 0 });
            if (prop === 'createLinearGradient' || prop === 'createRadialGradient') return () => gradient;
            return noop;
        },
        set(t, prop, v) { t[prop] = v; return true; }
    });
}

function makeFakeElement(id) {
    const store = {
        id,
        style: { setProperty: noop, removeProperty: noop, getPropertyValue: () => '' },
        dataset: {},
        children: [],
        files: [],
        value: '1',
        textContent: '',
        innerHTML: '',
        width: 800,
        height: 600,
        classList: { add: noop, remove: noop, contains: () => false, toggle: noop },
        addEventListener: noop,
        removeEventListener: noop,
        appendChild: (c) => c,
        getAttribute: () => null,
        setAttribute: noop,
        querySelector: () => makeFakeElement(),
        querySelectorAll: () => [],
        closest: () => null,
        getContext: () => makeCtx2d()
    };
    return new Proxy(store, {
        get(t, prop) {
            if (prop in t) return t[prop];
            if (typeof prop === 'symbol') return undefined;
            return noop;
        },
        set(t, prop, v) { t[prop] = v; return true; }
    });
}

function loadGame(opts = {}) {
    const elements = new Map();
    const getEl = (id) => {
        if (!elements.has(id)) elements.set(id, makeFakeElement(id));
        return elements.get(id);
    };
    const storage = new Map(Object.entries(opts.storage || {}));
    const sandbox = {
        console: opts.console || { log: noop, warn: noop, error: noop, info: noop, debug: noop },
        URLSearchParams,
        setTimeout, clearTimeout,
        setInterval: () => 1,
        clearInterval: noop,
        requestAnimationFrame: noop,
        cancelAnimationFrame: noop,
        location: { search: opts.search || '' },
        localStorage: {
            getItem: (k) => (storage.has(k) ? storage.get(k) : null),
            setItem: (k, v) => storage.set(k, String(v)),
            removeItem: (k) => storage.delete(k)
        },
        Audio: function () { return makeFakeElement('audio'); },
        Image: function () { return makeFakeElement('img'); },
        FileReader: function () { this.readAsDataURL = noop; },
        URL: { createObjectURL: () => 'blob:fake', revokeObjectURL: noop },
        document: {
            getElementById: getEl,
            querySelector: () => makeFakeElement(),
            querySelectorAll: () => [],
            createElement: () => makeFakeElement(),
            addEventListener: noop,
            body: makeFakeElement('body')
        },
        innerWidth: 800,
        innerHeight: 600,
        __elements: elements
    };
    const context = vm.createContext(sandbox);
    sandbox.window = vm.runInContext('globalThis', context);
    sandbox.window.addEventListener = noop;

    const source = SCRIPTS.map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n');
    const epilogue = `
;globalThis.__game = {
    Enemy, Player, PixelArt, BossAbilities, BOSS_KITS, getBossKit, makeEnemyPalette, ENEMY_ATTACK_ANIM, BOSS_VISUAL_EXTENT,
    Sfx, SFX_RECIPES, SFX_LIMITS, getSfxDuration, BOSS_STAGE_SFX, BOSS_SFX_VOICE, BOSS_ARCHETYPES, HitFx, DAMAGE_FX, BossDefeatFx, BOSS_DEFEAT_FX,
    activateSpecialAbilityInstantly, revivePlayer, GADGET_UPGRADE_POOLS, applyGadgetUpgrade, getAvailableGadgetUpgrades, getUpgradeMenuKind,
    getEffectiveShotInterval, getAbilityColor, getAbilityDisplayName, legendaryToDisplayDescription, menuClickSfxId, MENU_CLICK_SFX, updateSelectedMenuOption,
    set selectedMenuOptionIndex(v) { selectedMenuOptionIndex = v; },
    get victoryPendingMs() { return victoryPendingMs; },
    get bossHazards() { return bossHazards; }, get enemiesDefeatedThisWave() { return enemiesDefeatedThisWave; }, ENEMY_VISUAL_EXTENT, draw, initBackground, setPersistSettingsEnabled,
    get specialEffects() { return specialEffects; }, get particles() { return particles; },
    set backgroundVariant(v) { backgroundVariant = v; }, updateCoopRevive, activateCosmicGadget, SPECIAL_ABILITIES, LEGENDARY_ABILITIES, COSMIC_GADGETS, Game, startGame, resetGame, endGameSession, controls, BALANCE,
    get floatingDamagePopups() { return floatingDamagePopups; }, get upgradingPlayer() { return upgradingPlayer; }, set upgradingPlayer(v) { upgradingPlayer = v; },
    getSpawnBandForWave, getGadgetCooldownMs,
    debugLog, getEnemyThemeForWave, getEnemyClassBaseStats, scaleEnemyHealth, scaleEnemyDamage,
    estimateCommonEnemyStats, calculateSpecialAbilityDamage, escapeHTML, sanitizePlayerName,
    nextWave, update, updateDifficultyIndicator, fireBasicProjectiles, getAmmoDropRestoreAmount,
    getWaveEnemyCount, getEffectiveShotInterval, collectSettings, saveSettings, loadSettings,
    clearSavedSettings, spawnAmmoDrop, applyBasicUpgrade, applySpecialUpgrade, applyLegendaryCommand,
    filterAvailableBasicUpgrades, showUpgradeSelectionMenu, showPauseMenu, hidePauseMenu, handleEnemyDefeat,
    updateUI, hideAllMenus, spawnEnemy, handleWindowResize, getShotsPerSecondText,
    get enemiesDefeated() { return enemiesDefeated; }, get gameTime() { return gameTime; },
    get waveLevel() { return waveLevel; }, set waveLevel(v) { waveLevel = v; },
    get bossCount() { return bossCount; }, set bossCount(v) { bossCount = v; },
    get currentEnemiesPerBatch() { return currentEnemiesPerBatch; },
    get currentWaveEnemyCount() { return currentWaveEnemyCount; },
    get enemiesSpawnedThisWave() { return enemiesSpawnedThisWave; }, set enemiesSpawnedThisWave(v) { enemiesSpawnedThisWave = v; },
    get enemySpawnInterval() { return enemySpawnInterval; },
    get singlePlayer() { return singlePlayer; }, set singlePlayer(v) { singlePlayer = v; },
    get gameRunning() { return gameRunning; },
    get gamePaused() { return gamePaused; }, set gamePaused(v) { gamePaused = v; },
    get upgradeSelectionMenuVisible() { return upgradeSelectionMenuVisible; },
    get persistSettingsEnabled() { return persistSettingsEnabled; }, set persistSettingsEnabled(v) { persistSettingsEnabled = v; },
    get lastDifficultyText() { return lastDifficultyText; }, set lastDifficultyText(v) { lastDifficultyText = v; },
    get player1CustomName() { return player1CustomName; }, set player1CustomName(v) { player1CustomName = v; },
    get player2CustomName() { return player2CustomName; }, set player2CustomName(v) { player2CustomName = v; },
    get reduceEffects() { return reduceEffects; }, set reduceEffects(v) { reduceEffects = v; }, timeStopShape, timeStopReach,
    get worldWidth() { return worldWidth; }, get worldHeight() { return worldHeight; },
    get ammoDrops() { return ammoDrops; },
    get enemies() { return enemies; }, setEnemies(a) { enemies = a; },
    get players() { return players; }, setPlayers(a) { players = a; },
    get projectiles() { return projectiles; }, setProjectiles(a) { projectiles = a; }
};`;
    new vm.Script(source + epilogue, { filename: 'game-bundle.js' }).runInContext(context);
    return { game: sandbox.__game, sandbox, elements, context, storage };
}

// Executa fn com Math.random fixo (no contexto do jogo) e restaura depois.
function withRandom(loaded, value, fn) {
    const M = vm.runInContext('Math', loaded.context);
    const orig = M.random;
    M.random = () => value;
    try { return fn(); } finally { M.random = orig; }
}

module.exports = { loadGame, withRandom };
