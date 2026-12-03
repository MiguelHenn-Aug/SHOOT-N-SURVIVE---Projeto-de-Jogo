'use strict';
const { test, describe, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./helpers/loadGame');

const CYAN = 'rgba(0, 255, 255, 0.8)';
const PURPLE = 'rgba(128, 0, 128, 0.8)';
const noControls = () => ({ up: false, down: false, left: false, right: false, shoot: false });

describe('Player', () => {
    let g, P;
    beforeEach(() => {
        ({ game: g } = loadGame());
        P = (x = 100, y = 100) => { const p = new g.Player(x, y, CYAN, noControls(), 'T'); g.setPlayers([p]); return p; };
    });

    test('valores iniciais (incluindo municao 15/15)', () => {
        const p = P();
        assert.equal(p.health, 100);
        assert.equal(p.maxHealth, 100);
        assert.equal(p.damage, 20);
        assert.equal(p.projectileCount, 1);
        assert.equal(p.ammo, 15);
        assert.equal(p.maxAmmo, 15);
        assert.equal(p.level, 1);
        assert.equal(p.exp, 0);
        assert.equal(p.expNeeded, 8);
        assert.equal(p.extraExpBonus, 0);
        assert.equal(p.speed, 5);
        assert.equal(p.maxSpeed, 12);
        assert.equal(p.shotInterval, 588);
        assert.equal(p.projectileSpeedMultiplier, 1.2);
        assert.equal(p.invincibleDuration, 1800);
        assert.equal(p.invincible, false);
        assert.equal(p.playerNumber, 1);
        assert.equal(p.radius, 15 * 1.5);
        assert.equal(p.activeGadget, null);
    });

    test('cor roxa e o jogador 2', () => {
        assert.equal(new g.Player(0, 0, PURPLE, {}, 'X').playerNumber, 2);
    });

    test('levelUp: +1 nivel, +5 dano, requisito +3, EXP excedente mantida, abre menu de upgrade', () => {
        const p = P();
        p.exp = 10;
        p.levelUp();
        assert.equal(p.level, 2);
        assert.equal(p.damage, 25); // Claude.md diz +3; o codigo da +5
        assert.equal(p.exp, 2);
        assert.equal(p.expNeeded, 11);
        assert.equal(g.gamePaused, true);
        assert.equal(g.upgradeSelectionMenuVisible, true);
    });

    test('levelUp nao altera vida nem vida maxima (Claude.md diz +2/+2: divergencia)', () => {
        const p = P();
        p.health = 50;
        p.levelUp();
        assert.equal(p.maxHealth, 100);
        assert.equal(p.health, 50);
    });

    test('requisito de EXP cresce exatamente +3 por nivel (8, 11, 14, ...)', () => {
        const p = P();
        const needs = [p.expNeeded];
        for (let i = 0; i < 30; i++) { p.exp = p.expNeeded; p.levelUp(); needs.push(p.expNeeded); }
        needs.forEach((n, i) => assert.equal(n, 8 + 3 * i, `nivel ${i + 1}`));
        assert.equal(p.exp, 0);
    });

    test('levelUp nunca deixa EXP negativa', () => {
        const p = P();
        p.levelUp();
        assert.equal(p.exp, 0);
    });

    test('gainExp: sobe de nivel so ao atingir expNeeded e um nivel por chamada', () => {
        const p = P();
        p.gainExp(7);
        assert.equal(p.level, 1);
        p.gainExp(1);
        assert.equal(p.level, 2);
        assert.equal(p.exp, 0);
        const q = P();
        q.gainExp(100);
        assert.equal(q.level, 2);
        assert.equal(q.exp, 92);
    });

    test('gainExp ignora nao numericos, zero e negativos', () => {
        const p = P();
        for (const v of [0, -5, '3', null, undefined]) p.gainExp(v);
        assert.equal(p.exp, 0);
        assert.equal(p.level, 1);
    });

    test('multiplicador de EXP: 1 + extraExpBonus', () => {
        const p = P();
        assert.equal(p.getExpMultiplier(), 1);
        p.extraExpBonus = 2;
        assert.equal(p.getExpMultiplier(), 3);
        p.gainExp(2);
        assert.equal(p.exp, 6);
    });

    test('takeDamage converte para inteiro (trunca) e ativa invulnerabilidade', () => {
        const p = P();
        p.takeDamage(10.9);
        assert.equal(p.health, 90);
        assert.equal(p.invincible, true);
    });

    test('takeDamage: golpe durante invulnerabilidade e ignorado', () => {
        const p = P();
        p.takeDamage(10);
        p.takeDamage(10);
        assert.equal(p.health, 90);
    });

    test('invulnerabilidade dura 1800 ms (update com deltaTime)', () => {
        const p = P();
        p.takeDamage(10);
        p.update(1799);
        assert.equal(p.invincible, true);
        p.update(1);
        assert.equal(p.invincible, false);
        p.takeDamage(10);
        assert.equal(p.health, 80);
    });

    test('escudo imune anula dano; reducao de reparo deixa 10%', () => {
        const p = P();
        p.gadgetState.immuneShieldActive = true;
        p.takeDamage(50);
        assert.equal(p.health, 100);
        assert.equal(p.invincible, false);
        p.gadgetState.immuneShieldActive = false;
        p.gadgetState.repairDamageReduction = true;
        p.takeDamage(25);
        assert.equal(p.health, 98);
    });

    test('morte: vida chega a 0 (nunca negativa) e encerra a sessao', () => {
        const p = P();
        p.takeDamage(500);
        assert.equal(p.health, 0);
        assert.equal(g.gameRunning, false);
    });

    test('movimento diagonal normalizado (speed 5 * 0.7071)', () => {
        const p = P(500, 500);
        p.controls.up = true; p.controls.right = true;
        p.update(16);
        assert.ok(Math.abs((p.x - 500) - 5 * 0.7071) < 1e-9);
        assert.ok(Math.abs((500 - p.y) - 5 * 0.7071) < 1e-9);
    });

    test('movimento reto usa a velocidade cheia', () => {
        const p = P(500, 500);
        p.controls.left = true;
        p.update(16);
        assert.equal(p.x, 495);
        assert.equal(p.y, 500);
    });

    test('jogador e confinado ao MUNDO (3x o canvas), nao ao canvas', () => {
        const p = P(0, 0);
        p.controls.left = true; p.controls.up = true;
        p.update(16);
        assert.equal(p.x, p.radius);
        assert.equal(p.y, p.radius);
        assert.equal(g.worldWidth, 800 * 3);
        assert.equal(g.worldHeight, 600 * 3);
    });

    test('limite superior do mundo e atingido apos o primeiro updateCamera (window.worldWidth)', () => {
        // Player.update usa window.worldWidth || canvas.width*3; ambos valem 2400 aqui.
        const q = P(1e6, 1e6);
        q.update(16);
        assert.equal(q.x, 2400 - q.radius);
        assert.equal(q.y, 1800 - q.radius);
    });

    test('dois jogadores: se o outro esta fora da tela, o jogador fica preso a viewport', () => {
        const a = new g.Player(100, 100, CYAN, noControls(), 'A');
        const b = new g.Player(2000, 1500, PURPLE, noControls(), 'B');
        g.setPlayers([a, b]);
        a.controls.right = true;
        a.x = 790;
        a.update(16);
        assert.equal(a.x, 800 - a.radius);
    });
});

describe('municao e tiro basico', () => {
    let g, p;
    const addVisibleEnemy = () => {
        const e = new g.Enemy(150, 100, false, 'normal');
        g.setEnemies([e]);
        return e;
    };
    beforeEach(() => {
        ({ game: g } = loadGame());
        p = new g.Player(100, 100, CYAN, noControls(), 'T');
        g.setPlayers([p]);
    });

    test('cada volley consome 1 municao, independente do numero de projeteis', () => {
        p.projectileCount = 3;
        assert.equal(g.fireBasicProjectiles(p, 0), true);
        assert.equal(p.ammo, 14);
        assert.equal(g.projectiles.length, 3);
    });

    test('sem municao: nao dispara, retorna false e nao cria projeteis', () => {
        p.ammo = 0;
        assert.equal(g.fireBasicProjectiles(p, 0), false);
        assert.equal(g.projectiles.length, 0);
        assert.equal(p.ammo, 0);
    });

    test('maximo de 5 projeteis por volley', () => {
        p.projectileCount = 9;
        g.fireBasicProjectiles(p, 0);
        assert.equal(g.projectiles.length, 5);
    });

    test('projetil basico: dano, velocidade (6 * multiplicador), cor do jogador 1', () => {
        g.fireBasicProjectiles(p, 0);
        const pr = g.projectiles[0];
        assert.equal(pr.damage, 20);
        assert.ok(Math.abs(pr.speed - 6 * 1.2) < 1e-9);
        assert.equal(pr.color, '#ADD8E6');
        assert.equal(pr.type, 'basic');
        assert.equal(pr.player, p);
    });

    test('espalhamento simetrico entre projeteis (0.03 rad)', () => {
        p.projectileCount = 2;
        g.fireBasicProjectiles(p, 1);
        const [a, b] = g.projectiles;
        assert.ok(Math.abs(a.angle - (1 - 0.015)) < 1e-12);
        assert.ok(Math.abs(b.angle - (1 + 0.015)) < 1e-12);
    });

    test('Player.update dispara no inimigo visivel e consome municao', () => {
        addVisibleEnemy();
        p.update(16);
        assert.equal(p.ammo, 14);
        assert.equal(g.projectiles.length, 1);
        assert.ok(Math.abs(g.projectiles[0].angle) < 1e-9);
    });

    test('Player.update nao dispara sem inimigo visivel', () => {
        g.setEnemies([new g.Enemy(5000, 5000, false, 'normal')]);
        p.update(16);
        assert.equal(p.ammo, 15);
        assert.equal(g.projectiles.length, 0);
    });

    test('Player.update com 0 de municao nao cria projeteis', () => {
        addVisibleEnemy();
        p.ammo = 0;
        p.update(16);
        assert.equal(g.projectiles.length, 0);
    });

    test('respeita a cadencia: segundo update imediato nao dispara', () => {
        addVisibleEnemy();
        p.update(16);
        p.update(16);
        assert.equal(g.projectiles.length, 1);
    });

    test('regeneracao de municao: +2 a cada 3500 ms, limitada ao maximo', () => {
        p.ammo = 10;
        p.update(3499);
        assert.equal(p.ammo, 10);
        p.update(1);
        assert.equal(p.ammo, 12);
        p.ammo = 14;
        p.ammoRegenTimer = 0;
        p.update(3500);
        assert.equal(p.ammo, 15);
        p.update(10000);
        assert.equal(p.ammo, 15);
        assert.equal(p.ammoRegenTimer, 0);
    });

    test('recompensa de cada tipo de drop (maxAmmo 15)', () => {
        const r = (valueType) => g.getAmmoDropRestoreAmount({ valueType }, p);
        assert.equal(r('fixed10'), 10);
        assert.equal(r('half'), 10);
        assert.equal(r('threeQuarters'), 11);
        assert.equal(r('full'), 15);
        assert.equal(r('desconhecido'), 10);
        p.maxAmmo = 40;
        assert.equal(r('half'), 20);
        assert.equal(r('full'), 40);
    });

    test('spawnAmmoDrop respeita o limite (3 com 1 jogador, 5 com 2)', () => {
        for (let i = 0; i < 10; i++) g.spawnAmmoDrop();
        assert.equal(g.ammoDrops.length, 3);
        const q = new g.Player(0, 0, PURPLE, noControls(), 'Q');
        g.setPlayers([p, q]);
        for (let i = 0; i < 10; i++) g.spawnAmmoDrop();
        assert.equal(g.ammoDrops.length, 5);
    });

    test('CLONAGEM: copia nao consome municao extra e vai na direcao oposta', () => {
        p.legendaryAbilitiesLevels.clone_shots = 1;
        g.fireBasicProjectiles(p, 0);
        assert.equal(p.ammo, 14);
        assert.equal(g.projectiles.length, 2);
        assert.ok(Math.abs(g.projectiles[1].angle - Math.PI) < 1e-12);
    });

    test('CLONAGEM tambem respeita o maximo de 5 projeteis', () => {
        p.projectileCount = 8;
        p.legendaryAbilitiesLevels.clone_shots = 1;
        g.fireBasicProjectiles(p, 0);
        assert.equal(g.projectiles.length, 10);
        g.projectiles.slice(0, 5).forEach(s => assert.ok(Math.abs(s.angle) < 0.1));
        g.projectiles.slice(5).forEach(s => assert.ok(Math.abs(s.angle - Math.PI) < 0.1));
    });

    test('redimensionar a janela nao teleporta o jogador no mundo', () => {
        p.x = 1500; p.y = 1200;
        g.handleWindowResize();
        assert.equal(p.x, 1500);
        assert.equal(p.y, 1200);
        p.x = 1e6; p.y = 1e6;
        g.handleWindowResize();
        assert.equal(p.x, g.worldWidth - p.radius);
        assert.equal(p.y, g.worldHeight - p.radius);
    });

    test('texto de cadencia respeita o teto de 10 tiros/s', () => {
        assert.equal(g.getShotsPerSecondText(p), '1.7/s');
        p.shotInterval = 16;
        assert.equal(g.getShotsPerSecondText(p), '10.0/s');
    });
});

describe('melhorias basicas (applyBasicUpgrade)', () => {
    let g, p;
    beforeEach(() => {
        ({ game: g } = loadGame());
        p = new g.Player(0, 0, CYAN, noControls(), 'T');
        g.setPlayers([p]);
    });

    test('dano +5; projetil +1 sem limite', () => {
        g.applyBasicUpgrade('damage', p);
        assert.equal(p.damage, 25);
        for (let i = 0; i < 10; i++) g.applyBasicUpgrade('projectile', p);
        assert.equal(p.projectileCount, 11);
    });

    test('velocidade: +0.5 movimento, +0.5 mult. de projetil, -25 ms (min 16)', () => {
        g.applyBasicUpgrade('speed', p);
        assert.equal(p.speed, 5.5);
        assert.equal(p.projectileSpeedMultiplier, 1.7);
        assert.equal(p.shotInterval, 563);
        p.shotInterval = 30;
        g.applyBasicUpgrade('speed', p);
        assert.equal(p.shotInterval, 16);
    });

    test('municao: +4 maxima e +4 atual (limitado ao maximo)', () => {
        p.ammo = 10;
        g.applyBasicUpgrade('ammo', p);
        assert.equal(p.maxAmmo, 19);
        assert.equal(p.ammo, 14);
        p.ammo = 19;
        g.applyBasicUpgrade('ammo', p);
        assert.equal(p.ammo, 23);
        assert.equal(p.maxAmmo, 23);
    });

    test('EXP extra: +1 por escolha, no maximo +4 (5x)', () => {
        for (let i = 0; i < 8; i++) g.applyBasicUpgrade('experience', p);
        assert.equal(p.extraExpBonus, 4);
        assert.equal(p.getExpMultiplier(), 5);
    });
});

describe('intervalo de disparo efetivo', () => {
    test('getEffectiveShotInterval ~588 ms por padrao; limitado a 10 tiros/s', () => {
        const { game: g } = loadGame();
        const p = new g.Player(0, 0, CYAN, {}, 'T');
        const v = g.getEffectiveShotInterval(p);
        assert.ok(v === 587 || v === 588, String(v));
        p.shotInterval = 10;
        assert.equal(g.getEffectiveShotInterval(p), 100);
    });
});
