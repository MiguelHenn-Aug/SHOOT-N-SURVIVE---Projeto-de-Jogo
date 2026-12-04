// Habilidades especiais dos chefes: agendador, arquetipos de ataque, perigos no chao
// e animacoes proprias de cada habilidade. Os numeros ficam em BALANCE.bossAbilities.

// Perigos independentes do chefe (zonas, armadilhas, pocas, efeitos de impacto)
let bossHazards = [];

// Cada entrada: id unico, arquetipo, chave de numeros em BALANCE.bossAbilities e pose do modelo
const kitEntry = (id, archetype, cfg, pose) => ({ id, archetype, cfg, pose });

const BOSS_KITS = deepFreeze({
    drone: [kitEntry('swarm', 'summon', 'droneSwarm', 'bays_open'), kitEntry('spiral', 'spiral', 'droneSpiral', 'charge')],
    robotSentinel: [kitEntry('bastion', 'pylons', 'bastion', 'emit'), kitEntry('sweep_cannon', 'cannon', 'sweepCannon', 'vents')],
    spaceThief: [kitEntry('shadow_strike', 'shadow', 'shadowStrike', 'cloak'), kitEntry('hook', 'hook', 'hook', 'grapple')],
    galacticPirate: [kitEntry('barrage', 'artillery', 'barrage', 'broadside'), kitEntry('boarding', 'dash', 'boarding', 'hooks')],
    invaderAlien: [kitEntry('tractor', 'tractor', 'tractor', 'tractor'), kitEntry('invasion', 'rings', 'invasion', 'rim')],
    otherworldlyBeast: [kitEntry('brood', 'brood', 'brood', 'brood'), kitEntry('beast_charge', 'dash', 'beastCharge', 'charge')],
    intergalacticHunter: [kitEntry('mark', 'mark', 'mark', 'aim'), kitEntry('nets', 'traps', 'nets', 'throw')],
    universeSentinel: [kitEntry('grand_bastion', 'pylons', 'grandBastion', 'bastion'), kitEntry('lances', 'beams', 'lances', 'gaze')],
    voidWarrior: [kitEntry('void_step', 'blink', 'voidStep', 'step'), kitEntry('void_blades', 'blades', 'voidBlades', 'raise')],
    voidBeast: [kitEntry('devour', 'pools', 'devour', 'open'), kitEntry('roar', 'tractor', 'roar', 'roar')],
    // O chefe final acumula as fases
    chaosLord: {
        phases: [
            [kitEntry('chaos_barrage', 'spiral', 'chaosBarrage', 'spin'), kitEntry('chaos_rifts', 'artillery', 'chaosRifts', 'idle')],
            [kitEntry('chaos_rays', 'beams', 'chaosRays', 'idle')],
            [kitEntry('chaos_step', 'blink', 'chaosStep', 'idle'), kitEntry('collapse', 'tractor', 'collapse', 'idle')]
        ]
    }
});

// Som de cada troca de etapa, por arquetipo ('start' = aviso, 'tick' = disparo repetido)
const BOSS_STAGE_SFX = deepFreeze({
    summon: { start: 'bs_summon_tele', 'telegraph>recover': 'bs_summon_pop' },
    spiral: { start: 'bs_charge', 'telegraph>execute': 'bs_spiral_burst', tick: 'bs_spiral_tick' },
    pylons: { start: 'bs_pylon_tele', 'telegraph>recover': 'bs_pylon_deploy' },
    cannon: { start: 'bs_lockon', 'telegraph>execute': 'bs_cannon_fire' },
    shadow: { start: 'bs_fade_out', 'telegraph>mark': 'bs_mark_tick', 'mark>recover': 'bs_shadow_slash' },
    hook: { start: 'bs_chain_rattle', 'telegraph>execute': 'bs_hook_throw' },
    artillery: { start: 'bs_broadside' },
    dash: { start: 'bs_rev', 'telegraph>execute': 'bs_dash', 'execute>telegraph': 'bs_rev_short', 'execute>recover': 'bs_slam' },
    tractor: { start: 'bs_tractor_tele', 'telegraph>execute': 'bs_tractor_hum', 'execute>recover': 'bs_slam' },
    rings: { start: 'bs_rings_tele', tick: 'bs_ring_pulse' },
    brood: { start: 'bs_brood_tele', 'telegraph>recover': 'bs_egg_lay' },
    mark: { start: 'bs_sonar', 'telegraph>lock': 'bs_lock', 'lock>recover': 'bs_snipe' },
    traps: { start: 'bs_net_throw', 'telegraph>recover': 'bs_net_land' },
    beams: { start: 'bs_beam_charge', 'telegraph>execute': 'bs_beam_sweep' },
    blink: { start: 'bs_rift_open', 'telegraph>execute': 'bs_vanish', 'execute>telegraph': 'bs_blink_land', 'execute>recover': 'bs_blink_land' },
    blades: { start: 'bs_blade_raise', 'telegraph>recover': 'bs_blade_throw' },
    pools: { start: 'bs_pool_tele' }
});

// Tom (semitons) e camada extra de cada habilidade, para diferenciar as que dividem arquetipo
const BOSS_SFX_VOICE = deepFreeze({
    swarm: { pitch: 7 }, spiral: { pitch: 7 }, bastion: { pitch: 0 }, sweep_cannon: { pitch: 0 },
    shadow_strike: { pitch: 2 }, hook: { pitch: 0 }, barrage: { pitch: 0 }, boarding: { pitch: 0, layer: 'bs_layer_chains' },
    tractor: { pitch: 5, layer: 'bs_layer_ufo' }, invasion: { pitch: 3 }, brood: { pitch: -3 }, beast_charge: { pitch: -5, layer: 'bs_layer_growl' },
    mark: { pitch: 0 }, nets: { pitch: 2 }, grand_bastion: { pitch: -3, layer: 'bs_layer_choir' }, lances: { pitch: 3 },
    void_step: { pitch: 0 }, void_blades: { pitch: 0 }, devour: { pitch: -5 }, roar: { pitch: -7, layer: 'bs_layer_growl' },
    chaos_barrage: { pitch: -5, layer: 'bs_layer_chaos' }, chaos_rifts: { pitch: -7, layer: 'bs_layer_chaos' },
    chaos_rays: { pitch: -4, layer: 'bs_layer_chaos' }, chaos_step: { pitch: -5, layer: 'bs_layer_chaos' }, collapse: { pitch: -12, layer: 'bs_layer_chaos' }
});

function playBossCastSfx(boss, cast, event) {
    // o rugido nao termina em pancada: nao causa dano no fim
    if (event === 'execute>recover' && cast.entry.archetype === 'tractor' && !(BALANCE.bossAbilities[cast.entry.cfg].endDamage > 0)) return;
    const id = BOSS_STAGE_SFX[cast.entry.archetype][event];
    if (!id) return;
    const voice = BOSS_SFX_VOICE[cast.id] || { pitch: 0 };
    Sfx.playAt(id, boss.x, boss.y, { pitch: voice.pitch });
    if (event === 'start' && voice.layer) Sfx.playAt(voice.layer, boss.x, boss.y);
}

function getBossKit(boss) {
    if (boss.theme === 'chaosLord') {
        const phase = boss.bossAI ? boss.bossAI.phase : 0;
        return BOSS_KITS.chaosLord.phases.slice(0, phase + 1).flat();
    }
    return BOSS_KITS[boss.theme] || [];
}

// ---------- auxiliares ----------
function bossTargets() {
    return players.filter((p) => p && !p.isDowned && p.health > 0);
}

function nearestBossTarget(boss) {
    let best = null;
    let bestDistance = Infinity;
    for (const player of bossTargets()) {
        const d = distance(boss.x, boss.y, player.x, player.y);
        if (d < bestDistance) { best = player; bestDistance = d; }
    }
    return best;
}

function clampToBossWorld(x, y, pad = 20) {
    return {
        x: Math.max(pad, Math.min(worldWidth - pad, x)),
        y: Math.max(pad, Math.min(worldHeight - pad, y))
    };
}

function bossDamagePlayer(player, amount) {
    if (!(amount > 0) || player.isDowned || player.health <= 0) return;
    player.takeDamage(amount);
    updateUI();
}

function hitPlayersCircle(x, y, radius, damage, hitSet = null) {
    for (const player of bossTargets()) {
        if (hitSet && hitSet.has(player)) continue;
        if (distance(x, y, player.x, player.y) > radius + player.radius) continue;
        if (hitSet) hitSet.add(player);
        bossDamagePlayer(player, damage);
    }
}

function hitPlayersSegment(x0, y0, x1, y1, halfWidth, damage, hitSet = null) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const lengthSquared = dx * dx + dy * dy || 1;
    for (const player of bossTargets()) {
        if (hitSet && hitSet.has(player)) continue;
        const t = Math.max(0, Math.min(1, ((player.x - x0) * dx + (player.y - y0) * dy) / lengthSquared));
        if (distance(player.x, player.y, x0 + dx * t, y0 + dy * t) > halfWidth + player.radius) continue;
        if (hitSet) hitSet.add(player);
        bossDamagePlayer(player, damage);
    }
}

function hitPlayersSector(x, y, radius, angle, spread, damage, hitSet = null) {
    for (const player of bossTargets()) {
        if (hitSet && hitSet.has(player)) continue;
        if (distance(x, y, player.x, player.y) > radius + player.radius) continue;
        const delta = normalizeAngle(Math.atan2(player.y - y, player.x - x) - angle);
        if (Math.abs(delta) > spread / 2) continue;
        if (hitSet) hitSet.add(player);
        bossDamagePlayer(player, damage);
    }
}

function pullPlayers(x, y, range, strength) {
    for (const player of bossTargets()) {
        const d = distance(x, y, player.x, player.y);
        if (d > range || d < 1) continue;
        player.applyStatusEffect({ type: 'push', powerX: ((x - player.x) / d) * strength, powerY: ((y - player.y) / d) * strength });
    }
}

function spawnEnemyProjectile(x, y, angle, options) {
    const projectile = {
        x, y, angle,
        radius: options.radius,
        speed: options.speed,
        damage: options.damage,
        color: options.color,
        type: 'enemy_projectile',
        isBasicProjectile: false,
        player: null,
        enemiesHit: new Set(),
        isDuplicate: false,
        spawnTime: Date.now(),
        trailPoints: [],
        maxTrailPoints: 4
    };
    if (options.accel) { projectile.accel = options.accel; projectile.maxSpeed = options.maxSpeed; }
    if (options.onHitPlayer) { projectile.onHitPlayer = options.onHitPlayer; projectile.owner = options.owner; }
    projectiles.push(projectile);
    return projectile;
}

function livingSummons(boss) {
    return enemies.filter((e) => !e.isDead && e.summonOwner === boss);
}

function spawnSummon(boss, spec) {
    const capped = !spec.ignoreCap;
    if (capped && livingSummons(boss).length >= BALANCE.bossAbilities.maxSummonsPerBoss) return null;
    const spot = clampToBossWorld(spec.x, spec.y, 30);
    const options = { summon: true };
    ['theme', 'variant', 'model', 'isStatic', 'health', 'damage', 'title', 'radiusScale'].forEach((key) => {
        if (spec[key] !== undefined) options[key] = spec[key];
    });
    const summon = new Enemy(spot.x, spot.y, !!spec.isBoss, spec.subtype || 'normal', options);
    summon.summonOwner = boss;
    enemies.push(summon);
    bossPoof(spot.x, spot.y, summon.sensorColor);
    return summon;
}

function addBossHazard(hazard) {
    if (bossHazards.length >= BALANCE.bossAbilities.maxHazards) bossHazards.shift();
    hazard.t = 0;
    bossHazards.push(hazard);
    return hazard;
}

function bossImpact(x, y, radius, color = '#FF8C00') {
    addBossHazard({ type: 'impact', x, y, radius, color, duration: 220 });
}

function bossPoof(x, y, color) {
    for (let i = 0; i < 8; i++) {
        if (!shouldSpawnVisualParticle()) continue;
        particles.push({
            x, y,
            radius: Math.random() * 3 + 2,
            color,
            alpha: 1,
            decay: 0.03 + Math.random() * 0.02,
            speedX: (Math.random() - 0.5) * 3,
            speedY: (Math.random() - 0.5) * 3,
            isTrailDamage: false,
            hitEnemies: new Set()
        });
    }
}

function setCastStage(cast, stage) {
    cast.stage = stage;
    cast.t = 0;
}

// Fim padrao: espera a recuperacao e libera o chefe
function recoverDone(cast, duration = 300) {
    return cast.stage === 'recover' && cast.t >= duration;
}

function castSquash(cast, amount, period = 120) {
    const on = Math.floor(cast.t / period) % 2 === 0;
    cast.visual.squashW = on ? amount : 0;
    cast.visual.squashH = on ? -amount : 0;
}

// ---------- desenho dos avisos ----------
function bossDangerColor() {
    return isHighContrast() ? '#FFFFFF' : '#FF4646';
}

function warnBlink(progress) {
    return progress > 0.75 && Math.floor(backgroundAnimationTime / 70) % 2 === 0;
}

function warnCircle(x, y, radius, progress) {
    const color = bossDangerColor();
    const p = Math.max(0, Math.min(1, progress));
    PixelArt.pxDither(ctx, x, y, radius * p, PixelArt.rgba(color, 0.55), 4);
    PixelArt.pxRing(ctx, x, y, radius, 1, color, [3, 2], backgroundAnimationTime / 90);
    if (warnBlink(p)) PixelArt.pxRing(ctx, x, y, radius, 2, color);
}

function warnLane(x, y, angle, length, halfWidth, progress) {
    const color = bossDangerColor();
    const p = Math.max(0, Math.min(1, progress));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = PixelArt.rgba(color, 0.22);
    ctx.fillRect(0, -halfWidth * p, length, halfWidth * 2 * p);
    ctx.fillStyle = color;
    const solid = warnBlink(p);
    for (let d = 0; d < length; d += solid ? 12 : 30) {
        ctx.fillRect(d, -halfWidth, solid ? 12 : 18, 3);
        ctx.fillRect(d, halfWidth - 3, solid ? 12 : 18, 3);
    }
    ctx.restore();
}

function drawBeam(x, y, angle, length, halfWidth, color) {
    const flicker = Math.floor(backgroundAnimationTime / 50) % 2 ? 3 : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = PixelArt.rgba(color, 0.45);
    ctx.fillRect(0, -halfWidth - flicker, length, (halfWidth + flicker) * 2);
    ctx.fillStyle = color;
    ctx.fillRect(0, -halfWidth * 0.65, length, halfWidth * 1.3);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, -halfWidth * 0.25, length, Math.max(3, halfWidth * 0.5));
    ctx.restore();
}

// ---------- arquetipos ----------
// start(boss, cast, cfg) prepara o aviso; update devolve true quando a habilidade acaba
const BOSS_ARCHETYPES = {
    summon: {
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                castSquash(cast, 1);
                if (cast.t < cfg.telegraphMs) return false;
                const alive = livingSummons(boss).filter((e) => !e.isStatic).length;
                const count = Math.max(0, Math.min(cfg.count, cfg.cap - alive));
                for (let i = 0; i < count; i++) {
                    const a = (Math.PI * 2 * i) / cfg.count + Math.random();
                    spawnSummon(boss, {
                        x: boss.x + Math.cos(a) * (boss.radius + 40),
                        y: boss.y + Math.sin(a) * (boss.radius + 40),
                        subtype: 'fragil', variant: 'atirador', theme: boss.theme, health: cfg.health
                    });
                }
                setCastStage(cast, 'recover');
            }
            return recoverDone(cast);
        },
        drawOver(boss, cast, cfg) {
            if (cast.stage !== 'telegraph') return;
            PixelArt.pxRing(ctx, boss.x, boss.y, boss.radius * (1.6 - 0.5 * (cast.t / cfg.telegraphMs)), 1, boss.sensorColor, [2, 3], backgroundAnimationTime / 60);
        }
    },

    spiral: {
        start(boss, cast) {
            const target = nearestBossTarget(boss);
            cast.data.angle = target ? Math.atan2(target.y - boss.y, target.x - boss.x) : 0;
            cast.data.fired = 0;
            cast.rooted = true;
        },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                cast.visual.dx = Math.floor(cast.t / 40) % 2 ? 3 : -3;
                if (cast.t >= cfg.telegraphMs) setCastStage(cast, 'execute');
                return false;
            }
            if (cast.stage === 'execute') {
                const due = Math.min(cfg.shots, Math.floor((cast.t / cfg.durationMs) * cfg.shots) + 1);
                while (cast.data.fired < due) {
                    for (let arm = 0; arm < cfg.arms; arm++) {
                        const angle = cast.data.angle + cast.data.fired * cfg.turn + (Math.PI * 2 * arm) / cfg.arms;
                        spawnEnemyProjectile(boss.x + Math.cos(angle) * boss.radius * 0.8, boss.y + Math.sin(angle) * boss.radius * 0.8, angle,
                            { radius: cfg.radius, speed: cfg.speed, damage: cfg.damage, color: boss.sensorColor });
                    }
                    cast.data.fired++;
                    playBossCastSfx(boss, cast, 'tick');
                }
                castSquash(cast, 1, 80);
                if (cast.t >= cfg.durationMs) setCastStage(cast, 'recover');
                return false;
            }
            return recoverDone(cast);
        },
        drawOver(boss, cast, cfg) {
            if (cast.stage !== 'telegraph') return;
            const p = cast.t / cfg.telegraphMs;
            for (let arm = 0; arm < cfg.arms; arm++) {
                const a = cast.data.angle + (Math.PI * 2 * arm) / cfg.arms;
                warnLane(boss.x, boss.y, a, boss.radius + 130 * p, 6, p);
            }
        }
    },

    pylons: {
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                castSquash(cast, 1, 160);
                if (cast.t < cfg.telegraphMs) return false;
                for (const [dx, dy] of cast.data.spots) {
                    const pylon = spawnSummon(boss, {
                        x: boss.x + dx, y: boss.y + dy, model: 'pylon', isStatic: true,
                        theme: boss.theme, health: cfg.health, damage: 0
                    });
                    if (pylon) { pylon.expireMs = cfg.durationMs; pylon.shieldMultiplier = cfg.multiplier; }
                }
                setCastStage(cast, 'recover');
            }
            return recoverDone(cast);
        },
        start(boss, cast, cfg) {
            cast.data.spots = [];
            for (let i = 0; i < cfg.count; i++) {
                const a = (Math.PI * 2 * i) / cfg.count;
                cast.data.spots.push([Math.cos(a) * cfg.distance, Math.sin(a) * cfg.distance]);
            }
        },
        drawUnder(boss, cast, cfg) {
            if (cast.stage !== 'telegraph') return;
            for (const [dx, dy] of cast.data.spots) {
                const spot = clampToBossWorld(boss.x + dx, boss.y + dy, 30);
                PixelArt.pxRing(ctx, spot.x, spot.y, 34, 1, boss.sensorColor, [2, 2], backgroundAnimationTime / 70);
                PixelArt.pxDither(ctx, spot.x, spot.y, 34 * (cast.t / cfg.telegraphMs), PixelArt.rgba(boss.sensorColor, 0.5), 4);
            }
        }
    },

    cannon: {
        start(boss, cast) {
            const target = nearestBossTarget(boss);
            cast.data.angle = target ? Math.atan2(target.y - boss.y, target.x - boss.x) : 0;
            cast.data.hit = new Set();
            cast.rooted = true;
        },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                const target = nearestBossTarget(boss);
                if (target && cast.t < cfg.telegraphMs - cfg.lockMs) cast.data.angle = Math.atan2(target.y - boss.y, target.x - boss.x);
                castSquash(cast, 1, 140);
                if (cast.t >= cfg.telegraphMs) setCastStage(cast, 'execute');
                return false;
            }
            if (cast.stage === 'execute') {
                const a = cast.data.angle;
                hitPlayersSegment(boss.x, boss.y, boss.x + Math.cos(a) * cfg.length, boss.y + Math.sin(a) * cfg.length, cfg.halfWidth, cfg.damage, cast.data.hit);
                cast.visual.dx = -Math.cos(a) * 9;
                cast.visual.dy = -Math.sin(a) * 9;
                if (cast.t >= cfg.beamMs) setCastStage(cast, 'recover');
                return false;
            }
            return recoverDone(cast);
        },
        drawUnder(boss, cast, cfg) {
            if (cast.stage === 'telegraph') warnLane(boss.x, boss.y, cast.data.angle, cfg.length, cfg.halfWidth, cast.t / cfg.telegraphMs);
        },
        drawOver(boss, cast, cfg) {
            if (cast.stage === 'execute') drawBeam(boss.x, boss.y, cast.data.angle, cfg.length, cfg.halfWidth, '#FF7A1A');
        }
    },

    // Some, marca um ponto atras do alvo e reaparece cortando
    shadow: {
        start(boss, cast) { cast.data.hit = new Set(); cast.rooted = true; },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') { // desaparecendo
                cast.dmgMult = cfg.fadingDamageMultiplier;
                cast.noContact = true;
                cast.visual.alpha = Math.max(0.15, 1 - cast.t / cfg.telegraphMs);
                if (cast.t >= cfg.telegraphMs) {
                    const target = nearestBossTarget(boss);
                    if (!target) return true;
                    const away = Math.atan2(target.y - boss.y, target.x - boss.x);
                    cast.data.spot = clampToBossWorld(target.x + Math.cos(away) * cfg.behind, target.y + Math.sin(away) * cfg.behind, boss.radius * 0.5);
                    cast.data.angle = Math.atan2(target.y - cast.data.spot.y, target.x - cast.data.spot.x);
                    setCastStage(cast, 'mark');
                }
                return false;
            }
            if (cast.stage === 'mark') {
                cast.visual.alpha = 0;
                cast.noContact = true;
                cast.dmgMult = 0;
                if (cast.t >= cfg.markMs) {
                    boss.x = cast.data.spot.x;
                    boss.y = cast.data.spot.y;
                    cast.dmgMult = 1;
                    cast.noContact = false;
                    cast.visual.alpha = 1;
                    hitPlayersSector(boss.x, boss.y, cfg.radius, cast.data.angle, cfg.arc, cfg.damage, cast.data.hit);
                    setCastStage(cast, 'recover');
                }
                return false;
            }
            cast.visual.squashW = cast.t < 160 ? 3 : 0;
            return recoverDone(cast, 400);
        },
        drawUnder(boss, cast, cfg) {
            if (cast.stage !== 'mark') return;
            const { x, y } = cast.data.spot;
            const color = bossDangerColor();
            const p = cast.t / cfg.markMs;
            PixelArt.pxLine(ctx, x - 24, y - 24, x + 24, y + 24, color, 2);
            PixelArt.pxLine(ctx, x + 24, y - 24, x - 24, y + 24, color, 2);
            PixelArt.pxAnnularSector(ctx, x, y, 0, cfg.radius * p, cast.data.angle - cfg.arc / 2, cast.data.angle + cfg.arc / 2, PixelArt.rgba(color, 0.28));
            PixelArt.pxArc(ctx, x, y, cfg.radius, cast.data.angle - cfg.arc / 2, cast.data.angle + cfg.arc / 2, color, 1);
        },
        drawOver(boss, cast, cfg) {
            if (cast.stage !== 'recover' || cast.t > 220) return;
            const sweep = Math.min(1, cast.t / 140);
            const from = cast.data.angle - cfg.arc / 2;
            PixelArt.pxArc(ctx, boss.x, boss.y, cfg.radius, from, from + cfg.arc * sweep, '#FFFFFF', 4);
            PixelArt.pxArc(ctx, boss.x, boss.y, cfg.radius - 14, from, from + cfg.arc * sweep, boss.weaponColor, 3);
        }
    },

    hook: {
        start(boss, cast) {
            const target = nearestBossTarget(boss);
            cast.data.angle = target ? Math.atan2(target.y - boss.y, target.x - boss.x) : 0;
            cast.rooted = true;
        },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                cast.visual.dx = -Math.cos(cast.data.angle) * 9 * (cast.t / cfg.telegraphMs);
                cast.visual.dy = -Math.sin(cast.data.angle) * 9 * (cast.t / cfg.telegraphMs);
                if (cast.t >= cfg.telegraphMs) {
                    cast.data.projectile = spawnEnemyProjectile(boss.x, boss.y, cast.data.angle,
                        { radius: cfg.radius, speed: cfg.speed, damage: cfg.damage, color: boss.weaponColor, onHitPlayer: 'steal_ammo', owner: boss });
                    setCastStage(cast, 'execute');
                }
                return false;
            }
            if (cast.stage === 'execute') {
                cast.visual.dx = Math.cos(cast.data.angle) * 9;
                cast.visual.dy = Math.sin(cast.data.angle) * 9;
                if (cast.t >= cfg.chainMs || !projectiles.includes(cast.data.projectile)) setCastStage(cast, 'recover');
                return false;
            }
            return recoverDone(cast);
        },
        drawUnder(boss, cast, cfg) {
            if (cast.stage === 'telegraph') warnLane(boss.x, boss.y, cast.data.angle, cfg.warnLength, cfg.radius, cast.t / cfg.telegraphMs);
        },
        drawOver(boss, cast) {
            if (cast.stage !== 'execute') return;
            const hook = cast.data.projectile;
            const links = Math.floor(distance(boss.x, boss.y, hook.x, hook.y) / 14);
            for (let i = 1; i < links; i++) {
                PixelArt.pxRect(ctx, boss.x + ((hook.x - boss.x) * i) / links, boss.y + ((hook.y - boss.y) * i) / links, 6, 6, i % 2 ? '#C8C8D8' : '#6E6E86');
            }
        }
    },

    // Bombardeio: zonas independentes com aviso proprio
    artillery: {
        start(boss, cast, cfg) {
            const targets = bossTargets();
            for (let i = 0; i < cfg.count && targets.length; i++) {
                const target = targets[i % targets.length];
                const spread = i < targets.length ? 0 : cfg.spread;
                const a = Math.random() * Math.PI * 2;
                const r = Math.random() * spread;
                const spot = clampToBossWorld(target.x + Math.cos(a) * r, target.y + Math.sin(a) * r);
                addBossHazard({ type: 'zone', owner: boss, x: spot.x, y: spot.y, radius: cfg.radius, damage: cfg.damage, telegraphMs: cfg.telegraphMs, delay: i * cfg.staggerMs });
            }
        },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                // um coice a cada disparo
                const kick = cfg.staggerMs > 0 && cast.t < cfg.count * cfg.staggerMs ? (cast.t % cfg.staggerMs) / cfg.staggerMs : 1;
                cast.visual.squashW = kick < 0.4 ? 2 : 0;
                cast.visual.squashH = kick < 0.4 ? -2 : 0;
                if (cast.t >= cfg.telegraphMs) setCastStage(cast, 'recover');
                return false;
            }
            return recoverDone(cast, cfg.count * cfg.staggerMs);
        }
    },

    dash: {
        start(boss, cast, cfg) {
            cast.rooted = true;
            cast.data.count = 0;
            cast.data.telegraphMs = cfg.telegraphMs;
            BOSS_ARCHETYPES.dash.aim(boss, cast);
        },
        aim(boss, cast) {
            const target = nearestBossTarget(boss);
            cast.data.angle = target ? Math.atan2(target.y - boss.y, target.x - boss.x) : 0;
            cast.data.travelled = 0;
            cast.data.trail = [];
        },
        update(boss, cast, cfg, dt) {
            if (cast.stage === 'telegraph') {
                const pull = Math.min(1, cast.t / cast.data.telegraphMs) * 12;
                cast.visual.dx = -Math.cos(cast.data.angle) * pull;
                cast.visual.dy = -Math.sin(cast.data.angle) * pull;
                if (cast.t >= cast.data.telegraphMs) setCastStage(cast, 'execute');
                return false;
            }
            if (cast.stage === 'execute') {
                const step = Math.min(cfg.speed * dt, cfg.length - cast.data.travelled);
                cast.data.trail.unshift({ x: boss.x, y: boss.y });
                cast.data.trail.length = Math.min(cast.data.trail.length, 4);
                const next = clampToBossWorld(boss.x + Math.cos(cast.data.angle) * step, boss.y + Math.sin(cast.data.angle) * step, 20);
                boss.x = next.x;
                boss.y = next.y;
                cast.data.travelled += step;
                cast.visual.ghosts = cast.data.trail.map((p, i) => ({ x: p.x, y: p.y, alpha: 0.45 - i * 0.1 }));
                if (cast.data.travelled >= cfg.length) {
                    cast.data.count++;
                    if (cast.data.count < cfg.dashes) {
                        cast.data.telegraphMs = cfg.chainTelegraphMs;
                        BOSS_ARCHETYPES.dash.aim(boss, cast);
                        setCastStage(cast, 'telegraph');
                    } else {
                        bossImpact(boss.x, boss.y, boss.radius);
                        setCastStage(cast, 'recover');
                    }
                }
                return false;
            }
            cast.visual.squashW = cast.t < 200 ? 4 : 0;
            cast.visual.squashH = cast.t < 200 ? -4 : 0;
            return recoverDone(cast, cfg.recoverMs);
        },
        drawUnder(boss, cast, cfg) {
            if (cast.stage === 'telegraph') warnLane(boss.x, boss.y, cast.data.angle, cfg.length, boss.radius, cast.t / cast.data.telegraphMs);
        }
    },

    tractor: {
        start(boss, cast) { cast.rooted = true; },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                castSquash(cast, 1);
                if (cast.t >= cfg.telegraphMs) setCastStage(cast, 'execute');
                return false;
            }
            if (cast.stage === 'execute') {
                pullPlayers(boss.x, boss.y, cfg.range, cfg.strength);
                cast.visual.dy = Math.floor(cast.t / 100) % 2 ? 3 : -3;
                if (cast.t >= cfg.channelMs) {
                    if (cfg.endDamage > 0) {
                        hitPlayersCircle(boss.x, boss.y, cfg.endRadius, cfg.endDamage);
                        bossImpact(boss.x, boss.y, cfg.endRadius);
                    }
                    setCastStage(cast, 'recover');
                }
                return false;
            }
            return recoverDone(cast);
        },
        drawUnder(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                PixelArt.pxRing(ctx, boss.x, boss.y, cfg.range, 1, boss.sensorColor, [4, 4], backgroundAnimationTime / 80);
                if (cfg.endDamage > 0) warnCircle(boss.x, boss.y, cfg.endRadius, cast.t / (cfg.telegraphMs + cfg.channelMs));
                return;
            }
            if (cast.stage !== 'execute') return;
            for (let i = 0; i < 4; i++) { // aneis encolhendo: direcao do puxao
                const k = 1 - ((backgroundAnimationTime / 900 + i / 4) % 1);
                PixelArt.pxRing(ctx, boss.x, boss.y, cfg.range * k, 1, PixelArt.rgba(boss.sensorColor, 0.75), [3, 3], i);
            }
            if (cfg.endDamage > 0) warnCircle(boss.x, boss.y, cfg.endRadius, (cfg.telegraphMs + cast.t) / (cfg.telegraphMs + cfg.channelMs));
        }
    },

    rings: {
        start(boss, cast) { cast.data.fired = 0; cast.rooted = true; },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                castSquash(cast, 1, 100);
                if (cast.t >= cfg.telegraphMs) setCastStage(cast, 'execute');
                return false;
            }
            if (cast.stage === 'execute') {
                if (cast.data.fired < cfg.rings && cast.t >= cast.data.fired * cfg.intervalMs) {
                    const target = nearestBossTarget(boss);
                    const aim = target ? Math.atan2(target.y - boss.y, target.x - boss.x) : 0;
                    const step = (Math.PI * 2) / cfg.bullets;
                    // brecha apontada para o alvo, alternando de lado a cada anel
                    const shift = cast.data.fired === 0 ? 0 : (cast.data.fired % 2 ? 1 : -1) * step * cfg.gap;
                    for (let i = 0; i < cfg.bullets; i++) {
                        const offset = i * step;
                        const fromGap = Math.min(offset, Math.PI * 2 - offset);
                        if (fromGap < (cfg.gap / 2) * step - 0.001) continue;
                        const angle = aim + shift + offset;
                        spawnEnemyProjectile(boss.x + Math.cos(angle) * boss.radius * 0.7, boss.y + Math.sin(angle) * boss.radius * 0.7, angle,
                            { radius: cfg.radius, speed: cfg.speed, damage: cfg.damage, color: boss.sensorColor });
                    }
                    cast.data.fired++;
                    playBossCastSfx(boss, cast, 'tick');
                }
                const since = cast.t % cfg.intervalMs;
                cast.visual.squashW = since < 150 ? 4 : 0;
                cast.visual.squashH = since < 150 ? -3 : 0;
                if (cast.t >= cfg.rings * cfg.intervalMs) setCastStage(cast, 'recover');
                return false;
            }
            return recoverDone(cast);
        },
        drawOver(boss, cast, cfg) {
            if (cast.stage !== 'telegraph') return;
            PixelArt.pxRing(ctx, boss.x, boss.y, boss.radius * (0.8 + cast.t / cfg.telegraphMs), 2, boss.sensorColor);
        }
    },

    brood: {
        start(boss, cast, cfg) {
            cast.data.spots = [];
            for (let i = 0; i < cfg.count; i++) {
                const a = Math.random() * Math.PI * 2;
                const r = boss.radius + Math.random() * cfg.distance * 0.5;
                cast.data.spots.push(clampToBossWorld(boss.x + Math.cos(a) * r, boss.y + Math.sin(a) * r, 30));
            }
        },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                castSquash(cast, 2, 150);
                if (cast.t < cfg.telegraphMs) return false;
                for (const spot of cast.data.spots) {
                    if (livingSummons(boss).length >= cfg.cap) break;
                    const egg = spawnSummon(boss, { x: spot.x, y: spot.y, model: 'egg', isStatic: true, theme: boss.theme, health: cfg.eggHealth, damage: 0 });
                    if (egg) { egg.hatchMs = cfg.hatchMs; egg.cubHealth = cfg.cubHealth; }
                }
                setCastStage(cast, 'recover');
            }
            return recoverDone(cast);
        },
        drawUnder(boss, cast, cfg) {
            if (cast.stage !== 'telegraph') return;
            for (const spot of cast.data.spots) PixelArt.pxRing(ctx, spot.x, spot.y, 28 * (cast.t / cfg.telegraphMs), 1, boss.sensorColor, [2, 2]);
        }
    },

    // Mira que persegue, trava e dispara
    mark: {
        start(boss, cast) {
            const target = nearestBossTarget(boss);
            cast.data.target = target;
            cast.data.spot = target ? { x: target.x, y: target.y } : { x: boss.x, y: boss.y };
        },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                const target = cast.data.target;
                if (target && !target.isDowned) cast.data.spot = { x: target.x, y: target.y };
                if (cast.t >= cfg.trackMs) setCastStage(cast, 'lock');
                return false;
            }
            if (cast.stage === 'lock') {
                castSquash(cast, 1, 90);
                if (cast.t >= cfg.lockMs) {
                    hitPlayersCircle(cast.data.spot.x, cast.data.spot.y, cfg.radius, cfg.damage);
                    bossImpact(cast.data.spot.x, cast.data.spot.y, cfg.radius);
                    setCastStage(cast, 'recover');
                }
                return false;
            }
            cast.visual.dy = cast.t < 120 ? 6 : 0;
            return recoverDone(cast, 350);
        },
        drawOver(boss, cast, cfg) {
            const spot = cast.data.spot;
            const color = bossDangerColor();
            if (cast.stage === 'recover') {
                if (cast.t < cfg.beamMs) {
                    drawBeam(boss.x, boss.y, Math.atan2(spot.y - boss.y, spot.x - boss.x), distance(boss.x, boss.y, spot.x, spot.y), 7, '#FF3B3B');
                }
                return;
            }
            const p = cast.stage === 'lock' ? 1 : cast.t / cfg.trackMs;
            const r = cfg.radius * (1.7 - 0.7 * p);
            PixelArt.pxRing(ctx, spot.x, spot.y, r, 1, color);
            [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => PixelArt.pxLine(ctx, spot.x + dx * r * 0.55, spot.y + dy * r * 0.55, spot.x + dx * r * 1.3, spot.y + dy * r * 1.3, color, 1));
            if (cast.stage === 'lock') warnCircle(spot.x, spot.y, cfg.radius, 0.8 + 0.2 * (cast.t / cfg.lockMs));
            PixelArt.pxLine(ctx, boss.x, boss.y, spot.x, spot.y, PixelArt.rgba(color, 0.4), 1);
        }
    },

    traps: {
        start(boss, cast, cfg) {
            const target = nearestBossTarget(boss) || boss;
            const base = Math.random() * Math.PI * 2;
            cast.data.spots = [];
            for (let i = 0; i < cfg.count; i++) {
                const a = base + (Math.PI * 2 * i) / cfg.count;
                const r = cfg.minDistance + Math.random() * (cfg.maxDistance - cfg.minDistance);
                cast.data.spots.push(clampToBossWorld(target.x + Math.cos(a) * r, target.y + Math.sin(a) * r));
            }
        },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                cast.visual.squashH = Math.floor(cast.t / 200) % 2 ? 2 : -1;
                if (cast.t < cfg.telegraphMs) return false;
                for (const spot of cast.data.spots) {
                    const own = bossHazards.filter((h) => h.type === 'trap' && h.owner === boss);
                    if (own.length >= cfg.max) bossHazards.splice(bossHazards.indexOf(own[0]), 1);
                    addBossHazard({ type: 'trap', owner: boss, x: spot.x, y: spot.y, radius: cfg.triggerRadius, armMs: cfg.armMs, lifeMs: cfg.lifeMs, paralyzeMs: cfg.paralyzeMs, damage: cfg.damage });
                }
                setCastStage(cast, 'recover');
            }
            return recoverDone(cast);
        },
        drawOver(boss, cast, cfg) {
            if (cast.stage !== 'telegraph') return;
            const p = cast.t / cfg.telegraphMs;
            for (const spot of cast.data.spots) { // redes arremessadas em arco
                const x = boss.x + (spot.x - boss.x) * p;
                const y = boss.y + (spot.y - boss.y) * p - Math.sin(p * Math.PI) * 90;
                PixelArt.pxRing(ctx, x, y, 12, 1, boss.weaponColor);
                PixelArt.pxRing(ctx, spot.x, spot.y, cfg.triggerRadius, 1, bossDangerColor(), [1, 3]);
            }
        }
    },

    // Raios que varrem em volta do chefe
    beams: {
        start(boss, cast) {
            const target = nearestBossTarget(boss);
            cast.data.base = target ? Math.atan2(target.y - boss.y, target.x - boss.x) : 0;
            boss.bossAI.sweepSign = -(boss.bossAI.sweepSign || -1);
            cast.data.sign = boss.bossAI.sweepSign;
            cast.data.hit = [];
            cast.rooted = true;
        },
        angles(cast, cfg) {
            const progress = cast.stage === 'execute' ? Math.min(1, cast.t / cfg.sweepMs) : 0;
            return Array.from({ length: cfg.beams }, (_, i) => cast.data.base + (Math.PI * 2 * i) / cfg.beams + cast.data.sign * cfg.sweep * progress);
        },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                castSquash(cast, 1, 150);
                if (cast.t >= cfg.telegraphMs) setCastStage(cast, 'execute');
                return false;
            }
            if (cast.stage === 'execute') {
                BOSS_ARCHETYPES.beams.angles(cast, cfg).forEach((a, i) => {
                    if (!cast.data.hit[i]) cast.data.hit[i] = new Set();
                    hitPlayersSegment(boss.x, boss.y, boss.x + Math.cos(a) * cfg.length, boss.y + Math.sin(a) * cfg.length, cfg.halfWidth, cfg.damage, cast.data.hit[i]);
                });
                cast.visual.squashW = 2;
                if (cast.t >= cfg.sweepMs) setCastStage(cast, 'recover');
                return false;
            }
            return recoverDone(cast, 400);
        },
        drawUnder(boss, cast, cfg) {
            if (cast.stage !== 'telegraph') return;
            BOSS_ARCHETYPES.beams.angles(cast, cfg).forEach((a) => {
                warnLane(boss.x, boss.y, a, cfg.length, cfg.halfWidth, cast.t / cfg.telegraphMs);
                PixelArt.pxArc(ctx, boss.x, boss.y, cfg.length * 0.4, a, a + cast.data.sign * cfg.sweep, bossDangerColor(), 1);
            });
        },
        drawOver(boss, cast, cfg) {
            if (cast.stage !== 'execute') return;
            BOSS_ARCHETYPES.beams.angles(cast, cfg).forEach((a) => drawBeam(boss.x, boss.y, a, cfg.length, cfg.halfWidth, boss.sensorColor));
        }
    },

    // Abre uma fenda perto do alvo e reaparece com uma onda de choque
    blink: {
        start(boss, cast, cfg) {
            cast.rooted = true;
            cast.data.jumps = 0;
            cast.data.telegraphMs = cfg.telegraphMs;
            BOSS_ARCHETYPES.blink.openRift(boss, cast, cfg);
        },
        openRift(boss, cast, cfg) {
            const target = nearestBossTarget(boss) || boss;
            const a = Math.random() * Math.PI * 2;
            cast.data.spot = clampToBossWorld(target.x + Math.cos(a) * cfg.distance, target.y + Math.sin(a) * cfg.distance, boss.radius * 0.5);
        },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                castSquash(cast, 1);
                if (cast.t >= cast.data.telegraphMs) setCastStage(cast, 'execute');
                return false;
            }
            if (cast.stage === 'execute') {
                const k = Math.min(1, cast.t / cfg.fadeMs);
                cast.visual.alpha = 1 - k;
                cast.visual.squashW = -Math.round(k * 6);
                cast.visual.squashH = Math.round(k * 8);
                cast.noContact = true;
                if (cast.t >= cfg.fadeMs) {
                    boss.x = cast.data.spot.x;
                    boss.y = cast.data.spot.y;
                    cast.noContact = false;
                    cast.visual = { alpha: 1 };
                    hitPlayersCircle(boss.x, boss.y, cfg.radius, cfg.damage);
                    bossImpact(boss.x, boss.y, cfg.radius);
                    cast.data.jumps++;
                    if (cast.data.jumps === 1 && cfg.chainTelegraphMs && boss.health < boss.maxHealth * 0.5) {
                        cast.data.telegraphMs = cfg.chainTelegraphMs;
                        BOSS_ARCHETYPES.blink.openRift(boss, cast, cfg);
                        setCastStage(cast, 'telegraph');
                    } else {
                        setCastStage(cast, 'recover');
                    }
                }
                return false;
            }
            cast.visual.squashW = cast.t < 180 ? 5 : 0;
            cast.visual.squashH = cast.t < 180 ? -4 : 0;
            return recoverDone(cast, 400);
        },
        drawUnder(boss, cast, cfg) {
            if (cast.stage === 'recover') return;
            const { x, y } = cast.data.spot;
            const p = cast.stage === 'execute' ? 1 : cast.t / cast.data.telegraphMs;
            PixelArt.pxDisk(ctx, x, y, 36 * p, '#12041F');
            PixelArt.pxEllipseRing(ctx, x, y, 46 * p, 20 * p, backgroundAnimationTime / 300, boss.sensorColor, 1);
            warnCircle(x, y, cfg.radius, p);
        }
    },

    blades: {
        start(boss, cast) {
            const target = nearestBossTarget(boss);
            cast.data.angle = target ? Math.atan2(target.y - boss.y, target.x - boss.x) : 0;
        },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                const target = nearestBossTarget(boss);
                if (target) cast.data.angle = Math.atan2(target.y - boss.y, target.x - boss.x);
                cast.visual.squashH = Math.round((cast.t / cfg.telegraphMs) * 4);
                if (cast.t < cfg.telegraphMs) return false;
                for (let i = 0; i < cfg.count; i++) {
                    const angle = cast.data.angle + (i / (cfg.count - 1) - 0.5) * cfg.spread * 2;
                    spawnEnemyProjectile(boss.x, boss.y, angle,
                        { radius: cfg.radius, speed: cfg.speed, damage: cfg.damage, color: boss.sensorColor, accel: cfg.accel, maxSpeed: cfg.maxSpeed });
                }
                setCastStage(cast, 'recover');
            }
            cast.visual.squashH = cast.t < 150 ? -4 : 0;
            cast.visual.squashW = cast.t < 150 ? 4 : 0;
            return recoverDone(cast);
        },
        drawOver(boss, cast, cfg) {
            if (cast.stage !== 'telegraph') return;
            const p = cast.t / cfg.telegraphMs;
            for (let i = 0; i < cfg.count; i++) {
                const a = cast.data.angle + (i / (cfg.count - 1) - 0.5) * cfg.spread * 2;
                PixelArt.pxLine(ctx, boss.x + Math.cos(a) * boss.radius, boss.y + Math.sin(a) * boss.radius,
                    boss.x + Math.cos(a) * (boss.radius + 150 * p), boss.y + Math.sin(a) * (boss.radius + 150 * p), PixelArt.rgba(bossDangerColor(), 0.7), 1);
                PixelArt.pxArc(ctx, boss.x + Math.cos(a) * boss.radius, boss.y + Math.sin(a) * boss.radius, 16, a - 1.2, a + 1.2, boss.sensorColor, 2);
            }
        }
    },

    pools: {
        start(boss, cast, cfg) {
            const targets = bossTargets();
            for (let i = 0; i < cfg.count && targets.length; i++) {
                const target = targets[i % targets.length];
                const a = Math.random() * Math.PI * 2;
                const r = i < targets.length ? 0 : cfg.radius + Math.random() * cfg.spread;
                const spot = clampToBossWorld(target.x + Math.cos(a) * r, target.y + Math.sin(a) * r);
                addBossHazard({ type: 'pool', owner: boss, x: spot.x, y: spot.y, radius: cfg.radius, telegraphMs: cfg.telegraphMs, lifeMs: cfg.lifeMs, damage: cfg.damage, tickMs: cfg.tickMs, slowMs: cfg.slowMs, slowFactor: cfg.slowFactor, tick: cfg.tickMs });
            }
        },
        update(boss, cast, cfg) {
            if (cast.stage === 'telegraph') {
                castSquash(cast, 2, 130);
                if (cast.t >= cfg.telegraphMs) setCastStage(cast, 'recover');
                return false;
            }
            return recoverDone(cast);
        }
    }
};

// ---------- perigos ----------
// Devolve true quando o perigo deve ser removido
function updateBossHazard(hazard, dt) {
    if (hazard.owner && hazard.owner.isDead) return true;
    if (hazard.type === 'zone') {
        if (hazard.delay > 0) {
            hazard.delay -= dt;
            return false;
        }
        if (!hazard.whistled) { hazard.whistled = true; Sfx.playAt('bs_zone_whistle', hazard.x, hazard.y); }
    }
    hazard.t += dt;
    switch (hazard.type) {
        case 'zone':
            if (hazard.t < hazard.telegraphMs) return false;
            Sfx.playAt('bs_zone_boom', hazard.x, hazard.y, { pitch: hazard.owner && hazard.owner.theme === 'chaosLord' ? -5 : 0 });
            hitPlayersCircle(hazard.x, hazard.y, hazard.radius, hazard.damage);
            bossImpact(hazard.x, hazard.y, hazard.radius);
            return true;
        case 'trap': {
            if (hazard.t < hazard.armMs) return false;
            const caught = bossTargets().find((p) => distance(hazard.x, hazard.y, p.x, p.y) <= hazard.radius + p.radius);
            if (caught) {
                Sfx.playAt('bs_trap_snap', hazard.x, hazard.y);
                caught.applyStatusEffect({ type: 'paralyze', duration: hazard.paralyzeMs });
                bossDamagePlayer(caught, hazard.damage);
                bossImpact(hazard.x, hazard.y, hazard.radius, '#C8FF8C');
                return true;
            }
            return hazard.t >= hazard.armMs + hazard.lifeMs;
        }
        case 'pool': {
            if (hazard.t < hazard.telegraphMs) return false;
            if (!hazard.opened) { hazard.opened = true; Sfx.playAt('bs_pool_open', hazard.x, hazard.y); }
            hazard.tick += dt;
            const inside = bossTargets().filter((p) => distance(hazard.x, hazard.y, p.x, p.y) <= hazard.radius + p.radius * 0.3);
            inside.forEach((p) => p.applyStatusEffect({ type: 'slow', duration: hazard.slowMs, factor: hazard.slowFactor }));
            if (inside.length && hazard.tick >= hazard.tickMs) {
                hazard.tick = 0;
                inside.forEach((p) => bossDamagePlayer(p, hazard.damage));
            }
            return hazard.t >= hazard.telegraphMs + hazard.lifeMs;
        }
        default:
            return hazard.t >= hazard.duration;
    }
}

function drawBossHazard(hazard, over) {
    if (hazard.type === 'impact') {
        if (!over) return;
        const k = hazard.t / hazard.duration;
        if (k < 0.25) PixelArt.pxDither(ctx, hazard.x, hazard.y, hazard.radius, '#FFFFFF', 2);
        PixelArt.pxRing(ctx, hazard.x, hazard.y, hazard.radius * (0.7 + 0.45 * k), k < 0.5 ? 3 : 1, hazard.color);
        return;
    }
    if (over) return;
    if (hazard.type === 'zone') {
        if (hazard.delay > 0) return;
        warnCircle(hazard.x, hazard.y, hazard.radius, hazard.t / hazard.telegraphMs);
        const fall = 1 - hazard.t / hazard.telegraphMs;
        PixelArt.pxDisk(ctx, hazard.x, hazard.y - fall * 220, 9, '#FFB347');
    } else if (hazard.type === 'trap') {
        const armed = hazard.t >= hazard.armMs;
        const color = armed ? bossDangerColor() : '#8C8C8C';
        const r = hazard.radius;
        PixelArt.pxRing(ctx, hazard.x, hazard.y, r, 1, color, armed ? undefined : [2, 2]);
        PixelArt.pxLine(ctx, hazard.x - r * 0.7, hazard.y - r * 0.7, hazard.x + r * 0.7, hazard.y + r * 0.7, color, 1);
        PixelArt.pxLine(ctx, hazard.x + r * 0.7, hazard.y - r * 0.7, hazard.x - r * 0.7, hazard.y + r * 0.7, color, 1);
        PixelArt.pxRing(ctx, hazard.x, hazard.y, r * 0.5, 1, color);
    } else if (hazard.type === 'pool') {
        if (hazard.t < hazard.telegraphMs) {
            warnCircle(hazard.x, hazard.y, hazard.radius, hazard.t / hazard.telegraphMs);
            return;
        }
        PixelArt.pxDisk(ctx, hazard.x, hazard.y, hazard.radius, 'rgba(30, 4, 46, 0.78)');
        PixelArt.pxRing(ctx, hazard.x, hazard.y, hazard.radius, 1, '#9B4DFF', [3, 2], backgroundAnimationTime / 100);
        for (let i = 0; i < 5; i++) {
            const a = i * 2.4 + backgroundAnimationTime / 700;
            const r = hazard.radius * (0.2 + 0.15 * i);
            PixelArt.pxRect(ctx, hazard.x + Math.cos(a) * r, hazard.y + Math.sin(a) * r, 6, 6, '#C58CFF');
        }
    }
}

// ---------- agendador ----------
const BossAbilities = {
    ensureState(boss) {
        if (!boss.bossAI) {
            boss.bossAI = {
                cooldowns: {}, active: null, openingT: 0, gapT: 0, phase: 0, transitionT: 0,
                echoSummoned: false, stolenAmmo: 0, sweepSign: -1, rooted: false, noContact: false
            };
        }
        return boss.bossAI;
    },

    update(deltaTime) {
        const dt = deltaTime * getTemporalDilatorSpeedMultiplier();
        for (const enemy of enemies.slice()) {
            if (enemy.isBoss && !enemy.isDead) this.updateBoss(enemy, dt);
        }
        this.updateSummons(dt);
        if (dt > 0) bossHazards = bossHazards.filter((hazard) => !updateBossHazard(hazard, dt));
    },

    isOnScreen(boss) {
        const margin = BALANCE.bossAbilities.onScreenMargin;
        return boss.x >= window.viewLeft - margin && boss.x <= window.viewRight + margin
            && boss.y >= window.viewTop - margin && boss.y <= window.viewBottom + margin;
    },

    updateBoss(boss, dt) {
        const rules = BALANCE.bossAbilities;
        const ai = this.ensureState(boss);
        if (boss.paralyzed || boss.attachedToPush || dt <= 0) return;
        if (boss.theme === 'chaosLord') this.updateChaosPhase(boss);
        if (ai.transitionT > 0) {
            ai.transitionT = Math.max(0, ai.transitionT - dt);
            return;
        }
        if (ai.active) {
            this.updateCast(boss, dt);
            return;
        }
        if (!bossTargets().length) return;
        if (ai.openingT < rules.openingDelayMs) {
            if (this.isOnScreen(boss)) ai.openingT += dt;
            return;
        }
        Object.keys(ai.cooldowns).forEach((id) => { ai.cooldowns[id] = Math.max(0, ai.cooldowns[id] - dt); });
        if (ai.gapT > 0) {
            ai.gapT -= dt;
            return;
        }
        if (!this.isOnScreen(boss)) return;
        const ready = getBossKit(boss).filter((entry) => !ai.cooldowns[entry.id]);
        if (ready.length) this.startCast(boss, ready[Math.floor(Math.random() * ready.length)]);
    },

    startCast(boss, entry) {
        const ai = this.ensureState(boss);
        const cfg = BALANCE.bossAbilities[entry.cfg];
        const cast = { id: entry.id, entry, stage: 'telegraph', t: 0, data: {}, pose: entry.pose, visual: {}, rooted: false, noContact: false, dmgMult: 1 };
        ai.active = cast;
        const archetype = BOSS_ARCHETYPES[entry.archetype];
        if (archetype.start) archetype.start(boss, cast, cfg);
        ai.rooted = cast.rooted;
        boss.resetAttackAnim();
        playBossCastSfx(boss, cast, 'start');
        return cast;
    },

    updateCast(boss, dt) {
        const ai = boss.bossAI;
        const cast = ai.active;
        const cfg = BALANCE.bossAbilities[cast.entry.cfg];
        cast.t += dt;
        cast.visual = {};
        cast.noContact = false;
        cast.dmgMult = 1;
        const from = cast.stage;
        const done = BOSS_ARCHETYPES[cast.entry.archetype].update(boss, cast, cfg, dt);
        if (cast.stage !== from) playBossCastSfx(boss, cast, `${from}>${cast.stage}`);
        ai.rooted = cast.rooted;
        ai.noContact = cast.noContact;
        if (done) this.endCast(boss);
    },

    endCast(boss) {
        const ai = boss.bossAI;
        if (!ai.active) return;
        const cfg = BALANCE.bossAbilities[ai.active.entry.cfg];
        const scale = boss.theme === 'chaosLord' ? BALANCE.bossAbilities.chaos.cooldownScale[ai.phase] : 1;
        ai.cooldowns[ai.active.id] = cfg.cooldownMs * scale;
        ai.gapT = BALANCE.bossAbilities.gapMs;
        ai.active = null;
        ai.rooted = false;
        ai.noContact = false;
    },

    updateChaosPhase(boss) {
        const rules = BALANCE.bossAbilities.chaos;
        const ai = boss.bossAI;
        const ratio = boss.health / boss.maxHealth;
        const phase = ratio < rules.phaseAt[1] ? 2 : (ratio < rules.phaseAt[0] ? 1 : 0);
        if (phase <= ai.phase) return;
        ai.phase = phase;
        ai.active = null;
        ai.rooted = false;
        ai.noContact = false;
        ai.gapT = BALANCE.bossAbilities.gapMs;
        ai.transitionT = rules.transitionMs;
        bossHazards = bossHazards.filter((hazard) => hazard.owner !== boss);
        projectiles = projectiles.filter((p) => p.type !== 'enemy_projectile');
        for (const player of bossTargets()) {
            const a = Math.atan2(player.y - boss.y, player.x - boss.x);
            player.applyStatusEffect({ type: 'push', powerX: Math.cos(a) * rules.transitionPush, powerY: Math.sin(a) * rules.transitionPush });
        }
        bossImpact(boss.x, boss.y, boss.radius * 3, '#FF3B3B');
        Sfx.play(phase >= 2 ? 'chaos_phase_2' : 'chaos_phase');
        HitFx.shake(400, 2);
        if (phase >= 2 && !ai.echoSummoned) {
            ai.echoSummoned = true;
            const echo = rules.echo;
            spawnSummon(boss, {
                x: boss.x + boss.radius * 2.5, y: boss.y, isBoss: true, theme: 'voidBeast',
                health: echo.health, title: 'ECO: A BESTA SOMBRIA', radiusScale: echo.radiusScale, ignoreCap: true
            });
            Sfx.play('chaos_echo');
        }
    },

    // Torres expiram e ovos chocam
    updateSummons(dt) {
        if (dt <= 0) return;
        for (const summon of enemies.slice()) {
            if (summon.isDead || !summon.isSummon) continue;
            if (summon.expireMs !== undefined) {
                summon.expireMs -= dt;
                if (summon.expireMs <= 0) { summon.isDead = true; bossPoof(summon.x, summon.y, summon.sensorColor); Sfx.playAt('bs_pylon_down', summon.x, summon.y); }
            }
            if (summon.hatchMs !== undefined && !summon.paralyzed) {
                summon.hatchMs -= dt;
                if (summon.hatchMs <= 0) {
                    summon.isDead = true;
                    Sfx.playAt('bs_hatch', summon.x, summon.y);
                    spawnSummon(summon.summonOwner, { x: summon.x, y: summon.y, subtype: 'normal', variant: 'normal', theme: summon.theme, health: summon.cubHealth });
                }
            }
        }
    },

    shieldPylons(boss) {
        return enemies.filter((e) => !e.isDead && e.summonOwner === boss && e.shieldMultiplier !== undefined);
    },

    damageTakenMultiplier(enemy) {
        const ai = enemy.bossAI;
        if (!ai) return 1;
        if (ai.transitionT > 0) return 0;
        let multiplier = ai.active ? ai.active.dmgMult : 1;
        const pylons = this.shieldPylons(enemy);
        if (pylons.length) multiplier *= pylons[0].shieldMultiplier;
        return multiplier;
    },

    onProjectileHitPlayer(projectile, player) {
        const boss = projectile.owner;
        if (projectile.onHitPlayer !== 'steal_ammo' || !boss || boss.isDead) return;
        if (player.gadgetState && player.gadgetState.immuneShieldActive) return;
        const cfg = BALANCE.bossAbilities.hook;
        const amount = Math.min(player.ammo, Math.max(cfg.stealMin, Math.floor(player.ammo * cfg.stealFraction)));
        if (amount <= 0) return;
        player.ammo -= amount;
        this.ensureState(boss).stolenAmmo += amount;
        Sfx.playAt('bs_hook_steal', player.x, player.y);
        updateUI();
    },

    onBossDefeated(boss) {
        for (const summon of livingSummons(boss)) {
            summon.isDead = true;
            if (summon.isBoss) BossDefeatFx.start(summon, { echo: true });
            bossPoof(summon.x, summon.y, summon.sensorColor);
        }
        bossHazards = bossHazards.filter((hazard) => hazard.owner !== boss);
        const ai = boss.bossAI;
        if (ai && ai.stolenAmmo > 0) {
            ai.stolenAmmo = 0;
            ammoDrops.push({
                x: boss.x, y: boss.y, radius: Math.round(18 * 1.75 * 1.1), valueType: 'full',
                borderColor: 'rgba(255, 255, 0, 1)', valueLabel: '+100%', spawnTime: Date.now(), spawnAnimDuration: 260, duration: 15000
            });
        }
        if (ai) ai.active = null;
    },

    onSummonDefeated(enemy) {
        enemy.isDead = true;
        Sfx.playAt(enemy.shieldMultiplier !== undefined ? 'bs_pylon_down' : 'summon_pop', enemy.x, enemy.y);
        if (enemy.isBoss) BossDefeatFx.start(enemy, { echo: true });
        bossPoof(enemy.x, enemy.y, enemy.sensorColor);
        // O eco e um chefe invocado: leva as proprias criaturas e perigos junto
        if (enemy.isBoss) this.onBossDefeated(enemy);
    },

    reset() {
        bossHazards = [];
    },

    getBodyOffset(enemy) {
        const cast = enemy.bossAI && enemy.bossAI.active;
        if (!cast) return { pose: 'idle' };
        return Object.assign({ pose: cast.pose }, cast.visual);
    },

    drawUnder() {
        for (const hazard of bossHazards) drawBossHazard(hazard, false);
        for (const boss of enemies) {
            const cast = !boss.isDead && boss.bossAI && boss.bossAI.active;
            if (!cast) continue;
            const archetype = BOSS_ARCHETYPES[cast.entry.archetype];
            if (archetype.drawUnder) archetype.drawUnder(boss, cast, BALANCE.bossAbilities[cast.entry.cfg]);
        }
    },

    drawOver() {
        for (const boss of enemies) {
            if (boss.isDead || !boss.bossAI) continue;
            for (const pylon of this.shieldPylons(boss)) {
                PixelArt.pxLine(ctx, pylon.x, pylon.y - pylon.radius, boss.x, boss.y, PixelArt.rgba(pylon.sensorColor, 0.6), 1);
            }
            if (this.shieldPylons(boss).length) PixelArt.pxRing(ctx, boss.x, boss.y, boss.radius * 1.25, 1, '#7FE8FF', [4, 2], backgroundAnimationTime / 90);
            if (boss.bossAI.transitionT > 0) {
                const k = (backgroundAnimationTime / 300) % 1;
                PixelArt.pxRing(ctx, boss.x, boss.y, boss.radius * (1 + k * 1.6), 2, '#FF3B3B');
                PixelArt.pxRing(ctx, boss.x, boss.y, boss.radius * 1.15, 1, '#FFFFFF', [3, 2], backgroundAnimationTime / 60);
            }
            const cast = boss.bossAI.active;
            if (!cast) continue;
            const archetype = BOSS_ARCHETYPES[cast.entry.archetype];
            if (archetype.drawOver) archetype.drawOver(boss, cast, BALANCE.bossAbilities[cast.entry.cfg]);
        }
        for (const hazard of bossHazards) drawBossHazard(hazard, true);
    }
};
