class Player {
            constructor(x, y, color, controls, name, image = null) {
                this.x = x;
                this.y = y;
                this.radius = 15 * GAME_SCALE_FACTOR; // Increased by 50%
                this.color = color; // Base ship color
                this.speed = BALANCE.player.speed;
                this.maxSpeed = BALANCE.player.maxSpeed;
                this.health = BALANCE.player.health;
                this.maxHealth = BALANCE.player.health; // Fixed maximum health, does not increase with level
                this.damage = BALANCE.player.damage;
                this.projectileCount = BALANCE.player.projectileCount;
                this.ammo = BALANCE.player.ammo;
                this.maxAmmo = BALANCE.player.ammo;
                this.ammoRegenTimer = 0;
                this.level = 1;
                this.exp = 0;
                this.expNeeded = BALANCE.player.expNeeded;
                this.extraExpBonus = 0;
                this.controls = controls;
                this.lastShot = 0;
                this.shotInterval = BALANCE.player.shotInterval; // ~1.7 shots per second

                this.activeGadget = null;
                this.gadgetLevels = {
                    impulse: 1,
                    repair: 1,
                    asteroid_belt: 1,
                    temporal_dilator: 1
                };
                this.gadgetUpgradeChoices = {
                    impulse: {},
                    repair: {},
                    asteroid_belt: {},
                    temporal_dilator: {}
                };
                this.gadgetUpgradesTaken = {}; // cada melhoria de bugiganga so pode ser coletada uma vez
                this.gadgetLastUsed = {};
                this.gadgetCooldowns = {};
                this.gadgetState = {
                    immuneShieldActive: false,
                    impulseDashing: false,
                    impulseEndTime: 0,
                    impulseDashSpeed: 0,
                    impulseDashAngle: 0,
                    impulseDashDistanceRemaining: 0,
                    impulseSpeedBoostActive: false,
                    impulseSpeedBoostEndTime: 0,
                    impulseSpeedBoostMultiplier: 1,
                    impulsePostSpeedMs: 0,
                    impulseShieldActive: false,
                    impulseShieldEndTime: 0,
                    repairShieldActive: false,
                    repairShieldEndTime: 0,
                    repairShieldUsed: false,
                    repairPulseActive: false,
                    repairPulseEndTime: 0,
                    repairRegenTimer: 0,
                    repairRegenInterval: 5000,
                    repairRegenAmount: 1,
                    repairDamageReduction: false,
                    repairDamageReductionEndTime: 0,
                    asteroidActive: false,
                    temporalDilatorActive: false,
                    temporalDilatorEndTime: 0
                };

                this.invincible = false;
                this.invincibleTimer = 0;
                this.invincibleDuration = BALANCE.player.invincibleMs;
                this.invincibleOverrideMs = 0; // longer invincibility after being revived

                // Co-op: a downed player waits to be revived by the partner
                this.isDowned = false;
                this.reviveProgress = 0;
                this.timesDowned = 0;
                this.revivesGiven = 0;
                this.pendingKillHeal = false;

                this.status = {
                    paralyzed: false,
                    paralyzeTimer: 0,
                    paralyzeDuration: 0,
                    slowed: false,
                    slowTimer: 0,
                    slowDuration: 0,
                    slowFactor: 1,
                    poisoned: false,
                    poisonTimer: 0,
                    poisonDuration: 0,
                    poisonDamage: 0,
                    poisonInterval: 1000,
                    poisonLastTick: Date.now(),
                    pushVelocityX: 0,
                    pushVelocityY: 0,
                };

                // Weapon animation properties
                this.weaponAnimationTimer = 0;
                this.weaponAnimationDuration = 100; // milliseconds for shot animation
                this.weaponAnimationScale = 0; // Current scale factor for barrel expansion
                this.weaponMaxAnimationScale = 0.3; // Max 30% expansion

                // Legendary Abilities Levels and derived stats
                this.legendaryAbilitiesLevels = {
                    venom: 0,
                    ricochet_bullets: 0,
                    speedy_trigger: 0,
                    potentializer: 0,
                    bomb_shots: 0,
                    clone_shots: 0,
                    ammo_collector: 0,
                };
                // Stats derived from legendary abilities
                this.projectileSpeedMultiplier = BALANCE.player.projectileSpeedMultiplier;
                this.ricochetBulletsEnabled = false;
                this.bombShotsEnabled = false;
                
                // VENOM specific properties
                this.trailEnabled = false;
                this.trailDuration = 0;
                this.trailDamage = 0;
                // Counter to apply enhanced venom shot every 5th basic shot
                this.venomShotCounter = 0;

                // Projectile attribute level (for Max.Lvl)
                // Removed to allow +1 PROJECTILE to be chosen infinitely
                // this.projectileUpgradeLevel = 0; 
                
                this.specialAbilities = {
                    push: { level: 0, timer: 0, interval: BALANCE.abilityIntervalMs.push, originalInterval: BALANCE.abilityIntervalMs.push, active: false, duration: 1200, baseRadius: (120 * 2) * 0.325, damageInterval: 180, lastDamageTime: 0, maxLevel: 10, description: 'Cria uma barreira de energia que captura inimigos e os liberta apenas ao desaparecer. Cada nível aumenta o alcance para agarrar inimigos mais distantes.' }, // maxLevel 10
                    plasma_explosion: { level: 0, timer: 0, interval: BALANCE.abilityIntervalMs.plasma_explosion, originalInterval: BALANCE.abilityIntervalMs.plasma_explosion, projectileCount: 1, baseRadius: 70 * 2, baseDuration: 3500, damageInterval: 500, lastDamageTime: 0, maxLevel: 10, description: 'Lança um projétil que explode ao atingir um inimigo e deixa uma área em chamas.' }, // maxLevel 10
                    lethal_shot: { level: 0, timer: 0, interval: BALANCE.abilityIntervalMs.lethal_shot, originalInterval: BALANCE.abilityIntervalMs.lethal_shot, sizeMultiplier: 1, maxLevel: 10, description: 'Dispara um projétil perfurante que atravessa inimigos e causa grande dano concentrado.' }, // maxLevel 10
                    zap: { level: 0, timer: 0, interval: BALANCE.abilityIntervalMs.zap, originalInterval: BALANCE.abilityIntervalMs.zap, maxTargets: 0, maxLevel: 10, description: 'Libera um raio que ricocheteia entre vários inimigos, atingindo vários alvos em cadeia.' }, // maxTargets starts at 0 (adjusted to 3 in applySpecialUpgrade), maxLevel 10
                    tactical_boomerang: { level: 0, timer: 0, interval: BALANCE.abilityIntervalMs.tactical_boomerang, originalInterval: BALANCE.abilityIntervalMs.tactical_boomerang, projectileCount: 0, baseDistance: 300, lastReturnTime: 0, waitingForReturn: false, maxLevel: 10, description: 'Lança bumerangues que retornam ao jogador. Cada nível adiciona bumerangues extras.' }, // projectileCount starts at 0, maxLevel 10
                    tornado_grenade: { level: 0, timer: 0, interval: BALANCE.abilityIntervalMs.tornado_grenade, originalInterval: BALANCE.abilityIntervalMs.tornado_grenade, duration: 3500, originalDuration: 3500, baseRadius: (50 * 2) * 1.5 * 1.10, damageInterval: 1000, lastDamageTime: 0, maxLevel: 10, areaScale: 1, description: 'Arremessa uma granada que cria um vórtice de energia, puxando inimigos e causando dano ao longo do tempo.' }, // maxLevel 10
                    gravitational_orb: { level: 0, timer: 0, orbitDuration: 4000, restDuration: 3000, interval: 4000 + 3000, originalInterval: 4000 + 3000, orbitRadius: 210, angularVelocity: 0.003, damageInterval: 500, lastDamageTime: 0, maxLevel: 10, originalShotInterval: 1000, description: 'Cria um ORBE gravitacional que orbita o jogador, puxando e danificando inimigos próximos.' },
                    laser_slash: { level: 0, timer: 0, interval: BALANCE.abilityIntervalMs.laser_slash, originalInterval: BALANCE.abilityIntervalMs.laser_slash, range: 252, arcWidth: Math.PI / 2, damageInterval: 50, originalDamageInterval: 50, lastDamageTime: 0, maxLevel: 10, description: 'Desliza uma lâmina de energia à frente em um arco, cortando inimigos e abrindo espaço.' } // maxLevel 10
                };
                this.kills = 0;
                this.image = image; // Custom ship image
                this.name = name;
                // Adjust playerNumber based on CYAN or PURPLE color
                this.playerNumber = (color === 'rgba(0, 255, 255, 0.8)') ? 1 : 2; 

                // Set initial damage for special abilities
                this.updateSpecialAbilityDamages();

                // For sequential boomerang launches
                this.boomerangLaunchQueue = [];
                this.lastBoomerangLaunchTime = 0;
                this.lastBoomerangReturnTime = 0;
                this.speedyTriggerBonusShotsPerSec = 0;
                this.speedyTriggerLastHitTime = 0;
                this.speedyTriggerMoveBonusPercent = 0;
                this.speedyTriggerLastAttackTime = 0;
                this.potentializerBonusDamage = 0;
                this.potentializerUnlockedAbilityIds = {};

                // ZAP animation properties
                this.zapAnimationScale = 1;
                this.zapAnimationDirection = 1; // 1 for increasing, -1 for decreasing
                this.zapRotation = 0;
                this.zapAnimationSpeed = 0.05; // Base speed for scale and rotation
            }

            updateSpecialAbilityDamages() {
                // Adds a check to ensure this.specialAbilities is defined
                if (!this.specialAbilities) {
                    console.error("Erro: 'specialAbilities' está indefinido para o jogador. Não foi possível atualizar os danos da habilidade.");
                    return; // Exits the function to prevent subsequent errors
                }

                if (this.specialAbilities.tornado_grenade) {
                    this.specialAbilities.tornado_grenade.damage = calculateSpecialAbilityDamage(this, 'tornado_grenade'); 
                }
                if (this.specialAbilities.push) {
                    this.specialAbilities.push.damage = calculateSpecialAbilityDamage(this, 'push');
                }
                if (this.specialAbilities.zap) { // Added null check here
                    this.specialAbilities.zap.damage = calculateSpecialAbilityDamage(this, 'zap');
                }
                if (this.specialAbilities.tactical_boomerang) {
                    this.specialAbilities.tactical_boomerang.damage = calculateSpecialAbilityDamage(this, 'tactical_boomerang');
                }
                if (this.specialAbilities.plasma_explosion) {
                    this.specialAbilities.plasma_explosion.damage = calculateSpecialAbilityDamage(this, 'plasma_explosion');
                }
                if (this.specialAbilities.lethal_shot) {
                    this.specialAbilities.lethal_shot.damage = calculateSpecialAbilityDamage(this, 'lethal_shot');
                }
                if (this.specialAbilities.gravitational_orb) {
                    this.specialAbilities.gravitational_orb.damage = calculateSpecialAbilityDamage(this, 'gravitational_orb');
                }
                if (this.specialAbilities.laser_slash) {
                    this.specialAbilities.laser_slash.damage = calculateSpecialAbilityDamage(this, 'laser_slash');
                }
                
                // Update trail damage based on player's current damage
                this.trailDamage = calculateSpecialAbilityDamage(this, 'venom_trail');
            }

            update(deltaTime) {
                HitFx.tickPlayer(this, deltaTime);
                if (this.isDowned) return; // no movement, shooting, abilities or gadgets

                let moveX = 0;
                let moveY = 0;

                // Applies movement and shot speed increase from the +SPEED attribute
                let currentSpeed = this.speed;
                let currentShotInterval = this.shotInterval;
                const speedyTriggerMoveBonus = (this.legendaryAbilitiesLevels && this.legendaryAbilitiesLevels.speedy_trigger > 0)
                    ? (this.speedyTriggerMoveBonusPercent || 0)
                    : 0;
                // 'projectileUpgradeLevel' is used for +Projectiles, the speed bonus is a separate basic attribute.
                // The +SPEED attribute does not have its own 'Level' associated with `projectileUpgradeLevel`.
                // The speed logic should be applied via `applyBasicUpgrade` and directly change `speed` and `shotInterval`.

                if (this.status.paralyzed) {
                    currentSpeed = 0;
                }
                if (this.status.slowed) {
                    currentSpeed *= this.status.slowFactor;
                }
                currentSpeed *= 1 + speedyTriggerMoveBonus;
                // Bonus de bugiganga: precisam valer antes do calculo do movimento
                if (this.gadgetState.impulseSpeedBoostActive) {
                    currentSpeed *= this.gadgetState.impulseSpeedBoostMultiplier || 1;
                }
                if (this.gadgetState.temporalDilatorActive && this.gadgetUpgradeChoices.temporal_dilator?.speedBoost) {
                    currentSpeed *= BALANCE.temporalDilator.speedBoostMultiplier;
                }

                if (this.status.pushVelocityX || this.status.pushVelocityY) {
                    this.x += this.status.pushVelocityX;
                    this.y += this.status.pushVelocityY;
                    this.status.pushVelocityX *= 0.72;
                    this.status.pushVelocityY *= 0.72;
                    if (Math.abs(this.status.pushVelocityX) + Math.abs(this.status.pushVelocityY) < 0.15) {
                        this.status.pushVelocityX = 0;
                        this.status.pushVelocityY = 0;
                    }
                }


                if (this.controls.up) moveY -= currentSpeed;
                if (this.controls.down) moveY += currentSpeed;
                if (this.controls.left) moveX -= currentSpeed;
                if (this.controls.right) moveX += currentSpeed;

                if (moveX !== 0 && moveY !== 0) {
                    moveX *= 0.7071; // Normalize diagonal speed
                    moveY *= 0.7071;
                }

                if (this.gadgetState.impulseDashing) {
                    if (this.gadgetUpgradesTaken.impulse_steering) this.steerImpulse(deltaTime);
                    const dashSpeed = this.gadgetState.impulseDashSpeed || (currentSpeed * 2.8);
                    const dashAngle = this.gadgetState.impulseDashAngle != null ? this.gadgetState.impulseDashAngle : Math.atan2(moveY, moveX);
                    moveX = Math.cos(dashAngle) * dashSpeed;
                    moveY = Math.sin(dashAngle) * dashSpeed;
                }

                this.x += moveX;
                this.y += moveY;

                // Limit player within world bounds (allow leaving viewport; camera follows)
                const worldW = window.worldWidth || canvas.width * 3;
                const worldH = window.worldHeight || canvas.height * 3;
                this.x = Math.max(this.radius, Math.min(worldW - this.radius, this.x));
                this.y = Math.max(this.radius, Math.min(worldH - this.radius, this.y));

                // If there are multiple players, and the other player is NOT visible, prevent this player from leaving the current viewport
                if (players && players.length > 1) {
                    const other = players.find(p => p !== this);
                    if (other) {
                        const otherVisible = (other.x >= window.viewLeft && other.x <= window.viewRight && other.y >= window.viewTop && other.y <= window.viewBottom);
                        if (!otherVisible) {
                            // Clamp current player to viewport so they cannot leave while other is off-screen
                            const vxMin = window.viewLeft + this.radius;
                            const vxMax = window.viewRight - this.radius;
                            const vyMin = window.viewTop + this.radius;
                            const vyMax = window.viewBottom - this.radius;
                            this.x = Math.max(vxMin, Math.min(vxMax, this.x));
                            this.y = Math.max(vyMin, Math.min(vyMax, this.y));
                        }
                    }
                }

                const now = Date.now();

                if (this.legendaryAbilitiesLevels && this.legendaryAbilitiesLevels.speedy_trigger > 0) {
                    if (this.speedyTriggerLastAttackTime && now - this.speedyTriggerLastAttackTime > 3000) {
                        this.speedyTriggerBonusShotsPerSec = 0;
                        this.speedyTriggerLastHitTime = 0;
                        this.speedyTriggerMoveBonusPercent = 0;
                        this.speedyTriggerLastAttackTime = 0;
                    }
                }

                // Auto-fire: only shoot if there is a visible enemy inside the current viewport
                const effectiveInterval = (typeof getEffectiveShotInterval === 'function') ? getEffectiveShotInterval(this) : currentShotInterval;
                if (now - this.lastShot > effectiveInterval) {
                    const targetEnemy = findClosestVisibleEnemy(this);
                    if (targetEnemy) {
                        const baseAngle = Math.atan2(targetEnemy.y - this.y, targetEnemy.x - this.x);
                        const fired = fireBasicProjectiles(this, baseAngle);
                        if (fired) {
                            this.lastShot = now;
                            this.weaponAnimationTimer = this.weaponAnimationDuration; // Trigger weapon animation
                        }
                    }
                }

                // Update weapon animation timer for barrel expansion
                if (this.weaponAnimationTimer > 0) {
                    this.weaponAnimationTimer -= deltaTime;
                    // Scale from max to 0 as timer decreases
                    this.weaponAnimationScale = this.weaponMaxAnimationScale * (this.weaponAnimationTimer / this.weaponAnimationDuration);
                }
                else {
                    this.weaponAnimationScale = 0;
                }

                // Invincibility
                if (this.invincible) {
                    this.invincibleTimer += deltaTime;
                    if (this.invincibleTimer >= (this.invincibleOverrideMs || this.invincibleDuration)) {
                        this.invincible = false;
                        this.invincibleTimer = 0;
                        this.invincibleOverrideMs = 0;
                    }
                }

                if (this.status.paralyzed) {
                    this.status.paralyzeTimer += deltaTime;
                    if (this.status.paralyzeTimer >= this.status.paralyzeDuration) {
                        this.status.paralyzed = false;
                        this.status.paralyzeTimer = 0;
                    }
                }

                if (this.status.slowed) {
                    this.status.slowTimer += deltaTime;
                    if (this.status.slowTimer >= this.status.slowDuration) {
                        this.status.slowed = false;
                        this.status.slowTimer = 0;
                        this.status.slowDuration = 0;
                        this.status.slowFactor = 1;
                    }
                }

                if (this.status.poisoned) {
                    this.status.poisonTimer += deltaTime;
                    if (now - this.status.poisonLastTick >= this.status.poisonInterval) {
                        this.status.poisonLastTick = now;
                        this.takeDamage(this.status.poisonDamage);
                    }
                    if (this.status.poisonTimer >= this.status.poisonDuration) {
                        this.status.poisoned = false;
                        this.status.poisonTimer = 0;
                        this.status.poisonDuration = 0;
                        this.status.poisonDamage = 0;
                    }
                }

                if (this.ammo < this.maxAmmo) {
                    this.ammoRegenTimer += deltaTime;
                    while (this.ammoRegenTimer >= BALANCE.player.ammoRegenMs && this.ammo < this.maxAmmo) {
                        const regenAmount = Math.min(BALANCE.player.ammoRegenAmount, this.maxAmmo - this.ammo);
                        this.ammo += regenAmount;
                        this.ammo = Math.min(this.ammo, this.maxAmmo);
                        this.ammoRegenTimer -= BALANCE.player.ammoRegenMs;
                    }
                } else {
                    this.ammoRegenTimer = 0;
                }

                this.updateSpecialAbilities(deltaTime);
                this.updateGadgetState(deltaTime);
                this.handleBoomerangLaunchQueue(now); // Handle sequential boomerang launches
            }

            // IMPULSO GUIADO: as teclas de movimento giram o voo aos poucos
            steerImpulse(deltaTime) {
                const inputX = (this.controls.right ? 1 : 0) - (this.controls.left ? 1 : 0);
                const inputY = (this.controls.down ? 1 : 0) - (this.controls.up ? 1 : 0);
                if (inputX === 0 && inputY === 0) return;
                const current = this.gadgetState.impulseDashAngle || 0;
                const difference = Math.atan2(inputY, inputX) - current;
                const wrapped = Math.atan2(Math.sin(difference), Math.cos(difference));
                const maxTurn = BALANCE.impulse.steerTurnRadPerSec * deltaTime / 1000;
                this.gadgetState.impulseDashAngle = current + Math.max(-maxTurn, Math.min(maxTurn, wrapped));
            }

            updateGadgetState(deltaTime) {
                const now = Date.now();
                if (this.gadgetState.impulseDashing && now >= this.gadgetState.impulseEndTime) {
                    this.gadgetState.impulseDashing = false;
                    this.gadgetState.immuneShieldActive = false;
                    // VELOCIDADE POS-IMPULSO: a duracao conta a partir do fim do voo
                    const postSpeedMs = this.gadgetState.impulsePostSpeedMs || 0;
                    this.gadgetState.impulseSpeedBoostActive = postSpeedMs > 0;
                    this.gadgetState.impulseSpeedBoostEndTime = postSpeedMs > 0 ? now + postSpeedMs : 0;
                    Sfx.play('gd_impulse_end');
                }

                if (this.gadgetState.impulseSpeedBoostActive && now >= this.gadgetState.impulseSpeedBoostEndTime) {
                    this.gadgetState.impulseSpeedBoostActive = false;
                }

                if (this.gadgetState.repairPulseActive && now >= this.gadgetState.repairPulseEndTime) {
                    this.gadgetState.repairPulseActive = false;
                    Sfx.play('gd_repair_end');
                    this.gadgetState.repairRegenInterval = 1000;
                    this.gadgetState.repairRegenAmount = 1;
                    this.gadgetState.repairRegenTimer = 0;
                    this.gadgetState.repairDamageReduction = false;
                    this.gadgetState.repairDamageReductionEndTime = 0;
                }

                if (this.gadgetState.repairDamageReduction && this.gadgetState.repairDamageReductionEndTime && now >= this.gadgetState.repairDamageReductionEndTime) {
                    this.gadgetState.repairDamageReduction = false;
                }

                if (this.gadgetState.repairRegenTimer >= this.gadgetState.repairRegenInterval) {
                    this.gadgetState.repairRegenTimer -= this.gadgetState.repairRegenInterval;
                    if (this.health > 0 && this.health < this.maxHealth) {
                        this.health = Math.min(this.maxHealth, this.health + this.gadgetState.repairRegenAmount);
                    }
                }

                if (this.gadgetState.repairPulseActive) {
                    this.gadgetState.repairRegenTimer += deltaTime;
                } else {
                    this.gadgetState.repairRegenTimer = 0;
                }

                if (this.gadgetState.asteroidActive && now >= this.gadgetState.asteroidEndTime) {
                    this.gadgetState.asteroidActive = false;
                    Sfx.play('gd_asteroid_end');
                }

                if (this.gadgetState.temporalDilatorActive && now >= this.gadgetState.temporalDilatorEndTime) {
                    this.gadgetState.temporalDilatorActive = false;
                    Sfx.play('gd_temporal_end');
                }
            }

            takeDamage(amount) {
                if (this.isDowned) return;

                if (this.gadgetState && this.gadgetState.immuneShieldActive) {
                    Sfx.play('gd_shield_block');
                    return; // Negate all damage while shield is active
                }

                if (this.gadgetState && this.gadgetState.repairDamageReduction) {
                    amount = amount * 0.1;
                }

                if (!this.invincible) {
                    this.health -= Math.floor(amount);
                    this.invincible = true;
                    this.invincibleTimer = 0;
                    HitFx.playerHurt(this);
                    if (this.health > 0) Sfx.play(this.gadgetState && this.gadgetState.repairDamageReduction ? 'player_hurt_armored' : 'player_hurt');
                    if (this.health <= 0) {
                        this.health = 0;
                        onPlayerHealthDepleted(this);
                    }
                }
            }

            applyStatusEffect(effect) {
                if (!effect || !effect.type) return;
                switch (effect.type) {
                    case 'paralyze':
                        this.status.paralyzed = true;
                        this.status.paralyzeTimer = 0;
                        this.status.paralyzeDuration = effect.duration || 1200;
                        break;
                    case 'slow':
                        this.status.slowed = true;
                        this.status.slowTimer = 0;
                        this.status.slowDuration = effect.duration || 2400;
                        this.status.slowFactor = effect.factor || 0.5;
                        break;
                    case 'poison':
                        this.status.poisoned = true;
                        this.status.poisonTimer = 0;
                        this.status.poisonDuration = effect.duration || 4000;
                        this.status.poisonDamage = effect.damage || 2;
                        this.status.poisonInterval = effect.interval || 1000;
                        this.status.poisonLastTick = Date.now();
                        break;
                    case 'push':
                        this.status.pushVelocityX = (effect.powerX || 0) * 1.2;
                        this.status.pushVelocityY = (effect.powerY || 0) * 1.2;
                        break;
                    default:
                        break;
                }
            }

            getExpMultiplier() {
                return 1 + Math.max(0, Number(this.extraExpBonus || 0));
            }

            gainExp(amount) {
                if (typeof amount !== 'number' || amount <= 0) {
                    return;
                }

                const scaledAmount = amount * this.getExpMultiplier();
                this.exp += scaledAmount;
                while (this.exp >= this.expNeeded) {
                    this.levelUp();
                    // Stop after the first level-up so the player can choose an upgrade before leveling again.
                    break;
                }
                if (this.exp < 0) {
                    this.exp = 0;
                }
            }

            levelUp() {
                Sfx.play('level_up');
                this.level++;
                this.exp -= this.expNeeded;
                if (this.exp < 0) {
                    this.exp = 0;
                }
                this.expNeeded += BALANCE.player.expNeededPerLevel; // Progression: 8, 11, 14, 17...

                this.damage += BALANCE.player.damagePerLevel;
                this.updateSpecialAbilityDamages();

                const isLegendaryLevel = this.level >= 10 && this.level % 10 === 0 && !hasAllLegendaryAbilities(this);
                const isGadgetUpgradeLevel = this.level % 12 === 0;
                if (isGadgetUpgradeLevel && this.activeGadget) {
                    this.gadgetLevels[this.activeGadget] = (this.gadgetLevels[this.activeGadget] || 1) + 1;
                }

                // Always show the upgrade selection menu after leveling up.
                // Special menus take priority for legendary and gadget upgrade thresholds.
                showUpgradeSelectionMenu(this);

                updateUI();
            }

            // Handles sequential boomerang launches
            handleBoomerangLaunchQueue(now) {
                if (this.boomerangLaunchQueue.length > 0 && now - this.lastBoomerangLaunchTime >= 200) { // 0.2 seconds delay
                    const nextBoomerang = this.boomerangLaunchQueue.shift();
                    projectiles.push(nextBoomerang);
                    Sfx.playAt('ab_boomerang_throw', this.x, this.y);
                    this.lastBoomerangLaunchTime = now;
                }
            }

            updateSpecialAbilities(deltaTime) {
                const now = Date.now();
                
                // Ability: Electromagnetic Pulse (PUSH)
                if (this.specialAbilities.push.level > 0) {
                    this.specialAbilities.push.timer += deltaTime;
                    if (this.specialAbilities.push.timer >= this.specialAbilities.push.interval) {
                        this.specialAbilities.push.active = true;
                        this.specialAbilities.push.timer = 0;
                        this.specialAbilities.push.lastDamageTime = now;
                        Sfx.playAt('ab_push', this.x, this.y, { pitch: this.specialAbilities.push.level >= 10 ? -3 : 0 });

                        const level = this.specialAbilities.push.level;
                        let barrierThickness = 300 * 0.5 * 1.2 * 1.5; // taller height for a slimmer punch effect
                        let barrierLength = 70 * 0.5 * 1.2 * 1.5; // wider barrier
                        const barrierSpeed = 7; // slower animation
                        const baseDistance = 380;
                        const barrierDistance = Math.floor(baseDistance * Math.pow(1.13, Math.max(0, level - 1)));
                        if (level === this.specialAbilities.push.maxLevel) {
                            barrierLength *= 2;
                            barrierThickness *= 2;
                        }

                        const groupTarget = findNearestEnemyCluster(this);
                        const directionAngle = groupTarget ? Math.atan2(groupTarget.y - this.y, groupTarget.x - this.x) : Math.random() * Math.PI * 2;

                        specialEffects.push({
                            type: 'push',
                            player: this,
                            x: this.x,
                            y: this.y,
                            direction: directionAngle,
                            speed: barrierSpeed,
                            distanceTraveled: 0,
                            maxDistance: barrierDistance,
                            barrierLength: barrierLength,
                            barrierHalfThickness: barrierThickness / 2,
                            damage: this.specialAbilities.push.damage,
                            timer: 0,
                            duration: 2100,
                            damageInterval: 220,
                            lastDamageTime: now,
                            level: level,
                            attachedEnemies: [],
                            enemiesHit: new Set(),
                            paralyzeOnEnd: level === this.specialAbilities.push.maxLevel,
                            trailPoints: [],
                            maxTrailPoints: 24
                        });
                    }
                }

                // Ability: Explosive Missile (PLASMA EXPLOSION)
                if (this.specialAbilities.plasma_explosion.level > 0) {
                    this.specialAbilities.plasma_explosion.timer += deltaTime;
                    if (this.specialAbilities.plasma_explosion.timer >= this.specialAbilities.plasma_explosion.interval) {
                        this.specialAbilities.plasma_explosion.timer = 0;

                        let targetPosition;
                        // Prioritize boss, otherwise dense cluster within canvas
                        const closestBoss = findClosestBoss(this);
                        if (closestBoss) {
                            targetPosition = { x: closestBoss.x, y: closestBoss.y };
                        } else {
                            targetPosition = findDenseEnemyTargetInCanvas();
                        }
                        
                        if (!targetPosition) {
                            // Fallback if no enemies or dense cluster found
                            targetPosition = { x: this.x + Math.cos(Math.random() * Math.PI * 2) * (250), y: this.y + Math.sin(Math.random() * Math.PI * 2) * (250) };
                        }
                        const angle = Math.atan2(targetPosition.y - this.y, targetPosition.x - this.x);
                        
                        Sfx.playAt('ab_plasma_fire', this.x, this.y);
                        // PLASMA EXPLOSION - Max Level (10): Launches 3 Projectiles in the same direction with spread
                        if (this.specialAbilities.plasma_explosion.level === 10) {
                            const spreadAngle = 0.5; // Small angular spread for the 3 Projectiles
                            fireSpecialProjectile(this, 'plasma_explosion', angle - spreadAngle, targetPosition);
                            fireSpecialProjectile(this, 'plasma_explosion', angle, targetPosition);
                            fireSpecialProjectile(this, 'plasma_explosion', angle + spreadAngle, targetPosition);
                        } else {
                            fireSpecialProjectile(this, 'plasma_explosion', angle, targetPosition);
                        }
                    }
                }

                // Ability: Piercing Ray (LETHAL SHOT)
                if (this.specialAbilities.lethal_shot.level > 0) {
                    this.specialAbilities.lethal_shot.timer += deltaTime;
                    if (this.specialAbilities.lethal_shot.timer >= this.specialAbilities.lethal_shot.interval) {
                        this.specialAbilities.lethal_shot.timer = 0;

                        let targetEnemy;
                        // Prioritize boss for LETHAL SHOT
                        const closestBoss = findClosestBoss(this);
                        if (closestBoss) {
                            targetEnemy = closestBoss;
                        } else {
                            // LETHAL SHOT - Target the furthest enemy INSIDE the canvas
                            targetEnemy = findFurthestEnemyInCanvas(this);
                        }
                        
                        let angle;
                        if (targetEnemy) {
                            angle = Math.atan2(targetEnemy.y - this.y, targetEnemy.x - this.x);
                        } else {
                            angle = Math.random() * Math.PI * 2; // Fallback to random if no visible enemy
                        }
                        
                        // Removes the wind trail that causes Damage. The ability should only be a Projectile that pierces everything.
                        // It should increase 20% in size at each Level, except for Level 1, this change affects Level 2 onwards.
                        const lethalShotRadius = (GAME_SCALE_FACTOR * 12) * (this.specialAbilities.lethal_shot.level === 1 ? 1 : 1 + (this.specialAbilities.lethal_shot.level - 1) * 0.2);
                        let lethalShotSpeed = (6 * this.projectileSpeedMultiplier);
                        
                        // LETHAL SHOT - Level 10: Will move much faster and launch 3 additional LETHAL SHOTS
                        if (this.specialAbilities.lethal_shot.level === 10) {
                            lethalShotSpeed *= 1.5; // Example: 50% faster
                            
                            // Launch 3 additional shots in cardinal/diagonal positions relative to the original attack
                            const additionalAngles = [
                                angle + Math.PI / 2,    // 90 degrees clockwise (e.g., up if original is right)
                                angle - Math.PI / 2,    // 90 degrees counter-clockwise (e.g., down if original is right)
                                angle + Math.PI         // 180 degrees (e.g., left if original is right)
                            ];

                            additionalAngles.forEach(extraAngle => {
                                projectiles.push({
                                    x: this.x,
                                    y: this.y,
                                    radius: lethalShotRadius,
                                    speed: lethalShotSpeed,
                                    angle: extraAngle,
                                    damage: this.specialAbilities.lethal_shot.damage,
                                    color: '#FF69B4',
                                    type: 'lethal_shot',
                                    isBasicProjectile: false, // Added to identify special projectiles
                                    player: this,
                                    enemiesHit: new Set(), // Changed to Set
                                    pierceCount: 999,
                                    isDuplicate: true, // Mark as duplicate
                                    spawnTime: Date.now(),
                                    isWindTrailProjectile: false, // No wind trail with Damage
                                    trailPoints: [],
                                    maxTrailPoints: 15,
                                });
                            });
                        }

                        // Always launch the main lethal_shot
                        Sfx.playAt('ab_lethal', this.x, this.y, { pitch: this.specialAbilities.lethal_shot.level >= 10 ? -2 : 0 });
                        projectiles.push({
                            x: this.x,
                            y: this.y,
                            radius: lethalShotRadius,
                            speed: lethalShotSpeed,
                            angle: angle,
                            damage: this.specialAbilities.lethal_shot.damage,
                            color: '#FF69B4', // Pink
                            type: 'lethal_shot',
                            isBasicProjectile: false, // Added to identify special projectiles
                            player: this,
                            enemiesHit: new Set(), // Changed to Set
                            pierceCount: 999,
                            isDuplicate: false,
                            spawnTime: Date.now(),
                            isWindTrailProjectile: false, // No wind trail with Damage
                            trailPoints: [],
                            maxTrailPoints: 15,
                            
                        });
                    }
                }

                // Ability: Electric Shock (ZAP)
                if (this.specialAbilities.zap.level > 0) {
                    this.specialAbilities.zap.timer += deltaTime;
                    if (this.specialAbilities.zap.timer >= this.specialAbilities.zap.interval) {
                        this.specialAbilities.zap.timer = 0;
                        
                        // Target the closest enemy for the first Zap shot.
                        const targetEnemy = findClosestEnemyIncludingCaptured(this);

                        let angle;
                        if (targetEnemy) {
                            angle = Math.atan2(targetEnemy.y - this.y, targetEnemy.x - this.x);
                        } else {
                            angle = Math.random() * Math.PI * 2;
                        }

                        const currentMaxTargets = this.specialAbilities.zap.maxTargets > 0 ? this.specialAbilities.zap.maxTargets : 4;
                        const zapConfig = {
                            x: this.x,
                            y: this.y,
                            radius: (14 * GAME_SCALE_FACTOR), // Radius with 50% more
                            speed: (8 * this.projectileSpeedMultiplier),
                            angle: angle,
                            damage: this.specialAbilities.zap.damage,
                            color: '#00FFFF', // Neon cyan for Zap
                            type: 'zap',
                            isBasicProjectile: false,
                            player: this,
                            enemiesHit: new Set(),
                            targetsHitCount: 0,
                            maxTargets: currentMaxTargets,
                            lastHitEnemyId: null,
                            isDuplicate: false,
                            spawnTime: Date.now(),
                            pierceCount: 0,
                            paralyzeOnHit: this.specialAbilities.zap.level === 10,
                            trailPoints: [],
                            maxTrailPoints: 15,
                            zapAnimationState: 0,
                            zapCurrentScale: 1,
                            zapAnimationDirection: 1,
                            zapRotation: 0,
                            primaryTargetId: targetEnemy ? targetEnemy.id : null,
                            homingRange: 140,
                            homingStrength: 0.2,
                            maxDistance: Infinity
                        };

                        Sfx.playAt('ab_zap', this.x, this.y);
                        projectiles.push({ ...zapConfig });

                        if (this.specialAbilities.zap.level === this.specialAbilities.zap.maxLevel) {
                            projectiles.push({ ...zapConfig, angle: normalizeAngle(angle + Math.PI), isDuplicate: true, primaryTargetId: null });
                        }
                    }
                }

                // Ability: Gravitational Orb (ORBE GRAVITACIONAL)
                if (this.specialAbilities.gravitational_orb.level > 0) {
                    this.specialAbilities.gravitational_orb.timer += deltaTime;
                    if (this.specialAbilities.gravitational_orb.timer >= this.specialAbilities.gravitational_orb.interval) {
                        this.specialAbilities.gravitational_orb.timer = 0;
                        const orbLevel = this.specialAbilities.gravitational_orb.level;
                        // Scale orbit radius by 10% per level and orb core size by 15% per level
                        const baseOrbit = this.specialAbilities.gravitational_orb.orbitRadius || 210;
                        const scaledOrbit = Math.floor(baseOrbit * (1 + (orbLevel - 1) * 0.10));
                        const baseOrbRadius = (28 * GAME_SCALE_FACTOR);
                        const scaledOrbRadius = Math.floor(baseOrbRadius * (1 + (orbLevel - 1) * 0.15));
                        const baseOrbDamage = calculateSpecialAbilityDamage(this, 'gravitational_orb');
                        Sfx.playAt('ab_orb', this.x, this.y);

                        specialEffects.push({
                            type: 'gravitational_orb',
                            player: this,
                            angle: Math.random() * Math.PI * 2,
                            prevAngle: Math.random() * Math.PI * 2,
                            completedRevolutions: 0,
                            orbitRadius: scaledOrbit,
                            angularVelocity: this.specialAbilities.gravitational_orb.angularVelocity,
                            radius: scaledOrbRadius,
                            damage: baseOrbDamage,
                            damageInterval: 500, // now damages every 0.5s to attached enemies
                            lastDamageTime: now,
                            timer: 0,
                            duration: this.specialAbilities.gravitational_orb.orbitDuration || 4000,
                            level: orbLevel,
                            maxLevel: this.specialAbilities.gravitational_orb.maxLevel,
                            attachedEnemies: [], // {enemy, offsetAngle, distance}
                            bossLastTouch: {}, // map enemy.id -> last touch time
                            subOrbs: [],
                            subOrbSpawned: false
                        });
                    }
                }

                // Ability: Laser Slash (CORTE LASER)
                if (this.specialAbilities.laser_slash.level > 0) {
                    this.specialAbilities.laser_slash.timer += deltaTime;
                    if (this.specialAbilities.laser_slash.timer >= this.specialAbilities.laser_slash.interval) {
                        this.specialAbilities.laser_slash.timer = 0;
                        const slashLevel = this.specialAbilities.laser_slash.level;
                        const slashRange = this.specialAbilities.laser_slash.range * 0.5 * (1 + 0.12 * (slashLevel - 1));

                        const mvX = (this.controls.right ? 1 : 0) - (this.controls.left ? 1 : 0);
                        const mvY = (this.controls.down ? 1 : 0) - (this.controls.up ? 1 : 0);
                        const isMoving = mvX !== 0 || mvY !== 0;
                        let angle;
                        if (isMoving) {
                            angle = Math.atan2(mvY, mvX);
                        } else {
                            const targetEnemy = findClosestEnemy(this);
                            if (targetEnemy) {
                                const dx = targetEnemy.x - this.x;
                                const dy = targetEnemy.y - this.y;
                                if (Math.abs(dx) >= Math.abs(dy)) {
                                    angle = dx >= 0 ? 0 : Math.PI;
                                } else {
                                    angle = dy >= 0 ? Math.PI / 2 : -Math.PI / 2;
                                }
                            } else {
                                angle = Math.random() * Math.PI * 2;
                            }
                        }

                        const slashEffect = {
                            type: 'laser_slash',
                            player: this,
                            x: this.x,
                            y: this.y,
                            angle: angle,
                            range: slashRange,
                            arcWidth: Math.PI * 1.2,
                            damage: calculateSpecialAbilityDamage(this, 'laser_slash'),
                            timer: 0,
                            duration: 320,
                            damageInterval: this.specialAbilities.laser_slash.damageInterval,
                            lastDamageTime: now,
                            hitEnemies: new Set(),
                            level: slashLevel,
                            maxLevel: this.specialAbilities.laser_slash.maxLevel,
                            sweepStart: angle - (Math.PI * 0.6),
                            sweepDirection: -1,
                        };
                        Sfx.playAt('ab_slash', this.x, this.y);
                        specialEffects.push(slashEffect);
                    }
                }

                // Ability: Boomerang Drone (TACTICAL BOOMERANG)
                if (this.specialAbilities.tactical_boomerang.level > 0) {
                    const tacticBoomerang = this.specialAbilities.tactical_boomerang;
                    const now = Date.now();

                    if (tacticBoomerang.waitingForReturn) {
                        if (tacticBoomerang.lastReturnTime > 0 && now - tacticBoomerang.lastReturnTime >= 1000) {
                            tacticBoomerang.waitingForReturn = false;
                            tacticBoomerang.timer = tacticBoomerang.interval;
                        }
                    }

                    if (!tacticBoomerang.waitingForReturn) {
                        tacticBoomerang.timer += deltaTime;
                        if (tacticBoomerang.timer >= tacticBoomerang.interval) {
                            tacticBoomerang.timer = 0;

                            let targetEnemy;
                            // Prioritize boss for TACTICAL BOOMERANG
                            const closestBoss = findClosestBoss(this);
                            if (closestBoss) {
                                targetEnemy = closestBoss;
                            } else {
                                // Target the closest enemy for TACTICAL BOOMERANG within canvas, including entrapped enemies
                                targetEnemy = findClosestEnemyIncludingCaptured(this);
                            }

                            let baseAngle;
                            if (targetEnemy) {
                                baseAngle = Math.atan2(targetEnemy.y - this.y, targetEnemy.x - this.x);
                            } else {
                                baseAngle = Math.random() * Math.PI * 2;
                            }
                            
                            const TACTICAL_BOOMERANG_SPREAD_ANGLE = 0.1; // Small spread for drones
                            // Boomerang now has a FIXED distance, regardless of level.
                            const fixedBoomerangDistance = 520; // Increased tactical boomerang reach
                            const wasBoomerangQueueEmpty = this.boomerangLaunchQueue.length === 0;

                            // Launch sequentially if more than one projectile
                            for (let i = 0; i < Math.max(1, this.specialAbilities.tactical_boomerang.projectileCount); i++) {
                                const angleOffset = (i - (this.specialAbilities.tactical_boomerang.projectileCount - 1) / 2) * TACTICAL_BOOMERANG_SPREAD_ANGLE;
                                
                                this.boomerangLaunchQueue.push({ // Add to queue instead of direct launch
                                    x: this.x,
                                    y: this.y,
                                    radius: (12 * GAME_SCALE_FACTOR), // Drone with 50% more
                                    speed: (5 * this.projectileSpeedMultiplier),
                                    angle: baseAngle + angleOffset,
                                    damage: calculateSpecialAbilityDamage(this, 'tactical_boomerang'),
                                    color: '#36454F', // Dark Gray
                                    type: 'tactical_boomerang',
                                    isBasicProjectile: false, // Added to identify special projectiles
                                    player: this,
                                    initialX: this.x,
                                    initialY: this.y,
                                    maxDistance: fixedBoomerangDistance, // This is now the actual max distance before returning
                                    currentDistance: 0,
                                    returning: false,
                                    isDuplicate: false,
                                    spawnTime: Date.now(),
                                    rotation: 0,
                                    pierceCount: 999, // Allows piercing
                                    enemiesHit: new Set(), // Using a Set for efficient tracking of hits during one pass (out or back)
                                    // TACTICAL BOOMERANG - Level 10: Pushes hit Enemies
                                    pushOnHit: this.specialAbilities.tactical_boomerang.level === 10,
                                    // New: Explosion on hit at max level
                                    explodeOnHit: this.specialAbilities.tactical_boomerang.level === 10,
                                    trailPoints: [], // For the new drawing trace (will be empty since trail is removed)
                                    maxTrailPoints: 0, // No trail points
                                });
                            }
                            if (wasBoomerangQueueEmpty && this.boomerangLaunchQueue.length > 0) {
                                // Allow the first boomerang to launch immediately when the queue is created.
                                this.lastBoomerangLaunchTime = now - 200;
                            }

                            tacticBoomerang.waitingForReturn = true;
                            tacticBoomerang.lastReturnTime = 0;
                        }
                    }
                }

                // Ability: Energy TORNADO GRENADE
                if (this.specialAbilities.tornado_grenade.level > 0) {
                    this.specialAbilities.tornado_grenade.timer += deltaTime;
                    if (this.specialAbilities.tornado_grenade.timer >= this.specialAbilities.tornado_grenade.interval) {
                        this.specialAbilities.tornado_grenade.timer = 0;
                        
                        let targetPosition;
                        // Prioritize boss, otherwise dense cluster within canvas
                        const closestBoss = findClosestBoss(this);
                        if (closestBoss) {
                            targetPosition = { x: closestBoss.x, y: closestBoss.y };
                        } else {
                            targetPosition = findDenseEnemyTargetInCanvas();
                        }

                        if (!targetPosition) {
                            // Fallback if no enemies or dense cluster found
                            targetPosition = { x: this.x + Math.cos(Math.random() * Math.PI * 2) * (200), y: this.y + Math.sin(Math.random() * Math.PI * 2) * (200) };
                        }

                        const targetAngle = Math.atan2(targetPosition.y - this.y, targetPosition.x - this.x);
                        Sfx.playAt('ab_grenade_throw', this.x, this.y);
                        fireSpecialProjectile(this, 'tornado_grenade_launcher', targetAngle, targetPosition);
                        const grenade = this.specialAbilities.tornado_grenade;
                        if (grenade.level >= grenade.maxLevel) {
                            fireSpecialProjectile(this, 'tornado_grenade_launcher', targetAngle, targetPosition,
                                { level: grenade.level, initialTargetX: targetPosition.x, initialTargetY: targetPosition.y });
                        }
                    }
                }
            }

            // Ship body: built-in pixel sprite, or the custom image reduced to pixels
            getBodySprite() {
                if (!this.image) return PixelArt.playerSprite(this.playerNumber);
                if (!this.image.pixelSprite) {
                    this.image.pixelSprite = PixelArt.pixelateImage(this.image, this.playerNumber);
                }
                return this.image.pixelSprite;
            }

            // Weapon drawn in the already rotated context, pointing along +x
            drawWeapon(c, withFlash) {
                const px = PixelArt.PX;
                const length = this.radius * 1.8;
                const offset = this.radius * 0.8;
                const expansion = 1 + this.weaponAnimationScale;
                const barrelLength = PixelArt.snap(length * 0.7 * expansion);
                const barrelHalf = this.weaponAnimationScale > 0.15 ? px * 2 : px;
                const barrelColor = this.playerNumber === 1 ? '#ADD8E6' : '#FF1493';
                const handleX = PixelArt.snap(offset - length * 0.2);

                // Handle (does not recoil)
                PixelArt.pxRect(c, handleX - px, -px * 3, px * 6, px * 6, PixelArt.OUTLINE);
                PixelArt.pxRect(c, handleX, -px * 2, px * 4, px * 4, '#E0E0E0');

                // Barrel (expands while firing)
                const barrelX = PixelArt.snap(offset);
                PixelArt.pxRect(c, barrelX, -barrelHalf - px, barrelLength + px, barrelHalf * 2 + px * 2, PixelArt.OUTLINE);
                PixelArt.pxRect(c, barrelX, -barrelHalf, barrelLength, barrelHalf * 2, barrelColor);
                PixelArt.pxRect(c, barrelX, -barrelHalf, barrelLength, px, '#FFFFFF');

                if (withFlash && this.weaponAnimationTimer > 0) {
                    const strength = this.weaponAnimationTimer / this.weaponAnimationDuration;
                    const flash = PixelArt.sprite(strength > 0.5 ? 'flashA' : 'flashB',
                        { W: '#FFFFB4', Y: '#FFF000', O: '#FFA500' }, 'muzzle');
                    PixelArt.blit(c, flash, barrelX + barrelLength + px * 2, 0, 0, 1);
                }
            }

            draw() {
                // Weapon points at the closest enemy; down by default
                const targetEnemy = findClosestEnemy(this);
                const weaponAngle = targetEnemy
                    ? Math.atan2(targetEnemy.y - this.y, targetEnemy.x - this.x)
                    : Math.PI / 2;

                const sprite = this.getBodySprite();
                const pose = HitFx.playerPose(this);
                const scale = (this.radius * 2) / (sprite.width * PixelArt.PX);
                const body = pose.flash ? HitFx.silhouette(sprite, pose.flash) : sprite;
                if (pose.squashW || pose.squashH) {
                    PixelArt.blitCells(ctx, body, this.x + pose.dx, this.y + pose.dy, Math.round(sprite.width * scale) + pose.squashW, Math.round(sprite.height * scale) + pose.squashH);
                } else {
                    PixelArt.blit(ctx, body, this.x + pose.dx, this.y + pose.dy, 0, scale);
                }
                HitFx.drawPlayerFx(this);

                ctx.save();
                ctx.translate(this.x + pose.dx, this.y + pose.dy);
                ctx.rotate(weaponAngle);
                this.drawWeapon(ctx, true);
                // CLONING: purely aesthetic second weapon on the opposite side
                if (this.legendaryAbilitiesLevels.clone_shots > 0) {
                    ctx.rotate(Math.PI);
                    this.drawWeapon(ctx, false);
                }
                ctx.restore();

                // Invincibility ring (game state feedback); blinks unless effects are reduced
                if (this.invincible) {
                    const steady = typeof reduceEffects !== 'undefined' && reduceEffects;
                    if (steady || Math.floor(Date.now() / 100) % 2 === 0) {
                        PixelArt.pxRing(ctx, this.x, this.y, this.radius + 8, 1, '#00FFFF');
                    }
                }

                // NOTE: per-player canvas ammo bars removed — HUD DOM shows each player's ammo.
            }
        }