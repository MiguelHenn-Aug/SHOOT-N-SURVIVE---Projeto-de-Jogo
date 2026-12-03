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
    const waveFactor = Math.max(0, wave - 1);
    const damageBonusPer5Waves = Math.floor(waveFactor / 5);
    if (enemyClass === 'tanque') {
        const preWave10Bonus = Math.min(waveFactor, 9) * 10;
        const postWave10Bonus = Math.max(0, wave - 10) * 14;
        return { health: 40 + preWave10Bonus + postWave10Bonus, damage: 18 + (damageBonusPer5Waves * 4), speed: 0.7, attackCooldown: 3000, projectileSpeed: 2.4 };
    } else if (enemyClass === 'fragil') {
        const preWave10Bonus = Math.min(waveFactor, 9) * 4;
        const postWave10Bonus = Math.max(0, wave - 10) * 5;
        return { health: 20 + preWave10Bonus + postWave10Bonus, damage: 17 + (damageBonusPer5Waves * 5), speed: 1.2, attackCooldown: 1500, projectileSpeed: 5.4 };
    }
    const preWave10Bonus = Math.min(waveFactor, 9) * 4;
    const postWave10Bonus = Math.max(0, wave - 10) * 6;
    return { health: 25 + preWave10Bonus + postWave10Bonus, damage: 15 + (damageBonusPer5Waves * 3), speed: 1.0, attackCooldown: 2500, projectileSpeed: 2.8 };
}

// Multiplicador de velocidade por tema (inimigos comuns)
function getThemeSpeedMultiplier(theme) {
    switch (theme) {
        case 'drone': return 0.95;
        case 'robotSentinel': return 0.9;
        case 'spaceThief': return 1.08;
        case 'galacticPirate': return 0.85;
        case 'invaderAlien': return 1.0;
        case 'otherworldlyBeast': return 0.8;
        case 'intergalacticHunter': return 1.05;
        case 'universeSentinel': return 0.75;
        case 'voidWarrior': return 0.95;
        case 'voidBeast': return 0.85;
        default: return 1;
    }
}

// Escalamento final compartilhado pelo construtor de Enemy e por estimateCommonEnemyStats.
// (Nesta versão a vida do inimigo não recebe contribuição do nível do jogador.)
function scaleEnemyHealth(baseHealth, playerLevelHealthContribution = 0) {
    return Math.max(25, Math.floor(baseHealth + playerLevelHealthContribution));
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
            constructor(x, y, isBoss = false, subtype = 'normal') {
                this.x = x;
                this.y = y;
                this.id = Date.now() + Math.random();
                this.isBoss = isBoss;
                this.type = isBoss ? 'boss' : 'normal';
                this.subtype = isBoss ? 'boss' : subtype;
                this.expValue = isBoss ? 50 : 1;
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

                // Updated enemy themes based on wave level
                this.theme = getEnemyThemeForWave(waveLevel);
                if (this.theme === 'chaosLord') { // Final boss wave
                    this.isBoss = true; // Ensure it's a boss
                }

                // Random colors for ships/parts (more neutral, with some vibrant touches)
                this.hullColor = this.getRandomShipColors(0.7); // More neutral
                this.engineColor = this.getRandomShipColors(0.9); // More vibrant
                this.weaponColor = this.getRandomShipColors(0.9); // More vibrant
                this.shieldColor = this.getRandomShipColors(0.8); // Slightly more neutral
                this.sensorColor = this.getRandomShipColors(0.95); // Very vibrant

                // Base stats before subtype/boss adjustments
                let baseRadius, baseHealth, baseDamage, baseSpeed, attackCooldown, projectileSpeed;

                if (isBoss) {
                    baseRadius = (25 * 3.5) * 0.8 * 1.2; // 20% larger bosses
                    baseHealth = 700 + (bossCount * 700);
                    const bossWaveBonus = Math.floor(Math.max(0, waveLevel - 1) / 5) * 4;
                    baseDamage = 35 + bossWaveBonus;
                    baseSpeed = 0.7 * 1.35;
                    attackCooldown = 2400;
                    projectileSpeed = 4.8;
                    this.bossTitle = "";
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

                this.attackCooldown = (attackCooldown || 1500) + 1000;
                this.attackTimer = 0;
                this.projectileSpeed = projectileSpeed || 3.2;
                this.shieldActive = this.variant === 'escudeiro';
                this.areaDamageTimer = 0;
                this.areaDamageCooldown = 800;
                this.areaDamageRadius = 75;

                this.health = scaleEnemyHealth(baseHealth, playerLevelHealthContribution);
                this.damage = scaleEnemyDamage(baseDamage);
                this.speed = (baseSpeed + (waveLevel * 0.015)) * 1.25;

                this.radius = baseRadius;
                this.maxHealth = this.health;
                this.isDead = false;
            }

            // Function to get more neutral colors, with options for more vibrant colors
            getRandomShipColors(neutralityFactor = 1) {
                // Define a base color palette that includes neutral and some vibrant colors
                const baseColors = [
                    // Neutral/Technological
                    [150, 150, 150], // Gray
                    [100, 100, 120], // Dark bluish-gray
                    [80, 80, 80],   // Dark gray
                    [180, 180, 180], // Light gray
                    [60, 70, 80],   // Grayish navy blue

                    // Vibrant/Accentuated
                    [0, 255, 255],   // Cyan (vibrant)
                    [255, 0, 255],   // Magenta (vibrant)
                    [255, 255, 0],   // Yellow (vibrant)
                    [0, 255, 0],     // Green (vibrant)
                    [255, 165, 0],   // Orange (vibrant)
                    [128, 0, 128],   // Purple (vibrant)
                    [255, 69, 0]     // Orange-red (vibrant)
                ];

                const chosenColor = baseColors[Math.floor(Math.random() * baseColors.length)];

                // Apply the neutrality factor: the smaller it is, the closer the color gets to gray
                // This is done by mixing the original color with a neutral gray
                const neutralGray = 128; // A medium gray value
                const r = chosenColor[0] * neutralityFactor + neutralGray * (1 - neutralityFactor);
                const g = chosenColor[1] * neutralityFactor + neutralGray * (1 - neutralityFactor);
                const b = chosenColor[2] * neutralityFactor + neutralGray * (1 - neutralityFactor);

                return `rgb(${Math.floor(r)}, ${Math.floor(g)}, ${Math.floor(b)})`;
            }

            update(targets, deltaTime) {
                this.animationTimer += 1;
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
                
                if (validTargets.length === 0) return;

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
                    this.attackTimer += deltaTime;
                    const angle = Math.atan2(closestTarget.y - this.y, closestTarget.x - this.x);
                    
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
                    if (!this.isBoss && waveLevel >= 15) {
                        currentEnemySpeed *= 1.20; // Increases speed by 20%
                    }
                    // Faster movement when the enemy is outside the current viewport, so it reaches players more quickly.
                    if (this.x < window.viewLeft || this.x > window.viewRight || this.y < window.viewTop || this.y > window.viewBottom) {
                        // Increase speed more aggressively when enemy is off-screen so they return faster
                        currentEnemySpeed *= 2.6;
                    }

                    this.x += Math.cos(angle) * currentEnemySpeed;
                    this.y += Math.sin(angle) * currentEnemySpeed;

                    if (this.enemyClass === 'tanque' && this.variant === 'resistente') {
                        this.areaDamageTimer += deltaTime;
                        if (this.areaDamageTimer >= this.areaDamageCooldown) {
                            this.areaDamageTimer = 0;
                            this.applyAreaDamage(validTargets);
                        }
                    } else if (this.attackTimer >= this.attackCooldown) {
                        this.attackTimer = 0;
                        this.fireAtTarget(closestTarget);
                    }
                }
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

                if (this.isBoss) {
                    const directions = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2, Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4];
                    for (const direction of directions) {
                        createProjectile(direction - baseAngle, 10 * GAME_SCALE_FACTOR, 1.8, 40, '#8A2BE2');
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
                if (this.variant === 'escudeiro' && this.shieldActive && damageValue > 0) {
                    this.shieldActive = false;
                    return false;
                }
                if (this.variant === 'resistente' && damageValue > 0) {
                    damageValue = Math.max(1, Math.floor(damageValue / 2));
                }

                this.health -= damageValue;
                if (this.health < 0) this.health = 0;

                if (damageValue > 0) {
                    const displayValue = Number.isInteger(damageValue) ? damageValue.toString() : damageValue.toFixed(1);
                    const popupColor = source === 'laser_slash' ? '#00FFD5' : '#FF6B6B';
                    if (this.damagePopup) {
                        this.damagePopup.value = displayValue;
                        this.damagePopup.timer = 0;
                        this.damagePopup.color = popupColor;
                        this.damagePopup.x = this.x;
                        this.damagePopup.y = this.y;
                    } else {
                        this.damagePopup = {
                            x: this.x,
                            y: this.y,
                            value: displayValue,
                            timer: 0,
                            duration: 700,
                            risePixels: 26,
                            fontSize: 14,
                            color: popupColor
                        };
                    }
                }

                if (this.isBoss) {
                    debugLog(`Chefe ${this.bossTitle} sofreu ${damageValue} de dano. Vida restante: ${this.health}`);
                }
                return this.health <= 0;
            }

            draw() {
                ctx.save();
                ctx.translate(this.x, this.y);
                ctx.strokeStyle = 'black'; // Set global stroke style for all enemy parts
                ctx.lineWidth = 2; // Set global line width for outlines

                ctx.save();
                if (this.variant === 'escudeiro' && this.shieldActive) {
                    const shieldPulse = 1 + Math.sin(gameTime / 140) * 0.04;
                    ctx.beginPath();
                    ctx.arc(0, 0, this.radius + 8 * shieldPulse, 0, Math.PI * 2);
                    ctx.strokeStyle = 'rgba(0, 180, 255, 0.95)';
                    ctx.lineWidth = 3.2;
                    ctx.shadowBlur = 12;
                    ctx.shadowColor = 'rgba(0, 180, 255, 0.9)';
                    ctx.stroke();
                    ctx.shadowBlur = 0;
                }

                if (this.enemyClass === 'tanque' && this.variant === 'resistente') {
                    const resistantPulse = 1 + Math.sin(gameTime / 180) * 0.03;
                    ctx.beginPath();
                    ctx.arc(0, 0, this.radius + 10 * resistantPulse, 0, Math.PI * 2);
                    ctx.strokeStyle = 'rgba(180, 60, 255, 0.95)';
                    ctx.lineWidth = 2.6;
                    ctx.setLineDash([5, 4]);
                    ctx.shadowBlur = 10;
                    ctx.shadowColor = 'rgba(180, 60, 255, 0.7)';
                    ctx.stroke();
                    ctx.setLineDash([]);
                    ctx.shadowBlur = 0;
                }

                // Adapt drawing for new themes
                switch (this.theme) {
                    case 'drone': this.drawDrone(); break;
                    case 'robotSentinel': this.drawRobotSentinel(); break;
                    case 'spaceThief': this.drawSpaceThief(); break;
                    case 'galacticPirate': this.drawGalacticPirate(); break;
                    case 'invaderAlien': this.drawInvaderAlien(); break;
                    case 'otherworldlyBeast': this.drawOtherworldlyBeast(); break;
                    case 'intergalacticHunter': this.drawIntergalacticHunter(); break;
                    case 'universeSentinel': this.drawUniverseSentinel(); break;
                    case 'voidWarrior': this.drawVoidWarrior(); break;
                    case 'voidBeast': this.drawVoidBeast(); break;
                    case 'chaosLord': this.drawChaosLord(); break;
                    default: this.drawDefaultSpaceEnemy(); break;
                }
                ctx.restore(); // Restore after theme-specific drawing to prevent double stroke or style leakage

                if (this.damagePopup && this.damagePopup.timer < this.damagePopup.duration) {
                    const popup = this.damagePopup;
                    const progress = Math.min(1, popup.timer / (popup.duration || 700));
                    const rise = popup.risePixels || 26;
                    const y = -(progress * rise) - 8;
                    const alpha = 1 - progress;
                    const scale = 1 + (0.18 * (1 - progress));

                    ctx.save();
                    ctx.globalAlpha = Math.max(0, alpha);
                    ctx.font = `bold ${Math.round((popup.fontSize || 14) * scale)}px "Press Start 2P", monospace`;
                    ctx.textAlign = 'center';
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = 'rgba(0,0,0,' + (0.8 * alpha) + ')';
                    ctx.strokeText(popup.value, 0, y);
                    ctx.shadowColor = popup.color || '#00FFD5';
                    ctx.shadowBlur = 10 * (1 - progress);
                    ctx.fillStyle = popup.color || '#00FFD5';
                    ctx.fillText(popup.value, 0, y);
                    ctx.shadowBlur = 0;
                    ctx.restore();
                }

                // Health Bar (Energy Bar) - drawn after restoring context so it's not rotated
                const healthPercentage = this.health / this.maxHealth;
                const healthBarWidth = this.radius * 2;
                const healthBarHeight = this.isBoss ? 6 : 4;

                let healthBarYOffset;
                switch (this.theme) {
                    case 'drone': healthBarYOffset = this.radius * 1.5; break;
                    case 'robotSentinel': healthBarYOffset = this.radius * 1.5; break;
                    case 'spaceThief': healthBarYOffset = this.radius * 1.2; break;
                    case 'galacticPirate': healthBarYOffset = this.radius * 2.0; break;
                    case 'invaderAlien': healthBarYOffset = this.radius * 1.8; break;
                    case 'otherworldlyBeast': healthBarYOffset = this.radius * 2.5; break;
                    case 'intergalacticHunter': healthBarYOffset = this.radius * 2.0; break;
                    case 'universeSentinel': healthBarYOffset = this.radius * 2.5; break;
                    case 'voidWarrior': healthBarYOffset = this.radius * 2.2; break;
                    case 'voidBeast': healthBarYOffset = this.radius * 2.8; break;
                    case 'chaosLord': healthBarYOffset = this.radius * 3.0; break;
                    default: healthBarYOffset = this.radius + 10; break;
                }

                ctx.fillStyle = '#8B0000'; // Dark red for health bar background
                ctx.fillRect(-healthBarWidth / 2, healthBarYOffset, healthBarWidth, healthBarHeight);
                ctx.strokeRect(-healthBarWidth / 2, healthBarYOffset, healthBarWidth, healthBarHeight); // Outline for health bar

                ctx.fillStyle = '#00FF00'; // Neon green for fill
                ctx.fillRect(-healthBarWidth / 2, healthBarYOffset, healthBarWidth * healthPercentage, healthBarHeight);

                if (this.isBoss) {
                    ctx.font = '14px "Press Start 2P"'; // Larger font for boss title
                    ctx.fillStyle = '#FFD700'; // Gold neon
                    ctx.textAlign = 'center';
                    ctx.fillText(this.bossTitle, 0, healthBarYOffset + 20);
                }

                // Paralysis visual effect
                if (this.paralyzed) {
                    ctx.beginPath();
                    ctx.arc(0, 0, this.radius + 5 + Math.sin(gameTime / 100) * 2, 0, Math.PI * 2);
                    ctx.strokeStyle = 'rgba(0, 200, 255, 0.9)'; // Light blue/cyan for paralysis
                    ctx.lineWidth = 4;
                    ctx.stroke();
                }
                ctx.restore();
            }

            drawDrone() {
                const size = this.radius * 1.2; // Slightly smaller base size
                const bodyColor = this.hullColor;
                const detailColor = 'rgba(150, 150, 150, 0.9)'; // Metallic gray
                const lightColor = this.sensorColor; // Cyan neon, now uses dynamic color

                ctx.rotate(this.animationTimer * 0.005); // ONLY DRONE HAS ROTATION

                // Main body (hexagon)
                ctx.fillStyle = bodyColor;
                ctx.beginPath();
                for (let i = 0; i < 6; i++) {
                    const angle = (Math.PI / 3) * i;
                    ctx.lineTo(size * Math.cos(angle), size * Math.sin(angle));
                }
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline for main body

                // Central eye / sensor
                ctx.fillStyle = lightColor;
                ctx.beginPath();
                ctx.arc(0, 0, size * 0.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline for eye

                // Propellers (small rectangles)
                ctx.fillStyle = detailColor;
                const propSize = size * 0.3; // Proportionally smaller
                const propOffset = size * 0.9; // Further out
                
                ctx.fillRect(-propOffset, -propSize / 2, propSize, propSize);
                ctx.strokeRect(-propOffset, -propSize / 2, propSize, propSize); // Outline
                
                ctx.fillRect(propOffset - propSize, -propSize / 2, propSize, propSize);
                ctx.strokeRect(propOffset - propSize, -propSize / 2, propSize, propSize); // Outline
                
                ctx.fillRect(-propSize / 2, -propOffset, propSize, propSize);
                ctx.strokeRect(-propSize / 2, -propOffset, propSize, propSize); // Outline
                
                ctx.fillRect(-propSize / 2, propOffset - propSize, propSize, propSize);
                ctx.strokeRect(-propSize / 2, propOffset - propSize, propSize, propSize); // Outline
            }

            drawRobotSentinel() {
                const size = this.radius * 1.5;
                const bodyColor = this.hullColor;
                const accentColor = this.sensorColor; // Green neon, now uses dynamic color

                // Main body (square)
                ctx.fillStyle = bodyColor;
                ctx.fillRect(-size * 0.6, -size * 0.6, size * 1.2, size * 1.2);
                ctx.strokeRect(-size * 0.6, -size * 0.6, size * 1.2, size * 1.2); // Outline
                
                // Head (circle)
                ctx.fillStyle = accentColor;
                ctx.beginPath();
                ctx.arc(0, -size * 0.7, size * 0.3, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline
                // Eyes (two small squares)
                ctx.fillStyle = this.engineColor; // Now uses engine color (more vibrant)
                ctx.fillRect(-size * 0.2, -size * 0.75, size * 0.1, size * 0.1);
                ctx.strokeRect(-size * 0.2, -size * 0.75, size * 0.1, size * 0.1); // Outline
                ctx.fillRect(size * 0.1, -size * 0.75, size * 0.1, size * 0.1);
                ctx.strokeRect(size * 0.1, -size * 0.75, size * 0.1, size * 0.1); // Outline

                // Arms (rectangles) - segmented
                ctx.fillStyle = bodyColor;
                const armLength = size * 0.8;
                const armWidth = size * 0.2;
                const segmentHeight = armLength / 2;

                // Left arm
                ctx.fillRect(-size * 0.8, -size * 0.4, armWidth, segmentHeight);
                ctx.strokeRect(-size * 0.8, -size * 0.4, armWidth, segmentHeight);
                ctx.fillRect(-size * 0.8, -size * 0.4 + segmentHeight, armWidth, segmentHeight);
                ctx.strokeRect(-size * 0.8, -size * 0.4 + segmentHeight, armWidth, segmentHeight);

                // Right arm
                ctx.fillRect(size * 0.6, -size * 0.4, armWidth, segmentHeight);
                ctx.strokeRect(size * 0.6, -size * 0.4, armWidth, segmentHeight);
                ctx.fillRect(size * 0.6, -size * 0.4 + segmentHeight, armWidth, segmentHeight);
                ctx.strokeRect(size * 0.6, -size * 0.4 + segmentHeight, armWidth, segmentHeight);

                // Legs (rectangles) - segmented
                const legLength = size * 0.4;
                const legWidth = size * 0.2;
                const legSegmentHeight = legLength / 2;

                // Left leg
                ctx.fillRect(-size * 0.4, size * 0.6, legWidth, legSegmentHeight);
                ctx.strokeRect(-size * 0.4, size * 0.6, legWidth, legSegmentHeight);
                ctx.fillRect(-size * 0.4, size * 0.6 + legSegmentHeight, legWidth, legSegmentHeight);
                ctx.strokeRect(-size * 0.4, size * 0.6 + legSegmentHeight, legWidth, legSegmentHeight);

                // Right leg
                ctx.fillRect(size * 0.2, size * 0.6, legWidth, legSegmentHeight);
                ctx.strokeRect(size * 0.2, size * 0.6, legWidth, legSegmentHeight);
                ctx.fillRect(size * 0.2, size * 0.6 + legSegmentHeight, legWidth, legSegmentHeight);
                ctx.strokeRect(size * 0.2, size * 0.6 + legSegmentHeight, legWidth, legSegmentHeight);
            }

            drawSpaceThief() {
                const size = this.radius * 1.4;
                const bodyColor = this.hullColor;
                const accentColor = this.sensorColor; // Yellow/orange neon, now dynamic

                // Main body (jagged, asymmetric shape)
                ctx.fillStyle = bodyColor;
                ctx.beginPath();
                ctx.moveTo(0, -size * 1.0);
                ctx.lineTo(size * 0.8, -size * 0.2);
                ctx.lineTo(size * 0.4, size * 0.8);
                ctx.lineTo(-size * 0.6, size * 0.5);
                ctx.lineTo(-size * 0.9, -size * 0.5);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                // Cockpit (triangle)
                ctx.fillStyle = accentColor;
                ctx.beginPath();
                ctx.moveTo(0, -size * 0.8);
                ctx.lineTo(size * 0.3, -size * 0.4);
                ctx.lineTo(-size * 0.3, -size * 0.4);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                // Engine exhaust (small rectangles at back)
                ctx.fillStyle = this.engineColor; // Orange, now dynamic
                ctx.fillRect(size * 0.2, size * 0.7, size * 0.15, size * 0.2);
                ctx.strokeRect(size * 0.2, size * 0.7, size * 0.15, size * 0.2); // Outline
                ctx.fillRect(-size * 0.4, size * 0.6, size * 0.15, size * 0.2);
                ctx.strokeRect(-size * 0.4, size * 0.6, size * 0.15, size * 0.2); // Outline

                // Side fins/weapons
                ctx.fillStyle = bodyColor;
                ctx.beginPath();
                ctx.moveTo(size * 0.9, -size * 0.1);
                ctx.lineTo(size * 1.2, -size * 0.3);
                ctx.lineTo(size * 0.9, -size * 0.4);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                ctx.beginPath();
                ctx.moveTo(-size * 0.9, -size * 0.1);
                ctx.lineTo(-size * 1.2, -size * 0.3);
                ctx.lineTo(-size * 0.9, -size * 0.4);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline
            }

            drawGalacticPirate() {
                const size = this.radius * 1.7;
                const bodyColor = this.hullColor;
                const weaponColor = this.weaponColor; // Red, now dynamic
                const sailColor = this.shieldColor; // Blueish transparent, now dynamic

                // Main body (boat-like shape)
                ctx.fillStyle = bodyColor;
                ctx.beginPath();
                ctx.moveTo(-size * 0.8, size * 0.4);
                ctx.lineTo(size * 0.8, size * 0.4);
                ctx.lineTo(size * 0.6, -size * 0.2);
                ctx.lineTo(-size * 0.6, -size * 0.2);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                // Mast
                ctx.fillStyle = this.engineColor; // Gray, now dynamic
                ctx.fillRect(-size * 0.05, -size * 0.8, size * 0.1, size * 1.2);
                ctx.strokeRect(-size * 0.05, -size * 0.8, size * 0.1, size * 1.2); // Outline

                // Sail (triangle) - more defined lines
                ctx.fillStyle = sailColor;
                ctx.beginPath();
                ctx.moveTo(0, -size * 0.8);
                ctx.lineTo(size * 0.5, size * 0.0);
                ctx.lineTo(-size * 0.5, size * 0.0);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                // Cannon (front) - more detail
                ctx.fillStyle = weaponColor;
                ctx.fillRect(-size * 0.15, -size * 0.3, size * 0.3, size * 0.1);
                ctx.strokeRect(-size * 0.15, -size * 0.3, size * 0.3, size * 0.1); // Outline
                
                // Cannons on sides (small rectangles)
                ctx.fillStyle = weaponColor;
                ctx.fillRect(size * 0.7, size * 0.1, size * 0.15, size * 0.05);
                ctx.strokeRect(size * 0.7, size * 0.1, size * 0.15, size * 0.05);
                ctx.fillRect(-size * 0.85, size * 0.1, size * 0.15, size * 0.05);
                ctx.strokeRect(-size * 0.85, size * 0.1, size * 0.15, size * 0.05);
            }

            drawInvaderAlien() {
                const size = this.radius * 1.6;
                const bodyColor = this.hullColor;
                const eyeColor = this.sensorColor; // Bright green, now dynamic
                const tentacleColor = this.weaponColor; // Purple, now dynamic

                // Main body (blob/oval) - more organic shape
                ctx.fillStyle = bodyColor;
                ctx.beginPath();
                ctx.ellipse(0, 0, size * 0.7, size * 0.9, 0, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline
                
                ctx.fillStyle = 'black'; // Pupil
                ctx.beginPath();
                ctx.arc(0, -size * 0.2, size * 0.1, 0, Math.PI * 2);
                ctx.fill();

                // Tentacles (simple lines) - thicker and more
                ctx.strokeStyle = tentacleColor;
                ctx.lineWidth = 3; // Thicker lines
                for (let i = 0; i < 5; i++) { // More tentacles
                    const angle = (Math.PI / 3) * i + Math.PI / 2;
                    ctx.beginPath();
                    ctx.moveTo(0, size * 0.6);
                    ctx.lineTo(Math.cos(angle) * size * 0.8, Math.sin(angle) * size * 0.8);
                    ctx.stroke();
                }
            }

            drawOtherworldlyBeast() {
                const size = this.radius * 1.9;
                const bodyColor = this.hullColor;
                const fangColor = this.sensorColor; // White, now dynamic
                const hornColor = this.engineColor; // Brown, now dynamic
                const glowColor = this.weaponColor.replace(')', ', 0.5)'); // Red glow, now dynamic

                // Main body (rough, irregular shape) - more jagged
                ctx.fillStyle = bodyColor;
                ctx.beginPath();
                ctx.moveTo(0, -size * 0.8);
                ctx.lineTo(size * 0.6, -size * 0.4);
                ctx.lineTo(size * 0.8, size * 0.2);
                ctx.lineTo(size * 0.4, size * 0.9);
                ctx.lineTo(-size * 0.4, size * 0.9);
                ctx.lineTo(-size * 0.8, size * 0.2);
                ctx.lineTo(-size * 0.6, -size * 0.4);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                // Eyes (two glowing circles) - more intense glow
                ctx.fillStyle = glowColor;
                ctx.beginPath();
                ctx.arc(-size * 0.25, -size * 0.3, size * 0.18, 0, Math.PI * 2); // Slightly larger
                ctx.arc(size * 0.25, -size * 0.3, size * 0.18, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = this.weaponColor; // Inner red part, now dynamic
                ctx.beginPath();
                ctx.arc(-size * 0.25, -size * 0.3, size * 0.1, 0, Math.PI * 2);
                ctx.arc(size * 0.25, -size * 0.3, size * 0.1, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline for eyes

                // Fangs - sharper
                ctx.fillStyle = fangColor;
                ctx.beginPath();
                ctx.moveTo(-size * 0.2, size * 0.2);
                ctx.lineTo(-size * 0.35, size * 0.55); // More pointed
                ctx.lineTo(-size * 0.1, size * 0.4);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                ctx.beginPath();
                ctx.moveTo(size * 0.2, size * 0.2);
                ctx.lineTo(size * 0.35, size * 0.55); // More pointed
                ctx.lineTo(size * 0.1, size * 0.4);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                // Horns - more prominent
                ctx.fillStyle = hornColor;
                ctx.beginPath();
                ctx.moveTo(-size * 0.3, -size * 0.7);
                ctx.lineTo(-size * 0.45, -size * 1.1); // Longer
                ctx.lineTo(-size * 0.1, -size * 0.7);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline
                ctx.beginPath();
                ctx.moveTo(size * 0.3, -size * 0.7);
                ctx.lineTo(size * 0.45, -size * 1.1); // Longer
                ctx.lineTo(size * 0.1, -size * 0.7);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline
            }

            drawIntergalacticHunter() {
                const size = this.radius * 1.7;
                const bodyColor = this.hullColor;
                const lightColor = this.sensorColor; // Cyan, now dynamic
                const weaponColor = this.weaponColor; // Red, now dynamic

                // Main body (sleek, triangular) - more defined angles
                ctx.fillStyle = bodyColor;
                ctx.beginPath();
                ctx.moveTo(0, -size);
                ctx.lineTo(size * 0.9, size * 0.5);
                ctx.lineTo(-size * 0.9, size * 0.5);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                // Cockpit (small triangle at front) - more defined
                ctx.fillStyle = lightColor;
                ctx.beginPath();
                ctx.moveTo(0, -size * 0.8);
                ctx.lineTo(size * 0.2, -size * 0.5);
                ctx.lineTo(-size * 0.2, -size * 0.5);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                // Wing guns (small rectangles at wing tips) - more pronounced
                ctx.fillStyle = weaponColor;
                ctx.fillRect(size * 0.8, size * 0.4, size * 0.2, size * 0.1);
                ctx.strokeRect(size * 0.8, size * 0.4, size * 0.2, size * 0.1); // Outline
                ctx.fillRect(-size * 1.0, size * 0.4, size * 0.2, size * 0.1);
                ctx.strokeRect(-size * 1.0, size * 0.4, size * 0.2, size * 0.1); // Outline

                // Rear thrusters (triangles)
                ctx.fillStyle = this.engineColor; // Orange, now dynamic
                ctx.beginPath();
                ctx.moveTo(size * 0.4, size * 0.5);
                ctx.lineTo(size * 0.2, size * 0.7);
                ctx.lineTo(size * 0.6, size * 0.7);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();

                ctx.beginPath();
                ctx.moveTo(-size * 0.4, size * 0.5);
                ctx.lineTo(-size * 0.2, size * 0.7);
                ctx.lineTo(-size * 0.6, size * 0.7);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }

            drawUniverseSentinel() {
                const size = this.radius * 2.0;
                const bodyColor = this.hullColor;
                const energyColor = this.sensorColor; // Magenta, now dynamic
                const accentColor = this.engineColor; // Silver, now dynamic

                // Main body (large, circular core with extensions) - more layered
                ctx.fillStyle = bodyColor;
                ctx.beginPath();
                ctx.arc(0, 0, size * 0.7, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline
                
                ctx.fillStyle = accentColor; // Inner ring
                ctx.beginPath();
                ctx.arc(0, 0, size * 0.6, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline

                // Energy core (pulsating circle, fixed)
                ctx.fillStyle = energyColor;
                ctx.beginPath();
                ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline

                // Extensions (rectangles) - more intricate connections
                ctx.fillStyle = bodyColor;
                ctx.fillRect(-size * 0.2, -size * 1.0, size * 0.4, size * 0.2); // Top
                ctx.strokeRect(-size * 0.2, -size * 1.0, size * 0.4, size * 0.2); // Outline
                ctx.fillRect(-size * 0.2, size * 0.8, size * 0.4, size * 0.2); // Bottom
                ctx.strokeRect(-size * 0.2, size * 0.8, size * 0.4, size * 0.2); // Outline
                ctx.fillRect(-size * 1.0, -size * 0.2, size * 0.2, size * 0.4); // Left
                ctx.strokeRect(-size * 1.0, -size * 0.2, size * 0.2, size * 0.4); // Outline
                ctx.fillRect(size * 0.8, -size * 0.2, size * 0.2, size * 0.4); // Right
                ctx.strokeRect(size * 0.8, -size * 0.2, size * 0.2, size * 0.4); // Outline

                // Connecting lines/details
                ctx.strokeStyle = accentColor;
                ctx.beginPath();
                ctx.moveTo(size * 0.2, -size * 0.8);
                ctx.lineTo(size * 0.5, -size * 0.5);
                ctx.moveTo(-size * 0.2, -size * 0.8);
                ctx.lineTo(-size * 0.5, -size * 0.5);
                ctx.moveTo(size * 0.2, size * 0.8);
                ctx.lineTo(size * 0.5, size * 0.5);
                ctx.moveTo(-size * 0.2, size * 0.8);
                ctx.lineTo(-size * 0.5, size * 0.5);
                ctx.stroke();
            }

            drawVoidWarrior() {
                const size = this.radius * 1.8;
                const bodyColor = this.hullColor; // Dark, shadowy, now dynamic
                const eyeColor = this.sensorColor; // Glowing eyes, now dynamic
                const glowColor = this.sensorColor.replace(')', ', 0.4)'); // Yellow glow, now dynamic

                // Main body (abstract, shadowy shape - multi-pointed star/crystal)
                ctx.fillStyle = bodyColor;
                ctx.beginPath();
                ctx.moveTo(0, -size);
                ctx.lineTo(size * 0.4, -size * 0.4);
                ctx.lineTo(size, 0);
                ctx.lineTo(size * 0.4, size * 0.4);
                ctx.lineTo(0, size);
                ctx.lineTo(-size * 0.4, size * 0.4);
                ctx.lineTo(-size, 0);
                ctx.lineTo(-size * 0.4, -size * 0.4);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                // Central glowing eye - more pronounced glow
                ctx.fillStyle = glowColor;
                ctx.beginPath();
                ctx.arc(0, 0, size * 0.3, 0, Math.PI * 2); // Larger glow area
                ctx.fill();
                ctx.fillStyle = eyeColor;
                ctx.beginPath();
                ctx.arc(0, 0, size * 0.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline for eye

                // Subtle cracks/patterns
                ctx.strokeStyle = this.engineColor; // Darker lines, now dynamic
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(-size * 0.3, -size * 0.8);
                ctx.lineTo(size * 0.3, -size * 0.8);
                ctx.moveTo(-size * 0.8, -size * 0.3);
                ctx.lineTo(size * 0.8, -size * 0.3);
                ctx.moveTo(0, -size * 0.6);
                ctx.lineTo(0, size * 0.6);
                ctx.stroke();
            }

            drawVoidBeast() {
                const size = this.radius * 2.2;
                const bodyColor = this.hullColor; // Dark, amorphous, now dynamic
                const eyeColor = this.sensorColor; // Red, now dynamic
                const spikeColor = this.engineColor; // Gray, now dynamic
                const glowColor = this.sensorColor.replace(')', ', 0.3)'); // Red glow, now dynamic

                // Main body (large, amorphous blob) - more organic, less defined ellipse
                ctx.fillStyle = bodyColor;
                ctx.beginPath();
                ctx.moveTo(0, -size * 1.1);
                ctx.quadraticCurveTo(size * 0.9, -size * 0.8, size * 1.0, 0);
                ctx.quadraticCurveTo(size * 0.8, size * 0.9, 0, size * 1.1);
                ctx.quadraticCurveTo(-size * 0.8, size * 0.9, -size * 1.0, 0);
                ctx.quadraticCurveTo(-size * 0.9, -size * 0.8, 0, -size * 1.1);
                ctx.closePath();
                ctx.fill();
                ctx.stroke(); // Outline

                // Multiple eyes - more intense glow
                ctx.fillStyle = glowColor;
                ctx.beginPath();
                ctx.arc(-size * 0.3, -size * 0.4, size * 0.18, 0, Math.PI * 2);
                ctx.arc(size * 0.3, -size * 0.4, size * 0.18, 0, Math.PI * 2);
                ctx.arc(0, size * 0.3, size * 0.18, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = eyeColor;
                ctx.beginPath();
                ctx.arc(-size * 0.3, -size * 0.4, size * 0.1, 0, Math.PI * 2);
                ctx.arc(size * 0.3, -size * 0.4, size * 0.1, 0, Math.PI * 2);
                ctx.arc(0, size * 0.3, size * 0.1, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline for eyes

                // Spikes/protrusions - more numerous and jagged
                ctx.fillStyle = spikeColor;
                ctx.beginPath();
                ctx.moveTo(-size * 0.8, -size * 0.1); ctx.lineTo(-size * 1.1, -size * 0.3); ctx.lineTo(-size * 0.8, -size * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(size * 0.8, -size * 0.1); ctx.lineTo(size * 1.1, -size * 0.3); ctx.lineTo(size * 0.8, -size * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(-size * 0.5, size * 0.8); ctx.lineTo(-size * 0.7, size * 1.1); ctx.lineTo(-size * 0.3, size * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(size * 0.5, size * 0.8); ctx.lineTo(size * 0.7, size * 1.1); ctx.lineTo(size * 0.3, size * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(0, -size * 1.2); ctx.lineTo(size * 0.1, -size * 1.4); ctx.lineTo(-size * 0.1, -size * 1.4); ctx.closePath(); ctx.fill(); ctx.stroke();
            }

            drawChaosLord() { // Final Boss
                const size = this.radius * 0.8; // Base for this massive entity
                const coreColor = this.hullColor; // Darkred, now dynamic
                const tendrilColor = this.weaponColor; // Purple, now dynamic
                const eyeColor = this.sensorColor; // Lime, now dynamic
                const secondaryColor = this.engineColor; // Gray, for armor plates, now dynamic
                const glowStrength = 0.5 + Math.sin(gameTime / 200) * 0.2; // Pulsating glow

                // Main central core (large, jagged circle)
                ctx.fillStyle = coreColor;
                ctx.beginPath();
                ctx.arc(0, 0, size * 3.5, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline for core

                // Layered armor plates
                ctx.fillStyle = secondaryColor;
                for (let i = 0; i < 6; i++) {
                    const angle = (Math.PI / 3) * i + (this.animationTimer * 0.001); // Slowly rotating
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(angle) * size * 2.8, Math.sin(angle) * size * 2.8);
                    ctx.lineTo(Math.cos(angle + 0.5) * size * 3.2, Math.sin(angle + 0.5) * size * 3.2);
                    ctx.lineTo(Math.cos(angle + 0.3) * size * 3.8, Math.sin(angle + 0.3) * size * 3.8);
                    ctx.lineTo(Math.cos(angle - 0.2) * size * 3.8, Math.sin(angle - 0.2) * size * 3.8);
                    ctx.lineTo(Math.cos(angle - 0.5) * size * 3.2, Math.sin(angle - 0.5) * size * 3.2);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                }

                // Glowing central eye
                ctx.fillStyle = eyeColor.replace(')', `, ${glowStrength})`); // Dynamically set alpha
                ctx.beginPath();
                ctx.arc(0, 0, size * 1.2, 0, Math.PI * 2); // Larger glow
                ctx.fill();
                ctx.fillStyle = eyeColor;
                ctx.beginPath();
                ctx.arc(0, 0, size * 0.8, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline for eye

                // Tendrils/spikes - more complex and numerous
                ctx.fillStyle = tendrilColor;
                for (let i = 0; i < 12; i++) {
                    const angle = (Math.PI / 6) * i + (this.animationTimer * 0.002); // Faster rotation
                    const outerRadius = size * (4.0 + Math.sin(angle * 3 + this.animationTimer / 50) * 0.3); // Pulsating effect
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(angle) * size * 2.5, Math.sin(angle) * size * 2.5);
                    ctx.lineTo(Math.cos(angle) * outerRadius, Math.sin(angle) * outerRadius);
                    ctx.lineTo(Math.cos(angle + 0.1) * size * 3.5, Math.sin(angle + 0.1) * size * 3.5);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                }

                // Energy conduits/lines on the core
                ctx.strokeStyle = this.shieldColor.replace(')', `, ${glowStrength * 0.8})`); // Dynamically set alpha
                ctx.lineWidth = 3;
                for (let i = 0; i < 4; i++) {
                    const angleOffset = (Math.PI / 2) * i;
                    ctx.beginPath();
                    ctx.arc(0, 0, size * 1.5, angleOffset, angleOffset + Math.PI / 3);
                    ctx.stroke();
                }
            }


            drawDefaultSpaceEnemy() {
                let currentRadius = this.radius;
                const bodyColor = this.hullColor;
                const lightColor = this.sensorColor.replace(')', ', 0.6)'); // Red default, now dynamic and less opaque

                // Main body (circle)
                ctx.fillStyle = bodyColor;
                ctx.beginPath();
                ctx.arc(0, 0, currentRadius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke(); // Outline
                
                // Small side thrusters (rectangles)
                ctx.fillStyle = lightColor;
                ctx.fillRect(currentRadius * 0.8, -currentRadius * 0.1, currentRadius * 0.3, currentRadius * 0.2);
                ctx.strokeRect(currentRadius * 0.8, -currentRadius * 0.1, currentRadius * 0.3, currentRadius * 0.2); // Outline
                ctx.fillRect(-currentRadius * 1.1, -currentRadius * 0.1, currentRadius * 0.3, currentRadius * 0.2);
                ctx.strokeRect(-currentRadius * 1.1, -currentRadius * 0.1, currentRadius * 0.3, currentRadius * 0.2); // Outline

                if (this.isBoss) {
                    // Energy rings for bosses (static)
                    ctx.beginPath();
                    ctx.arc(0, 0, currentRadius + 5, 0, Math.PI * 2);
                    ctx.strokeStyle = `rgba(255, 255, 255, 0.3)`; // white
                    ctx.lineWidth = 2;
                    ctx.stroke();
                }
            }
        }