class Player {
            constructor(x, y, color, controls, name, image = null) {
                this.x = x;
                this.y = y;
                this.radius = 15 * GAME_SCALE_FACTOR; // Increased by 50%
                this.color = color; // Base ship color
                this.speed = 5; // Base movement speed increased to 5
                this.maxSpeed = 12; // Higher max speed
                this.health = 100;
                this.maxHealth = 100; // Fixed maximum health, does not increase with level
                this.damage = 20; // Initial damage base is 20
                this.projectileCount = 1;
                this.ammo = 15;
                this.maxAmmo = 15;
                this.ammoRegenTimer = 0;
                this.level = 1;
                this.exp = 0;
                this.expNeeded = 8;
                this.extraExpBonus = 0;
                this.controls = controls;
                this.lastShot = 0;
                this.shotInterval = 588; // Initial fire rate set to ~1.7 shots per second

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
                this.invincibleDuration = 1800; // Longer invincibility duration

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
                    potencializador: 0,
                    bomb_shots: 0,
                    clone_shots: 0,
                };
                // Stats derived from legendary abilities
                this.projectileSpeedMultiplier = 1.2; // Higher base Projectile speed
                this.ricochet_bulletsEnabled = false;
                this.bomb_shotsEnabled = false;
                this.clone_shotsEnabled = false;
                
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
                    push: { level: 0, timer: 0, interval: 4800, originalInterval: 4800, active: false, duration: 1200, baseRadius: (120 * 2) * 0.325, damageInterval: 180, lastDamageTime: 0, maxLevel: 10, description: 'Cria uma barreira de energia que captura inimigos e os liberta apenas ao desaparecer. Cada nível aumenta o alcance para agarrar inimigos mais distantes.' }, // maxLevel 10
                    plasma_explosion: { level: 0, timer: 0, interval: 4400, originalInterval: 4400, projectileCount: 1, baseRadius: 70 * 2, baseDuration: 3500, damageInterval: 500, lastDamageTime: 0, maxLevel: 10, description: 'Lança um projétil que explode ao atingir um inimigo e deixa uma área em chamas.' }, // maxLevel 10
                    letal_shot: { level: 0, timer: 0, interval: 4200, originalInterval: 4200, sizeMultiplier: 1, maxLevel: 10, description: 'Dispara um projétil perfurante que atravessa inimigos e causa grande dano concentrado.' }, // maxLevel 10
                    zap: { level: 0, timer: 0, interval: 3300, originalInterval: 3300, maxTargets: 0, maxLevel: 10, description: 'Libera um raio que ricocheteia entre vários inimigos, atingindo vários alvos em cadeia.' }, // maxTargets starts at 0 (adjusted to 3 in applySpecialUpgrade), maxLevel 10
                    tactic_boomerang: { level: 0, timer: 0, interval: 4200, originalInterval: 4200, projectileCount: 0, baseDistance: 300, lastReturnTime: 0, waitingForReturn: false, maxLevel: 10, description: 'Lança bumerangues que retornam ao jogador. Cada nível adiciona bumerangues extras.' }, // projectileCount starts at 0, maxLevel 10
                    tornado_grenade: { level: 0, timer: 0, interval: 6600, originalInterval: 6600, duration: 3500, originalDuration: 3500, baseRadius: (50 * 2) * 1.5 * 1.10, damageInterval: 1000, lastDamageTime: 0, maxLevel: 10, areaScale: 1, description: 'Arremessa uma granada que cria um vórtice de energia, puxando inimigos e causando dano ao longo do tempo.' }, // maxLevel 10
                    gravitational_orb: { level: 0, timer: 0, orbitDuration: 4000, restDuration: 3000, interval: 4000 + 3000, originalInterval: 4000 + 3000, orbitRadius: 210, angularVelocity: 0.003, damageInterval: 500, lastDamageTime: 0, maxLevel: 10, originalShotInterval: 1000, description: 'Cria um ORBE gravitacional que orbita o jogador, puxando e danificando inimigos próximos.' },
                    laser_slash: { level: 0, timer: 0, interval: 3000, originalInterval: 3000, range: 252, arcWidth: Math.PI / 2, damageInterval: 50, originalDamageInterval: 50, lastDamageTime: 0, maxLevel: 10, description: 'Desliza uma lâmina de energia à frente em um arco, cortando inimigos e abrindo espaço.' } // maxLevel 10
                };
                this.cooldownsHalved = false;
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
                this.potentializadorBonusDamage = 0;
                this.potentializadorUnlockedAbilityIds = {};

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
                if (this.specialAbilities.tactic_boomerang) {
                    this.specialAbilities.tactic_boomerang.damage = calculateSpecialAbilityDamage(this, 'tactic_boomerang');
                }
                if (this.specialAbilities.plasma_explosion) {
                    this.specialAbilities.plasma_explosion.damage = calculateSpecialAbilityDamage(this, 'plasma_explosion');
                }
                if (this.specialAbilities.letal_shot) {
                    this.specialAbilities.letal_shot.damage = calculateSpecialAbilityDamage(this, 'letal_shot');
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
                    const dashSpeed = this.gadgetState.impulseDashSpeed || (currentSpeed * 2.8);
                    const dashAngle = this.gadgetState.impulseDashAngle != null ? this.gadgetState.impulseDashAngle : Math.atan2(moveY, moveX);
                    moveX = Math.cos(dashAngle) * dashSpeed;
                    moveY = Math.sin(dashAngle) * dashSpeed;
                } else if (this.gadgetState.impulseSpeedBoostActive) {
                    currentSpeed *= this.gadgetState.impulseSpeedBoostMultiplier || 1.25;
                } else if (this.gadgetState.temporalDilatorActive && this.gadgetUpgradeChoices.temporal_dilator?.speedBoost) {
                    // 75% faster movement during temporal dilator effect with speed boost upgrade
                    currentSpeed *= 1.75;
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
                    if (this.invincibleTimer >= this.invincibleDuration) {
                        this.invincible = false;
                        this.invincibleTimer = 0;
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
                    while (this.ammoRegenTimer >= 3500 && this.ammo < this.maxAmmo) {
                        const regenAmount = Math.min(2, this.maxAmmo - this.ammo);
                        this.ammo += regenAmount;
                        this.ammo = Math.min(this.ammo, this.maxAmmo);
                        this.ammoRegenTimer -= 3500;
                    }
                } else {
                    this.ammoRegenTimer = 0;
                }

                this.updateSpecialAbilities(deltaTime);
                this.updateGadgetState(deltaTime);
                this.handleBoomerangLaunchQueue(now); // Handle sequential boomerang launches
            }

            updateGadgetState(deltaTime) {
                const now = Date.now();
                if (this.gadgetState.impulseDashing && now >= this.gadgetState.impulseEndTime) {
                    this.gadgetState.impulseDashing = false;
                    this.gadgetState.immuneShieldActive = false;
                    this.gadgetState.impulseSpeedBoostActive = this.gadgetState.impulseSpeedBoostEndTime > now;
                }

                if (this.gadgetState.impulseSpeedBoostActive && now >= this.gadgetState.impulseSpeedBoostEndTime) {
                    this.gadgetState.impulseSpeedBoostActive = false;
                }

                if (this.gadgetState.repairPulseActive && now >= this.gadgetState.repairPulseEndTime) {
                    this.gadgetState.repairPulseActive = false;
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
                }

                if (this.gadgetState.temporalDilatorActive && now >= this.gadgetState.temporalDilatorEndTime) {
                    this.gadgetState.temporalDilatorActive = false;
                }
            }

            takeDamage(amount) {
                if (this.gadgetState && this.gadgetState.immuneShieldActive) {
                    return; // Negate all damage while shield is active
                }

                if (this.gadgetState && this.gadgetState.repairDamageReduction) {
                    amount = amount * 0.1;
                }

                if (!this.invincible) {
                    this.health -= Math.floor(amount);
                    if (this.health <= 0) {
                        this.health = 0;
                        endGameSession('defeat'); // Display Game Over screen (Defeat)
                    }
                    this.invincible = true;
                    this.invincibleTimer = 0;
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
                this.level++;
                this.exp -= this.expNeeded;
                if (this.exp < 0) {
                    this.exp = 0;
                }
                this.expNeeded += 3; // Progression: 8, 11, 14, 17...

                this.damage += 5; // +5 damage per level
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
                if (this.specialAbilities.letal_shot.level > 0) {
                    this.specialAbilities.letal_shot.timer += deltaTime;
                    if (this.specialAbilities.letal_shot.timer >= this.specialAbilities.letal_shot.interval) {
                        this.specialAbilities.letal_shot.timer = 0;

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
                        const letalShotRadius = (GAME_SCALE_FACTOR * 12) * (this.specialAbilities.letal_shot.level === 1 ? 1 : 1 + (this.specialAbilities.letal_shot.level - 1) * 0.2);
                        let letalShotSpeed = (6 * this.projectileSpeedMultiplier);
                        
                        // LETHAL SHOT - Level 10: Will move much faster and launch 3 additional LETHAL SHOTS
                        if (this.specialAbilities.letal_shot.level === 10) {
                            letalShotSpeed *= 1.5; // Example: 50% faster
                            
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
                                    radius: letalShotRadius,
                                    speed: letalShotSpeed,
                                    angle: extraAngle,
                                    damage: this.specialAbilities.letal_shot.damage,
                                    color: '#FF69B4',
                                    type: 'letal_shot',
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

                        // Always launch the main letal_shot
                        projectiles.push({
                            x: this.x,
                            y: this.y,
                            radius: letalShotRadius,
                            speed: letalShotSpeed,
                            angle: angle,
                            damage: this.specialAbilities.letal_shot.damage,
                            color: '#FF69B4', // Pink
                            type: 'letal_shot',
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
                        specialEffects.push(slashEffect);
                    }
                }

                // Ability: Boomerang Drone (TACTICAL BOOMERANG)
                if (this.specialAbilities.tactic_boomerang.level > 0) {
                    const tacticBoomerang = this.specialAbilities.tactic_boomerang;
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
                            
                            const tactic_BOOMERANG_SPREAD_ANGLE = 0.1; // Small spread for drones
                            // Boomerang now has a FIXED distance, regardless of level.
                            const fixedBoomerangDistance = 520; // Increased tactical boomerang reach
                            const wasBoomerangQueueEmpty = this.boomerangLaunchQueue.length === 0;

                            // Launch sequentially if more than one projectile
                            for (let i = 0; i < Math.max(1, this.specialAbilities.tactic_boomerang.projectileCount); i++) {
                                const angleOffset = (i - (this.specialAbilities.tactic_boomerang.projectileCount - 1) / 2) * tactic_BOOMERANG_SPREAD_ANGLE;
                                
                                this.boomerangLaunchQueue.push({ // Add to queue instead of direct launch
                                    x: this.x,
                                    y: this.y,
                                    radius: (12 * GAME_SCALE_FACTOR), // Drone with 50% more
                                    speed: (5 * this.projectileSpeedMultiplier),
                                    angle: baseAngle + angleOffset,
                                    damage: calculateSpecialAbilityDamage(this, 'tactic_boomerang'),
                                    color: '#36454F', // Dark Gray
                                    type: 'tactic_boomerang',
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
                                    pushOnHit: this.specialAbilities.tactic_boomerang.level === 10,
                                    // New: Explosion on hit at max level
                                    explodeOnHit: this.specialAbilities.tactic_boomerang.level === 10,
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
                        fireSpecialProjectile(this, 'tornado_grenade_launcher', targetAngle, targetPosition);
                    }
                }
            }

            draw() {
                ctx.save();
                ctx.translate(this.x, this.y);

                // Draw player as an octagon (default or image-filled)
                const sides = 8;
                const angleStep = (Math.PI * 2) / sides;
                const shapePath = new Path2D();
                for (let i = 0; i < sides; i++) {
                    const angle = i * angleStep - Math.PI / 8;
                    const px = Math.cos(angle) * this.radius;
                    const py = Math.sin(angle) * this.radius;
                    if (i === 0) {
                        shapePath.moveTo(px, py);
                    } else {
                        shapePath.lineTo(px, py);
                    }
                }
                shapePath.closePath();

                const playerOutlineColor = this.playerNumber === 1 ? '#082b54' : '#2d003f';
                const playerFillColor = this.playerNumber === 1 ? 'rgba(0, 255, 255, 0.88)' : 'rgba(128, 0, 128, 0.88)';

                if (this.image) {
                    ctx.save();
                    ctx.clip(shapePath);
                    ctx.drawImage(this.image, -this.radius, -this.radius, this.radius * 2, this.radius * 2);
                    ctx.restore();
                    ctx.strokeStyle = playerOutlineColor;
                    ctx.lineWidth = 4;
                    ctx.stroke(shapePath);
                } else {
                    ctx.fillStyle = playerFillColor;
                    ctx.fill(shapePath);
                    ctx.strokeStyle = playerOutlineColor;
                    ctx.lineWidth = 3;
                    ctx.stroke(shapePath);
                }

                // Draw weapon and effects around the player
                // No additional restore here to preserve player-local coordinates

                // Calculate weapon position relative to player and current angle
                let weaponAngle = 0;
                let targetEnemy = findClosestEnemy(this);
                if (targetEnemy) {
                    weaponAngle = Math.atan2(targetEnemy.y - this.y, targetEnemy.x - this.x);
                } else {
                    // Default direction if no enemy, e.g., straight right or last movement direction
                    weaponAngle = Math.PI / 2; // Point weapon upwards by default
                }
                
                // Rotate to point towards target
                ctx.rotate(weaponAngle);

                // Increased weapon size slightly (from 1.7 to 1.8 for length, from 0.5 to 0.6 for width)
                const baseWeaponLength = this.radius * 1.8; 
                const baseWeaponWidth = this.radius * 0.6;
                const weaponOffset = this.radius * 0.8; // Offset from player center
                
                // Calculate barrel expansion
                const currentExpansionFactor = 1 + this.weaponAnimationScale; // Apply expansion here
                const expandedBarrelLength = baseWeaponLength * 0.7 * currentExpansionFactor;
                const expandedBarrelWidth = baseWeaponWidth / 2 * currentExpansionFactor;
                
                // Weapon Body (light grey)
                ctx.fillStyle = '#E0E0E0'; // Light gray
                ctx.strokeStyle = 'black';
                ctx.lineWidth = 2;

                // Handle (base, does not recoil)
                ctx.beginPath();
                ctx.rect(weaponOffset - baseWeaponLength * 0.2, -baseWeaponWidth / 2, baseWeaponLength * 0.3, baseWeaponWidth); // Handle
                ctx.fill();
                ctx.stroke();

                // Barrel (expands and changes color based on player)
                // Weapon barrel for PLAYER 1: LIGHT BLUE, PLAYER 2: DEEP PINK
                const barrelColor = (this.playerNumber === 1) ? '#ADD8E6' : '#FF1493'; 
                ctx.fillStyle = barrelColor;
                ctx.beginPath();
                // Barrel drawing starting from weaponOffset, expanding
                ctx.rect(weaponOffset, -expandedBarrelWidth / 2, expandedBarrelLength, expandedBarrelWidth); 
                ctx.fill();
                ctx.stroke();
                
                // Muzzle (flares up)
                if (this.weaponAnimationTimer > 0) {
                    const muzzleGlowAlpha = this.weaponAnimationTimer / this.weaponAnimationDuration;
                    ctx.fillStyle = `rgba(255, 200, 0, ${muzzleGlowAlpha})`; // Orange-yellow glow
                    ctx.beginPath();
                    ctx.arc(weaponOffset + expandedBarrelLength, 0, baseWeaponWidth * 0.6 * muzzleGlowAlpha, 0, Math.PI * 2); // Muzzle at end of expanded barrel
                    ctx.fill();
                }

                ctx.restore(); // Restore context after drawing weapon

                // CLONING: Draws the second weapon on the other side of the player, purely aesthetic
                if (this.legendaryAbilitiesLevels.clone_shots > 0) {
                    ctx.save();
                    ctx.translate(this.x, this.y);
                    // Rotate 180 degrees from the first weapon's angle
                    ctx.rotate(weaponAngle + Math.PI);

                    ctx.fillStyle = '#E0E0E0'; // Light gray
                    ctx.strokeStyle = 'black';
                    ctx.lineWidth = 2;

                    // Handle (base)
                    ctx.beginPath();
                    ctx.rect(weaponOffset - baseWeaponLength * 0.2, -baseWeaponWidth / 2, baseWeaponLength * 0.3, baseWeaponWidth);
                    ctx.fill();
                    ctx.stroke();

                    // Barrel (expands and changes color based on player)
                    ctx.fillStyle = barrelColor;
                    ctx.beginPath();
                    ctx.rect(weaponOffset, -expandedBarrelWidth / 2, expandedBarrelLength, expandedBarrelWidth);
                    ctx.fill();
                    ctx.stroke();

                    ctx.restore();
                }

                // Invincibility effect (kept because it's a game mechanic, not just visual flair)
                if (this.invincible) {
                    ctx.beginPath();
                    ctx.arc(this.x, this.y, this.radius + 8 + Math.sin(gameTime / 50) * 3, 0, Math.PI * 2);
                    ctx.strokeStyle = 'rgba(0, 255, 255, 0.8)'; // Cyan neon
                    ctx.lineWidth = 3;
                    ctx.stroke();
                }

                // NOTE: per-player canvas ammo bars removed — HUD DOM shows each player's ammo.
            }
        }