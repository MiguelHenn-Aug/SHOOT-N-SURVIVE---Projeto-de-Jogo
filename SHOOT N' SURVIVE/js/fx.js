// Reacoes visuais a dano e animacoes de derrota dos chefes. Somente visual: nada muda regras.
// Todos os tempos sao em ms descontados por deltaTime, entao pausa e menu de melhorias congelam.

const DAMAGE_FX = Object.freeze({
    enemy: Object.freeze({ reactMs: 110, flashMs: 70, flashGateMs: 160, knockCells: 1, squashCells: 1, sparks: 3 }),
    boss: Object.freeze({ reactMs: 90, flashMs: 60, flashGateMs: 220, flashAlpha: 0.4, knockCells: 0, squashCells: 1, sparks: 2 }),
    player: Object.freeze({ hurtMs: 360, flashMs: 90, shakeMs: 200, shakeCells: 1, squashMs: 120, squashCells: 2, sparks: 6 }),
    downedMs: 500, reviveMs: 500, sparkBudgetPerFrame: 32, sparkDecay: 0.12,
    colors: Object.freeze({ flash: '#FFFFFF', playerFlash: '#FF5050', hcPlayerFlash: '#FFFF00', spark: '#FFF2A8', hcSpark: '#FFFFFF' })
});

const fxReduced = () => typeof reduceEffects !== 'undefined' && reduceEffects;

const HitFx = {
    budget: DAMAGE_FX.sparkBudgetPerFrame,
    shakeT: 0,
    shakeCells: 0,
    silhouettes: new WeakMap(),

    beginFrame() { this.budget = DAMAGE_FX.sparkBudgetPerFrame; },

    reset() {
        this.beginFrame();
        this.shakeT = 0;
        this.shakeCells = 0;
    },

    // Silhueta de uma cor do sprite, criada uma vez por sprite e cor
    silhouette(sprite, color) {
        let byColor = this.silhouettes.get(sprite);
        if (!byColor) { byColor = new Map(); this.silhouettes.set(sprite, byColor); }
        if (!byColor.has(color)) {
            const canvas = PixelArt.makeCanvas(sprite.width, sprite.height);
            const c = canvas.getContext('2d');
            c.drawImage(sprite, 0, 0);
            c.globalCompositeOperation = 'source-in';
            c.fillStyle = color;
            c.fillRect(0, 0, sprite.width, sprite.height);
            byColor.set(color, canvas);
        }
        return byColor.get(color);
    },

    sparks(x, y, count, color, speed = 4) {
        for (let i = 0; i < count && this.budget > 0; i++) {
            if (!shouldSpawnVisualParticle()) continue;
            this.budget--;
            const angle = Math.random() * Math.PI * 2;
            const velocity = speed * (0.5 + Math.random() * 0.5);
            particles.push({
                x, y, radius: 2, color, alpha: 1, decay: DAMAGE_FX.sparkDecay,
                speedX: Math.cos(angle) * velocity, speedY: Math.sin(angle) * velocity,
                isTrailDamage: false, hitEnemies: new Set()
            });
        }
    },

    sparkColor() { return isHighContrast() ? DAMAGE_FX.colors.hcSpark : DAMAGE_FX.colors.spark; },

    isVisible(x, y) {
        return !(x < window.viewLeft || x > window.viewRight || y < window.viewTop || y > window.viewBottom);
    },

    enemyHit(enemy) {
        const cfg = enemy.isBoss ? DAMAGE_FX.boss : DAMAGE_FX.enemy;
        enemy.hitT = cfg.reactMs;
        if (!fxReduced() && !(enemy.hitFlashCooldown > 0)) {
            enemy.hitFlashT = cfg.flashMs;
            enemy.hitFlashCooldown = cfg.flashGateMs;
        }
        if (this.isVisible(enemy.x, enemy.y)) this.sparks(enemy.x, enemy.y, cfg.sparks, this.sparkColor());
    },

    shieldBreak(enemy) {
        enemy.hitT = DAMAGE_FX.enemy.reactMs;
        if (this.isVisible(enemy.x, enemy.y)) this.sparks(enemy.x, enemy.y, 6, '#7FE8FF', 5);
    },

    playerHurt(player) {
        player.hurtT = DAMAGE_FX.player.hurtMs;
        this.sparks(player.x, player.y, DAMAGE_FX.player.sparks, isHighContrast() ? '#FFFFFF' : '#FF5050', 5);
    },

    playerDowned(player) {
        player.hurtT = 0;
        player.downedAnimT = DAMAGE_FX.downedMs;
        this.sparks(player.x, player.y, 10, '#A0A0B4', 3);
    },

    playerRevived(player) {
        player.downedAnimT = 0;
        player.reviveFxT = DAMAGE_FX.reviveMs;
        this.sparks(player.x, player.y, 10, '#00FF66', 3);
    },

    tickEnemy(enemy, dt) {
        if (enemy.hitT > 0) enemy.hitT = Math.max(0, enemy.hitT - dt);
        if (enemy.hitFlashT > 0) enemy.hitFlashT = Math.max(0, enemy.hitFlashT - dt);
        if (enemy.hitFlashCooldown > 0) enemy.hitFlashCooldown = Math.max(0, enemy.hitFlashCooldown - dt);
    },

    tickPlayer(player, dt) {
        if (player.hurtT > 0) player.hurtT = Math.max(0, player.hurtT - dt);
        if (player.downedAnimT > 0) player.downedAnimT = Math.max(0, player.downedAnimT - dt);
        if (player.reviveFxT > 0) player.reviveFxT = Math.max(0, player.reviveFxT - dt);
    },

    enemyPose(enemy) {
        const pose = { dx: 0, dy: 0, squashW: 0, squashH: 0, flash: null };
        const cfg = enemy.isBoss ? DAMAGE_FX.boss : DAMAGE_FX.enemy;
        if (enemy.hitT > cfg.reactMs / 2) {
            pose.squashW = cfg.squashCells;
            pose.squashH = -cfg.squashCells;
            if (cfg.knockCells && enemy.hitAngle !== undefined) {
                pose.dx = Math.cos(enemy.hitAngle) * cfg.knockCells * PixelArt.PX;
                pose.dy = Math.sin(enemy.hitAngle) * cfg.knockCells * PixelArt.PX;
            }
        }
        if (enemy.hitFlashT > 0 && !fxReduced()) pose.flash = DAMAGE_FX.colors.flash;
        return pose;
    },

    playerPose(player) {
        const cfg = DAMAGE_FX.player;
        const pose = { dx: 0, dy: 0, squashW: 0, squashH: 0, flash: null };
        if (player.hurtT > 0) {
            const elapsed = cfg.hurtMs - player.hurtT;
            if (elapsed < cfg.squashMs) { pose.squashW = cfg.squashCells; pose.squashH = -cfg.squashCells; }
            if (!fxReduced()) {
                if (elapsed < cfg.flashMs) pose.flash = isHighContrast() ? DAMAGE_FX.colors.hcPlayerFlash : DAMAGE_FX.colors.playerFlash;
                if (elapsed < cfg.shakeMs) pose.dx = (Math.floor(elapsed / 40) % 2 ? 1 : -1) * cfg.shakeCells * PixelArt.PX;
            }
        }
        if (player.downedAnimT > 0) {
            const k = player.downedAnimT / DAMAGE_FX.downedMs;
            pose.squashH = -Math.round(3 * k);
            pose.squashW = Math.round(3 * k);
        }
        return pose;
    },

    drawPlayerFx(player) {
        if (!(player.reviveFxT > 0)) return;
        const k = 1 - player.reviveFxT / DAMAGE_FX.reviveMs;
        PixelArt.pxRing(ctx, player.x, player.y, player.radius + 6 + k * 46, k < 0.5 ? 2 : 1, '#00FF66');
    },

    // Tremor curto da camera (somente desenho)
    shake(ms, cells) {
        this.shakeT = Math.max(this.shakeT, ms);
        this.shakeCells = Math.min(2, cells);
    },

    tickShake(dt) {
        if (this.shakeT > 0) this.shakeT = Math.max(0, this.shakeT - dt);
    },

    shakeOffset() {
        if (this.shakeT <= 0 || fxReduced() || gamePaused) return { x: 0, y: 0 };
        const step = Math.floor(this.shakeT / 50) % 4;
        const amount = this.shakeCells * PixelArt.PX;
        return { x: [amount, -amount, 0, 0][step], y: [0, 0, amount, -amount][step] };
    }
};

// ---------- derrota dos chefes ----------
const BOSS_DEFEAT_FX = Object.freeze({
    durationMs: 1600, finalDurationMs: 3200, echoDurationMs: 900, burstEveryMs: 140, flashEveryMs: 180, popAt: 0.55, victoryAt: 0.8,
    styles: Object.freeze({
        drone: 'shortCircuit', robotSentinel: 'shortCircuit', universeSentinel: 'shortCircuit', spaceThief: 'smokeFade',
        galacticPirate: 'debris', intergalacticHunter: 'debris', invaderAlien: 'disintegrate', otherworldlyBeast: 'collapse',
        voidWarrior: 'implode', voidBeast: 'implode', chaosLord: 'chaosFinale', defaultSpace: 'debris'
    }),
    voices: Object.freeze({
        drone: 'bd_mech', robotSentinel: 'bd_mech', universeSentinel: 'bd_mech', spaceThief: 'bd_humanoid',
        galacticPirate: 'bd_humanoid', intergalacticHunter: 'bd_humanoid', invaderAlien: 'bd_alien',
        otherworldlyBeast: 'bd_beast', voidBeast: 'bd_beast', voidWarrior: 'bd_void', chaosLord: 'bd_void', defaultSpace: 'bd_mech'
    })
});

// Pedaco retangular (em celulas) de um sprite, centrado em (x, y) e rotacionado
function blitSpritePart(c, sprite, sx, sy, sw, sh, x, y, angle = 0) {
    const PX = PixelArt.PX;
    if (sw < 1 || sh < 1) return;
    c.save();
    c.translate(PixelArt.snap(x), PixelArt.snap(y));
    c.rotate(angle);
    c.drawImage(sprite, sx, sy, sw, sh, -Math.round(sw / 2) * PX, -Math.round(sh / 2) * PX, sw * PX, sh * PX);
    c.restore();
}

function defeatSprite(entry) {
    if (entry.theme === 'chaosLord') return null;
    return entry.boss.getBodySprite('idle');
}

function drawDefeatBursts(entry, progress, count) {
    const { pxDisk, pxRing, pxLine } = PixelArt;
    const index = Math.floor(entry.t / BOSS_DEFEAT_FX.burstEveryMs);
    const highContrast = isHighContrast();
    for (let i = 0; i < count; i++) {
        const rng = seededRandom((entry.seed + index * 0.1371 + i * 0.3917) % 1);
        const a = rng() * Math.PI * 2;
        const d = Math.sqrt(rng()) * entry.radius;
        const x = entry.x + Math.cos(a) * d;
        const y = entry.y + Math.sin(a) * d;
        const k = (entry.t % BOSS_DEFEAT_FX.burstEveryMs) / BOSS_DEFEAT_FX.burstEveryMs;
        const size = 8 + rng() * 14;
        if (entry.style === 'shortCircuit') {
            const color = highContrast ? '#FFFFFF' : '#7FF6FF';
            pxLine(ctx, x, y, x + size, y - size * 0.5, color, 1);
            pxLine(ctx, x + size, y - size * 0.5, x + size * 0.6, y + size * 0.6, color, 1);
            pxLine(ctx, x + size * 0.6, y + size * 0.6, x + size * 1.7, y + size * 0.4, color, 1);
        } else {
            pxDisk(ctx, x, y, size * (1 - k) * 0.7, highContrast ? '#FFFFFF' : '#FFE08A');
            pxRing(ctx, x, y, size * (0.5 + k), 1, highContrast ? '#FFFFFF' : '#FF8C00');
        }
    }
}

function drawDefeatShockwave(entry, k) {
    const { PX, pxRing, pxRect } = PixelArt;
    const highContrast = isHighContrast();
    pxRing(ctx, entry.x, entry.y, entry.radius * (1 + 2 * k), k < 0.5 ? 2 : 1, highContrast ? '#FFFFFF' : entry.boss.sensorColor);
    if (k > 0.85) return;
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + entry.seed * 6;
        const d = entry.radius * (0.6 + k * (1.4 + (i % 3) * 0.4));
        const color = highContrast ? '#FFFFFF' : (i % 2 ? entry.boss.hullColor : entry.boss.weaponColor);
        pxRect(ctx, entry.x + Math.cos(a) * d, entry.y + Math.sin(a) * d + k * k * 40, PX * 2, PX * 2, color);
    }
}

// Antes do estouro o corpo treme; depois cada estilo se desfaz de um jeito
const DEFEAT_STYLES = {
    shortCircuit(entry, sprite, k) {
        if (k < 0.5) {
            const squeeze = k / 0.5;
            PixelArt.blitCells(ctx, sprite, entry.x, entry.y, Math.round(sprite.width * (1 + 0.3 * squeeze)), Math.max(1, Math.round(sprite.height * (1 - squeeze))));
        } else {
            PixelArt.pxDisk(ctx, entry.x, entry.y, 12 * (1 - k) * 2, '#FFFFFF');
        }
    },
    debris(entry, sprite, k) {
        const halfW = Math.floor(sprite.width / 2);
        const halfH = Math.floor(sprite.height / 2);
        const turn = Math.round(k * 6) * (Math.PI / 8);
        ctx.save();
        ctx.globalAlpha *= 1 - k * 0.8;
        [[0, 0, -1, -1], [halfW, 0, 1, -1], [0, halfH, -1, 1], [halfW, halfH, 1, 1]].forEach(([sx, sy, dx, dy]) => {
            const reach = entry.radius * (0.5 + k * 1.6);
            blitSpritePart(ctx, sprite, sx, sy, halfW, halfH, entry.x + dx * reach, entry.y + dy * reach + k * k * 60, turn * dx);
        });
        ctx.restore();
    },
    smokeFade(entry, sprite, k) {
        ctx.save();
        ctx.globalAlpha *= Math.ceil((1 - k) * 8) / 8;
        PixelArt.blit(ctx, sprite, entry.x, entry.y);
        ctx.restore();
        for (let i = 0; i < 7; i++) {
            const a = i * 2.4 + entry.seed * 6;
            const r = entry.radius * (0.2 + k * 0.9);
            PixelArt.pxDither(ctx, entry.x + Math.cos(a) * r, entry.y + Math.sin(a) * r - k * 50, entry.radius * (0.25 + k * 0.2) * (1 - k * 0.5), i % 2 ? '#8C8C9C' : '#9B6DC8', 3);
        }
    },
    disintegrate(entry, sprite, k) {
        const PX = PixelArt.PX;
        const cut = Math.min(sprite.height, Math.floor(sprite.height * k));
        const rows = sprite.height - cut;
        if (rows > 0) {
            ctx.drawImage(sprite, 0, cut, sprite.width, rows, PixelArt.snap(entry.x - (sprite.width * PX) / 2),
                PixelArt.snap(entry.y - (sprite.height * PX) / 2) + cut * PX, sprite.width * PX, rows * PX);
        }
        const rng = seededRandom(entry.seed);
        const top = entry.y - (sprite.height * PX) / 2 + cut * PX;
        for (let i = 0; i < 28; i++) {
            const x = entry.x + (rng() - 0.5) * sprite.width * PX * 0.8;
            PixelArt.pxRect(ctx, x, top - rng() * 90 * k, PX * 2, PX * 2, isHighContrast() ? '#FFFFFF' : '#7CFF6B');
        }
    },
    collapse(entry, sprite, k) {
        const squash = Math.min(1, k * 1.3);
        if (k < 0.85) {
            PixelArt.blitCells(ctx, sprite, entry.x, entry.y + entry.radius * 0.3 * squash, Math.round(sprite.width * (1 + 0.35 * squash)), Math.max(2, Math.round(sprite.height * (1 - 0.8 * squash))));
        }
        for (let i = 0; i < 9; i++) {
            const a = (i / 9) * Math.PI * 2 + entry.seed * 6;
            const r = entry.radius * (0.4 + k * 1.3);
            PixelArt.pxDisk(ctx, entry.x + Math.cos(a) * r, entry.y + entry.radius * 0.4 + Math.sin(a) * r * 0.45, 10 * (1 - k), isHighContrast() ? '#FFFFFF' : entry.boss.weaponColor);
        }
    },
    implode(entry, sprite, k) {
        const shrink = Math.min(1, k * 1.6);
        if (shrink < 1) {
            PixelArt.blitCells(ctx, sprite, entry.x, entry.y, Math.max(1, Math.round(sprite.width * (1 - shrink))), Math.max(1, Math.round(sprite.height * (1 - shrink))));
        }
        for (let i = 0; i < 3; i++) {
            const r = entry.radius * 2 * Math.max(0, 1 - k * (1.4 + i * 0.3));
            if (r > 4) PixelArt.pxRing(ctx, entry.x, entry.y, r, 1, entry.boss.sensorColor);
        }
        if (k > 0.6) {
            PixelArt.pxDisk(ctx, entry.x, entry.y, entry.radius * 0.5 * (1 - (k - 0.6) / 0.4), '#12041F');
            PixelArt.pxRing(ctx, entry.x, entry.y, entry.radius * (k - 0.6) * 5, 1, '#FFFFFF');
        }
    }
};

function drawChaosFinale(entry, progress) {
    const layers = entry.boss.chaosLayers || (entry.boss.chaosLayers = bakeChaosLayers(entry.boss, 2, isHighContrast()));
    const reduced = fxReduced();
    const { pxDisk, pxRing, pxRect, PX } = PixelArt;
    const size = entry.boss.radius * 0.8;
    const step = Math.PI / 32;
    const spin = Math.round((entry.t * 0.012) / step) * step;
    const shiver = progress < 0.7 ? (Math.floor(entry.t / 50) % 2 ? PX : -PX) : 0;
    const x = entry.x + shiver;
    const y = entry.y;
    if (progress < 0.45) {
        PixelArt.blit(ctx, layers.tendrils[Math.floor(entry.t / 50) % layers.tendrils.length], x, y, spin);
        PixelArt.blit(ctx, layers.armour, x, y, spin);
    } else if (progress < 0.7) {
        const k = (progress - 0.45) / 0.25;
        ctx.save();
        ctx.globalAlpha *= 1 - k;
        PixelArt.blitCells(ctx, layers.armour, x, y, Math.round(layers.armour.width * (1 + 0.6 * k)), Math.round(layers.armour.height * (1 + 0.6 * k)), spin);
        ctx.restore();
        pxRing(ctx, x, y, size * (1.2 + ((entry.t / 200) % 1) * 1.5), 2, '#FF3B3B');
    }
    const shrink = progress > BOSS_DEFEAT_FX.victoryAt ? 1 - (progress - BOSS_DEFEAT_FX.victoryAt) / (1 - BOSS_DEFEAT_FX.victoryAt) : 1;
    if (shrink > 0.02) {
        PixelArt.blitCells(ctx, layers.core, x, y, Math.max(1, Math.round(layers.core.width * shrink)), Math.max(1, Math.round(layers.core.height * shrink)));
    }
    if (progress < 0.7) drawDefeatBursts(entry, progress, reduced ? 1 : 3);
    if (progress >= 0.7 && progress < BOSS_DEFEAT_FX.victoryAt) {
        if (reduced) pxRing(ctx, entry.x, y, size * 4, 3, '#FFFFFF');
        else pxDisk(ctx, entry.x, y, size * 4 * ((progress - 0.65) / 0.15), '#FFFFFF');
    }
    if (progress >= BOSS_DEFEAT_FX.victoryAt) {
        const k = (progress - BOSS_DEFEAT_FX.victoryAt) / (1 - BOSS_DEFEAT_FX.victoryAt);
        pxRing(ctx, entry.x, y, size * (1 + k * 6), 3, '#FFD700');
        for (let i = 0; i < 24; i++) {
            const a = (i / 24) * Math.PI * 2;
            const d = size * (0.8 + k * (3 + (i % 4)));
            pxRect(ctx, entry.x + Math.cos(a) * d, y + Math.sin(a) * d, PX * 2, PX * 2, i % 2 ? '#FFD700' : '#FFF4B0');
        }
    }
}

const BossDefeatFx = {
    entries: [],

    start(boss, options = {}) {
        const theme = boss.theme;
        const echo = !!options.echo;
        const style = echo ? 'implode' : (BOSS_DEFEAT_FX.styles[theme] || BOSS_DEFEAT_FX.styles.defaultSpace);
        const duration = echo ? BOSS_DEFEAT_FX.echoDurationMs : (style === 'chaosFinale' ? BOSS_DEFEAT_FX.finalDurationMs : BOSS_DEFEAT_FX.durationMs);
        this.entries.push({ boss, x: boss.x, y: boss.y, radius: boss.radius, theme, style, t: 0, duration, echo, popped: false, cheered: false, seed: (boss.paletteSeed || 0.5) % 1 });
        if (echo) {
            Sfx.playAt('chaos_echo_defeat', boss.x, boss.y);
            return;
        }
        Sfx.play(style === 'chaosFinale' ? 'chaos_defeat' : 'boss_defeat_rumble');
        Sfx.play(BOSS_DEFEAT_FX.voices[theme] || 'bd_mech');
    },

    update(dt) {
        for (const entry of this.entries) {
            entry.t += dt;
            const progress = entry.t / entry.duration;
            if (!entry.echo && progress < BOSS_DEFEAT_FX.popAt) HitFx.shake(80, 2);
            if (!entry.popped && progress >= BOSS_DEFEAT_FX.popAt) {
                entry.popped = true;
                if (!entry.echo) {
                    Sfx.play('boss_pop');
                    HitFx.shake(300, 2);
                }
            }
            if (entry.style === 'chaosFinale' && !entry.cheered && progress >= BOSS_DEFEAT_FX.victoryAt) {
                entry.cheered = true;
                Sfx.play('victory');
            }
        }
        this.entries = this.entries.filter((entry) => entry.t < entry.duration);
    },

    draw() {
        for (const entry of this.entries) {
            const progress = Math.min(1, entry.t / entry.duration);
            if (entry.style === 'chaosFinale') { drawChaosFinale(entry, progress); continue; }
            const sprite = defeatSprite(entry);
            const reduced = fxReduced();
            ctx.save();
            if (entry.echo) {
                ctx.globalAlpha *= 0.6;
                DEFEAT_STYLES.implode(entry, sprite, progress);
            } else if (progress < BOSS_DEFEAT_FX.popAt) {
                const shiver = reduced ? 0 : (Math.floor(entry.t / 50) % 2 ? 1 : -1) * PixelArt.PX * 2;
                const flash = !reduced && Math.floor(entry.t / BOSS_DEFEAT_FX.flashEveryMs) % 2 === 0;
                PixelArt.blit(ctx, flash ? HitFx.silhouette(sprite, '#FFFFFF') : sprite, entry.x + shiver, entry.y);
                drawDefeatBursts(entry, progress, reduced ? 1 : 2);
            } else {
                const k = (progress - BOSS_DEFEAT_FX.popAt) / (1 - BOSS_DEFEAT_FX.popAt);
                DEFEAT_STYLES[entry.style](entry, sprite, k);
                if (k < 0.15 && !reduced) PixelArt.pxDither(ctx, entry.x, entry.y, entry.radius * 1.4, '#FFFFFF', 2);
                drawDefeatShockwave(entry, k);
            }
            ctx.restore();
        }
    },

    reset() { this.entries = []; },

    get active() { return this.entries.length > 0; }
};
