// Tabela central de balanceamento. Altere os numeros do jogo aqui.
// Formulas de formato visual (tamanho de barreiras, particulas etc.) continuam junto do codigo que desenha.
function deepFreeze(object) {
    Object.values(object).forEach((value) => {
        if (value && typeof value === 'object') deepFreeze(value);
    });
    return Object.freeze(object);
}

const BALANCE = deepFreeze({
    player: {
        health: 100,
        damage: 20,
        projectileCount: 1,
        ammo: 15,
        speed: 5,
        maxSpeed: 12,
        shotInterval: 588,
        projectileSpeedMultiplier: 1.2,
        invincibleMs: 1800,
        expNeeded: 8,
        expNeededPerLevel: 3,
        damagePerLevel: 5,
        ammoRegenAmount: 2,
        ammoRegenMs: 3500
    },
    upgrades: {
        damage: 5,
        moveSpeed: 0.5,
        projectileSpeedMultiplier: 0.5,
        shotIntervalReduction: 25,
        minShotInterval: 16,
        ammo: 4,
        maxExtraExpBonus: 4,
        maxProjectiles: 5
    },
    killHeal: { kills: 35, amount: 15 },
    enemies: {
        // vida = health + healthEarly * min(onda - 1, 9) + healthLate * max(0, onda - 10)
        // dano = damage + damageStep * floor((onda - 1) / 5)
        classes: {
            comum: { health: 25, healthEarly: 4, healthLate: 6, damage: 15, damageStep: 3, speed: 1.0, attackCooldown: 2500, projectileSpeed: 2.8 },
            tanque: { health: 40, healthEarly: 10, healthLate: 14, damage: 18, damageStep: 4, speed: 0.7, attackCooldown: 3000, projectileSpeed: 2.4 },
            fragil: { health: 20, healthEarly: 4, healthLate: 5, damage: 17, damageStep: 5, speed: 1.2, attackCooldown: 1500, projectileSpeed: 5.4 }
        },
        spawnMix: { comum: 0.50, tanque: 0.25 }, // o restante e fragil
        themeSpeed: {
            drone: 0.95, robotSentinel: 0.9, spaceThief: 1.08, galacticPirate: 0.85, invaderAlien: 1.0,
            otherworldlyBeast: 0.8, intergalacticHunter: 1.05, universeSentinel: 0.75, voidWarrior: 0.95, voidBeast: 0.85
        },
        minHealth: 25,
        extraAttackCooldownMs: 1000,
        speedPerWave: 0.015,
        speedScale: 1.25,
        lateWave: 15,
        lateWaveSpeedMultiplier: 1.2,
        offscreenSpeedMultiplier: 2.6,
        expValue: 1
    },
    boss: {
        health: 700,
        healthPerBoss: 700,
        damage: 35,
        damageStep: 4,
        speed: 0.7 * 1.35,
        attackCooldown: 2400,
        projectileSpeed: 4.8,
        expValue: 50,
        deathExplosionDamage: 100,
        // Resistencia (% do dano ignorado): cai em pontos percentuais com o tempo
        resistance: { start: 90, step: 5, everyMs: 3000 }
    },
    chaosLord: { health: 15000, damage: 50 },
    // Habilidades especiais dos chefes (tempos em ms, velocidades em px por quadro)
    bossAbilities: {
        openingDelayMs: 2500,
        gapMs: 1400,
        minTelegraphMs: 500,
        onScreenMargin: 80,
        maxSummonsPerBoss: 6,
        maxHazards: 40,
        chaos: { phaseAt: [0.66, 0.33], transitionMs: 1800, cooldownScale: [1, 0.85, 0.7], transitionPush: 8, echo: { health: 2500, radiusScale: 0.75 } },
        droneSwarm: { cooldownMs: 12000, telegraphMs: 900, count: 3, health: 30, cap: 4 },
        droneSpiral: { cooldownMs: 9000, telegraphMs: 700, arms: 2, shots: 18, durationMs: 1500, turn: 0.35, speed: 2.6, radius: 7.5, damage: 12 },
        bastion: { cooldownMs: 18000, telegraphMs: 1000, count: 2, distance: 140, health: 120, multiplier: 0.3, durationMs: 9000 },
        sweepCannon: { cooldownMs: 10000, telegraphMs: 1100, lockMs: 300, beamMs: 450, length: 900, halfWidth: 14, damage: 22 },
        shadowStrike: { cooldownMs: 11000, telegraphMs: 600, fadingDamageMultiplier: 0.5, markMs: 800, behind: 110, radius: 120, arc: Math.PI * 5 / 9, damage: 24 },
        hook: { cooldownMs: 9000, telegraphMs: 700, speed: 6, radius: 9, damage: 8, chainMs: 1400, warnLength: 520, stealFraction: 0.35, stealMin: 3 },
        barrage: { cooldownMs: 10000, telegraphMs: 1100, count: 6, spread: 160, radius: 64, staggerMs: 150, damage: 24 },
        boarding: { cooldownMs: 12000, telegraphMs: 900, chainTelegraphMs: 900, dashes: 1, length: 520, speed: 0.84, recoverMs: 600 },
        tractor: { cooldownMs: 13000, telegraphMs: 900, channelMs: 2200, range: 520, strength: 1.6, endRadius: 140, endDamage: 20 },
        invasion: { cooldownMs: 8000, telegraphMs: 700, rings: 3, bullets: 20, gap: 4, intervalMs: 450, speed: 2.4, radius: 7.5, damage: 14 },
        brood: { cooldownMs: 14000, telegraphMs: 800, count: 3, distance: 120, eggHealth: 60, hatchMs: 1800, cubHealth: 70, cap: 6 },
        beastCharge: { cooldownMs: 12000, telegraphMs: 800, chainTelegraphMs: 600, dashes: 2, length: 480, speed: 0.84, recoverMs: 800 },
        mark: { cooldownMs: 9000, telegraphMs: 1300, trackMs: 1300, lockMs: 450, radius: 55, damage: 32, beamMs: 150 },
        nets: { cooldownMs: 12000, telegraphMs: 600, count: 3, minDistance: 90, maxDistance: 200, armMs: 800, lifeMs: 9000, triggerRadius: 34, paralyzeMs: 900, damage: 10, max: 6 },
        grandBastion: { cooldownMs: 20000, telegraphMs: 1000, count: 3, distance: 170, health: 220, multiplier: 0.2, durationMs: 10000 },
        lances: { cooldownMs: 11000, telegraphMs: 1200, beams: 3, sweep: Math.PI * 7 / 18, sweepMs: 1600, length: 760, halfWidth: 12, damage: 26 },
        voidStep: { cooldownMs: 8500, telegraphMs: 900, chainTelegraphMs: 700, distance: 150, fadeMs: 300, radius: 100, damage: 28 },
        voidBlades: { cooldownMs: 7500, telegraphMs: 600, count: 5, spread: 0.5, speed: 1.2, maxSpeed: 6.5, accel: 0.12, radius: 10, damage: 20 },
        devour: { cooldownMs: 10000, telegraphMs: 800, count: 4, spread: 160, radius: 70, lifeMs: 6000, slowFactor: 0.5, slowMs: 400, damage: 8, tickMs: 1000 },
        roar: { cooldownMs: 11000, telegraphMs: 700, channelMs: 1500, range: 480, strength: 1.2, endRadius: 0, endDamage: 0 },
        chaosBarrage: { cooldownMs: 9000, telegraphMs: 900, arms: 4, shots: 40, durationMs: 2000, turn: 0.17, speed: 2.8, radius: 9, damage: 16 },
        chaosRifts: { cooldownMs: 11000, telegraphMs: 1100, count: 8, spread: 220, radius: 70, staggerMs: 140, damage: 26 },
        chaosRays: { cooldownMs: 13000, telegraphMs: 1300, beams: 4, sweep: Math.PI * 7 / 18, sweepMs: 1800, length: 820, halfWidth: 14, damage: 28 },
        chaosStep: { cooldownMs: 10000, telegraphMs: 900, chainTelegraphMs: 700, distance: 170, fadeMs: 300, radius: 120, damage: 30 },
        collapse: { cooldownMs: 15000, telegraphMs: 900, channelMs: 1800, range: 600, strength: 1.8, endRadius: 180, endDamage: 30 }
    },
    waves: {
        baseCountSolo: 12,
        baseCountCoop: 17,
        countGrowth: 1.1,
        clearDelayMs: 1400,
        finalWave: 50,
        bossEvery: 5,
        // Da faixa mais alta para a mais baixa
        spawnBands: [
            { from: 5, batch: 4, interval: 500 },
            { from: 2, batch: 2, interval: 600 },
            { from: 1, batch: 1, interval: 700 }
        ]
    },
    ammoDrops: { intervalMs: 4000, maxSolo: 3, maxCoop: 5 },
    abilityDamage: {
        lethal_shot: 35,
        plasma_explosion: 20,
        tactical_boomerang: 17,
        gravitational_orb: 4,
        laser_slash: 15,
        push: 20,
        tornado_grenade: 7,
        zap: 13
    },
    abilityIntervalMs: {
        push: 4800,
        plasma_explosion: 4400,
        lethal_shot: 4200,
        zap: 3300,
        tactical_boomerang: 4200,
        tornado_grenade: 6600,
        laser_slash: 3000
    },
    gadgetCooldownMs: { impulse: 3000, repair: 20000, asteroid_belt: 13500, temporal_dilator: 22000 },
    defaultGadgetCooldownMs: 12000,
    impulse: { dashMs: 500, upgradedDashMultiplier: 5, flightFireRateMultiplier: 2, steerTurnRadPerSec: 2.4, postSpeedBonus: 0.25, postSpeedMs: 2000 },
    temporalDilator: { speedBoostMultiplier: 1.75 },
    ammoCollector: { ammoPerKill: 1 },
    coop: { reviveMs: 3000, reviveRadius: 90, reviveHealthFraction: 0.5, reviveInvulnerabilityMs: 3000 }
});

// Faixa de surgimento (tamanho do lote e intervalo) usada na onda informada
function getSpawnBandForWave(wave) {
    const bands = BALANCE.waves.spawnBands;
    return bands.find((band) => wave >= band.from) || bands[bands.length - 1];
}
