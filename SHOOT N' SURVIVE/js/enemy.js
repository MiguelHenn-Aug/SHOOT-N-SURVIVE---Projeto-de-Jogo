const DEBUG_MODE = new URLSearchParams(location.search).has('debug');
function debugLog(...args) { if (DEBUG_MODE) console.log(...args); }

// Tema do inimigo conforme a onda (mantido em sincronia com o construtor de Enemy)
function getEnemyThemeForWave(wave) {
    if (wave < 1) return 'defaultSpace';
    if (wave <= 5) return 'drone';
    if (wave <= 10) return 'robotSentinel';
    if (wave <= 15) return 'spaceThief';
    if (wave <= 20) return 'galacticPirate';
    if (wave <= 25) return 'invaderAlien';
    if (wave <= 30) return 'otherworldlyBeast';
    if (wave <= 35) return 'intergalacticHunter';
    if (wave <= 40) return 'universeSentinel';
    if (wave <= 45) return 'voidWarrior';
    if (wave <= 49) return 'voidBeast';
    if (wave === 50) return 'chaosLord';
    return 'defaultSpace';
}

// Atributos base (vida/dano/velocidade/recarga/projétil) de inimigos comuns por classe e onda
function getEnemyClassBaseStats(enemyClass, wave) {
    const stats = BALANCE.enemies.classes[enemyClass] || BALANCE.enemies.classes.comum;
    const waveFactor = Math.max(0, wave - 1);
    return {
        health: stats.health + Math.min(waveFactor, 9) * stats.healthEarly + Math.max(0, wave - 10) * stats.healthLate,
        damage: stats.damage + Math.floor(waveFactor / 5) * stats.damageStep,
        speed: stats.speed,
        attackCooldown: stats.attackCooldown,
        projectileSpeed: stats.projectileSpeed
    };
}

// Multiplicador de velocidade por tema (inimigos comuns)
function getThemeSpeedMultiplier(theme) {
    return BALANCE.enemies.themeSpeed[theme] || 1;
}

// Escalamento final compartilhado pelo construtor de Enemy e por estimateCommonEnemyStats.
// (Nesta versão a vida do inimigo não recebe contribuição do nível do jogador.)
function scaleEnemyHealth(baseHealth, playerLevelHealthContribution = 0) {
    return Math.max(BALANCE.enemies.minHealth, Math.floor(baseHealth + playerLevelHealthContribution));
}
function scaleEnemyDamage(baseDamage) {
    return Math.floor(baseDamage);
}

// Estimativa de um inimigo comum (classe 'comum') para a onda informada.
function estimateCommonEnemyStats(wave, highestPlayerLevel) {
    const base = getEnemyClassBaseStats('comum', wave);
    return {
        health: scaleEnemyHealth(base.health, 0),
        damage: scaleEnemyDamage(base.damage)
    };
}

class Enemy {
            constructor(x, y, isBoss = false, subtype = 'normal', options = {}) {
                this.x = x;
                this.y = y;
                this.id = Date.now() + Math.random();
                this.isBoss = isBoss;
                this.type = isBoss ? 'boss' : 'normal';
                this.subtype = isBoss ? 'boss' : subtype;
                this.expValue = isBoss ? BALANCE.boss.expValue : BALANCE.enemies.expValue;
                this.lastHitProjectileColor = 'rgba(150, 150, 150, 0.8)'; // Default impact color
                this.animationTimer = Math.random() * 1000; // Still used for random starting positions of static elements
                this.paralyzed = false;
                this.paralyzeTimer = 0;
                this.paralyzeDuration = 1500; // 1.5 seconds paralysis
                this.originalX = x; // Store original position for collision check after push
                this.originalY = y;
                this.isOrbCaptured = false;
                this.orbCapturingEffect = null;
                this.attachedToPush = false;
                this.attachedBarrierEffect = null;
                this.barrierOffsetY = 0;
                // Slow status applied by effects like venom pools
                this.slowed = false;
                this.slowTimer = 0;
                this.slowDuration = 0;
                this.slowFactor = 1;
                this.damagePopup = null;

                // Boss summons and structures
                this.isSummon = !!options.summon;
                this.isStatic = !!options.isStatic;
                this.model = options.model || null;
                if (this.isSummon) this.expValue = 0;
                // Attack animation state (visual only)
                this.facing = Math.PI / 2;
                this.anim = { state: 'idle', t: 0 };
                this.contactAnimT = 0;
                this.contactAngle = 0;
                this.shieldBreakT = 0;
                this.bossAI = null;

                // Determine enemy class and variant for non-boss enemies
                this.enemyClass = isBoss ? 'boss' : (this.subtype === 'tank' ? 'tanque' : (this.subtype === 'fragil' ? 'fragil' : 'comum'));
                this.variant = 'normal';
                if (!isBoss) {
                    if (this.enemyClass === 'tanque') {
                        this.variant = Math.random() < 0.333 ? 'resistente' : 'normal';
                    } else if (this.enemyClass === 'fragil') {
                        const fragileRoll = Math.random();
                        if (fragileRoll < 0.5) {
                            this.variant = 'atirador';
                        } else if (fragileRoll < 0.75) {
                            this.variant = 'dispersor';
                        } else {
                            this.variant = 'hiperativo';
                        }
                    } else {
                        this.variant = Math.random() < 0.5 ? 'escudeiro' : 'normal';
                    }
                }

                if (options.variant) this.variant = options.variant;

                // Updated enemy themes based on wave level
                this.theme = options.theme || getEnemyThemeForWave(waveLevel);
                if (this.theme === 'chaosLord') { // Final boss wave
                    this.isBoss = true; // Ensure it's a boss
                }

                // Colors: theme family, shifted by class and varied by a per-enemy seed
                this.paletteSeed = Math.random();
                Object.assign(this, makeEnemyPalette(this.theme, this.enemyClass, this.variant, this.paletteSeed, this.isBoss));

                // Base stats before subtype/boss adjustments
                let baseRadius, baseHealth, baseDamage, baseSpeed, attackCooldown, projectileSpeed;

                if (isBoss) {
                    baseRadius = (25 * 3.5) * 0.8 * 1.2; // 20% larger bosses
                    baseHealth = BALANCE.boss.health + (bossCount * BALANCE.boss.healthPerBoss);
                    const bossWaveBonus = Math.floor(Math.max(0, waveLevel - 1) / 5) * BALANCE.boss.damageStep;
                    baseDamage = BALANCE.boss.damage + bossWaveBonus;
                    baseSpeed = BALANCE.boss.speed;
                    attackCooldown = BALANCE.boss.attackCooldown;
                    projectileSpeed = BALANCE.boss.projectileSpeed;
                    this.bossTitle = "";
                    if (this.theme === 'chaosLord') {
                        baseHealth = BALANCE.chaosLord.health;
                        baseDamage = BALANCE.chaosLord.damage;
                    }
                } else {
                    let sizeFactor = 1.0;
                    if (this.enemyClass === 'tanque') {
                        sizeFactor = 2.0;
                    } else if (this.enemyClass === 'fragil') {
                        sizeFactor = 0.75;
                    }

                    baseRadius = (15 * GAME_SCALE_FACTOR) * sizeFactor;
                    if (this.enemyClass === 'tanque' && this.variant === 'resistente') {
                        baseRadius *= 1.25;
                    }

                    const classBase = getEnemyClassBaseStats(this.enemyClass, waveLevel);
                    baseHealth = classBase.health;
                    baseDamage = classBase.damage;
                    baseSpeed = classBase.speed;
                    attackCooldown = classBase.attackCooldown;
                    projectileSpeed = classBase.projectileSpeed;

                    // Preserve the existing theme-based movement scaling while keeping the requested class stats as the base.
                    baseSpeed *= getThemeSpeedMultiplier(this.theme);
                }
                
                let playerLevelHealthContribution = 0; // No additional health from player level for base class scaling

                if (!isBoss) {
                    // No additional theme health multipliers applied for class-based base health formula.
                } else {
                    // Assign specific boss titles based on theme
                    switch(this.theme) {
                        case 'drone': this.bossTitle = 'NÚCLEO DRONE MESTRE'; break;
                        case 'robotSentinel': this.bossTitle = 'LÍDER DA GUARDA ROBÓTICA'; break;
                        case 'spaceThief': this.bossTitle = 'CHEFE DA GANGUE ESPACIAL'; break;
                        case 'galacticPirate': this.bossTitle = 'CAPITÃO GALAXY'; break;
                        case 'invaderAlien': this.bossTitle = 'COMANDANTE ZORG'; break;
                        case 'otherworldlyBeast': this.bossTitle = 'MÃE BESTIAL'; break;
                        case 'intergalacticHunter': this.bossTitle = 'UR-DRAZ, O LÍDER CAÇADOR'; break;
                        case 'universeSentinel': this.bossTitle = 'GRANDE MESTRE UNIVERSAL'; break;
                        case 'voidWarrior': this.bossTitle = 'GRANDE GUERREIRO DO VAZIO'; break;
                        case 'voidBeast': this.bossTitle = 'A BESTA SOMBRIA'; break;
                        case 'chaosLord': this.bossTitle = 'O SENHOR DO CAOS'; break; // Final boss
                        default: this.bossTitle = 'CHEFE ALIENÍGENA'; break;
                    }
                }

                this.attackCooldown = (attackCooldown || 1500) + BALANCE.enemies.extraAttackCooldownMs;
                this.attackTimer = 0;
                this.projectileSpeed = projectileSpeed || 3.2;
                this.shieldActive = this.variant === 'escudeiro';
                this.areaDamageTimer = 0;
                this.areaDamageCooldown = 800;
                this.areaDamageRadius = 75;

                this.health = scaleEnemyHealth(baseHealth, playerLevelHealthContribution);
                this.damage = scaleEnemyDamage(baseDamage);
                this.speed = (baseSpeed + (waveLevel * BALANCE.enemies.speedPerWave)) * BALANCE.enemies.speedScale;

                if (options.health) this.health = options.health;
                if (options.damage !== undefined) this.damage = options.damage;
                if (options.title) this.bossTitle = options.title;
                if (this.isStatic) this.shieldActive = false;
                this.resistance = this.isBoss && !this.isStatic ? BALANCE.boss.resistance.start : 0;
                this.resistanceTimer = 0;

                this.radius = baseRadius * (options.radiusScale || 1);
                this.maxHealth = this.health;
                this.isDead = false;
            }

            update(targets, deltaTime) {
                this.animationTimer += 1;
                this.tickAttackAnim(deltaTime);
                this.tickResistance(deltaTime);
                if (this.paralyzed || this.attachedToPush) this.resetAttackAnim();
                if (this.isStatic) return;
                if (this.attachedToPush) {
                    return; // Movement is handled by the push barrier effect
                }
                if (this.paralyzed) {
                    this.paralyzeTimer += deltaTime;
                    if (this.paralyzeTimer >= this.paralyzeDuration) {
                        this.paralyzed = false;
                        this.paralyzeTimer = 0;
                    }
                    return; // Do not move if paralyzed
                }

                const validTargets = Array.isArray(targets) ? targets.filter(t => t && t.health > 0) : [];
                
                if (validTargets.length === 0) {
                    this.resetAttackAnim();
                    return;
                }

                let closestTarget = null;
                let minDist = Infinity;

                for (const target of validTargets) {
                    const dx = target.x - this.x;
                    const dy = target.y - this.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);

                    if (dist < minDist) {
                        minDist = dist;
                        closestTarget = target;
                    }
                }

                if (closestTarget) {
                    // While a boss ability is running, the basic attack waits
                    const casting = !!(this.bossAI && this.bossAI.active);
                    if (!casting) this.attackTimer += deltaTime;
                    const angle = Math.atan2(closestTarget.y - this.y, closestTarget.x - this.x);
                    this.facing = angle;
                    
                    let currentEnemySpeed = this.speed;
                    if (this.slowed) {
                        currentEnemySpeed *= this.slowFactor || 1;
                        this.slowTimer += deltaTime;
                        if (this.slowTimer >= (this.slowDuration || 0)) {
                            this.slowed = false;
                            this.slowTimer = 0;
                            this.slowDuration = 0;
                            this.slowFactor = 1;
                        }
                    }
                    // Apply temporal dilator slowdown if active (75% slowdown = 0.25 multiplier, or 100% slowdown = 0 if extreme upgrade)
                    const temporalMultiplier = getTemporalDilatorSpeedMultiplier();
                    currentEnemySpeed *= temporalMultiplier;
                    // Enemy Speed Balancing per Wave
                    if (!this.isBoss && waveLevel >= BALANCE.enemies.lateWave) {
                        currentEnemySpeed *= BALANCE.enemies.lateWaveSpeedMultiplier;
                    }
                    // Faster movement when the enemy is outside the current viewport, so it reaches players more quickly.
                    if (this.x < window.viewLeft || this.x > window.viewRight || this.y < window.viewTop || this.y > window.viewBottom) {
                        // Increase speed more aggressively when enemy is off-screen so they return faster
                        currentEnemySpeed *= BALANCE.enemies.offscreenSpeedMultiplier;
                    }

                    if (!(this.bossAI && this.bossAI.rooted)) {
                        this.x += Math.cos(angle) * currentEnemySpeed;
                        this.y += Math.sin(angle) * currentEnemySpeed;
                    }

                    if (casting) return;
                    const windup = getAttackAnimConfig(this).windup;
                    const stomps = this.enemyClass === 'tanque' && this.variant === 'resistente';
                    const charged = stomps
                        ? this.areaDamageTimer + deltaTime >= this.areaDamageCooldown - windup
                        : this.attackTimer >= this.attackCooldown - windup;
                    if (charged && this.anim.state === 'idle') this.startAttackAnim('windup');

                    if (this.enemyClass === 'tanque' && this.variant === 'resistente') {
                        this.areaDamageTimer += deltaTime;
                        if (this.areaDamageTimer >= this.areaDamageCooldown) {
                            this.areaDamageTimer = 0;
                            this.startAttackAnim('strike');
                            Sfx.playAt('enemy_stomp', this.x, this.y);
                            this.applyAreaDamage(validTargets);
                        }
                    } else if (this.attackTimer >= this.attackCooldown) {
                        this.attackTimer = 0;
                        this.startAttackAnim('strike');
                        this.fireAtTarget(closestTarget);
                    }
                }
            }

            // A resistencia dos chefes se desgasta com o tempo de jogo, mesmo paralisados
            tickResistance(deltaTime) {
                if (this.resistance <= 0) return;
                const rules = BALANCE.boss.resistance;
                this.resistanceTimer += deltaTime;
                while (this.resistanceTimer >= rules.everyMs && this.resistance > 0) {
                    this.resistanceTimer -= rules.everyMs;
                    this.resistance = Math.max(0, this.resistance - rules.step);
                }
            }

            startAttackAnim(state) {
                this.anim.state = state;
                this.anim.t = 0;
            }

            resetAttackAnim() {
                if (this.anim.state !== 'idle') this.startAttackAnim('idle');
            }

            tickAttackAnim(deltaTime) {
                HitFx.tickEnemy(this, deltaTime);
                if (this.contactAnimT > 0) this.contactAnimT = Math.max(0, this.contactAnimT - deltaTime);
                if (this.shieldBreakT > 0) this.shieldBreakT = Math.max(0, this.shieldBreakT - deltaTime);
                if (this.anim.state === 'idle') return;
                const cfg = getAttackAnimConfig(this);
                this.anim.t += deltaTime;
                if (this.anim.state === 'strike' && this.anim.t >= cfg.strike) this.startAttackAnim('recover');
                else if (this.anim.state === 'recover' && this.anim.t >= cfg.recover) this.startAttackAnim('idle');
            }

            // Lunge shown when the body hits a player
            triggerContactAnim(target) {
                if (this.contactAnimT > 0) return;
                this.contactAnimT = ENEMY_CONTACT_ANIM.lunge + ENEMY_CONTACT_ANIM.back;
                this.contactAngle = Math.atan2(target.y - this.y, target.x - this.x);
            }

            applyAreaDamage(validTargets) {
                if (this.enemyClass !== 'tanque' || this.variant !== 'resistente') return;

                const damage = Math.max(5, Math.floor(this.damage * 0.8));
                for (const target of validTargets || []) {
                    if (!target || target.health <= 0) continue;
                    const dist = Math.sqrt((target.x - this.x) ** 2 + (target.y - this.y) ** 2);
                    if (dist <= this.radius + target.radius + this.areaDamageRadius) {
                        target.takeDamage(damage);
                    }
                }
            }

            fireAtTarget(target) {
                if (!target || !target.health || target.health <= 0) return;

                const baseAngle = Math.atan2(target.y - this.y, target.x - this.x);
                const projectileRadius = (5 * GAME_SCALE_FACTOR);
                const projectileDamage = Math.max(5, Math.floor(this.damage * 0.85));

                const createProjectile = (angleOffset = 0, radius = projectileRadius, speed = this.projectileSpeed || 3.2, damage = projectileDamage, color = this.enemyClass === 'tanque' ? '#ff8c00' : (this.enemyClass === 'fragil' ? '#ffd700' : '#ff4d4d'), spawnOffset = 0) => {
                    const spawnAngle = baseAngle + angleOffset;
                    projectiles.push({
                        x: this.x + Math.cos(spawnAngle) * spawnOffset,
                        y: this.y + Math.sin(spawnAngle) * spawnOffset,
                        radius,
                        speed,
                        angle: spawnAngle,
                        damage,
                        color,
                        type: 'enemy_projectile',
                        isBasicProjectile: false,
                        player: null,
                        enemiesHit: new Set(),
                        isDuplicate: false,
                        spawnTime: Date.now(),
                        trailPoints: [],
                        maxTrailPoints: 4
                    });
                };

                const shotSound = this.isBoss ? 'boss_ring_shot'
                    : this.enemyClass === 'tanque' ? 'enemy_shot_heavy'
                    : this.variant === 'dispersor' ? 'enemy_shot_spread'
                    : this.variant === 'hiperativo' ? 'enemy_shot_burst'
                    : 'enemy_shot';
                Sfx.playAt(shotSound, this.x, this.y, { pitch: this.enemyClass === 'fragil' ? 3 : 0 });

                if (this.isBoss) {
                    const directions = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2, Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
                    for (const direction of directions) {
                        createProjectile(direction - baseAngle, 10 * GAME_SCALE_FACTOR, 1.8, 40, '#C77DFF');
                    }
                } else if (this.enemyClass === 'tanque') {
                    createProjectile(0, projectileRadius * 2.5, this.projectileSpeed || 3.2, projectileDamage, '#ff8c00');
                } else if (this.enemyClass === 'fragil' && this.variant === 'dispersor') {
                    createProjectile(-0.18);
                    createProjectile(0);
                    createProjectile(0.18);
                } else if (this.enemyClass === 'fragil' && this.variant === 'hiperativo') {
                    const lineStep = Math.max(24 * GAME_SCALE_FACTOR, this.radius * 1.6);
                    for (let i = 0; i < 5; i++) {
                        createProjectile(0, projectileRadius, this.projectileSpeed || 3.2, projectileDamage, '#ffd700', (i - 2) * lineStep);
                    }
                } else {
                    createProjectile(0);
                }
            }

            takeDamage(amount, source = 'generic') {
                if (this.isOrbCaptured && source !== 'gravitational_orb') {
                    return false;
                }

                let damageValue = Number(amount);
                let multiplier = 1;
                if (typeof BossAbilities !== 'undefined' && damageValue > 0) {
                    multiplier = BossAbilities.damageTakenMultiplier(this);
                    damageValue *= multiplier;
                    if (damageValue <= 0) {
                        Sfx.playAt('immune_hit', this.x, this.y);
                        this.showDamagePopup('IMUNE', '#BFEFFF');
                        return false;
                    }
                }
                if (this.variant === 'escudeiro' && this.shieldActive && damageValue > 0) {
                    this.shieldActive = false;
                    this.shieldBreakT = SHIELD_BREAK_MS;
                    Sfx.playAt('shield_break', this.x, this.y);
                    HitFx.shieldBreak(this);
                    return false;
                }
                if (this.variant === 'resistente' && damageValue > 0) {
                    damageValue = Math.max(1, Math.floor(damageValue / 2));
                }

                if (this.resistance > 0 && damageValue > 0) {
                    damageValue = Math.max(0.1, Math.round(damageValue * (100 - this.resistance)) / 100);
                }

                this.health -= damageValue;
                if (this.health < 0) this.health = 0;

                if (damageValue > 0) {
                    HitFx.enemyHit(this);
                    if (this.isBoss) {
                        Sfx.playAt(multiplier < 1 ? 'boss_hit_shielded' : 'boss_hit', this.x, this.y);
                    } else {
                        const pitch = this.isStatic ? -6 : (this.enemyClass === 'tanque' ? -4 : (this.enemyClass === 'fragil' ? 4 : 0));
                        Sfx.playAt('enemy_hit', this.x, this.y, { pitch });
                    }
                    const displayValue = Number.isInteger(damageValue) ? damageValue.toString() : damageValue.toFixed(1);
                    this.showDamagePopup(displayValue, source === 'laser_slash' ? '#00FFD5' : '#FF6B6B');
                }

                if (this.isBoss) {
                    debugLog(`Chefe ${this.bossTitle} sofreu ${damageValue} de dano. Vida restante: ${this.health}`);
                }
                return this.health <= 0;
            }

            showDamagePopup(value, color) {
                if (this.damagePopup) {
                    Object.assign(this.damagePopup, { value, color, timer: 0, x: this.x, y: this.y });
                    return;
                }
                this.damagePopup = { x: this.x, y: this.y, value, timer: 0, duration: 700, risePixels: 26, fontSize: 14, color };
            }

            // Body of the enemy as a pixel sprite, baked once per instance (bosses: once per pose)
            getBodySprite(pose = 'idle') {
                const highContrast = isHighContrast();
                if (!this.bodySprites || this.bodySpriteContrast !== highContrast) {
                    this.bodySprites = {};
                    this.bodySpriteContrast = highContrast;
                }
                if (!this.bodySprites[pose]) {
                    this.bodySprites[pose] = this.bakeLayer(this.radius * this.getVisualExtent(), (c) => this.drawModel(c, pose), highContrast);
                }
                return this.bodySprites[pose];
            }

            usesBossModel() {
                // o chefe final e desenhado em camadas (drawChaosLord), sem receita unica
                return this.isBoss && !this.model && (this.theme === 'chaosLord' || !!BOSS_RECIPES[this.theme]);
            }

            getVisualExtent() {
                const table = this.usesBossModel() ? BOSS_VISUAL_EXTENT : ENEMY_VISUAL_EXTENT;
                return table[this.model || this.theme] || table.defaultSpace;
            }

            drawModel(c, pose = 'idle') {
                const pen = makePen(c, this.radius, this);
                if (this.usesBossModel() && BOSS_RECIPES[this.theme]) BOSS_RECIPES[this.theme](pen, this, pose);
                else (MINION_RECIPES[this.model || this.theme] || MINION_RECIPES.defaultSpace)(pen, this);
            }

            bakeLayer(extent, recipe, highContrast = isHighContrast()) {
                return PixelArt.bakeVector(extent, (c) => {
                    c.strokeStyle = '#000000';
                    c.lineWidth = PixelArt.PX;
                    recipe(c);
                }, {
                    colors: [this.hullColor, this.engineColor, this.weaponColor, this.shieldColor, this.sensorColor],
                    outline: highContrast ? '#FFFFFF' : PixelArt.OUTLINE
                });
            }

            getHealthBarOffset() {
                if (this.usesBossModel() && this.theme !== 'chaosLord') return this.radius * (this.getVisualExtent() + 0.1);
                const factor = ENEMY_HEALTH_BAR_FACTOR[this.model || this.theme];
                return factor ? this.radius * factor : this.radius + 10;
            }

            drawBody(c, x, y, offset) {
                if (this.theme === 'chaosLord' && this.usesBossModel()) {
                    this.drawChaosLord(c, x, y);
                    if (offset.flash) this.drawBossFlash(c, () => PixelArt.blit(c, HitFx.silhouette(this.chaosLayers.core, offset.flash), x, y));
                    return;
                }
                const pose = this.usesBossModel() ? offset.pose : 'idle';
                const body = this.getBodySprite(pose);
                // Common enemies turn into a white silhouette; bosses are large, so only a tint goes on top
                const sprite = offset.flash && !this.isBoss ? HitFx.silhouette(body, offset.flash) : body;
                // Only the drone swarm spins, in 16 steps
                const step = Math.PI / 8;
                const angle = this.theme === 'drone' && !this.usesBossModel() && !this.model
                    ? Math.round((this.animationTimer * 0.005) / step) * step
                    : 0;
                if (this.theme === 'drone' && this.usesBossModel()) {
                    const key = `bays_${pose === 'bays_open' ? 'open' : 'closed'}`;
                    const highContrast = isHighContrast();
                    if (!this.bodySprites || !this.bodySprites[key] || this.bodySpriteContrast !== highContrast) {
                        this.getBodySprite(pose);
                        this.bodySprites[key] = this.bakeLayer(this.radius * 1.45, (target) => BOSS_RECIPES.droneBays(makePen(target, this.radius, this), this, pose), highContrast);
                    }
                    PixelArt.blit(c, this.bodySprites[key], x, y, Math.round((this.animationTimer * 0.004) / step) * step);
                }
                const blitBody = (image) => {
                    if (offset.squashW || offset.squashH) {
                        PixelArt.blitCells(c, image, x, y, image.width + offset.squashW, image.height + offset.squashH, angle);
                    } else {
                        PixelArt.blit(c, image, x, y, angle, 1);
                    }
                };
                blitBody(sprite);
                if (offset.flash && this.isBoss) this.drawBossFlash(c, () => blitBody(HitFx.silhouette(body, offset.flash)));
            }

            drawBossFlash(c, paint) {
                c.save();
                c.globalAlpha *= DAMAGE_FX.boss.flashAlpha;
                paint();
                c.restore();
            }

            // Final boss: layered sprites that change with its phase
            drawChaosLord(c = ctx, x = this.x, y = this.y) {
                const phase = this.bossAI ? this.bossAI.phase : 0;
                const highContrast = isHighContrast();
                if (!this.chaosLayers || this.chaosLayers.highContrast !== highContrast || this.chaosLayers.phase !== phase) {
                    this.chaosLayers = bakeChaosLayers(this, phase, highContrast);
                }
                const layers = this.chaosLayers;
                const size = this.radius * 0.8;
                const step = Math.PI / 32;
                const quantise = (angle) => Math.round(angle / step) * step;
                const spinning = !!(this.bossAI && this.bossAI.active && this.bossAI.active.pose === 'spin');
                const glow = 0.35 + Math.sin(gameTime / 200) * 0.15 + (phase >= 2 ? 0.2 : 0);
                const frame = Math.floor(this.animationTimer / (phase >= 2 || spinning ? 6 : 12)) % layers.tendrils.length;

                PixelArt.blit(c, layers.tendrils[frame], x, y, quantise(this.animationTimer * (spinning ? 0.006 : 0.002)));
                PixelArt.blit(c, layers.armour, x, y, quantise(this.animationTimer * (spinning ? 0.012 : 0.001)));
                PixelArt.blit(c, layers.core, x, y);
                PixelArt.pxDisk(c, x, y - size * 0.95, size * 0.62, PixelArt.rgba(phase >= 2 ? '#FF3B3B' : this.sensorColor, glow));
                PixelArt.blit(c, layers.eye, x, y - size * 0.95);
                for (let i = 0; i < 4; i++) {
                    const begin = (Math.PI / 2) * i + gameTime / 900;
                    PixelArt.pxArc(c, x, y, size * 2.5, begin, begin + Math.PI / 4, PixelArt.rgba(this.sensorColor, glow), 1);
                }
            }

            draw() {
                const { snap, pxRect, pxRing, rgba } = PixelArt;
                const margin = this.radius * 4;
                const farAway = this.x < window.viewLeft - margin || this.x > window.viewRight + margin
                    || this.y < window.viewTop - margin || this.y > window.viewBottom + margin;

                const attack = getAttackPose(this);
                const cast = this.bossAI && typeof BossAbilities !== 'undefined' ? BossAbilities.getBodyOffset(this) : null;
                const hurt = HitFx.enemyPose(this);
                const offset = {
                    pose: (cast && cast.pose) || 'idle',
                    squashW: attack.squashW + hurt.squashW + ((cast && cast.squashW) || 0),
                    squashH: attack.squashH + hurt.squashH + ((cast && cast.squashH) || 0),
                    flash: farAway ? null : hurt.flash
                };
                const x = this.x + attack.dx + hurt.dx + ((cast && cast.dx) || 0);
                const y = this.y + attack.dy + hurt.dy + ((cast && cast.dy) || 0);
                const alpha = cast && cast.alpha !== undefined ? cast.alpha : 1;
                if (alpha <= 0) return; // vanished (blink or cloak)

                if (this.variant === 'escudeiro' && this.shieldActive) {
                    const pulse = Math.sin(gameTime / 140) > 0 ? 3 : 0;
                    pxRing(ctx, this.x, this.y, this.radius + 11 + pulse, 1, rgba('#00B4FF', 0.375));
                    pxRing(ctx, this.x, this.y, this.radius + 8 + pulse, 1, '#00B4FF');
                }
                if (this.enemyClass === 'tanque' && this.variant === 'resistente') {
                    pxRing(ctx, this.x, this.y, this.radius + 10, 1, '#B43CFF', [3, 2], gameTime / 80);
                }

                ctx.save();
                ctx.globalAlpha *= alpha;
                for (const ghost of (cast && cast.ghosts) || []) {
                    ctx.save();
                    ctx.globalAlpha *= ghost.alpha;
                    this.drawBody(ctx, ghost.x, ghost.y, offset);
                    ctx.restore();
                }
                this.drawBody(ctx, x, y, offset);
                ctx.restore();
                if (!farAway) drawAttackAnim(ctx, this);

                // Health bar (never rotated)
                const percentage = Math.max(0, Math.min(1, this.health / this.maxHealth));
                const width = snap(this.radius * 2);
                const height = PixelArt.PX * (this.isBoss ? 3 : 2);
                const left = snap(this.x - width / 2);
                const top = snap(this.y + this.getHealthBarOffset());
                pxRect(ctx, left - 3, top - 3, width + 6, height + 6, PixelArt.OUTLINE);
                pxRect(ctx, left, top, width, height, '#530606');
                if (percentage > 0) pxRect(ctx, left, top, width * percentage, height, '#2EEC15');
                if (this.theme === 'chaosLord' && this.isBoss) {
                    for (const mark of BALANCE.bossAbilities.chaos.phaseAt) pxRect(ctx, left + width * mark, top - 6, 3, height + 12, '#FFFFFF');
                } else if (this.isBoss) {
                    for (let i = 1; i < 10; i++) pxRect(ctx, left + (width * i) / 10, top, 3, height, PixelArt.OUTLINE);
                }

                if (this.paralyzed) {
                    const flicker = Math.floor(gameTime / 100) % 2;
                    pxRing(ctx, this.x, this.y, this.radius + 5, 1, '#00C8FF', [2, 2], flicker * 2);
                }
            }

            // Texts drawn at full resolution after the world buffer is upscaled
            drawOverlay(c) {
                if (this.isBoss) {
                    c.save();
                    c.textAlign = 'center';
                    PixelArt.textOutlined(c, this.bossTitle, this.x, this.y + this.getHealthBarOffset() + 28, 12, '#FFD700', '#3A2A00');
                    if (this.resistance > 0) {
                        PixelArt.textOutlined(c, `RESISTÊNCIA ${this.resistance}%`, this.x, this.y + this.getHealthBarOffset() + 46, 8, '#BFEFFF', '#002A3A');
                    }
                    c.restore();
                }
                const popup = this.damagePopup;
                if (popup && popup.timer < popup.duration) drawDamagePopup(popup, this.x, this.y);
            }
        }
