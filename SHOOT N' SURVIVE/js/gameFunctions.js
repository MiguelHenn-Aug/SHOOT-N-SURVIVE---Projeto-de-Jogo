// Game settings
        const canvas = document.getElementById('gameCanvas');
        const screenCtx = canvas.getContext('2d');
        let ctx = screenCtx; // aponta para o buffer de baixa resolucao enquanto o mundo e desenhado

        // Adjust canvas size to window
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        // Game variables
        let gameRunning = false;
        let gamePaused = false;
        let singlePlayer = true;
        let players = [];
        let enemies = [];
        let projectiles = [];
        let particles = []; // This array is for all types of particles (visual and trail damage)
        let ammoDrops = [];
        let ammoDropTimer = 0;
        const AMMO_DROP_INTERVAL = BALANCE.ammoDrops.intervalMs;
        const MAX_AMMO_DROPS_SINGLE = BALANCE.ammoDrops.maxSolo;
        const MAX_AMMO_DROPS_MULTI = BALANCE.ammoDrops.maxCoop;
        function getMaxAmmoDrops() {
            return players.length > 1 ? MAX_AMMO_DROPS_MULTI : MAX_AMMO_DROPS_SINGLE;
        }
        let specialEffects = [];
        // Floating damage popups that persist after enemy death
        let floatingDamagePopups = [];
        let victoryPendingMs = 0; // > 0 while the final defeat animation runs
        let enemySpawnTimer = 0;
        let enemySpawnInterval = 700; // Enemies spawn every 0.7 seconds by default
        let currentEnemiesPerBatch = 1;
            let currentWaveEnemyCount = 0;
        const screenStars = [];
        const screenStarCount = 110;
            let enemiesSpawnedThisWave = 0;
            let enemiesDefeatedThisWave = 0;
            let waveClearTimer = 0;
            let showWaveClearedText = false;
        let enemiesDefeated = 0; // total kills in the session (reset in startGame)
        let gameTime = 0; // advanced by the game timer (reset in startGame)
        let lastTime = 0;
        let upgradeSelectionMenuVisible = false;
        let upgradingPlayer = null;
        let waveLevel = 1;
        let bossCount = 0;
        let finalBossDefeated = false; // New flag for final boss
        let gameTimerIntervalId = null; // ID for the setInterval for game time UI

        let currentMusic = null; // User-selected music
        // Custom music object URL (revoked when replaced/cleared)
        let currentMusicObjectURL = null;
        let currentMusicFileName = '';

        // Accessibility / persistence state
        let reduceEffects = false;
        const SETTINGS_KEY = 'snsSettings';
        const MAX_NAME_LENGTH = 16;
        const DEFAULT_PLAYER_NAMES = { 1: 'ATIRADOR 1', 2: 'ATIRADOR 2' };
        let persistSettingsEnabled = false;

        // Escapes text before it is interpolated into innerHTML templates
        function escapeHTML(str) {
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        // Trims, caps length and falls back to the default name when empty
        function sanitizePlayerName(value, playerNumber) {
            const name = (typeof value === 'string' ? value : '').trim().slice(0, MAX_NAME_LENGTH);
            return name || DEFAULT_PLAYER_NAMES[playerNumber];
        }

        // Visual-only particles: when "reduce effects" is on, only ~25% are created
        function shouldSpawnVisualParticle() {
            return !reduceEffects || Math.random() < 0.25;
        }

        let currentScene = 'menu'; // To track current game state for default music
        const mainMenuMusic = document.getElementById('mainMenuMusic');
        const gameMusic = document.getElementById('gameMusic');
        const gameOverMusic = document.getElementById('gameOverMusic');
        let currentDefaultMusicTrack = null; // To keep track of which default music is playing

        // Pre-start equipment selection (default random)
        const prestartEquipment = { p1: 'random', p2: 'random', p1Gadget: 'random', p2Gadget: 'random' };
        // Track order of selections per ability id: e.g. { abilityId: ['p1','p2'] }
        const prestartChoiceOrder = {};

        let player1Image = null;
        let player2Image = null;

        let player1CustomName = "ATIRADOR 1";
        let player2CustomName = "ATIRADOR 2";

        // Variáveis para navegação por teclado nos menus
        let currentActiveMenu = null;
        let selectedMenuOptionIndex = 0;

        // Constant for the angular spread of basic Projectiles (lasers)
        const MAX_PROJECTILES_PER_VOLLEY = BALANCE.upgrades.maxProjectiles;
        const PROJECTILE_SPREAD_ANGLE = 0.03; // More focused

        // Global variables to track boomerang drone animation state
        let tacticalBoomerangAnimationState = 0;
        const TACTICAL_BOOMERANG_ROTATION_SPEED = 0.18; // Slightly faster rotation

        // Scale factor to increase player, enemy, and projectile sizes by 50%
        const GAME_SCALE_FACTOR = 1.5;

                // World and camera settings (allow world larger than viewport)
                let worldWidth = canvas.width * 3;
                let worldHeight = canvas.height * 3;
                let cameraX = canvas.width / 2;
                let cameraY = canvas.height / 2;
                const CAMERA_LERP = 0.12; // smoothing
                let backgroundAnimationTime = 0; // ms used for animated stars/planets
                let backgroundVariant = 'planet';
                const galaxyStars = [];
                const galaxyPlanets = [];
                let bigGalaxy = null;
                const galaxyStarCount = 440;
                const galaxyPlanetCount = 10;
                // Viewport helpers (updated by updateCamera)
                window.viewLeft = cameraX - canvas.width / 2;
                window.viewRight = cameraX + canvas.width / 2;
                window.viewTop = cameraY - canvas.height / 2;
                window.viewBottom = cameraY + canvas.height / 2;

                function updateCamera() {
                    if (players.length === 0) return;
                    let targetX, targetY;
                    const hw = canvas.width / 2;
                    const hh = canvas.height / 2;

                    if (singlePlayer || players.length === 1) {
                        targetX = players[0].x;
                        targetY = players[0].y;
                        cameraX += (targetX - cameraX) * CAMERA_LERP;
                        cameraY += (targetY - cameraY) * CAMERA_LERP;
                    } else {
                        // Compute span between players
                        const p1 = players[0];
                        const p2 = players[1];
                        const minX = Math.min(p1.x, p2.x);
                        const maxX = Math.max(p1.x, p2.x);
                        const minY = Math.min(p1.y, p2.y);
                        const maxY = Math.max(p1.y, p2.y);

                        // If players fit inside viewport, center on midpoint
                        const spanX = maxX - minX;
                        const spanY = maxY - minY;
                        const midX = (minX + maxX) / 2;
                        const midY = (minY + maxY) / 2;

                        // If players are farther apart than viewport, we avoid moving camera further
                        if (spanX > canvas.width - 4 || spanY > canvas.height - 4) {
                            // If both players are near the screen edges (both touching same edge), freeze camera
                            const bothTouchLeft = (p1.x - (cameraX - hw) < 8) && (p2.x - (cameraX - hw) < 8);
                            const bothTouchRight = ((cameraX + hw) - p1.x < 8) && ((cameraX + hw) - p2.x < 8);
                            const bothTouchTop = (p1.y - (cameraY - hh) < 8) && (p2.y - (cameraY - hh) < 8);
                            const bothTouchBottom = ((cameraY + hh) - p1.y < 8) && ((cameraY + hh) - p2.y < 8);

                            if (bothTouchLeft || bothTouchRight || bothTouchTop || bothTouchBottom) {
                                // Do not move camera to avoid moving past world edges and keep both visible
                            } else {
                                // Move camera slowly toward midpoint but limited so it doesn't try to include impossible span
                                cameraX += (midX - cameraX) * CAMERA_LERP;
                                cameraY += (midY - cameraY) * CAMERA_LERP;
                            }
                        } else {
                            // Players fit comfortably in viewport: ensure camera keeps both in view
                            // Compute allowed camera ranges that include both players
                            const allowedMinX = maxX - hw;
                            const allowedMaxX = minX + hw;
                            const allowedMinY = maxY - hh;
                            const allowedMaxY = minY + hh;

                            // Choose target within allowed ranges (prefer midpoint)
                            targetX = Math.min(allowedMaxX, Math.max(allowedMinX, midX));
                            targetY = Math.min(allowedMaxY, Math.max(allowedMinY, midY));

                            cameraX += (targetX - cameraX) * CAMERA_LERP;
                            cameraY += (targetY - cameraY) * CAMERA_LERP;
                        }
                    }

                    // Clamp camera within world bounds so we don't show empty space
                    cameraX = Math.max(canvas.width / 2, Math.min(worldWidth - canvas.width / 2, cameraX));
                    cameraY = Math.max(canvas.height / 2, Math.min(worldHeight - canvas.height / 2, cameraY));

                    window.viewLeft = cameraX - canvas.width / 2;
                    window.viewRight = cameraX + canvas.width / 2;
                    window.viewTop = cameraY - canvas.height / 2;
                    window.viewBottom = cameraY + canvas.height / 2;
                    // Expose world size to other scripts
                    window.worldWidth = worldWidth;
                    window.worldHeight = worldHeight;
                }

        // Utility function to calculate distance between two points
        function distance(x1, y1, x2, y2) {
            const dx = x2 - x1;
            const dy = y2 - y1;
            return Math.sqrt(dx * dx + dy * dy);
        }


        // Helper function to fire basic projectiles
        function fireBasicProjectiles(player, baseAngle, isDuplicateProjectile = false) {
            // A volley (including the CLONAGEM copy) never exceeds 5 projectiles
            const shotCount = Math.min(player.projectileCount, MAX_PROJECTILES_PER_VOLLEY);
            if (!isDuplicateProjectile) {
                if (player.ammo <= 0) {
                    Sfx.play('dry_fire');
                    return false;
                }
                player.ammo = Math.max(0, player.ammo - 1);
            }

            let finalDamage = player.damage;
            
            let ricochetMaxTargets = 0;
            if (player.ricochetBulletsEnabled) {
                // Fixed ricochet_bullets targets for Ricochet Bullets (Legendary Ability)
                ricochetMaxTargets = 3; // Initial hit + 2 extra targets
            }

            // Determine once per firing whether this volley should be the venomous shot
            let isVenomousThisVolley = false;
            if (!isDuplicateProjectile && player.legendaryAbilitiesLevels && player.legendaryAbilitiesLevels.venom > 0) {
                player.venomShotCounter = (player.venomShotCounter || 0) + 1;
                if (player.venomShotCounter % 5 === 0) {
                    isVenomousThisVolley = true;
                }
            }

            if (!isDuplicateProjectile && player.legendaryAbilitiesLevels && player.legendaryAbilitiesLevels.speedy_trigger > 0) {
                player.speedyTriggerLastAttackTime = Date.now();
                player.speedyTriggerMoveBonusPercent = Math.min(0.5, (player.speedyTriggerMoveBonusPercent || 0) + 0.05);
            }

            if (!isDuplicateProjectile) {
                const speedyPitch = Math.round(((player.speedyTriggerBonusShotsPerSec || 0) / 3.5) * 3);
                Sfx.play(isVenomousThisVolley ? 'lg_venom_shot' : (player.playerNumber === 1 ? 'shot_p1' : 'shot_p2'), { pitch: speedyPitch });
            } else {
                Sfx.play('lg_clone_shot');
            }

            for (let i = 0; i < shotCount; i++) {
                const angleOffset = (i - (shotCount - 1) / 2) * PROJECTILE_SPREAD_ANGLE;
                // Mark per-projectile flag based on volley decision
                let isVenomousShot = isVenomousThisVolley;

                projectiles.push({
                    x: player.x,
                    y: player.y,
                    radius: (4 * GAME_SCALE_FACTOR * 1.1), // Slightly increased by 10%
                    speed: (6 * player.projectileSpeedMultiplier), // Base speed, adjusted by multiplier
                    angle: baseAngle + angleOffset,
                    damage: finalDamage,
                    // PLAYER 1: LIGHT BLUE, PLAYER 2: DEEP PINK
                    color: player.playerNumber === 1 ? '#ADD8E6' : '#FF1493', 
                    trailColor: player.legendaryAbilitiesLevels.venom > 0 ? 'rgba(80, 255, 80, 1)' : (player.playerNumber === 1 ? 'rgba(173, 216, 230, 1)' : 'rgba(255, 20, 147, 1)'),
                    type: 'basic',
                    isBasicProjectile: true, // Added to identify basic projectiles
                    // Mark special venomous shots so they create poison pools on hit
                    isVenomousShot: isVenomousShot,
                    venomVolleyToken: isVenomousThisVolley ? (player.venomShotCounter || 0) : null,
                    player: player,
                    enemiesHit: new Set(), // Changed to Set
                    ricochetBulletsEnabled: player.ricochetBulletsEnabled,
                    maxRicochetTargets: ricochetMaxTargets,
                    targetsHitCount: 0,
                    lastHitEnemyId: null,
                    pierceCount: 0,
                    isDuplicate: isDuplicateProjectile,
                    spawnTime: Date.now(),
                    
                    // Trail properties for "drawing" trace
                    trailPoints: [], // Stores past positions for the outline
                    maxTrailPoints: 15, // Number of points in the trail

                    // NEW: Wind trail for basic projectiles - visual only, no particles released
                    isWindTrailProjectile: true,
                    windTrailSpawnTime: Date.now(),
                    windTrailMaxDuration: 500, // Short duration for visual trail
                    windTrailParticleDamage: 0, // No damage from this trail
                    windTrailLastParticleTime: Date.now(),
                    windTrailParticleInterval: 30, // Frequent drawing points for smooth trail
                    windTrailRadius: 10, // Small radius for visual trail
                });
            }

            // CLONING: Launches an identical attack in the opposite direction
            if (player.legendaryAbilitiesLevels.clone_shots > 0 && !isDuplicateProjectile) {
                fireBasicProjectiles(player, baseAngle + Math.PI, true);
            }

            return true;
        }

        // Helper to fire a specific type of special projectile/effect
        function fireSpecialProjectile(player, type, angle, targetPosition = null, originalProjectileInfo = null) {
            const now = Date.now();
            if (type === 'plasma_explosion') {
                projectiles.push({
                    x: player.x,
                    y: player.y,
                    radius: (10 * GAME_SCALE_FACTOR),
                    speed: (4 * player.projectileSpeedMultiplier),
                    angle: angle,
                    damage: player.specialAbilities.plasma_explosion.damage,
                    color: 'rgba(255, 120, 0, 0.9)', // Orange fireball
                    type: 'explosive',
                    isBasicProjectile: false, // Added to identify special projectiles
                    player: player,
                    enemiesHit: new Set(), // Changed to Set
                    isDuplicate: true, // Mark as duplicate to avoid infinite recursion
                    spawnTime: now,
                    pierceCount: 0,
                    trailPoints: [],
                    maxTrailPoints: 15,
                });
            } else if (type === 'tornado_grenade_launcher') {
                let targetX = targetPosition ? targetPosition.x : player.x + Math.cos(angle) * 200;
                let targetY = targetPosition ? targetPosition.y : player.y + Math.sin(angle) * 200;

                // GRANADA VORTEX max level clone logic: mirror the second grenade's target and keep the vortex behavior.
                if (originalProjectileInfo && originalProjectileInfo.level === player.specialAbilities.tornado_grenade.maxLevel) {
                    const hasView = window.viewRight > window.viewLeft;
                    const centerX = hasView ? (window.viewLeft + window.viewRight) / 2 : player.x;
                    const centerY = hasView ? (window.viewTop + window.viewBottom) / 2 : player.y;
                    targetX = 2 * centerX - originalProjectileInfo.initialTargetX;
                    targetY = 2 * centerY - originalProjectileInfo.initialTargetY;
                }

                const computedAngle = Math.atan2(targetY - player.y, targetX - player.x);
                const areaScale = player.specialAbilities.tornado_grenade.areaScale || Math.sqrt(1 + 0.14 * (player.specialAbilities.tornado_grenade.level - 1));
                const currentTornado_grenadeRadius = player.specialAbilities.tornado_grenade.baseRadius * 0.35 * areaScale * 1.4; // 40% larger initial grenade size
                const currentTornado_grenadeDuration = player.specialAbilities.tornado_grenade.duration;
                
                projectiles.push({
                    x: player.x,
                    y: player.y,
                    radius: (8),
                    speed: (10 * player.projectileSpeedMultiplier),
                    angle: computedAngle,
                    damage: 0,
                    color: '#FFFFFF', // White for the grenade itself
                    type: 'tornado_grenade_launcher',
                    isBasicProjectile: false, // Added to identify special projectiles
                    player: player,
                    enemiesHit: new Set(), // Changed to Set
                    pierceCount: 999,
                    isDuplicate: true, // Mark as duplicate
                    spawnTime: now,
                    targetX: targetX, // Use calculated targetX
                    targetY: targetY, // Use calculated targetY
                    tornadoProperties: {
                        radius: currentTornado_grenadeRadius,
                        damage: calculateSpecialAbilityDamage(player, 'tornado_grenade'),
                        duration: currentTornado_grenadeDuration,
                        player: player,
                        damageInterval: player.specialAbilities.tornado_grenade.damageInterval, // Corrected from specialAbabilities
                        lastDamageTime: now,
                        hitEnemies: new Set(),
                        // Store the level of the tornado grenade at spawn for animation speed adjustment
                        level: player.specialAbilities.tornado_grenade.level
                    },
                    trailPoints: [],
                    maxTrailPoints: 15,
                });
            }
        }


        // Helper to find the center of an enemy cluster WITHIN THE CANVAS
        function findDenseEnemyTargetInCanvas() {
            // Filter enemies to only include those within or near the current viewport bounds
            const enemiesInCanvas = enemies.filter(enemy => 
                !enemy.isDead && !enemy.isOrbCaptured && enemy.x > window.viewLeft - 200 && enemy.x < window.viewRight + 200 && enemy.y > window.viewTop - 200 && enemy.y < window.viewBottom + 200
            );

            if (enemiesInCanvas.length === 0) return null;

            let bestClusterCenter = null;
            let maxDensity = -1;
            const clusterCheckRadius = 180; // Radius for clusters

            if (enemiesInCanvas.length < 5) { // If there are too few enemies, just target the closest one.
                if (players.length === 0) return null;
                // findClosestEnemy already targets within canvas/visible area implicitly by checking distances
                return findClosestEnemy(players[0]); 
            }

            for (let i = 0; i < enemiesInCanvas.length; i++) {
                const currentEnemy = enemiesInCanvas[i];
                let density = 0;
                let sumX = currentEnemy.x;
                let sumY = currentEnemy.y;
                let count = 1;

                for (let j = i + 1; j < enemiesInCanvas.length; j++) {
                    const otherEnemy = enemiesInCanvas[j];
                    if (distance(currentEnemy.x, currentEnemy.y, otherEnemy.x, otherEnemy.y) < clusterCheckRadius) {
                        density++;
                        sumX += otherEnemy.x;
                        sumY += otherEnemy.y;
                        count++;
                    }
                }

                if (density > maxDensity) {
                    maxDensity = density;
                    bestClusterCenter = { x: sumX / count, y: sumY / count };
                }
            }
            return bestClusterCenter;
        }

        // Helper to find the nearest enemy cluster, preferring groups of 2+ enemies near the player.
        function findNearestEnemyCluster(origin) {
            const aliveEnemies = enemies.filter(enemy => !enemy.isDead && !enemy.isOrbCaptured);
            if (aliveEnemies.length === 0) return null;

            let bestCluster = null;
            let bestScore = Infinity;
            const clusterRadius = 140;

            for (let i = 0; i < aliveEnemies.length; i++) {
                const primary = aliveEnemies[i];
                let nearbyCount = 0;
                let sumX = primary.x;
                let sumY = primary.y;
                let total = 1;

                for (let j = 0; j < aliveEnemies.length; j++) {
                    if (i === j) continue;
                    const other = aliveEnemies[j];
                    if (distance(primary.x, primary.y, other.x, other.y) <= clusterRadius) {
                        nearbyCount++;
                        sumX += other.x;
                        sumY += other.y;
                        total++;
                    }
                }

                if (nearbyCount >= 1) {
                    const centerX = sumX / total;
                    const centerY = sumY / total;
                    const clusterDist = distance(origin.x, origin.y, centerX, centerY);
                    const score = clusterDist / total;
                    if (score < bestScore) {
                        bestScore = score;
                        bestCluster = { x: centerX, y: centerY, count: total };
                    }
                }
            }

            if (bestCluster) return bestCluster;
            return findClosestEnemy(origin);
        }

        // Helper to find the closest enemy WITHIN the VISIBLE CANVAS
        function findClosestEnemy(origin) {
            let closestEnemy = null;
            let minDist = Infinity;
            for (const enemy of enemies) {
                // Ensure enemy is alive and roughly within a reasonable search area around the viewport
                if (!enemy.isDead && !enemy.isOrbCaptured && enemy.x > window.viewLeft - 200 && enemy.x < window.viewRight + 200 && enemy.y > window.viewTop - 200 && enemy.y < window.viewBottom + 200) {
                    const dist = distance(origin.x, origin.y, enemy.x, enemy.y);
                    if (dist < minDist) {
                        minDist = dist;
                        closestEnemy = enemy;
                    }
                }
            }
            return closestEnemy;
        }

        function findClosestVisibleEnemy(origin) {
            let closestEnemy = null;
            let minDist = Infinity;
            for (const enemy of enemies) {
                if (!enemy.isDead && !enemy.isOrbCaptured && enemy.x >= window.viewLeft && enemy.x <= window.viewRight && enemy.y >= window.viewTop && enemy.y <= window.viewBottom) {
                    const dist = distance(origin.x, origin.y, enemy.x, enemy.y);
                    if (dist < minDist) {
                        minDist = dist;
                        closestEnemy = enemy;
                    }
                }
            }
            return closestEnemy;
        }

        // Helper to find the closest enemy WITHIN the canvas, including those held by the gravitational orb
        function findClosestEnemyIncludingCaptured(origin) {
            let closestEnemy = null;
            let minDist = Infinity;
            for (const enemy of enemies) {
                if (!enemy.isDead && enemy.x > window.viewLeft - 200 && enemy.x < window.viewRight + 200 && enemy.y > window.viewTop - 200 && enemy.y < window.viewBottom + 200) {
                    const dist = distance(origin.x, origin.y, enemy.x, enemy.y);
                    if (dist < minDist) {
                        minDist = dist;
                        closestEnemy = enemy;
                    }
                }
            }
            return closestEnemy;
        }

        // Helper to find the furthest enemy WITHIN the canvas
        function findFurthestEnemyInCanvas(origin) {
            let furthestEnemy = null;
            let maxDist = -1;
            for (const enemy of enemies) {
                // Consider enemies inside or near the viewport
                if (!enemy.isDead && !enemy.isOrbCaptured && enemy.x > window.viewLeft - 200 && enemy.x < window.viewRight + 200 && enemy.y > window.viewTop - 200 && enemy.y < window.viewBottom + 200) {
                    const dist = distance(origin.x, origin.y, enemy.x, enemy.y);
                    if (dist > maxDist) {
                        maxDist = dist;
                        furthestEnemy = enemy;
                    }
                }
            }
            return furthestEnemy;
        }

        // Helper to find the closest Boss
        function findClosestBoss(origin) {
            let closestBoss = null;
            let minDist = Infinity;
            for (const enemy of enemies) {
                if (!enemy.isDead && enemy.isBoss) {
                    const dist = distance(origin.x, origin.y, enemy.x, enemy.y);
                    if (dist < minDist) {
                        minDist = dist;
                        closestBoss = enemy;
                    }
                }
            }
            return closestBoss;
        }

        // Function to calculate special ability damage based on hierarchy
        function calculateSpecialAbilityDamage(player, abilityType) {
            const playerDamage = player.damage;

            // Fixed damage per ability (see BALANCE.abilityDamage)
            const baseDamage = BALANCE.abilityDamage[abilityType];
            return typeof baseDamage === 'number' ? baseDamage : playerDamage;
        }

        function normalizeAngle(angle) {
            const twoPi = Math.PI * 2;
            angle = angle % twoPi;
            if (angle < -Math.PI) {
                return angle + twoPi;
            }
            if (angle > Math.PI) {
                return angle - twoPi;
            }
            return angle;
        }

        const controls = {
            player1: {
                up: false,
                down: false,
                left: false,
                right: false
            },
            player2: {
                up: false,
                down: false,
                left: false,
                right: false
            }
        };

        // Event listeners for controls
        window.addEventListener('keydown', (e) => {
            // Player 1 (WASD)
            if (e.key === 'w' || e.key === 'W') controls.player1.up = true;
            if (e.key === 's' || e.key === 'S') controls.player1.down = true;
            if (e.key === 'a' || e.key === 'A') controls.player1.left = true;
            if (e.key === 'd' || e.key === 'D') controls.player1.right = true;

            // Player 2 (Arrows)
            if (e.key === 'ArrowUp') controls.player2.up = true;
            if (e.key === 'ArrowDown') controls.player2.down = true;
            if (e.key === 'ArrowLeft') controls.player2.left = true;
            if (e.key === 'ArrowRight') controls.player2.right = true;

            // Handle title screen dismissal (use computed style to detect visibility)
            try {
                const titleEl = document.getElementById('title-screen');
                const titleDisplay = titleEl ? window.getComputedStyle(titleEl).display : 'none';
                if (titleDisplay === 'flex' || titleDisplay === 'block') {
                    hideTitleScreen();
                    return; // Stop further keydown processing if on title screen
                }
            } catch (e) {
                // Fallback: ignore errors and continue
            }

            // Cosmic gadget activation keys during gameplay
            if (gameRunning && !gamePaused && !upgradeSelectionMenuVisible) {
                if ((e.code === 'Space' || e.key === ' ') && players[0]) {
                    e.preventDefault();
                    activateCosmicGadget(players[0]);
                    return;
                }
                if (e.key === 'Enter' && players[1]) {
                    e.preventDefault();
                    activateCosmicGadget(players[1]);
                    return;
                }
            }

            // Menu navigation (W, S, ArrowUp, ArrowDown, Enter)
            if (!gameRunning || gamePaused || upgradeSelectionMenuVisible) { // Only allow navigation if a menu is open
                const activeMenuElement = document.querySelector('.overlay[style*="display: flex"]');
                if (!activeMenuElement) return;

                let options = [];
                // Special handling for input elements within music and player image menus
                if (activeMenuElement.id === 'music-menu') {
                    // Include the range input for volume
                    options = Array.from(activeMenuElement.querySelectorAll('.menu-option, .menu-button, .file-input, #music-volume, #sfx-volume'));
                } else if (activeMenuElement.id === 'player-image-menu') {
                    options = Array.from(activeMenuElement.querySelectorAll('.menu-option, .file-input, .name-input'));
                } else {
                    options = Array.from(activeMenuElement.querySelectorAll('.menu-option, .menu-button, .upgrade-option-item'));
                }
                
                // Filter out non-interactive elements or those that shouldn't be tabbed to
                options = options.filter(option => 
                    option.offsetParent !== null && // Check if element is visible
                    !option.disabled && // Check if button is not disabled
                    (option.tagName !== 'INPUT' || (option.type !== 'text' && option.type !== 'file')) // Exclude text and file inputs from key navigation
                );


                if (options.length === 0) return;

                // On a volume slider, A/D and Left/Right change the value instead of moving
                const focused = options[selectedMenuOptionIndex];
                const step = ['a', 'A', 'ArrowLeft'].includes(e.key) ? -0.1 : (['d', 'D', 'ArrowRight'].includes(e.key) ? 0.1 : 0);
                if (step && focused && focused.type === 'range') {
                    e.preventDefault();
                    adjustVolumeSlider(focused, step);
                    return;
                }

                // Added 'a'/'A' and 'ArrowLeft' as aliases for 'W'/'ArrowUp'
                if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp' || e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
                    e.preventDefault(); // Prevent scrolling the page
                    selectedMenuOptionIndex = (selectedMenuOptionIndex - 1 + options.length) % options.length;
                    updateSelectedMenuOption(options);
                }
                // Added 'd'/'D' and 'ArrowRight' as aliases for 'S'/'ArrowDown'
                else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown' || e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
                    e.preventDefault(); // Prevent scrolling the page
                    selectedMenuOptionIndex = (selectedMenuOptionIndex + 1) % options.length;
                    updateSelectedMenuOption(options);
                } else if (e.key === 'Enter') {
                    e.preventDefault(); // Prevent any default Enter key behavior
                    if (options[selectedMenuOptionIndex]) {
                        // Simulate click on the selected option
                        options[selectedMenuOptionIndex].click();
                        // Special handling for input elements
                        if (options[selectedMenuOptionIndex].tagName === 'INPUT' && (options[selectedMenuOptionIndex].type === 'text' || options[selectedMenuOptionIndex].type === 'file' || options[selectedMenuOptionIndex].type === 'range')) {
                            options[selectedMenuOptionIndex].focus(); // Focus input field on Enter
                        }
                    }
                }
            }

            // Handle ESC and DELETE keys for menus and pausing
            if (e.key === 'Escape' || e.key === 'Delete') {
                e.preventDefault(); // Prevent default browser behavior

                const activeMenuElement = document.querySelector('.overlay[style*="display: flex"]');
                
                if (activeMenuElement) {
                    // Specific menu handling
                    switch (activeMenuElement.id) {
                        case 'music-menu':
                            document.getElementById('back-to-main-from-music').click();
                            break;
                        case 'confirm-end-session-menu':
                            document.getElementById('cancel-end-session').click();
                            break;
                        case 'pause-menu':
                            document.getElementById('resume-game-option').click();
                            break;
                        case 'player-select-menu':
                            document.getElementById('back-to-main-from-player-select').click();
                            break;
                        case 'player-image-menu':
                            document.getElementById('back-to-main-from-player-image').click();
                            break;
                        case 'game-over':
                            document.getElementById('back-to-main-from-final-screen').click();
                            break;
                        case 'accessibility-menu':
                            document.getElementById('back-from-accessibility').click();
                            break;
                        case 'equipments-menu':
                            document.getElementById('back-to-main-from-equipments').click();
                            break;
                        case 'how-to-play-menu': // New case for How to Play menu
                            document.getElementById('back-to-main-from-how-to-play').click();
                            break;
                        default:
                            // No action for other active menus, or new menus not listed here
                            break;
                    }
                } else if (gameRunning && !upgradeSelectionMenuVisible) {
                    // If no specific menu is open, and game is running, toggle pause
                    if (document.getElementById('pause-menu').style.display === 'flex') {
                        hidePauseMenu();
                        Sfx.play('ui_resume');
                    } else {
                        showPauseMenu();
                        Sfx.play('ui_pause');
                    }
                }
            }
        });

        window.addEventListener('keyup', (e) => {
            // Player 1 (WASD)
            if (e.key === 'w' || e.key === 'W') controls.player1.up = false;
            if (e.key === 's' || e.key === 'S') controls.player1.down = false;
            if (e.key === 'a' || e.key === 'A') controls.player1.left = false;
            if (e.key === 'd' || e.key === 'D') controls.player1.right = false;

            // Player 2 (Arrows)
            if (e.key === 'ArrowUp') controls.player2.up = false;
            if (e.key === 'ArrowDown') controls.player2.down = false;
            if (e.key === 'ArrowLeft') controls.player2.left = false;
            if (e.key === 'ArrowRight') controls.player2.right = false;
        });

        // Function to update the visual selection in menus
        let lastMenuSelection = null;

        // Som de cada elemento clicavel dos menus (null = sem som proprio aqui)
        const MENU_CLICK_SFX = Object.freeze({
            'single-player': 'ui_start',
            'multi-player': 'ui_start',
            'pause-button': 'ui_pause',
            'resume-game-option': 'ui_resume',
            'cancel-end-session': 'ui_back',
            'proceed-end-session': 'ui_end_session',
            'toggle-music': 'ui_toggle',
            'toggle-sfx': null // ja toca a previa dos efeitos
        });

        function menuClickSfxId(target) {
            const el = target && target.closest ? target.closest('.menu-option, .menu-button, .ability-select-btn, .upgrade-option-item') : null;
            if (!el) return null;
            const has = (name) => el.classList.contains(name);
            // caixas de selecao tocam no evento "change"; o rotulo de equipamento nao e clicavel
            if (has('persist-option') || has('equipment-ability-label')) return null;
            if (Object.prototype.hasOwnProperty.call(MENU_CLICK_SFX, el.id)) return MENU_CLICK_SFX[el.id];
            if (has('ability-select-btn')) return 'ui_select';
            if (has('upgrade-option-item')) return el.getAttribute('data-category') === 'legendary' ? null : 'ui_pick';
            if (has('back-button')) return 'ui_back';
            if (has('accessibility-item')) return 'ui_toggle';
            return 'ui_confirm';
        }

        function updateSelectedMenuOption(options, silent = false) {
            options.forEach((option, index) => {
                option.classList.remove('selected');
                // Remove focus from input elements when navigating with keys
                if (option.tagName === 'INPUT' && (option.type === 'file' || option.type === 'text' || option.type === 'range')) {
                    option.blur();
                }
            });
            if (options[selectedMenuOptionIndex]) {
                options[selectedMenuOptionIndex].classList.add('selected');
                if (options[selectedMenuOptionIndex] !== lastMenuSelection) {
                    lastMenuSelection = options[selectedMenuOptionIndex];
                    if (!silent) Sfx.play('ui_move');
                }
                // Ensure the selected option is visible if the menu is scrollable
                options[selectedMenuOptionIndex].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }
        }

        // Function to reset and set up menu navigation when a menu is shown
        function setupMenuNavigation(menuElement) {
            currentActiveMenu = menuElement;
            selectedMenuOptionIndex = 0; // Default to first option

            // Add mouseover listeners to update selected index on mouse move
            const options = Array.from(menuElement.querySelectorAll('.menu-option, .menu-button, .upgrade-option-item, .file-input, .name-input, #music-volume, #sfx-volume'));
            options.forEach((option, index) => {
                option.addEventListener('mouseover', () => {
                    selectedMenuOptionIndex = index;
                    updateSelectedMenuOption(options);
                });
                // Remove mouseout to avoid issues when transitioning from mouse to keyboard
                option.addEventListener('mouseout', () => {
                    option.classList.remove('selected');
                });
                // "mouseleave" ignora a passagem entre filhos: voltar ao item toca de novo
                option.addEventListener('mouseleave', () => {
                    if (lastMenuSelection === option) lastMenuSelection = null;
                });
            });
            updateSelectedMenuOption(options.filter(option => 
                option.offsetParent !== null && !option.disabled && (option.tagName !== 'INPUT' || (option.type !== 'text' && option.type !== 'file'))
            ), true);
        }

        // Event listeners for menus
        document.getElementById('play-game-option').addEventListener('click', () => {
            hideAllMenus();
            showPlayerSelectMenu();
        });

        // New event listener for "Como Jogar" option
        document.getElementById('how-to-play-option').addEventListener('click', () => {
            hideAllMenus();
            showHowToPlayMenu(false); // Pass false as coming from main menu
        });

        document.getElementById('music-option').addEventListener('click', () => {
            hideAllMenus();
            showMusicMenu(false); // Pass false as coming from main menu
        });

        document.getElementById('accessibility-option').addEventListener('click', () => {
            hideAllMenus();
            showAccessibilityMenu(false); // Coming from main menu
        });

        document.getElementById('players-option').addEventListener('click', () => {
            hideAllMenus();
            showPlayerImageMenu();
        });

        document.getElementById('equipments-option').addEventListener('click', () => {
            hideAllMenus();
            showEquipmentsMenu();
        });

        document.getElementById('single-player').addEventListener('click', () => {
            singlePlayer = true;
            startGame();
        });

        document.getElementById('multi-player').addEventListener('click', () => { // Corrected from .addEventListener(() => {
            singlePlayer = false;
            startGame();
        });

        document.getElementById('back-to-main-from-player-select').addEventListener('click', () => {
            hideAllMenus();
            showMainMenu(); // Show main menu without forcing music restart
        });

        // New event listener for "back from how to play"
        document.getElementById('back-to-main-from-how-to-play').addEventListener('click', () => {
            hideAllMenus();
            // Check if the game is running (meaning we came from the pause menu)
            if (gameRunning) { 
                showPauseMenu(); // Go back to pause menu
            } else {
                showMainMenu(); // Otherwise, go back to main menu
            }
        });

        document.getElementById('back-to-main-from-music').addEventListener('click', () => {
            // Determine if returning to main menu from pause menu or main menu
            if (gameRunning) { 
                hideAllMenus();
                showPauseMenu();
            } else {
                hideAllMenus();
                showMainMenu(); // Show main menu without forcing music restart
            }
        });

        document.getElementById('back-to-main-from-player-image').addEventListener('click', () => {
            hideAllMenus();
            showMainMenu(); // Show main menu without forcing music restart
        });

        document.getElementById('pause-button').addEventListener('click', () => {
            if (gameRunning && !upgradeSelectionMenuVisible) {
                showPauseMenu();
            }
        });

        document.getElementById('resume-game-option').addEventListener('click', () => {
            hidePauseMenu();
        });

        // NEW: Event listener for "Como Jogar" option in pause menu
        document.getElementById('pause-menu-how-to-play-option').addEventListener('click', () => {
            hideAllMenus();
            showHowToPlayMenu(true); // Pass true as coming from pause menu
        });

        document.getElementById('pause-menu-music-option').addEventListener('click', () => {
            showMusicMenu(true); // Pass true as coming from pause menu
        });

        document.getElementById('pause-menu-accessibility-option').addEventListener('click', () => {
            showAccessibilityMenu(true); // Pass true as coming from pause menu
        });

        document.getElementById('back-from-accessibility').addEventListener('click', () => {
            hideAllMenus();
            if (gameRunning) {
                showPauseMenu(); // Back to pause menu (stays paused)
            } else {
                showMainMenu();
            }
        });

        document.getElementById('pause-menu-end-session-option').addEventListener('click', () => {
            hidePauseMenu();
            showConfirmEndSessionMenu();
        });

        document.getElementById('cancel-end-session').addEventListener('click', () => {
            hideConfirmEndSessionMenu();
            showPauseMenu();
        });

        document.getElementById('proceed-end-session').addEventListener('click', () => {
            endGameSession('end_session'); // Pass 'end_session' type
        });


        document.getElementById('back-to-main-from-final-screen').addEventListener('click', () => {
            resetGame();
            showMainMenu(); // Show main menu
            playDefaultMusic('menu', true); // Force restart main menu music after reset
        });


        // Music functionality
        const musicFileInput = document.getElementById('music-file-input');
        const currentMusicInfo = document.getElementById('current-music-info');
        const playMusicButton = document.getElementById('play-music');
        const pauseMusicButton = document.getElementById('pause-music');
        const clearMusicButton = document.getElementById('clear-music');
        const musicVolumeSlider = document.getElementById('music-volume'); // New volume slider
        const toggleMusicButton = document.getElementById('toggle-music'); // New toggle music button
        const sfxVolumeSlider = document.getElementById('sfx-volume');
        const toggleSfxButton = document.getElementById('toggle-sfx');

        function applySfxVolume(value) {
            Sfx.setVolume(value);
            sfxVolumeSlider.value = Sfx.getVolume();
        }

        function setSfxEnabled(on) {
            Sfx.setEnabled(on);
            toggleSfxButton.textContent = Sfx.isEnabled() ? 'DESLIGAR EFEITOS' : 'LIGAR EFEITOS';
            sfxVolumeSlider.disabled = !Sfx.isEnabled();
        }

        function changeSfxVolume(value) {
            Sfx.unlock();
            applySfxVolume(value);
            Sfx.play('ui_preview');
            saveSettings();
        }

        function adjustVolumeSlider(slider, step) {
            const value = Math.max(0, Math.min(1, (parseFloat(slider.value) || 0) + step)).toFixed(2);
            slider.value = value;
            if (slider === sfxVolumeSlider) changeSfxVolume(parseFloat(value));
            else slider.dispatchEvent(new Event('input'));
        }

        sfxVolumeSlider.addEventListener('input', (event) => changeSfxVolume(parseFloat(event.target.value)));
        toggleSfxButton.addEventListener('click', () => {
            setSfxEnabled(!Sfx.isEnabled());
            if (Sfx.isEnabled()) { Sfx.unlock(); Sfx.play('ui_preview'); }
            saveSettings();
        });

        // Browsers only allow audio after a user gesture
        ['pointerdown', 'keydown'].forEach((type) => window.addEventListener(type, () => Sfx.unlock(), { capture: true }));

        // Na fase de bolha: toca depois da acao do proprio botao (que pode pausar o jogo)
        document.addEventListener('click', (event) => {
            const id = menuClickSfxId(event.target);
            if (id) Sfx.play(id);
        });

        /**
         * Pauses all default background music tracks.
         */
        function stopAllDefaultMusic() {
            mainMenuMusic.pause();
            gameMusic.pause();
            gameOverMusic.pause();
            mainMenuMusic.currentTime = 0;
            gameMusic.currentTime = 0;
            gameOverMusic.currentTime = 0;
        }

        /**
         * Plays the appropriate default background music based on the current game scene.
         * @param {string} scene - The current game scene ('menu', 'game', 'gameOver').
         * @param {boolean} forceRestart - If true, forces the current track to restart from beginning.
         */
        function playDefaultMusic(scene, forceRestart = false) {
            debugLog(`playDefaultMusic: scene=${scene}, forceRestart=${forceRestart}`);
            if (toggleMusicButton.textContent === 'LIGAR MÚSICA') {
                debugLog("Music is toggled OFF. Not playing.");
                return;
            }

            const targetMusic = (scene === 'menu') ? mainMenuMusic : (scene === 'game' ? gameMusic : gameOverMusic);

            // If custom music is loaded and playing, just ensure its state, don't touch default music
            if (currentMusic && !currentMusic.paused) {
                debugLog("Custom music is playing. Not touching default music.");
                updateMusicButtonsState();
                return;
            }

            // Stop currently playing default music ONLY if it's different from target or forceRestart is true
            if (currentDefaultMusicTrack && currentDefaultMusicTrack !== targetMusic) {
                debugLog("Stopping different default track.");
                currentDefaultMusicTrack.pause();
                currentDefaultMusicTrack.currentTime = 0;
            }
            
            // If forceRestart is true, stop and reset the target music as well
            if (forceRestart && targetMusic) {
                debugLog("Force restarting target music.");
                targetMusic.pause();
                targetMusic.currentTime = 0;
            }

            currentScene = scene;

            if (targetMusic && targetMusic.paused) {
                debugLog(`Playing ${scene} music.`);
                targetMusic.play();
                currentDefaultMusicTrack = targetMusic; // Set the currently playing default track
            } else if (targetMusic && !targetMusic.paused) {
                debugLog(`${scene} music already playing. Not restarting.`);
                // If it's already playing, do nothing, don't restart
            } else {
                debugLog(`No target music found for scene: ${scene}`);
            }

            updateMusicButtonsState();
        }

        /**
         * Revokes the custom music object URL (if any) and clears related state.
         */
        function releaseCustomMusicURL() {
            if (currentMusicObjectURL) {
                try { URL.revokeObjectURL(currentMusicObjectURL); } catch (e) { console.warn('Falha ao revogar URL de música.', e); }
                currentMusicObjectURL = null;
            }
            currentMusicFileName = '';
            if (musicFileInput) musicFileInput.value = '';
        }

        /**
         * Stops all currently playing music (custom and default).
         */
        function stopAllMusic() {
            debugLog("stopAllMusic called.");
            if (currentMusic) {
                currentMusic.pause();
                currentMusic.currentTime = 0;
                currentMusic = null; // Clear custom music
            }
            releaseCustomMusicURL();
            stopAllDefaultMusic(); // This already handles resetting default tracks currentTime to 0
            currentDefaultMusicTrack = null; // Clear the current default track
        }

        // New event listener for volume slider
        musicVolumeSlider.addEventListener('input', (event) => {
            const volume = event.target.value;
            mainMenuMusic.volume = volume;
            gameMusic.volume = volume;
            gameOverMusic.volume = volume;
            if (currentMusic) {
                currentMusic.volume = volume;
            }
            Sfx.play('ui_tick');
            saveSettings();
        });

        // New event listener for toggle music button
        toggleMusicButton.addEventListener('click', () => {
            if (toggleMusicButton.textContent === 'DESLIGAR MÚSICA') {
                debugLog("Toggling music OFF.");
                stopAllMusic();
                toggleMusicButton.textContent = 'LIGAR MÚSICA';
            } else {
                debugLog("Toggling music ON. Playing default music for current scene.");
                toggleMusicButton.textContent = 'DESLIGAR MÚSICA'; // Must be set first: playDefaultMusic checks the text
                playDefaultMusic(currentScene); // Resume music for current scene
            }
            updateMusicButtonsState();
            saveSettings();
        });


        musicFileInput.addEventListener('change', (event) => {
            const file = event.target.files[0];
            if (file) {
                Sfx.play('ui_confirm');
                // If music was disabled, re-enable it when a new file is loaded
                if (toggleMusicButton.textContent === 'LIGAR MÚSICA') {
                    toggleMusicButton.textContent = 'DESLIGAR MÚSICA';
                }

                stopAllDefaultMusic(); // Stop default music when custom is selected
                if (currentMusic) {
                    currentMusic.pause();
                    currentMusic.currentTime = 0;
                    currentMusic = null;
                }
                // Revoke the previous object URL before creating a new one
                if (currentMusicObjectURL) {
                    try { URL.revokeObjectURL(currentMusicObjectURL); } catch (e) { console.warn('Falha ao revogar URL de música.', e); }
                    currentMusicObjectURL = null;
                }
                currentMusicObjectURL = URL.createObjectURL(file);
                currentMusicFileName = file.name;
                currentMusic = new Audio(currentMusicObjectURL);
                currentMusic.loop = true;
                currentMusic.volume = musicVolumeSlider.value; // Set volume from slider
                currentMusic.play();
                currentMusicInfo.textContent = `Tocando: ${currentMusicFileName}`;
                updateMusicButtonsState();
                saveSettings();
            }
        });

        playMusicButton.addEventListener('click', () => {
            // If music was disabled, re-enable it when play is clicked
            if (toggleMusicButton.textContent === 'LIGAR MÚSICA') {
                toggleMusicButton.textContent = 'DESLIGAR MÚSICA';
                saveSettings();
            }

            if (currentMusic && currentMusic.paused) {
                stopAllDefaultMusic(); // Stop default music if custom is played
                currentMusic.play();
                updateMusicButtonsState();
            } else if (!currentMusic) { // If no custom music, play default based on scene
                playDefaultMusic(currentScene);
            }
        });

        pauseMusicButton.addEventListener('click', () => {
            if (currentMusic && !currentMusic.paused) {
                currentMusic.pause();
                updateMusicButtonsState();
            } else if (!currentMusic && (mainMenuMusic.paused || gameMusic.paused || gameOverMusic.paused)) {
                 // Do nothing if default music is already paused
            } else {
                 stopAllDefaultMusic(); // Pause default music if playing
                 updateMusicButtonsState();
            }
        });

        clearMusicButton.addEventListener('click', () => {
            if (currentMusic) {
                currentMusic.pause();
                currentMusic.currentTime = 0;
                currentMusic = null;
                releaseCustomMusicURL(); // Revokes the object URL and clears the file input
                currentMusicInfo.textContent = 'Nenhuma trilha selecionada';
                // Only resume default music if the toggle is "DESLIGAR MÚSICA" (i.e., music is enabled)
                if (toggleMusicButton.textContent === 'DESLIGAR MÚSICA') {
                    playDefaultMusic('menu', true); // Force restart to play default menu music
                }
                updateMusicButtonsState();
            }
        });

        function updateMusicButtonsState() {
            const musicEnabled = toggleMusicButton.textContent === 'DESLIGAR MÚSICA';

            musicVolumeSlider.disabled = !musicEnabled;
            musicFileInput.disabled = !musicEnabled;
            clearMusicButton.disabled = !musicEnabled || (!currentMusic && !musicFileInput.value);

            // Disable Play and Pause buttons if no custom music is loaded OR if music is disabled
            if (!currentMusic || !musicEnabled) {
                playMusicButton.disabled = true;
                pauseMusicButton.disabled = true;
                currentMusicInfo.textContent = !musicEnabled ? 'MÚSICA DESABILITADA' : 'Nenhuma trilha selecionada';
            } else { // Custom music is loaded and music is enabled
                playMusicButton.disabled = !currentMusic.paused;
                pauseMusicButton.disabled = currentMusic.paused;
                currentMusicInfo.textContent = currentMusicFileName ? `Tocando: ${currentMusicFileName}` : 'Nenhuma trilha selecionada';
            }
        }


        // Player image and name functionality
        const player1ImageInput = document.getElementById('player1-image-input');
        const player1Preview = document.getElementById('player1-preview');
        const player2ImageInput = document.getElementById('player2-image-input');
        const player2Preview = document.getElementById('player2-preview');
        const player1NameInput = document.getElementById('player1-name-input');
        const player2NameInput = document.getElementById('player2-name-input');

        player1ImageInput.addEventListener('change', (event) => {
            Sfx.play('ui_confirm');
            loadPlayerImage(event, 'player1');
        });

        player2ImageInput.addEventListener('change', (event) => {
            Sfx.play('ui_confirm');
            loadPlayerImage(event, 'player2');
        });

        player1NameInput.addEventListener('input', (event) => {
            player1CustomName = event.target.value;
            saveSettings();
        });

        player2NameInput.addEventListener('input', (event) => {
            player2CustomName = event.target.value;
            saveSettings();
        });

        // ===== Accessibility settings =====
        function setHighContrast(on) {
            document.body.classList.toggle('high-contrast', !!on);
            document.getElementById('toggle-high-contrast').textContent = `ALTO CONTRASTE: ${on ? 'LIGADO' : 'DESLIGADO'}`;
        }

        function setHudLarge(on) {
            document.body.classList.toggle('hud-large', !!on);
            document.getElementById('toggle-hud-size').textContent = `TAMANHO DA HUD: ${on ? 'GRANDE' : 'NORMAL'}`;
            positionPauseButton();
        }

        // Keeps the PAUSAR button just below the center stats box (CSS top is only a fallback)
        function positionPauseButton() {
            const centerStats = document.getElementById('center-stats');
            const container = document.getElementById('end-session-button-container');
            if (!centerStats || !container || centerStats.offsetHeight <= 0) return;
            container.style.top = (centerStats.offsetTop + centerStats.offsetHeight + 8) + 'px';
        }

        function setReduceEffects(on) {
            reduceEffects = !!on;
            document.getElementById('toggle-reduce-effects').textContent = `REDUZIR EFEITOS: ${on ? 'LIGADO' : 'DESLIGADO'}`;
            if (reduceEffects && particles.length > 100) {
                particles.length = 100; // Trim purely visual leftovers
            }
        }

        document.getElementById('toggle-high-contrast').addEventListener('click', () => {
            setHighContrast(!document.body.classList.contains('high-contrast'));
            saveSettings();
        });
        document.getElementById('toggle-hud-size').addEventListener('click', () => {
            setHudLarge(!document.body.classList.contains('hud-large'));
            saveSettings();
        });
        document.getElementById('toggle-reduce-effects').addEventListener('click', () => {
            setReduceEffects(!reduceEffects);
            saveSettings();
        });

        // ===== Optional local persistence (opt-in, localStorage 'snsSettings') =====
        // The same option is offered in the customization, music and accessibility menus
        const persistCheckboxes = ['persist-settings-checkbox', 'persist-settings-checkbox-music', 'persist-settings-checkbox-accessibility']
            .map((id) => document.getElementById(id));

        function collectSettings() {
            return {
                volume: Math.max(0, Math.min(1, parseFloat(musicVolumeSlider.value) || 0)),
                musicEnabled: toggleMusicButton.textContent === 'DESLIGAR MÚSICA',
                player1Name: sanitizePlayerName(player1CustomName, 1),
                player2Name: sanitizePlayerName(player2CustomName, 2),
                highContrast: document.body.classList.contains('high-contrast'),
                hudLarge: document.body.classList.contains('hud-large'),
                reduceEffects: reduceEffects,
                sfxVolume: Sfx.getVolume(),
                sfxEnabled: Sfx.isEnabled()
            };
        }

        function saveSettings() {
            if (!persistSettingsEnabled) return;
            try {
                localStorage.setItem(SETTINGS_KEY, JSON.stringify(collectSettings()));
            } catch (e) {
                console.warn('Não foi possível salvar as configurações.', e);
            }
        }

        function clearSavedSettings() {
            try {
                localStorage.removeItem(SETTINGS_KEY);
            } catch (e) {
                console.warn('Não foi possível remover as configurações salvas.', e);
            }
        }

        function loadSettings() {
            let data = null;
            try {
                const raw = localStorage.getItem(SETTINGS_KEY);
                if (!raw) return;
                data = JSON.parse(raw);
            } catch (e) {
                console.warn('Não foi possível carregar as configurações salvas.', e);
                return;
            }
            if (!data || typeof data !== 'object') return;

            persistSettingsEnabled = true;
            syncPersistCheckboxes();

            if (typeof data.volume === 'number' && isFinite(data.volume)) {
                const volume = Math.max(0, Math.min(1, data.volume));
                musicVolumeSlider.value = volume;
                mainMenuMusic.volume = volume;
                gameMusic.volume = volume;
                gameOverMusic.volume = volume;
            }
            if (typeof data.musicEnabled === 'boolean') {
                toggleMusicButton.textContent = data.musicEnabled ? 'DESLIGAR MÚSICA' : 'LIGAR MÚSICA';
            }
            if (typeof data.player1Name === 'string') {
                player1CustomName = sanitizePlayerName(data.player1Name, 1);
                player1NameInput.value = player1CustomName;
            }
            if (typeof data.player2Name === 'string') {
                player2CustomName = sanitizePlayerName(data.player2Name, 2);
                player2NameInput.value = player2CustomName;
            }
            if (typeof data.highContrast === 'boolean') setHighContrast(data.highContrast);
            if (typeof data.hudLarge === 'boolean') setHudLarge(data.hudLarge);
            if (typeof data.reduceEffects === 'boolean') setReduceEffects(data.reduceEffects);
            if (typeof data.sfxVolume === 'number' && isFinite(data.sfxVolume)) applySfxVolume(data.sfxVolume);
            if (typeof data.sfxEnabled === 'boolean') setSfxEnabled(data.sfxEnabled);
            updateMusicButtonsState();
        }

        function syncPersistCheckboxes() {
            persistCheckboxes.forEach((box) => { box.checked = persistSettingsEnabled; });
        }

        function setPersistSettingsEnabled(enabled) {
            persistSettingsEnabled = enabled;
            syncPersistCheckboxes();
            if (enabled) {
                saveSettings();
            } else {
                clearSavedSettings();
            }
        }

        persistCheckboxes.forEach((box) => {
            box.addEventListener('change', () => {
                setPersistSettingsEnabled(box.checked);
                Sfx.play(box.checked ? 'ui_toggle_on' : 'ui_toggle_off');
            });
        });

        // Pixel art version of a chosen image (null when the canvas cannot be exported)
        function pixelPreviewURL(img, number) {
            try {
                img.pixelSprite = PixelArt.pixelateImage(img, number);
                return PixelArt.spriteDataURL(img.pixelSprite);
            } catch (error) {
                debugLog('Pixel preview unavailable', error);
                return null;
            }
        }

        // Default previews are the built-in ship sprites
        function initPlayerPreviews() {
            [1, 2].forEach((number) => {
                const preview = document.getElementById(`player${number}-preview`);
                const url = PixelArt.spriteDataURL(PixelArt.playerSprite(number));
                if (preview && url) preview.src = url;
            });
        }

        function loadPlayerImage(event, playerNum) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const img = new Image();
                    img.onload = () => {
                        if (playerNum === 'player1') {
                            player1Image = img;
                            player1Preview.src = pixelPreviewURL(img, 1) || e.target.result;
                            // CYAN outline for Player 1 with image
                            player1Preview.classList.add('player1-border'); 
                            player1Preview.classList.remove('player2-border');
                            player1Preview.style.display = 'block';
                            if (players[0]) players[0].image = player1Image;
                        } else if (playerNum === 'player2') {
                            player2Image = img;
                            player2Preview.src = pixelPreviewURL(img, 2) || e.target.result;
                            // PURPLE outline for Player 2 with image
                            player2Preview.classList.add('player2-border'); 
                            player2Preview.classList.remove('player1-border');
                            player2Preview.style.display = 'block';
                            if (players[1]) players[1].image = player2Image;
                        }
                    };
                    img.onerror = () => {
                        console.error("Failed to load image.");
                        if (playerNum === 'player1') player1Image = null;
                        if (playerNum === 'player2') player2Image = null;
                    };
                    img.src = e.target.result;
                };
                reader.readAsDataURL(file);
            }
        }


        document.getElementById('upgrade-selection-menu').addEventListener('click', (event) => {
            const clickedOption = event.target.closest('.upgrade-option-item');
            if (clickedOption) {
                const upgradeType = clickedOption.getAttribute('data-upgrade');
                const category = clickedOption.getAttribute('data-category');
                const selectedPlayer = upgradingPlayer;

                hideUpgradeSelectionMenu();

                try {
                    if (category === 'basic') {
                        applyBasicUpgrade(upgradeType, selectedPlayer);
                    } else if (category === 'special') {
                        applySpecialUpgrade(upgradeType, selectedPlayer);
                    } else if (category === 'legendary') {
                        applyLegendaryCommand(upgradeType, selectedPlayer);
                    } else if (category === 'gadget') {
                        applyGadgetUpgrade(upgradeType, selectedPlayer);
                    }
                } catch (error) {
                    console.error('Erro ao aplicar upgrade:', error);
                }
            }
        });

        // Equips a player with the pre-start choices (random when not chosen)
        function applyStartingEquipment(player, abilityChoice, gadgetChoice) {
            let abilityId = abilityChoice;
            if (!abilityId || abilityId === 'random' || !player.specialAbilities[abilityId]) {
                const commons = Object.keys(player.specialAbilities).filter(id => SPECIAL_ABILITIES.some(sa => sa.id === id));
                abilityId = commons[Math.floor(Math.random() * commons.length)];
            }
            if (player.specialAbilities[abilityId]) {
                player.specialAbilities[abilityId].level = 5;
                syncSpecialAbilityDerivedStats(player, abilityId);
            }
            player.activeGadget = gadgetChoice && gadgetChoice !== 'random' ? gadgetChoice : null;
            if (!player.activeGadget) {
                const randomGadget = COSMIC_GADGETS[Math.floor(Math.random() * COSMIC_GADGETS.length)];
                player.activeGadget = randomGadget ? randomGadget.id : null;
            }
            if (player.activeGadget) {
                player.gadgetLastUsed[player.activeGadget] = Date.now() - getGadgetCooldownMs(player.activeGadget);
                player.gadgetCooldowns[player.activeGadget] = 0;
            }
            player.updateSpecialAbilityDamages();
        }

        function createMatchPlayers() {
            const create = (x, color, playerControls, name, image) =>
                new Player(x, canvas.height / 2, color, playerControls, name, image);
            // Player 1: CYAN BLUE
            const created = [create(canvas.width / 2 - (singlePlayer ? 0 : 50), 'rgba(0, 255, 255, 0.8)',
                controls.player1, sanitizePlayerName(player1CustomName, 1), player1Image)];
            if (!singlePlayer) {
                // Player 2: PURPLE
                created.push(create(canvas.width / 2 + 50, 'rgba(128, 0, 128, 0.8)',
                    controls.player2, sanitizePlayerName(player2CustomName, 2), player2Image));
            }
            const equipment = [
                [prestartEquipment.p1, prestartEquipment.p1Gadget],
                [prestartEquipment.p2, prestartEquipment.p2Gadget]
            ];
            created.forEach((player, index) => {
                try {
                    applyStartingEquipment(player, ...equipment[index]);
                } catch (e) {
                    console.warn('Error applying prestart equipment:', e);
                }
            });
            return created;
        }

        function initBackground() {
            backgroundAnimationTime = 0;
            // Initialize starfield and background variant
            const variantRoll = Math.random();
            if (variantRoll < 0.34) {
                backgroundVariant = 'planet';
            } else if (variantRoll < 0.67) {
                backgroundVariant = 'galaxy';
            } else {
                backgroundVariant = 'blackhole';
            }
            galaxyStars.length = 0;
            galaxyPlanets.length = 0;
            screenStars.length = 0;
            bigGalaxy = null;

            if (backgroundVariant === 'planet') {
                bigGalaxy = {
                    worldX: worldWidth / 2,
                    worldY: worldHeight / 2,
                    radius: Math.min(canvas.width, canvas.height) * 0.24,
                    parallax: 0.08,
                    rotationOffset: Math.random() * Math.PI * 2,
                };
            }

            const starCols = 28;
            const starRows = 20;
            const starCellWidth = worldWidth / starCols;
            const starCellHeight = worldHeight / starRows;
            for (let row = 0; row < starRows; row++) {
                for (let col = 0; col < starCols; col++) {
                    if (galaxyStars.length >= galaxyStarCount) break;
                    galaxyStars.push({
                        worldX: Math.min(worldWidth - 1, col * starCellWidth + 8 + Math.random() * (starCellWidth - 16)),
                        worldY: Math.min(worldHeight - 1, row * starCellHeight + 8 + Math.random() * (starCellHeight - 16)),
                        radius: Math.random() * 1.4 + 0.7,
                        twinkle: Math.random() * Math.PI * 2,
                        brightness: 0.45 + Math.random() * 0.55,
                        parallax: 0.02 + Math.random() * 0.08,
                    });
                }
            }
            while (galaxyStars.length < galaxyStarCount) {
                galaxyStars.push({
                    worldX: Math.random() * worldWidth,
                    worldY: Math.random() * worldHeight,
                    radius: Math.random() * 1.4 + 0.7,
                    twinkle: Math.random() * Math.PI * 2,
                    brightness: 0.45 + Math.random() * 0.55,
                    parallax: 0.02 + Math.random() * 0.08,
                });
            }

            // Screen-aligned stars cover the entire visible canvas regardless of camera position
            for (let i = 0; i < screenStarCount; i++) {
                screenStars.push({
                    x: Math.random() * canvas.width,
                    y: Math.random() * canvas.height,
                    radius: Math.random() * 1.8 + 0.6,
                    brightness: 0.35 + Math.random() * 0.65,
                    twinkle: Math.random() * Math.PI * 2,
                });
            }

        }

        // Match lifecycle. The match state lives in the variables above; this object is the
        // only place that creates, resets, pauses and ends a match.
        const Game = {
            loopToken: 0,

            // Clears everything that belongs to a single match (settings and equipment are kept)
            resetMatchState() {
                players = [];
                enemies = [];
                projectiles = [];
                particles = [];
                ammoDrops = [];
                specialEffects = [];
                floatingDamagePopups = [];
                BossAbilities.reset();
                BossDefeatFx.reset();
                HitFx.reset();
                victoryPendingMs = 0;
                ammoDropTimer = 0;
                enemySpawnTimer = 0;
                const band = getSpawnBandForWave(1);
                enemySpawnInterval = band.interval;
                currentEnemiesPerBatch = band.batch;
                currentWaveEnemyCount = getWaveEnemyCount(1);
                enemiesSpawnedThisWave = 0;
                enemiesDefeatedThisWave = 0;
                waveClearTimer = 0;
                showWaveClearedText = false;
                gameTime = 0;
                enemiesDefeated = 0;
                waveLevel = 1;
                bossCount = 0;
                finalBossDefeated = false;
                upgradingPlayer = null;
                upgradeSelectionMenuVisible = false;
                lastDifficultyText = '';
                tacticalBoomerangAnimationState = 0;
                backgroundAnimationTime = 0;
                [controls.player1, controls.player2].forEach((state) => {
                    Object.keys(state).forEach((key) => { state[key] = false; });
                });
            },

            start(isSinglePlayer = singlePlayer) {
                debugLog('Game.start called.');
                singlePlayer = isSinglePlayer;
                hideAllMenus();
                showGameUI();
                this.resetMatchState();
                Sfx.stopAll();
                Sfx.setPaused(false);
                players = createMatchPlayers();
                gameRunning = true;
                gamePaused = false;

                playDefaultMusic('game');
                updateUI();
                document.getElementById('wave-level').textContent = waveLevel;
                this.startTimer();

                lastTime = Date.now();
                // Initialize world and camera for the new game
                worldWidth = canvas.width * 3;
                worldHeight = canvas.height * 3;
                cameraX = (players[0].x + (players[1]?.x || players[0].x)) / 2;
                cameraY = (players[0].y + (players[1]?.y || players[0].y)) / 2;
                updateCamera();
                window.worldWidth = worldWidth;
                window.worldHeight = worldHeight;

                spawnEnemy();
                initBackground();

                // A new token makes any loop left over from a previous match stop
                const token = ++this.loopToken;
                requestAnimationFrame(() => gameLoop(token));
            },

            pause() {
                gamePaused = true;
                pauseAllPlayersGadgetTimers();
            },

            resume() {
                gamePaused = false;
                resumeAllPlayersGadgetTimers();
            },

            end(type) {
                debugLog('Game.end called with type:', type);
                // Once the final boss falls the match can only end in victory
                if (victoryPendingMs > 0 && type === 'defeat') return;
                if (finalBossDefeated && type === 'end_session') type = 'victory';
                victoryPendingMs = 0;
                for (const player of players) {
                    if (player) resetSpeedyTriggerBonuses(player);
                }
                gameRunning = false;
                this.stopTimer();
                displayFinalStats(type);
            },

            // Holds the match while the final boss defeat animation plays
            beginVictory() {
                if (victoryPendingMs > 0) return;
                victoryPendingMs = BOSS_DEFEAT_FX.finalDurationMs;
                // The EXP from the final boss must not leave an upgrade menu holding the sequence
                if (upgradeSelectionMenuVisible) hideUpgradeSelectionMenu();
                projectiles = projectiles.filter((p) => p.type !== 'enemy_projectile');
            },

            returnToMenu() {
                debugLog('Game.returnToMenu called.');
                gameRunning = false;
                this.stopTimer();
                this.resetMatchState();
                Sfx.stopAll();
                stopAllMusic();
                document.getElementById('game-time').textContent = '00:00';
                document.getElementById('enemies-defeated').textContent = '0';
                document.getElementById('wave-level').textContent = '1';
            },

            startTimer() {
                this.stopTimer();
                gameTimerIntervalId = setInterval(() => {
                    if (!gamePaused && victoryPendingMs <= 0) {
                        gameTime += 1000;
                        updateTimeUI();
                    }
                }, 1000);
            },

            stopTimer() {
                if (gameTimerIntervalId) {
                    clearInterval(gameTimerIntervalId);
                    gameTimerIntervalId = null;
                }
            }
        };

        function startGame() {
            Game.start();
        }

        function resetGame() {
            Game.returnToMenu();
        }

        function gameLoop(token) {
            // debugLog('Game loop running. gameRunning:', gameRunning, 'gamePaused:', gamePaused); // Too much spam, enable if needed
            if (!gameRunning || token !== Game.loopToken) {
                debugLog('Game not running, stopping loop.');
                return;
            }

            const now = Date.now();
            const deltaTime = now - lastTime;
            lastTime = now;

            if (!gamePaused) { // Only update if game is NOT paused
                backgroundAnimationTime += deltaTime;
                try {
                    update(deltaTime);
                } catch (error) {
                    console.error('Game update error:', error);
                }
            }

            try {
                draw();
            } catch (error) {
                console.error('Game draw error:', error);
            }

            requestAnimationFrame(() => gameLoop(token));
        }

        function update(deltaTime) {
            HitFx.beginFrame();
            HitFx.tickShake(deltaTime);
            if (victoryPendingMs > 0) {
                victoryPendingMs -= deltaTime;
                BossDefeatFx.update(deltaTime);
                updateDamagePopups(deltaTime);
                updateParticles(deltaTime);
                if (victoryPendingMs <= 0) {
                    victoryPendingMs = 0;
                    endGameSession('victory');
                }
                return;
            }
            // debugLog('Update called.'); // Too much spam, enable if needed
            // Removed gameTime += deltaTime; from here as it's now handled by setInterval
            // Regular waves spawn enemies based on remaining count, not a fixed wave timer.
            enemySpawnTimer += deltaTime;
            if (waveLevel < 50 && enemiesSpawnedThisWave < currentWaveEnemyCount) {
                if (enemySpawnTimer >= enemySpawnInterval) {
                    enemySpawnTimer -= enemySpawnInterval;
                    const batchCount = Math.min(currentWaveEnemyCount - enemiesSpawnedThisWave, currentEnemiesPerBatch);
                    let successfulSpawns = 0;
                    for (let i = 0; i < batchCount; i++) {
                        if (spawnEnemy()) {
                            successfulSpawns++;
                        }
                    }
                    enemiesSpawnedThisWave += successfulSpawns;
                }
            }

            // Check wave completion: all enemies must be spawned AND all must be defeated
            if (waveLevel < 50 && enemiesSpawnedThisWave === currentWaveEnemyCount && enemies.length === 0) {
                showWaveClearedText = true;
                waveClearTimer += deltaTime;
                if (waveClearTimer >= BALANCE.waves.clearDelayMs) {
                    nextWave();
                }
            } else {
                // Debug: if wave seems stuck, log status
                if (waveLevel < 50 && enemiesSpawnedThisWave === currentWaveEnemyCount && enemies.length > 0 && waveLevel > 20) {
                    console.warn(`Wave ${waveLevel} may be stuck: spawned=${enemiesSpawnedThisWave}, required=${currentWaveEnemyCount}, alive=${enemies.length}`);
                }
                showWaveClearedText = false;
                waveClearTimer = 0;
            }

            ammoDropTimer += deltaTime;
            if (ammoDropTimer >= AMMO_DROP_INTERVAL) {
                ammoDropTimer -= AMMO_DROP_INTERVAL;
                if (ammoDrops.length < getMaxAmmoDrops()) {
                    spawnAmmoDrop();
                }
            }

            const now = Date.now();
            for (let i = ammoDrops.length - 1; i >= 0; i--) {
                const drop = ammoDrops[i];
                if (now - drop.spawnTime >= drop.duration) {
                    ammoDrops.splice(i, 1);
                    continue;
                }

                for (const player of players) {
                    if (player.isDowned) continue;
                    const dx = player.x - drop.x;
                    const dy = player.y - drop.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);
                    if (distance < player.radius + drop.radius) {
                        const restoreValue = getAmmoDropRestoreAmount(drop, player);
                        const restoredAmount = Math.min(restoreValue, player.maxAmmo - player.ammo);
                        if (restoredAmount > 0) {
                            player.ammo += restoredAmount;
                            player.ammo = Math.min(player.ammo, player.maxAmmo);
                            ammoDrops.splice(i, 1);
                            Sfx.play('pickup_ammo');
                            updateUI();
                        }
                        break;
                    }
                }
            }

            for (const player of players) {
                player.update(deltaTime);
            }
            updateCoopRevive(deltaTime);

            // Update camera after player positions change
            updateCamera();

            let nextProjectiles = [];
            for (let i = 0; i < projectiles.length; i++) {
                const projectile = projectiles[i];
                let removedThisFrame = false;
                const now = Date.now(); // Get current time for projectile lifetime

                // Update trail points for projectile (for the "drawing" trace)
                // Only update if maxTrailPoints is greater than 0 (i.e., not for boomerang)
                if (projectile.maxTrailPoints > 0) {
                    projectile.trailPoints.push({ x: projectile.x, y: projectile.y });
                    // Limit the number of points to keep the trail from getting too long
                    if (projectile.trailPoints.length > projectile.maxTrailPoints) {
                        projectile.trailPoints.shift();
                    }
                }

                // Remove projectiles that go far outside the current viewport, EXCEPT tactical_boomerangs, tornado_grenade_launcher and zap after its first hit
                const MARGIN = 200; // allow some offscreen persistence
                if (projectile.type !== 'tactical_boomerang' && projectile.type !== 'tornado_grenade_launcher' && !(projectile.type === 'zap' && projectile.targetsHitCount > 0)) {
                    if (projectile.x < window.viewLeft - MARGIN ||
                        projectile.x > window.viewRight + MARGIN ||
                        projectile.y < window.viewTop - MARGIN ||
                        projectile.y > window.viewBottom + MARGIN) {
                        removedThisFrame = true;
                    }
                }

                // Handle specific projectile types
                const projectileTemporalMultiplier = getProjectileTemporalSpeedMultiplier(projectile.type);
                if (projectile.type === 'tactical_boomerang') {
                    // Boomerang logic (doesn't return on hit, only on max distance)
                    if (!projectile.returning) {
                        const adjustedSpeed = projectile.speed * projectileTemporalMultiplier;
                        projectile.x += Math.cos(projectile.angle) * adjustedSpeed;
                        projectile.y += Math.sin(projectile.angle) * adjustedSpeed;
                        projectile.currentDistance = distance(projectile.initialX, projectile.initialY, projectile.x, projectile.y);
                        if (projectile.currentDistance >= projectile.maxDistance) {
                            projectile.returning = true;
                            Sfx.playAt('ab_boomerang_turn', projectile.x, projectile.y);
                            projectile.returnTargetX = projectile.player.x;
                            projectile.returnTargetY = projectile.player.y;
                            // Reset enemiesHit when tactical_boomerang starts returning so it can hit them again
                            projectile.enemiesHit = new Set(); // Use Set for efficient clear
                        }
                    } else {
                        projectile.returnTargetX = projectile.player.x;
                        projectile.returnTargetY = projectile.player.y;
                        projectile.angle = Math.atan2(projectile.returnTargetY - projectile.y, projectile.returnTargetX - projectile.x);
                        const adjustedSpeed = projectile.speed * projectileTemporalMultiplier;
                        projectile.x += Math.cos(projectile.angle) * adjustedSpeed;
                        projectile.y += Math.sin(projectile.angle) * adjustedSpeed;

                        if (distance(projectile.x, projectile.y, projectile.player.x, projectile.player.y) < projectile.radius * 2) {
                            removedThisFrame = true; // Boomerang disappears when it reaches the player
                            Sfx.playAt('ab_boomerang_catch', projectile.x, projectile.y);
                            if (projectile.player && projectile.player.specialAbilities && projectile.player.specialAbilities.tactical_boomerang) {
                                const playerBoomerangsRemaining = projectiles.some(other =>
                                    other !== projectile &&
                                    other.type === 'tactical_boomerang' &&
                                    other.player === projectile.player
                                );
                                if (!playerBoomerangsRemaining) {
                                    projectile.player.specialAbilities.tactical_boomerang.lastReturnTime = now;
                                }
                            }
                        }
                    }
                    projectile.rotation = (projectile.rotation + TACTICAL_BOOMERANG_ROTATION_SPEED) % (Math.PI * 2); // Keep rotating
                } else if (projectile.type === 'tornado_grenade_launcher') {
                    // Move the launcher projectile
                    const moveStep = projectile.speed * (deltaTime / 16.6667) * projectileTemporalMultiplier; // Adjust speed by deltaTime and temporal effect
                    const dx = projectile.targetX - projectile.x;
                    const dy = projectile.targetY - projectile.y; // Corrected from targetY - projectile.y to dy
                    const distToTarget = Math.sqrt(dx * dx + dy * dy);

                    if (distToTarget <= moveStep) { // If close enough, snap to target and explode
                        projectile.x = projectile.targetX;
                        projectile.y = projectile.targetY;
                        // Spawn the tornado special effect with enhanced animation properties
                        const tornadoLevel = projectile.player.specialAbilities.tornado_grenade.level || 0;
                        Sfx.playAt('ab_vortex', projectile.targetX, projectile.targetY);
                        const tornadoEffect = {
                            id: `tornado_${now}_${Math.floor(Math.random() * 10000)}`,
                            type: 'tornado_grenade',
                            x: projectile.targetX,
                            y: projectile.targetY,
                            radius: projectile.tornadoProperties.radius,
                            damage: projectile.tornadoProperties.damage,
                            timer: 0,
                            // Make the tornado last longer than default
                            duration: Math.floor((projectile.tornadoProperties.duration || 3500) * 1.35),
                            player: projectile.player,
                            // Increase effect frequency (lower interval) for more frequent damage pulses
                            damageInterval: Math.max(60, Math.floor((projectile.tornadoProperties.damageInterval || 180) * 0.5)),
                            lastDamageTime: now,
                            hitEnemies: new Set(),
                            // Store the level of the tornado grenade at spawn for animation speed adjustment
                            level: tornadoLevel,
                            // Visual swirl speed multiplier for this tornado (higher values = faster spin)
                            swirlSpeed: 0.26 + 0.04 * tornadoLevel
                        };
                        specialEffects.push(tornadoEffect);

                        // Spawn some initial orbital particles so the vortex appears animated immediately
                        const initialParticleCount = 18 + Math.floor(tornadoLevel * 2);
                        for (let pi = 0; pi < initialParticleCount; pi++) {
                            const particleAngle = Math.random() * Math.PI * 2;
                            const particleDistance = Math.random() * tornadoEffect.radius;
                            const rand = Math.random();
                            let particleColor = rand < 0.33 ? `rgba(0,0,0,${Math.random() * 0.5 + 0.5})` : (rand < 0.66 ? `rgba(150,150,150,${Math.random() * 0.5 + 0.5})` : `rgba(255,255,255,${Math.random() * 0.5 + 0.5})`);
                            if (shouldSpawnVisualParticle()) particles.push({
                                orbitCenterX: tornadoEffect.x,
                                orbitCenterY: tornadoEffect.y,
                                orbitAngle: particleAngle,
                                orbitRadius: particleDistance,
                                orbitSpeed: 0.25 + 0.05 * tornadoLevel + (Math.random() - 0.5) * 0.03,
                                x: tornadoEffect.x + Math.cos(particleAngle) * particleDistance,
                                y: tornadoEffect.y + Math.sin(particleAngle) * particleDistance,
                                radius: Math.random() * 1.6 + 0.6,
                                color: particleColor,
                                alpha: 1,
                                decay: 0.02 + Math.random() * 0.02,
                                speedX: 0,
                                speedY: 0,
                                isTrailDamage: false,
                                tornadoId: tornadoEffect.id
                            });
                        }
                        removedThisFrame = true; // Remove the launcher projectile
                    } else {
                        // Move towards the target
                        const angleToTarget = Math.atan2(dy, dx);
                        projectile.x += Math.cos(angleToTarget) * moveStep;
                        projectile.y += Math.sin(angleToTarget) * moveStep;
                    }
                }
                else if (projectile.type === 'laser_slash_projectile') {
                    const moveStep = projectile.speed * (deltaTime / 16.6667);

                    if (projectile.homingRange) {
                        let targetEnemy = null;
                        let closestDist = projectile.homingRange;
                        for (const enemy of enemies) {
                            if (enemy.isDead || enemy.isOrbCaptured || projectile.enemiesHit.has(enemy.id)) continue;
                            const dx = projectile.x - enemy.x;
                            const dy = projectile.y - enemy.y;
                            const dist = Math.sqrt(dx * dx + dy * dy);
                            if (dist < closestDist) {
                                closestDist = dist;
                                targetEnemy = enemy;
                            }
                        }
                        if (targetEnemy) {
                            const targetAngle = Math.atan2(targetEnemy.y - projectile.y, targetEnemy.x - projectile.x);
                            const angleDelta = normalizeAngle(targetAngle - projectile.angle);
                            projectile.angle += angleDelta * (projectile.homingStrength || 0.12);
                        }
                    }

                    projectile.x += Math.cos(projectile.angle) * moveStep;
                    projectile.y += Math.sin(projectile.angle) * moveStep;
                    projectile.traveled += moveStep;

                    for (const enemy of enemies) {
                        if (enemy.isDead || enemy.isOrbCaptured) continue;
                        if (projectile.enemiesHit.has(enemy.id)) continue;
                        const dx = projectile.x - enemy.x;
                        const dy = projectile.y - enemy.y;
                        const dist = Math.sqrt(dx * dx + dy * dy);
                        if (dist < projectile.radius + enemy.radius) {
                            enemy.hitAngle = projectile.angle;
                            const enemyDied = enemy.takeDamage(projectile.damage);
                            projectile.enemiesHit.add(enemy.id);
                            if (enemyDied) {
                                enemy.isDead = true;
                                handleEnemyDefeat(enemy, projectile.player);
                            }
                            if (projectile.enemiesHit.size >= (projectile.maxHits || 1)) {
                                removedThisFrame = true;
                                break;
                            }
                        }
                    }

                    if (projectile.traveled >= projectile.maxDistance) {
                        removedThisFrame = true;
                    }
                }
                else if (projectile.type === 'zap') {
                    // Update Zap animation
                    projectile.zapRotation = (projectile.zapRotation + 0.1) % (Math.PI * 2); // Continuous rotation

                    const scaleFactor = 0.005; // Adjust this for animation speed
                    if (projectile.zapAnimationDirection === 1) { // Scale down to 80%
                        projectile.zapCurrentScale -= scaleFactor;
                        if (projectile.zapCurrentScale <= 0.8) {
                            projectile.zapCurrentScale = 0.8;
                            projectile.zapAnimationDirection = 2;
                        }
                    } else if (projectile.zapAnimationDirection === 2) { // Scale back to normal 100%
                        projectile.zapCurrentScale += scaleFactor;
                        if (projectile.zapCurrentScale >= 1.0) {
                            projectile.zapCurrentScale = 1.0;
                            projectile.zapAnimationDirection = 3;
                        }
                    } else if (projectile.zapAnimationDirection === 3) { // Scale up to 120%
                        projectile.zapCurrentScale += scaleFactor;
                        if (projectile.zapCurrentScale >= 1.2) {
                            projectile.zapCurrentScale = 1.2;
                            projectile.zapAnimationDirection = 4;
                        }
                    } else if (projectile.zapAnimationDirection === 4) { // Scale back to normal 100%
                        projectile.zapCurrentScale -= scaleFactor;
                        if (projectile.zapCurrentScale <= 1.0) {
                            projectile.zapCurrentScale = 1.0;
                            projectile.zapAnimationDirection = 1; // Loop back
                        }
                    }

                    // Teleguided behavior. First shot tracks the closest enemy, then gains infinite reach after the first hit.
                    let homingTarget = null;
                    let effectiveHomingRange = projectile.targetsHitCount === 0 ? (projectile.homingRange || 140) : Infinity;
                    let closestHomingDist = effectiveHomingRange;

                    if (projectile.targetsHitCount === 0 && projectile.primaryTargetId) {
                        const primaryTarget = enemies.find(enemy => !enemy.isDead && enemy.id === projectile.primaryTargetId);
                        if (primaryTarget) {
                            homingTarget = primaryTarget;
                        }
                    }

                    if (!homingTarget) {
                        for (const enemy of enemies) {
                            if (enemy.isDead || projectile.enemiesHit.has(enemy.id)) continue;
                            const dx = enemy.x - projectile.x;
                            const dy = enemy.y - projectile.y;
                            const dist = Math.sqrt(dx * dx + dy * dy);
                            if (dist < closestHomingDist) {
                                closestHomingDist = dist;
                                homingTarget = enemy;
                            }
                        }
                    }

                    if (homingTarget) {
                        const targetAngle = Math.atan2(homingTarget.y - projectile.y, homingTarget.x - projectile.x);
                        const angleDelta = normalizeAngle(targetAngle - projectile.angle);
                        projectile.angle += angleDelta * (projectile.homingStrength || 0.18);
                    }

                    const laserAdjustedSpeed = projectile.speed * projectileTemporalMultiplier;
                    projectile.x += Math.cos(projectile.angle) * laserAdjustedSpeed;
                    projectile.y += Math.sin(projectile.angle) * laserAdjustedSpeed;

                } else if (projectile.type === 'meteor') {
                    let targetEnemy = null;
                    let closestDist = projectile.homingRange || 140;
                    for (const enemy of enemies) {
                        if (enemy.isDead) continue;
                        const enemyDist = distance(projectile.x, projectile.y, enemy.x, enemy.y);
                        if (enemyDist < closestDist) {
                            closestDist = enemyDist;
                            targetEnemy = enemy;
                        }
                    }
                    if (targetEnemy) {
                        const targetAngle = Math.atan2(targetEnemy.y - projectile.y, targetEnemy.x - projectile.x);
                        const angleDelta = normalizeAngle(targetAngle - projectile.angle);
                        projectile.angle += angleDelta * (projectile.homingStrength || 0.12);
                        const meteorAdjustedSpeed = projectile.speed * projectileTemporalMultiplier;
                        projectile.x += Math.cos(projectile.angle) * meteorAdjustedSpeed;
                        projectile.y += Math.sin(projectile.angle) * meteorAdjustedSpeed;
                    } else {
                        removedThisFrame = true;
                    }
                } else {
                    if (projectile.accel) projectile.speed = Math.min(projectile.maxSpeed, projectile.speed + (projectile.accel * deltaTime * projectileTemporalMultiplier) / 16.67);
                    const defaultAdjustedSpeed = projectile.speed * projectileTemporalMultiplier;
                    projectile.x += Math.cos(projectile.angle) * defaultAdjustedSpeed;
                    projectile.y += Math.sin(projectile.angle) * defaultAdjustedSpeed;
                }


                if (projectile.type === 'enemy_projectile') {
                    let destroyedByAbility = false;
                    let laserSlashSource = null;
                    for (const effect of specialEffects) {
                        if (!effect || effect.timer >= effect.duration) continue;
                        if (effect.type === 'tornado_grenade' || effect.type === 'gravitational_orb') {
                            if (distance(projectile.x, projectile.y, effect.x, effect.y) < projectile.radius + (effect.radius || 0)) {
                                destroyedByAbility = true;
                                break;
                            }
                        } else if (effect.type === 'push') {
                            const dx = projectile.x - effect.x;
                            const dy = projectile.y - effect.y;
                            const cosA = Math.cos(effect.direction);
                            const sinA = Math.sin(effect.direction);
                            const localX = dx * cosA + dy * sinA;
                            const localY = -dx * sinA + dy * cosA;
                            const halfLength = (effect.barrierLength || 120) / 2;
                            const halfThickness = (effect.barrierHalfThickness || 24);
                            if (Math.abs(localY) <= halfThickness + projectile.radius && Math.abs(localX) <= halfLength + projectile.radius) {
                                destroyedByAbility = true;
                                break;
                            }
                        } else if (effect.type === 'laser_slash' && effect.level === effect.maxLevel && effect.player) {
                            const dx = projectile.x - effect.player.x;
                            const dy = projectile.y - effect.player.y;
                            const dist = Math.sqrt(dx * dx + dy * dy);
                            const angleToProjectile = Math.atan2(dy, dx);
                            const halfArc = (effect.arcWidth || (Math.PI * 1.2)) / 2;
                            const angleDelta = normalizeAngle(angleToProjectile - effect.angle);
                            if (dist <= (effect.range || 200) + projectile.radius && Math.abs(angleDelta) <= halfArc) {
                                destroyedByAbility = true;
                                laserSlashSource = effect;
                                break;
                            }
                        }
                    }

                    if (destroyedByAbility) {
                        removedThisFrame = true;
                        Sfx.playAt(laserSlashSource ? 'ab_slash_deflect' : 'proj_block', projectile.x, projectile.y);
                        if (laserSlashSource) {
                            projectiles.push({
                                type: 'laser_slash_projectile',
                                x: projectile.x,
                                y: projectile.y,
                                angle: projectile.angle + Math.PI,
                                speed: 10.5,
                                damage: calculateSpecialAbilityDamage(laserSlashSource.player, 'laser_slash'),
                                color: '#00ff66',
                                radius: 8,
                                maxDistance: 99999,
                                traveled: 0,
                                enemiesHit: new Set(),
                                maxHits: 3,
                                homingRange: 320,
                                homingStrength: 0.18,
                                player: laserSlashSource.player
                            });
                        }
                        if (shouldSpawnVisualParticle()) particles.push({
                            x: projectile.x,
                            y: projectile.y,
                            radius: 2 + Math.random() * 2,
                            color: 'rgba(255, 255, 255, 0.85)',
                            alpha: 1,
                            decay: 0.04 + Math.random() * 0.03,
                            speedX: (Math.random() - 0.5) * 1.4,
                            speedY: (Math.random() - 0.5) * 1.4,
                            isTrailDamage: false,
                            hitEnemies: new Set()
                        });
                    } else {
                        for (const effect of specialEffects) {
                            if (effect.type === 'asteroid_belt' && !effect.fading) {
                                const dxEffect = projectile.x - effect.x;
                                const dyEffect = projectile.y - effect.y;
                                const distEffect = Math.sqrt(dxEffect * dxEffect + dyEffect * dyEffect);
                                if (distEffect < projectile.radius + effect.radius) {
                                    destroyedByAbility = true;
                                    removedThisFrame = true;
                                    Sfx.playAt('gd_asteroid_block', projectile.x, projectile.y);
                                    break;
                                }
                            }
                        }
                        if (!destroyedByAbility) {
                            for (const player of players) {
                                if (player.health <= 0) continue;

                                const dx = projectile.x - player.x;
                                const dy = projectile.y - player.y;
                                const distanceToPlayer = Math.sqrt(dx * dx + dy * dy);

                                if (distanceToPlayer < projectile.radius + player.radius) {
                                    player.takeDamage(projectile.damage);
                                    if (projectile.onHitPlayer) BossAbilities.onProjectileHitPlayer(projectile, player);
                                    updateUI();
                                    removedThisFrame = true;
                                    break;
                                }
                            }
                        }
                    }
                } else {
                    for (let j = enemies.length - 1; j >= 0; j--) {
                        const enemy = enemies[j];
                        if (enemy.isDead || enemy.isOrbCaptured) continue;

                        const dx = projectile.x - enemy.x;
                        const dy = projectile.y - enemy.y;
                        const distanceToEnemy = Math.sqrt(dx * dx + dy * dy);

                        if (distanceToEnemy < projectile.radius + enemy.radius) {
                        // Defensive check: ensure enemiesHit is an array before using includes
                        // For boomerang, use Set.has
                        // Now, we've ensured enemiesHit is always a Set.
                        const alreadyHit = projectile.enemiesHit.has(enemy.id);

                        if (!alreadyHit) {
                             // Apply damage and mark enemy as hit by this projectile
                            enemy.hitAngle = projectile.angle;
                            const enemyDied = enemy.takeDamage(projectile.damage); // Use projectile.damage here
                            projectile.enemiesHit.add(enemy.id); // Add enemy to the hit list
                            enemy.lastHitProjectileColor = projectile.color; // Store color for death effect

                            // VENOM / DISPAROS ENVENENADOS: Legendary ability changed behavior.
                            // Only create one poison pool per venomous shot volley, on the first projectile that actually hits an enemy.
                            if (projectile.isBasicProjectile && projectile.player.legendaryAbilitiesLevels.venom > 0 && projectile.isVenomousShot && projectile.venomVolleyToken !== null) {
                                const owner = projectile.player;
                                if (owner.lastVenomPoolAppliedVolleyToken !== projectile.venomVolleyToken) {
                                    owner.lastVenomPoolAppliedVolleyToken = projectile.venomVolleyToken;
                                    Sfx.playAt('lg_venom_pool', enemy.x, enemy.y);
                                    specialEffects.push({
                                        type: 'venom_trail',
                                        x: enemy.x, // start attached to the hit enemy
                                        y: enemy.y,
                                        attachedToEnemy: true,
                                        attachedEnemyId: enemy.id,
                                        lastKnownX: enemy.x,
                                        lastKnownY: enemy.y,
                                        radius: 132, // Poison pool radius increased by 100%
                                        damage: 17, // Damage per tick
                                        timer: 0,
                                        duration: 4000, // 4 seconds
                                        player: owner,
                                        damageInterval: 500, // 0.5s per tick
                                        lastDamageTime: now,
                                        hitEnemies: new Set(), // reset each tick
                                        slowFactor: 0.5
                                    });
                                }
                            }

                            // If owner has speedy_trigger legendary, increase firing speed by +0.1 per hit and decay after 5s without hits
                            if (projectile.isBasicProjectile && projectile.player && projectile.player.legendaryAbilitiesLevels && projectile.player.legendaryAbilitiesLevels.speedy_trigger > 0) {
                                const owner = projectile.player;
                                const now = Date.now();
                                owner.speedyTriggerLastHitTime = now;
                                const previousBonus = owner.speedyTriggerBonusShotsPerSec || 0;
                                owner.speedyTriggerBonusShotsPerSec = Math.min(3.5, previousBonus + 0.1);
                                const newBonus = owner.speedyTriggerBonusShotsPerSec;
                                if (newBonus >= 3.5 && previousBonus < 3.5) Sfx.play('lg_speedy_max');
                                else if (Math.floor(newBonus + 1e-6) > Math.floor(previousBonus + 1e-6)) Sfx.play('lg_speedy_up', { pitch: Math.floor(newBonus + 1e-6) * 2 });
                            }

                            // --- Projectile specific hit behavior (removal or continued action) ---
                            if (projectile.type === 'explosive') {
                                Sfx.playAt('ab_plasma_boom', projectile.x, projectile.y);
                                specialEffects.push({ type: 'plasma_explosion', x: projectile.x, y: projectile.y, radius: (projectile.player.specialAbilities.plasma_explosion.baseRadius * 0.35 * (1 + 0.15 * projectile.player.specialAbilities.plasma_explosion.level)), damage: projectile.damage, timer: 0, duration: 300, player: projectile.player });
                                specialEffects.push({ type: 'plasma', x: projectile.x, y: projectile.y, radius: (projectile.player.specialAbilities.plasma_explosion.baseRadius * 0.35 * (1 + 0.15 * projectile.player.specialAbilities.plasma_explosion.level)), damage: calculateSpecialAbilityDamage(projectile.player, 'plasma_area'), timer: 0, duration: projectile.player.specialAbilities.plasma_explosion.baseDuration + (projectile.player.specialAbilities.plasma_explosion.level - 1) * 1000, player: projectile.player, damageInterval: 500, lastDamageTime: now, hitEnemies: new Set() });
                                removedThisFrame = true; // Explosive projectiles always disappear on hit
                            } else if (projectile.type === 'meteor') {
                                Sfx.playAt('meteor_hit', enemy.x, enemy.y);
                                removedThisFrame = true;
                            } else if (projectile.type === 'zap') {
                                // ZAP ricochet logic
                                projectile.targetsHitCount++;
                                Sfx.playAt('ab_zap_chain', enemy.x, enemy.y, { pitch: Math.min(12, projectile.targetsHitCount) });
                                projectile.lastHitEnemyId = enemy.id; // Update last hit enemy for ricochet
                                
                                if (projectile.paralyzeOnHit && !enemyDied && !enemy.isBoss) {
                                    enemy.paralyzed = true;
                                    enemy.paralyzeTimer = 0; // Reset timer for fresh paralysis
                                }

                                if (enemyDied) {
                                    removedThisFrame = true; // Stop if this hit finishes the enemy.
                                } else {
                                    let foundNextTarget = false;
                                    // If current hits are less than max allowed hits, continue ricochet.
                                    if (projectile.targetsHitCount < projectile.maxTargets) {
                                        let nextTarget = null;
                                        let minNextDist = Infinity;
                                        for (const nextEnemy of enemies) {
                                            // Find a new, unhit, alive target that is NOT the current enemy
                                            if (!nextEnemy.isDead && !projectile.enemiesHit.has(nextEnemy.id) && nextEnemy.id !== enemy.id) {
                                                const nextDist = distance(projectile.x, projectile.y, nextEnemy.x, nextEnemy.y);
                                                if (nextDist < minNextDist) {
                                                    minNextDist = nextDist;
                                                    nextTarget = nextEnemy;
                                                }
                                            }
                                        }
                                        if (nextTarget) {
                                            projectile.angle = Math.atan2(nextTarget.y - projectile.y, nextTarget.x - projectile.x);
                                            projectile.homingRange = Infinity; // After first hit, Zap can reach next targets at any distance.
                                            foundNextTarget = true;
                                        }
                                    }
                                    if (!foundNextTarget) {
                                        removedThisFrame = true; // No more targets for ricochet, or max ricochetes reached
                                    }
                                }
                            } else if (projectile.type === 'lethal_shot') {
                                Sfx.playAt('ab_lethal_pierce', enemy.x, enemy.y);
                                if (projectile.player && projectile.player.health > 0) {
                                    const lethalHealAmount = 1 + Math.max(0, (projectile.player.specialAbilities?.lethal_shot?.level || 1) - 1);
                                    projectile.player.health = Math.min(projectile.player.maxHealth, projectile.player.health + lethalHealAmount);
                                }
                                // These types are NOT removed on hit; they continue to pierce/return.
                                // If the enemy died, the lethal_shot projectile still continues
                                if (enemyDied) {
                                    // No additional 'removedThisFrame = true' here for these types
                                    // if an enemy dies, they just keep going.
                                } else {
                                    // If not dead and still lethal_shot, do nothing to removedThisFrame
                                }
                            } else if (projectile.type === 'tactical_boomerang') {
                                // TACTICAL BOOMERANG - Level 10: Pushes hit Enemies
                                if (projectile.pushOnHit) {
                                    // Do not push bosses
                                    if (!enemy.isBoss) {
                                        const pushMagnitude = 15; // Increased push for boomerang
                                        const pushAngle = Math.atan2(enemy.y - projectile.y, enemy.x - projectile.x);
                                        enemy.x += Math.cos(pushAngle) * pushMagnitude;
                                        enemy.y += Math.sin(pushAngle) * pushMagnitude;
                                    }
                                }

                                // TACTICAL BOOMERANG (Max.Lvl): Each hit enemy generates an explosion (does not ignite the ground, only causes damage in a medium area).
                                if (projectile.explodeOnHit) {
                                    const explosionRadius = 40; // Medium area damage
                                    Sfx.playAt('ab_boomerang_blast', enemy.x, enemy.y);
                                    const explosionDamage = calculateSpecialAbilityDamage(projectile.player, 'tactical_boomerang') * 0.5; // Half of boomerang's damage for explosion

                                    // Add immediate explosion visual effect
                                    specialEffects.push({
                                        type: 'plasma_explosion', // Reusing plasma_explosion visual effect
                                        x: enemy.x, // Explosion center at enemy hit
                                        y: enemy.y,
                                        radius: explosionRadius, // Use the new medium radius
                                        damage: explosionDamage, // Immediate explosion damage
                                        timer: 0,
                                        duration: 300, // Short duration for immediate visual
                                        player: projectile.player
                                    });

                                    // Apply area damage
                                    for (const nearbyEnemy of enemies) {
                                        if (!nearbyEnemy.isDead && nearbyEnemy.id !== enemy.id && distance(enemy.x, enemy.y, nearbyEnemy.x, nearbyEnemy.y) < explosionRadius + nearbyEnemy.radius) {
                                            const nearbyEnemyDied = nearbyEnemy.takeDamage(Math.floor(explosionDamage));
                                            if (nearbyEnemyDied) {
                                                nearbyEnemy.isDead = true;
                                                handleEnemyDefeat(nearbyEnemy, projectile.player);
                                            }
                                        }
                                    }
                                }

                                // Tactical Boomerang: No longer returns on hit. It will continue its path
                                // until maxDistance, then return. Damage still applies on hit.
                                // No 'removedThisFrame = true;' here for this type on enemy hit.
                            } else if (projectile.type === 'tornado_grenade_launcher') {
                                // Tornado Grenade launcher projectile does NOT disappear on hitting enemies.
                                // It continues until it reaches its target location, then spawns the tornado.
                                // No 'removedThisFrame = true;' here for this type on enemy hit.
                            } else if (projectile.isBasicProjectile && projectile.ricochetBulletsEnabled) {
                                // Ricochet Bullets Logic
                                projectile.targetsHitCount++;
                                projectile.lastHitEnemyId = enemy.id;

                                let nextTarget = null;
                                let minNextDist = Infinity;
                                // Find the next closest enemy that has not been hit by this projectile and is not the current enemy
                                for (const nextEnemy of enemies) {
                                    if (!nextEnemy.isDead && !projectile.enemiesHit.has(nextEnemy.id) && nextEnemy.id !== enemy.id) {
                                        const nextDist = distance(projectile.x, projectile.y, nextEnemy.x, nextEnemy.y);
                                        if (nextDist < minNextDist) {
                                            minNextDist = nextDist;
                                            nextTarget = nextEnemy;
                                        }
                                    }
                                }

                                if (projectile.targetsHitCount < projectile.maxRicochetTargets && nextTarget) {
                                    // Ricochet to the next target
                                    Sfx.playAt('lg_ricochet', enemy.x, enemy.y);
                                    projectile.angle = Math.atan2(nextTarget.y - projectile.y, nextTarget.x - projectile.x);
                                    // The projectile is NOT removed this frame, it continues to the next target
                                } else {
                                    // Max ricochets reached or no more targets, remove projectile
                                    removedThisFrame = true;
                                }
                            } else {
                                // For all other types that don't pierce, ricochet, or explode (e.g., basic without ricochet)
                                removedThisFrame = true; // Remove after a single hit
                            }
                            // End Projectile specific hit behavior
                            // If the enemy died, handle its defeat
                            if (enemyDied) {
                                enemy.isDead = true; // Mark as dead
                                handleEnemyDefeat(enemy, projectile.player);
                            }

                            // Powerful Shots - Push Enemies and cause small Area Damage (applies to first hit of projectile)
                            // BOMB SHOTS: This LEGENDARY ABILITY should ONLY affect BASIC PROJECTILES, it cannot affect SPECIAL ABILITIES.
                            if (projectile.isBasicProjectile && projectile.player && projectile.player.bombShotsEnabled) {
                                // Original push logic
                                // Do not push bosses with bomb/powerful shots
                                if (!enemy.isBoss) {
                                    const pushMagnitude = 5; // Fixed push for Bomb Shots
                                    const pushAngle = Math.atan2(enemy.y - projectile.y, enemy.x - projectile.x);
                                    enemy.x += Math.cos(pushAngle) * pushMagnitude;
                                    enemy.y += Math.sin(pushAngle) * pushMagnitude;
                                }

                                // Bomb Shots Explosion Logic
                                const bombShotExplosionRadius = 30; // Reduced to be VERY small
                                Sfx.playAt('lg_bomb_pop', enemy.x, enemy.y);

                                // Add immediate explosion visual effect
                                specialEffects.push({
                                    type: 'plasma_explosion', // Reusing plasma_explosion visual effect
                                    x: enemy.x, // Explosion center at enemy hit
                                    y: enemy.y,
                                    radius: bombShotExplosionRadius, // Use the new small radius
                                    damage: projectile.damage * 0.3, // Immediate explosion damage, can be adjusted
                                    timer: 0,
                                    duration: 300, // Short duration for immediate visual
                                    player: projectile.player
                                });

                                // Existing area damage (this might be redundant if the plasma effect handles all damage)
                                // The prompt states "besides pushing Enemies, COMMON PROJECTILES should also explode",
                                // so the immediate area damage should still happen.
                                const areaDamageRadius = bombShotExplosionRadius; // Use the same radius for consistency
                                const areaDamage = projectile.damage * 0.3; // Base on projectile's damage

                                for (const nearbyEnemy of enemies) {
                                    if (!nearbyEnemy.isDead && nearbyEnemy.id !== enemy.id && distance(enemy.x, enemy.y, nearbyEnemy.x, nearbyEnemy.y) < areaDamageRadius + nearbyEnemy.radius) {
                                        const nearbyEnemyDied = nearbyEnemy.takeDamage(Math.floor(areaDamage));
                                        if (nearbyEnemyDied) {
                                            nearbyEnemy.isDead = true;
                                            handleEnemyDefeat(nearbyEnemy, projectile.player);
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
                }
                if (!removedThisFrame) {
                    nextProjectiles.push(projectile);
                }
            }
            projectiles = nextProjectiles;

            // Filter out dead enemies
            enemies = enemies.filter(enemy => !enemy.isDead);

            // Safety caps to avoid runaway arrays and freezes
            const MAX_PROJECTILES = 600;
            const MAX_PARTICLES = 800;
            // Enemy limit removed to allow unlimited enemy spawning
            const MAX_SPECIAL_EFFECTS = 120;

            if (projectiles.length > MAX_PROJECTILES) projectiles.length = MAX_PROJECTILES;
            if (particles.length > MAX_PARTICLES) particles.length = MAX_PARTICLES;
            if (specialEffects.length > MAX_SPECIAL_EFFECTS) specialEffects.length = MAX_SPECIAL_EFFECTS;
            for (let i = enemies.length - 1; i >= 0; i--) {
                const enemy = enemies[i];
                // Store original positions for collision detection after push
                enemy.originalX = enemy.x;
                enemy.originalY = enemy.y;
                enemy.update(players, deltaTime); // Pass delta time to enemy update for animation

                if (enemy.damagePopup && enemy.damagePopup.timer < enemy.damagePopup.duration) {
                    enemy.damagePopup.timer += deltaTime;
                    if (enemy.damagePopup.timer >= enemy.damagePopup.duration) {
                        enemy.damagePopup = null;
                    }
                }

                for (const player of players) {
                    // Only apply damage if enemy is not dead and player is alive
                    if (enemy.health > 0 && player.health > 0) {
                        const dx = player.x - enemy.x;
                        const dy = player.y - enemy.y;
                        const distance = Math.sqrt(dx * dx + dy * dy);

                        const harmless = enemy.damage <= 0 || enemy.isStatic || (enemy.bossAI && enemy.bossAI.noContact);
                        if (!harmless && distance < player.radius + enemy.radius) {
                            enemy.triggerContactAnim(player);
                            player.takeDamage(Math.floor(enemy.damage)); // Ensure damage applied to player is integer
                            updateUI();
                        }
                    }
                }
            }

            // Boss special abilities, summons and ground hazards
            BossAbilities.update(deltaTime);
            BossDefeatFx.update(deltaTime);

            // Update tactical_boomerang animation state outside of individual projectile update loop
            tacticalBoomerangAnimationState = (tacticalBoomerangAnimationState + TACTICAL_BOOMERANG_ROTATION_SPEED) % (Math.PI * 2);

            for (let i = specialEffects.length - 1; i >= 0; i--) {
                const effect = specialEffects[i];
                effect.timer += deltaTime;
                const now = Date.now(); // Get current time for damage interval checks

                if (effect.timer >= effect.duration) {
                    if (effect.type === 'gadget_impulse') {
                        specialEffects.splice(i, 1);
                        continue;
                    }
                    // Start fade-out phase instead of instantly removing, if not already fading
                    if (!effect.fading) {
                        effect.fading = true;
                        effect.fadeTimer = 0;
                        effect.fadeDuration = 800; // ms fade out
                    }
                    // Handle gravitational_orb release immediately (but keep visual until fade completes)
                    if (effect.type === 'gravitational_orb' && effect.attachedEnemies) {
                        if (effect.attachedEnemies.length > 0) Sfx.playAt('ab_orb_release', effect.x, effect.y);
                        for (let a = effect.attachedEnemies.length - 1; a >= 0; a--) {
                            const attach = effect.attachedEnemies[a];
                            const enemy = attach.enemy;
                            if (enemy) {
                                enemy.isOrbCaptured = false;
                                enemy.orbCapturingEffect = null;
                                if (!enemy.isDead) {
                                    const releaseDamage = effect.damage;
                                    const enemyDied = enemy.takeDamage(releaseDamage, 'gravitational_orb');
                                    if (enemyDied) {
                                        enemy.isDead = true;
                                        handleEnemyDefeat(enemy, effect.player);
                                    }
                                }
                            }
                        }
                        effect.attachedEnemies.length = 0;
                    }
                    // If already in fading phase, advance fade and remove when done
                    if (effect.fading) {
                        effect.fadeTimer += deltaTime;
                        if (effect.fadeTimer >= (effect.fadeDuration || 800)) {
                            specialEffects.splice(i, 1);
                            continue;
                        }
                    }
                }

                // Apply damage based on interval for continuous effects (plasma, venom_trail)
                if ((effect.type === 'plasma' || effect.type === 'venom_trail') && now - effect.lastDamageTime >= effect.damageInterval) {
                    // If venom_trail is attached to an enemy, update its position to follow the enemy
                    if (effect.type === 'venom_trail' && effect.attachedToEnemy) {
                        const attached = enemies.find(e => e.id === effect.attachedEnemyId);
                        if (attached && !attached.isDead) {
                            effect.x = attached.x;
                            effect.y = attached.y;
                            effect.lastKnownX = attached.x;
                            effect.lastKnownY = attached.y;
                        } else {
                            // Enemy died or not found: detach and keep last known position
                            effect.attachedToEnemy = false;
                            effect.x = effect.lastKnownX || effect.x;
                            effect.y = effect.lastKnownY || effect.y;
                        }
                    }
                    for (let j = enemies.length - 1; j >= 0; j--) {
                        const enemy = enemies[j];
                        if (enemy.isDead) continue;

                        const dx = effect.x - enemy.x;
                        const dy = effect.y - enemy.y;
                        const distance = Math.sqrt(dx * dx + dy * dy);

                            if (distance < effect.radius + enemy.radius) {
                            // Bosses are immune to gravitational orb capture
                            if (enemy.isBoss) continue;
                             if ((effect.type === 'plasma' || effect.type === 'venom_trail') && effect.hitEnemies.has(enemy.id)) {
                                continue;
                            }
                            // Apply poison slow for venom_trail
                            if (effect.type === 'venom_trail') {
                                enemy.slowed = true;
                                enemy.slowTimer = 0;
                                enemy.slowDuration = Math.max(enemy.slowDuration || 0, effect.damageInterval * 1.2);
                                enemy.slowFactor = effect.slowFactor || 0.5;
                            }
                            const enemyDied = enemy.takeDamage(effect.damage);
                            if (enemyDied) {
                                enemy.isDead = true;
                                handleEnemyDefeat(enemy, effect.player);
                            }
                            if (effect.type === 'plasma' || effect.type === 'venom_trail') {
                                effect.hitEnemies.add(enemy.id);
                            }
                        }
                    }
                    effect.lastDamageTime = now;
                    if (effect.type === 'plasma' || effect.type === 'venom_trail') {
                        const burnPitch = effect.type === 'venom_trail' ? -5 : 0;
                        if (effect.hitEnemies.size > 0) Sfx.playAt('ab_burn_tick', effect.x, effect.y, { pitch: burnPitch });
                        effect.hitEnemies.clear(); 
                    }
                } else if (effect.type === 'tornado_grenade') {
                    if (now - effect.lastDamageTime >= 500) {
                        effect.lastDamageTime = now;
                        effect.hitEnemies.clear();
                        Sfx.playAt('ab_vortex_pulse', effect.x, effect.y);
                        for (let j = enemies.length - 1; j >= 0; j--) {
                            const enemy = enemies[j];
                            if (enemy.isDead) continue;

                            const dx = effect.x - enemy.x;
                            const dy = effect.y - enemy.y;
                            const distance = Math.sqrt(dx * dx + dy * dy);

                            if (distance < effect.radius + enemy.radius) {
                                const enemyDied = enemy.takeDamage(effect.damage);
                                if (enemyDied) {
                                    enemy.isDead = true;
                                    handleEnemyDefeat(enemy, effect.player);
                                }
                            }
                        }
                    }
                }

                if (effect.type === 'gadget_impulse') {
                    if (effect.player) {
                        effect.x = effect.player.x;
                        effect.y = effect.player.y;
                    }
                    if (!effect.lastTrailSpawn) effect.lastTrailSpawn = 0;
                    effect.lastTrailSpawn += deltaTime;
                    if (effect.lastTrailSpawn >= 60) {
                        effect.lastTrailSpawn -= 60;
                        if (shouldSpawnVisualParticle()) particles.push({
                            x: effect.x - Math.cos(effect.player?.gadgetState?.impulseDashAngle || 0) * 18 + (Math.random() - 0.5) * 10,
                            y: effect.y - Math.sin(effect.player?.gadgetState?.impulseDashAngle || 0) * 18 + (Math.random() - 0.5) * 10,
                            radius: 3 + Math.random() * 3,
                            color: 'rgba(120, 210, 255, 0.8)',
                            alpha: 1,
                            decay: 0.04 + Math.random() * 0.02,
                            speedX: (Math.random() - 0.5) * 0.9,
                            speedY: (Math.random() - 0.5) * 0.9,
                            isTrailDamage: false
                        });
                    }
                } else if (effect.type === 'gadget_repair') {
                    if (effect.player) {
                        effect.x = effect.player.x;
                        effect.y = effect.player.y;
                    }
                    if (!effect.lastPulse) effect.lastPulse = now;
                    if (now - effect.lastPulse >= 260) {
                        effect.lastPulse = now;
                        for (let i = 0; i < 5; i++) {
                            const angle = Math.random() * Math.PI * 2;
                            if (shouldSpawnVisualParticle()) particles.push({
                                x: effect.x + Math.cos(angle) * (effect.radius * 0.8 + Math.random() * 12),
                                y: effect.y + Math.sin(angle) * (effect.radius * 0.8 + Math.random() * 12),
                                radius: 2 + Math.random() * 3,
                                color: 'rgba(125, 255, 140, 0.88)',
                                alpha: 1,
                                decay: 0.05 + Math.random() * 0.03,
                                speedX: (Math.random() - 0.5) * 0.5,
                                speedY: (Math.random() - 0.5) * 0.5,
                                isTrailDamage: false
                            });
                        }
                    }
                } else if (effect.type === 'asteroid_belt') {
                    if (effect.player) {
                        effect.x = effect.player.x;
                        effect.y = effect.player.y;
                    }
                    if (!effect.fading) {
                        effect.spawnTimer = effect.spawnTimer || 0;
                        effect.spawnTimer += deltaTime;
                        while (effect.spawnTimer >= (effect.spawnInterval || 500)) {
                            effect.spawnTimer -= effect.spawnInterval || 500;
                            const meteorsToSpawn = effect.meteorsPerWave || 4;
                            Sfx.playAt('gd_asteroid_wave', effect.x, effect.y);
                            for (let meteorIndex = 0; meteorIndex < meteorsToSpawn; meteorIndex++) {
                                const spawnAngle = Math.random() * Math.PI * 2;
                                const spawnDistance = effect.radius + 18 + Math.random() * 28;
                                projectiles.push({
                                    type: 'meteor',
                                    x: effect.x + Math.cos(spawnAngle) * spawnDistance,
                                    y: effect.y + Math.sin(spawnAngle) * spawnDistance,
                                    radius: 10,
                                    speed: 4.2 + ((effect.meteorHomingBonus || 0) * 0.5),
                                    angle: spawnAngle,
                                    damage: 5 + Math.round((effect.player?.damage || 18) * 0.5) + (effect.meteorDamageBonus || 0),
                                    color: '#FFD780',
                                    homingRange: 9999,
                                    homingStrength: 0.12 + (effect.meteorHomingBonus || 0),
                                    player: effect.player,
                                    spawnTime: now,
                                    enemiesHit: new Set(),
                                    isBasicProjectile: false
                                });
                            }
                        }

                        for (const enemy of enemies) {
                            if (!enemy || enemy.isDead) continue;
                            const dx = enemy.x - effect.x;
                            const dy = enemy.y - effect.y;
                            const dist = Math.sqrt(dx * dx + dy * dy);
                            if (dist < effect.radius + enemy.radius) {
                                const pushPower = 2.2;
                                const angle = Math.atan2(dy, dx);
                                enemy.x += Math.cos(angle) * pushPower;
                                enemy.y += Math.sin(angle) * pushPower;
                            }
                        }
                    }
                }

                // Apply push barrier physics and enemy attachment
                if (effect.type === 'push') {
                    const moveDX = Math.cos(effect.direction) * effect.speed;
                    const moveDY = Math.sin(effect.direction) * effect.speed;
                    effect.x += moveDX;
                    effect.y += moveDY;
                    effect.distanceTraveled += Math.sqrt(moveDX * moveDX + moveDY * moveDY);

                    const cosA = Math.cos(effect.direction);
                    const sinA = Math.sin(effect.direction);
                    const halfLength = effect.barrierLength / 2;

                    for (let j = enemies.length - 1; j >= 0; j--) {
                        const enemy = enemies[j];
                        if (enemy.isDead || enemy.attachedToPush || enemy.isBoss) continue;

                        const dx = enemy.x - effect.x;
                        const dy = enemy.y - effect.y;
                        const localX = dx * cosA + dy * sinA;
                        const localY = -dx * sinA + dy * cosA;

                        if (Math.abs(localY) <= effect.barrierHalfThickness + enemy.radius && Math.abs(localX) <= halfLength + enemy.radius) {
                            enemy.attachedToPush = true;
                            enemy.attachedBarrierEffect = effect;
                            enemy.barrierOffsetY = localY;
                            effect.attachedEnemies.push(enemy);
                        }
                    }

                    // Move attached enemies with the barrier and apply repeated damage while held
                    for (let k = effect.attachedEnemies.length - 1; k >= 0; k--) {
                        const enemy = effect.attachedEnemies[k];
                        if (!enemy || enemy.isDead) {
                            if (enemy) enemy.attachedToPush = false;
                            effect.attachedEnemies.splice(k, 1);
                            continue;
                        }
                        enemy.x += moveDX;
                        enemy.y += moveDY;
                    }

                    if (effect.distanceTraveled >= effect.maxDistance) {
                        if (effect.attachedEnemies.length > 0) Sfx.playAt('ab_push_release', effect.x, effect.y);
                        for (let k = effect.attachedEnemies.length - 1; k >= 0; k--) {
                            const enemy = effect.attachedEnemies[k];
                            if (enemy && !enemy.isDead) {
                                enemy.attachedToPush = false;
                                enemy.attachedBarrierEffect = null;
                                if (effect.paralyzeOnEnd) {
                                    enemy.paralyzed = true;
                                    enemy.paralyzeTimer = 0;
                                    enemy.paralyzeDuration = 1400;
                                }
                                const releaseDamage = effect.damage;
                                const enemyDied = enemy.takeDamage(releaseDamage, 'push');
                                if (enemyDied) {
                                    enemy.isDead = true;
                                    handleEnemyDefeat(enemy, effect.player);
                                }
                            }
                            effect.attachedEnemies.splice(k, 1);
                        }
                        effect.timer = effect.duration;
                    }
                } else if (effect.type === 'gravitational_orb') {
                    if (effect.player && effect.player.health > 0) {
                        // Track previous angle for revolution detection
                        const prevAngle = effect.prevAngle || effect.angle || 0;
                        effect.angle += effect.angularVelocity * deltaTime;
                        effect.prevAngle = effect.angle;
                        effect.x = effect.player.x + Math.cos(effect.angle) * effect.orbitRadius;
                        effect.y = effect.player.y + Math.sin(effect.angle) * effect.orbitRadius;


                            // Handle enemy interactions: attach hit enemies to the orb
                        for (let j = enemies.length - 1; j >= 0 && !effect.fading; j--) {
                            const enemy = enemies[j];
                            if (enemy.isDead) continue;
                            if (enemy.isBoss) continue;

                            const dx = effect.x - enemy.x;
                            const dy = effect.y - enemy.y;
                            const distance = Math.sqrt(dx * dx + dy * dy);

                            if (distance < effect.radius + enemy.radius) {
                                let already = false;
                                for (const a of effect.attachedEnemies) {
                                    if (a.enemy === enemy) { already = true; break; }
                                }
                                if (!already) {
                                    const offsetAngle = Math.atan2(enemy.y - effect.y, enemy.x - effect.x) - effect.angle;
                                    const attach = {
                                        enemy: enemy,
                                        offsetAngle: offsetAngle,
                                        distance: distance
                                    };
                                    enemy.isOrbCaptured = true;
                                    enemy.orbCapturingEffect = effect;
                                    effect.attachedEnemies.push(attach);
                                    Sfx.playAt('ab_orb_grab', enemy.x, enemy.y);
                                }
                            }
                        }

                        // Update positions of attached enemies to orbit the orb; pull them slowly inward
                        if (effect.attachedEnemies && effect.attachedEnemies.length > 0) {
                            for (let a = effect.attachedEnemies.length - 1; a >= 0; a--) {
                                const attach = effect.attachedEnemies[a];
                                const enemy = attach.enemy;
                                if (!enemy || enemy.isDead) {
                                    if (enemy) {
                                        enemy.isOrbCaptured = false;
                                        enemy.orbCapturingEffect = null;
                                    }
                                    effect.attachedEnemies.splice(a, 1);
                                    continue;
                                }
                                // Gradually reduce distance so the enemy is pulled towards the orb center
                                const pullSpeed = 0.02 * (deltaTime / 16.6667) * effect.radius; // scaled by deltaTime and orb size
                                attach.distance = Math.max(8, attach.distance - pullSpeed);
                                const currentAngle = effect.angle + attach.offsetAngle;
                                enemy.x = effect.x + Math.cos(currentAngle) * attach.distance;
                                enemy.y = effect.y + Math.sin(currentAngle) * attach.distance;
                            }

                            if (now - effect.lastDamageTime >= effect.damageInterval) {
                                effect.lastDamageTime = now;
                                for (let a = effect.attachedEnemies.length - 1; a >= 0; a--) {
                                    const attach = effect.attachedEnemies[a];
                                    const enemy = attach.enemy;
                                    if (!enemy || enemy.isDead) {
                                        continue;
                                    }
                                    const enemyDied = enemy.takeDamage(effect.damage, 'gravitational_orb');
                                    if (enemyDied) {
                                        enemy.isDead = true;
                                        handleEnemyDefeat(enemy, effect.player);
                                    }
                                }
                            }
                        }

                        // If power X is active, spawn a sub-orbit once that also pulls enemies and launches meteors
                        if (effect.level === effect.player.specialAbilities.gravitational_orb.maxLevel && !effect.subOrbSpawned) {
                            effect.subOrbSpawned = true;
                            const sub = {
                                angle: effect.angle + Math.PI * 0.25,
                                orbitRadius: Math.max(8, Math.floor(effect.orbitRadius * 0.5)),
                                meteorTimer: 0,
                                // meteor every 2000ms (PODER X)
                                meteorInterval: 2000,
                                radius: Math.max(10, Math.floor(effect.radius * 0.7))
                            };
                            effect.subOrbs.push(sub);
                        }

                        // Update sub-orbs: position them and occasionally spawn meteor projectiles in 4 diagonals
                        if (effect.subOrbs && effect.subOrbs.length > 0) {
                            for (let s = effect.subOrbs.length - 1; s >= 0; s--) {
                                const sub = effect.subOrbs[s];
                                sub.angle += (effect.angularVelocity * 0.7) * (deltaTime / 16.6667);
                                const sx = effect.player.x + Math.cos(sub.angle) * sub.orbitRadius;
                                const sy = effect.player.y + Math.sin(sub.angle) * sub.orbitRadius;

                                // small pull from sub-orb for nearby enemies
                                for (let j = enemies.length - 1; j >= 0; j--) {
                                    const enemy = enemies[j];
                                    if (enemy.isDead) continue;
                                    if (enemy.isBoss) continue;
                                    const dx = sx - enemy.x;
                                    const dy = sy - enemy.y;
                                    const dist = Math.sqrt(dx * dx + dy * dy);
                                    if (dist < sub.radius + enemy.radius) {
                                        const pull = 2.0 * (1 - dist / (sub.radius + enemy.radius));
                                        enemy.x += Math.cos(Math.atan2(sy - enemy.y, sx - enemy.x)) * pull;
                                        enemy.y += Math.sin(Math.atan2(sy - enemy.y, sx - enemy.x)) * pull;
                                    }
                                }

                                sub.meteorTimer += deltaTime;
                                if (sub.meteorTimer >= sub.meteorInterval) {
                                    sub.meteorTimer = 0;
                                    Sfx.playAt('ab_orb_meteor', sx, sy);
                                    const diagAngles = [Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -3 * Math.PI / 4];
                                    for (const a of diagAngles) {
                                        projectiles.push({
                                            x: sx,
                                            y: sy,
                                            radius: 14,
                                            speed: 6 + Math.random() * 1.5,
                                            angle: a,
                                            damage: Math.max(10, Math.floor(10 + effect.damage * 0.5)),
                                            color: '#FF8C00',
                                            type: 'meteor',
                                            player: effect.player,
                                            enemiesHit: new Set(),
                                            spawnTime: now,
                                            maxDistance: 360,
                                            explosionRadius: 44,
                                            homingRange: 140,
                                            homingStrength: 0.12
                                        });
                                    }
                                }
                            }
                        }
                    }
                } else if (effect.type === 'laser_slash') {
                    if (now - effect.lastDamageTime >= effect.damageInterval) {
                        effect.lastDamageTime = now;

                        for (let j = enemies.length - 1; j >= 0; j--) {
                            const enemy = enemies[j];
                            if (enemy.isDead) continue;

                            const dx = enemy.x - effect.player.x;
                            const dy = enemy.y - effect.player.y;
                            const dist = Math.sqrt(dx * dx + dy * dy);
                            if (dist > effect.range + enemy.radius) continue;
                            if (effect.hitEnemies.has(enemy.id)) continue;

                            const enemyDied = enemy.takeDamage(effect.damage, 'laser_slash');
                            effect.hitEnemies.add(enemy.id);
                            if (enemyDied) {
                                enemy.isDead = true;
                                handleEnemyDefeat(enemy, effect.player);
                            }
                        }
                    }
                } else if (effect.type === 'tornado_grenade') {
                    for (let j = enemies.length - 1; j >= 0; j--) {
                        const enemy = enemies[j];
                        if (enemy.isDead) continue;
                        if (enemy.isBoss) continue;

                        const dx = effect.x - enemy.x;
                        const dy = effect.y - enemy.y;
                        const distance = Math.sqrt(dx * dx + dy * dy);
                        if (distance < 1) continue;

                        const angleToTornado_grenade = Math.atan2(dy, dx);
                        const maxLevel = effect.player.specialAbilities.tornado_grenade.maxLevel;
                        const powerXModifier = effect.level === maxLevel ? 0.5 : 1.0;
                        const maxInfluenceDistance = effect.radius * 2.2;
                        if (distance > maxInfluenceDistance) continue;

                        let falloff;
                        if (distance <= effect.radius) {
                            falloff = 1;
                        } else {
                            const beyond = (distance - effect.radius) / (maxInfluenceDistance - effect.radius);
                            falloff = Math.max(0, 1 - Math.pow(beyond, 2.3));
                        }

                        const basePull = (3 + 0.33 * effect.level) * 1.12 * powerXModifier;
                        const pullForce = Math.max(0.12, basePull * falloff);
                        enemy.x += Math.cos(angleToTornado_grenade) * pullForce;
                        enemy.y += Math.sin(angleToTornado_grenade) * pullForce;
                    }
                }

                // Visual particles for GRANADA VORTEX (Black, White, and Gray)
                if (effect.type === 'tornado_grenade' && Math.random() < 0.68) {
                    // Create orbital particles that rotate around the tornado center for a swirl effect
                    const particleAngle = Math.random() * Math.PI * 2;
                    const particleDistance = Math.random() * effect.radius;
                    let particleColor;
                    const rand = Math.random();
                    if (rand < 0.33) {
                        particleColor = `rgba(0, 0, 0, ${Math.random() * 0.5 + 0.5})`; // Black
                    }
                     else if (rand < 0.66) {
                        particleColor = `rgba(150, 150, 150, ${Math.random() * 0.5 + 0.5})`; // Gray
                    } else {
                        particleColor = `rgba(255, 255, 255, ${Math.random() * 0.5 + 0.5})`; // White
                    }
                    if (shouldSpawnVisualParticle()) particles.push({
                        // Use orbit parameters so particles rotate around center
                        orbitCenterX: effect.x,
                        orbitCenterY: effect.y,
                        orbitAngle: particleAngle,
                        orbitRadius: particleDistance,
                        // Faster orbital motion for a more active vortex
                        orbitSpeed: 0.12 + 0.02 * (effect.level || 0) + (Math.random() - 0.5) * 0.02,
                        x: effect.x + Math.cos(particleAngle) * particleDistance,
                        y: effect.y + Math.sin(particleAngle) * particleDistance,
                        radius: Math.random() * 1.5 + 0.5,
                        color: particleColor,
                        alpha: 1,
                        decay: 0.02 + Math.random() * 0.02,
                        speedX: 0,
                        speedY: 0,
                        isTrailDamage: false,
                        hitEnemies: new Set()
                    });
                }
                // Visual particles for push effect
                else if (effect.type === 'push' && Math.random() < 0.24) {
                    const particleX = effect.x + (Math.random() - 0.5) * 10;
                    const particleY = effect.y + (Math.random() - 0.5) * 10;
                    const pushColor = Math.random() < 0.5 ? `rgba(200, 150, 255, ${Math.random() * 0.35 + 0.25})` : `rgba(245, 190, 255, ${Math.random() * 0.25 + 0.18})`;

                    if (shouldSpawnVisualParticle()) particles.push({
                        x: particleX,
                        y: particleY,
                        radius: Math.random() * 2 + 1,
                        color: pushColor,
                        alpha: 1,
                        decay: 0.02 + Math.random() * 0.02,
                        speedX: (Math.random() - 0.5) * 1.2,
                        speedY: (Math.random() - 0.5) * 1.2,
                        isTrailDamage: false,
                        hitEnemies: new Set()
                    });
                }
                 // Visual particles for plasma
                else if (effect.type === 'plasma' && Math.random() < 0.455) { // Reduced by 35% (was 0.7)
                    const particleX = effect.x + (Math.random() - 0.5) * effect.radius * 2;
                    const particleY = effect.y + (Math.random() - 0.5) * effect.radius * 2;
                    let plasmaColor;
                    const rand = Math.random();
                    if (rand < 0.33) {
                        plasmaColor = `rgba(255, 0, 0, ${Math.random() * 0.5 + 0.5})`; // Red
                    } else if (rand < 0.66) {
                        plasmaColor = `rgba(255, 100, 0, ${Math.random() * 0.5 + 0.5})`; // Orange
                    } else {
                        plasmaColor = `rgba(255, 200, 0, ${Math.random() * 0.5 + 0.5})`; // Yellow
                    }

                    if (shouldSpawnVisualParticle()) particles.push({
                        x: particleX,
                        y: particleY,
                        radius: Math.random() * 3 + 1,
                        color: plasmaColor,
                        alpha: 1,
                        decay: 0.02 + Math.random() * 0.02,
                        speedX: (Math.random() - 0.5) * 1,
                        speedY: (Math.random() - 0.5) * 1 - 0.5, // Rise upwards slightly
                        isTrailDamage: false, // Visual only
                        hitEnemies: new Set()
                    });
                }
                // Visual particles for venom_trail
                else if (effect.type === 'venom_trail' && Math.random() < 0.6) { // Adjust particle spawn rate
                    const particleX = effect.x + (Math.random() - 0.5) * effect.radius * 2;
                    const particleY = effect.y + (Math.random() - 0.5) * effect.radius * 2;
                    let venomColor;
                    const rand = Math.random();
                    if (rand < 0.33) {
                        venomColor = `rgba(50, 205, 50, ${Math.random() * 0.5 + 0.5})`; // LimeGreen
                    } else if (rand < 0.66) {
                        venomColor = `rgba(0, 128, 0, ${Math.random() * 0.5 + 0.5})`; // Green
                    } else {
                        venomColor = `rgba(0, 100, 0, ${Math.random() * 0.5 + 0.5})`; // DarkGreen
                    }

                    if (shouldSpawnVisualParticle()) particles.push({
                        x: particleX,
                        y: particleY,
                        radius: Math.random() * 2 + 1,
                        color: venomColor,
                        alpha: 1,
                        decay: 0.03 + Math.random() * 0.02,
                        speedX: (Math.random() - 0.5) * 0.8,
                        speedY: (Math.random() - 0.5) * 0.8,
                        isTrailDamage: false, // Visual only, damage handled by the effect itself
                        hitEnemies: new Set()
                    });
                }
            }

            // Update floating damage popups (remove when expired)
            updateDamagePopups(deltaTime);
            // plasma_Explosion visual effect is handled inside the projectile hit logic.
            // Boss plasma_explosion visual effect is handled in handleEnemyDefeat.

            updateParticles(deltaTime);

        }

        function updateDamagePopups(deltaTime) {
            for (let i = floatingDamagePopups.length - 1; i >= 0; i--) {
                const p = floatingDamagePopups[i];
                p.timer += deltaTime;
                if (p.timer >= (p.duration || 700)) {
                    floatingDamagePopups.splice(i, 1);
                }
            }
        }

        function updateParticles(deltaTime) {
            for (let i = particles.length - 1; i >= 0; i--) {
                const particle = particles[i];
                // If particle has orbital parameters (spawned by tornado), update orbit position
                if (particle.orbitCenterX) {
                    particle.orbitAngle += particle.orbitSpeed * (deltaTime / 16.6667);
                    particle.x = particle.orbitCenterX + Math.cos(particle.orbitAngle) * particle.orbitRadius;
                    particle.y = particle.orbitCenterY + Math.sin(particle.orbitAngle) * particle.orbitRadius;
                    // Slight radial drift inward for swirl
                    particle.orbitRadius = Math.max(4, particle.orbitRadius - 0.02 * (deltaTime / 16.6667));
                } else {
                    particle.x += particle.speedX;
                    particle.y += particle.speedY;
                }
                particle.alpha -= particle.decay;

                // Handle damage for trail particles
                if (particle.isTrailDamage) {
                    for (let j = enemies.length - 1; j >= 0; j--) {
                        const enemy = enemies[j];
                        if (enemy.isDead) continue;

                        const dist = distance(particle.x, particle.y, enemy.x, enemy.y);
                        if (dist < particle.radius + enemy.radius) {
                            // Check if this particle has already hit this specific enemy
                            if (!particle.hitEnemies.has(enemy.id)) {
                                const enemyDied = enemy.takeDamage(Math.floor(particle.damage));
                                particle.hitEnemies.add(enemy.id); // Mark enemy as hit by this particle
                                if (enemyDied) {
                                    enemy.isDead = true;
                                    handleEnemyDefeat(enemy, particle.player);
                                }
                            }
                        }
                    }
                }

                if (particle.alpha <= 0) {
                    particles.splice(i, 1);
                }
            }
        }

        function nextWave() {
            for (const player of players) {
                resetSpeedyTriggerBonuses(player);
            }
            waveLevel++;
            enemySpawnTimer = 0;
            waveClearTimer = 0;
            showWaveClearedText = false;
            enemiesSpawnedThisWave = 0;
            enemiesDefeatedThisWave = 0;
            currentEnemiesPerBatch = 1;

            if (waveLevel === BALANCE.waves.finalWave) {
                debugLog("Onda 50 alcançada! Preparando-se para O SENHOR DO CAOS.");
                currentWaveEnemyCount = 0;
                enemySpawnInterval = Infinity;
                enemies = [];
                projectiles = [];
                specialEffects = [];
                BossAbilities.reset();
                document.getElementById('wave-level').textContent = "CHEFE FINAL";
                spawnEnemy(true);
                updateDifficultyIndicator();
                return;
            }

            currentWaveEnemyCount = getWaveEnemyCount(waveLevel);
            const spawnBand = getSpawnBandForWave(waveLevel);
            enemySpawnInterval = spawnBand.interval;
            currentEnemiesPerBatch = spawnBand.batch;

            if (waveLevel % BALANCE.waves.bossEvery === 0) {
                bossCount++;
                spawnEnemy(true);
            }

            document.getElementById('wave-level').textContent = waveLevel;
            updateDifficultyIndicator();
        }

        function getWaveEnemyCount(level) {
            const isTwoPlayer = !singlePlayer;
            const baseCount = isTwoPlayer ? BALANCE.waves.baseCountCoop : BALANCE.waves.baseCountSolo;
            return Math.ceil(baseCount * Math.pow(BALANCE.waves.countGrowth, level - 1));
        }

        function spawnEnemy(isBoss = false) {
            // Spawn enemies around players (or single player) but NEVER inside the current visible viewport
            let anchorX, anchorY;
            if (players.length === 0) {
                anchorX = cameraX;
                anchorY = cameraY;
            } else if (players.length === 1) {
                anchorX = players[0].x;
                anchorY = players[0].y;
            } else {
                anchorX = (players[0].x + players[1].x) / 2;
                anchorY = (players[0].y + players[1].y) / 2;
            }

            const maxAttempts = 18;
            let x = 0, y = 0;
            // Allow min distance to slightly shrink at higher waves so spawns feel more immediate
            const minDistFactor = Math.max(0.40, 0.58 - Math.min(0.14, waveLevel * 0.0025));
            const minDist = Math.max(canvas.width, canvas.height) * minDistFactor + 80; // ensure offscreen but not far
            const maxDist = minDist + 320; // don't spawn too far
            const minSpawnSeparation = 120 + Math.min(35, waveLevel * 1.2);

            for (let attempt = 0; attempt < maxAttempts; attempt++) {
                const angle = Math.random() * Math.PI * 2;
                const radius = minDist + Math.random() * (maxDist - minDist);
                x = anchorX + Math.cos(angle) * radius;
                y = anchorY + Math.sin(angle) * radius;

                // Ensure spawn is inside world bounds
                x = Math.max(10, Math.min(worldWidth - 10, x));
                y = Math.max(10, Math.min(worldHeight - 10, y));

                // Reject if the spawn sits inside the current view
                if (x >= window.viewLeft && x <= window.viewRight && y >= window.viewTop && y <= window.viewBottom) {
                    continue;
                }

                // Reject if too close to existing enemies to avoid visual clutter
                let tooClose = false;
                for (const existingEnemy of enemies) {
                    if (distance(x, y, existingEnemy.x, existingEnemy.y) < minSpawnSeparation) {
                        tooClose = true;
                        break;
                    }
                }
                if (tooClose) {
                    continue;
                }

                break; // acceptable spawn
            }

            let subtype = 'normal';
            if (!isBoss) {
                const roll = Math.random();
                const mix = BALANCE.enemies.spawnMix;
                if (roll < mix.comum) {
                    subtype = 'normal';
                } else if (roll < mix.comum + mix.tanque) {
                    subtype = 'tank';
                } else {
                    subtype = 'fragil';
                }
            }

            // Return true if enemy was successfully added to the array
            enemies.push(new Enemy(x, y, isBoss, subtype));
            debugLog(`Spawned enemy: ${isBoss ? 'Boss' : 'Normal'} (Subtype: ${subtype}) at (${x.toFixed(0)}, ${y.toFixed(0)})`);
            return true;
        }

        function spawnAmmoDrop() {
            if (ammoDrops.length >= getMaxAmmoDrops()) return;

            const padding = 32;
            const viewWidth = Math.max(120, window.viewRight - window.viewLeft);
            const viewHeight = Math.max(120, window.viewBottom - window.viewTop);
            const x = window.viewLeft + padding + Math.random() * Math.max(0, viewWidth - padding * 2);
            const y = window.viewTop + padding + Math.random() * Math.max(0, viewHeight - padding * 2);

            const roll = Math.random();
            let valueType;
            let borderColor;
            let valueLabel;

            if (roll < 0.3) {
                valueType = 'fixed10';
                borderColor = 'rgba(0, 255, 0, 1)';
                valueLabel = '+10';
            } else if (roll < 0.6) {
                valueType = 'half';
                borderColor = 'rgba(180, 0, 255, 1)';
                valueLabel = '+50%';
            } else if (roll < 0.85) {
                valueType = 'threeQuarters';
                borderColor = 'rgba(255, 0, 50, 1)';
                valueLabel = '+75%';
            } else {
                valueType = 'full';
                borderColor = 'rgba(255, 255, 0, 1)';
                valueLabel = '+100%';
            }

            ammoDrops.push({
                x,
                y,
                // Increase visual size by 10%
                radius: Math.round(18 * 1.75 * 1.1),
                valueType,
                borderColor,
                valueLabel,
                spawnTime: Date.now(),
                // small spawn animation state
                spawnAnimDuration: 260,
                duration: 15000 // 15 seconds
            });
        }

        function getAmmoDropRestoreAmount(drop, player) {
            switch (drop.valueType) {
                case 'fixed10':
                    return 10;
                case 'half':
                    return Math.max(10, Math.floor(player.maxAmmo * 0.5));
                case 'threeQuarters':
                    return Math.max(10, Math.floor(player.maxAmmo * 0.75));
                case 'full':
                    return player.maxAmmo;
                default:
                    return 10;
            }
        }

        function handleEnemyDefeat(enemy, playerWhoKilled) {
            // Boss summons give no EXP, kills or wave progress
            if (enemy.isSummon) {
                BossAbilities.onSummonDefeated(enemy);
                return;
            }
            enemiesDefeated++;
            playerWhoKilled.kills++;
            if (!enemy.isBoss) Sfx.playAt('enemy_die', enemy.x, enemy.y);

            // Particles with the color of the projectile that eliminated it
            const particleColor = enemy.lastHitProjectileColor || 'rgba(100, 100, 100, 0.8)';
            for (let i = 0; i < 10; i++) { // Reduced particle count from 15 to 10
                if (!shouldSpawnVisualParticle()) continue;
                particles.push({
                    x: enemy.x + (Math.random() - 0.5) * enemy.radius,
                    y: enemy.y + (Math.random() - 0.5) * enemy.radius,
                    radius: Math.random() * 3 + 1,
                    color: particleColor, // Use the stored color
                    alpha: 1,
                    decay: 0.03 + Math.random() * 0.02,
                    speedX: (Math.random() - 0.5) * 2,
                    speedY: (Math.random() - 0.5) * 2,
                    isTrailDamage: false, // Not a damage particle
                    hitEnemies: new Set()
                });
            }

            if (enemy.isBoss) {
                BossAbilities.onBossDefeated(enemy);
                BossDefeatFx.start(enemy);
                // Reduction of 65% in boss death plasma explosion radius
                const bossDeathExplosionRadius = (enemy.radius * 3 * 0.35); // 65% reduction
                const bossDeathExplosionDamage = BALANCE.boss.deathExplosionDamage;

                specialEffects.push({
                    type: 'bossDeathDamage',
                    x: enemy.x,
                    y: enemy.y,
                    radius: bossDeathExplosionRadius,
                    timer: 0,
                    duration: 800,
                });

                for (const targetEnemy of enemies) {
                    // Check if the targetEnemy is already marked as dead
                    if (targetEnemy !== enemy && !targetEnemy.isDead) {
                        const dx = enemy.x - targetEnemy.x;
                        const dy = enemy.y - targetEnemy.y; // Corrected to dx and dy for proper distance calculation
                        const distanceToTarget = Math.sqrt(dx * dx + dy * dy);

                        if (distanceToTarget < bossDeathExplosionRadius + targetEnemy.radius) {
                            const targetEnemyDied = targetEnemy.takeDamage(Math.floor(bossDeathExplosionDamage)); // Ensure damage is integer
                            if (targetEnemyDied) {
                                targetEnemy.isDead = true;
                                handleEnemyDefeat(targetEnemy, playerWhoKilled);
                            }
                        }
                    }
                }
            }

            enemiesDefeatedThisWave++;
            if (enemiesSpawnedThisWave === currentWaveEnemyCount && enemiesDefeatedThisWave === currentWaveEnemyCount && waveLevel < 50) {
                showWaveClearedText = true;
                waveClearTimer = 0;
            }
            if (playerWhoKilled && typeof playerWhoKilled.gainExp === 'function') {
                playerWhoKilled.gainExp(enemy.expValue);
                updateUI();
            }

            if (playerWhoKilled && playerWhoKilled.isDowned && playerWhoKilled.kills === BALANCE.killHeal.kills) {
                playerWhoKilled.pendingKillHeal = true;
            }
            if (playerWhoKilled && playerWhoKilled.health > 0 && playerWhoKilled.kills === BALANCE.killHeal.kills) {
                playerWhoKilled.health = Math.min(playerWhoKilled.maxHealth, playerWhoKilled.health + BALANCE.killHeal.amount);
                updateUI();
            }

            // Only level up player if the enemy was a boss and was actually killed by a player
            if (enemy.isBoss && playerWhoKilled && enemy.health <= 0) {
                // If it's the final boss, mark it as defeated and end the game
                if (enemy.theme === 'chaosLord') {
                    finalBossDefeated = true;
                    Game.beginVictory(); // The match ends after the defeat animation
                } else {
                    // Regular boss level up
                    playerWhoKilled.levelUp();
                }
            }

            // If the enemy had a damage popup showing, transfer it to floatingDamagePopups so
            // it remains visible at the death location until its timer completes.
            try {
                if (enemy && enemy.damagePopup && typeof enemy.damagePopup.timer === 'number') {
                    const popup = {
                        x: enemy.x,
                        y: enemy.y,
                        value: enemy.damagePopup.value,
                        timer: enemy.damagePopup.timer,
                        duration: enemy.damagePopup.duration || 700,
                        risePixels: enemy.damagePopup.risePixels || 26,
                        fontSize: enemy.damagePopup.fontSize || 14,
                        color: enemy.damagePopup.color || '#00FFD5'
                    };
                    floatingDamagePopups.push(popup);
                }
            } catch (e) {
                // If anything goes wrong, silently ignore to avoid breaking gameplay
                console.error('Error transferring damage popup to floating list', e);
            }
        }

        function updateUI() {
            const p1 = players[0];
            setDownedHud('game-ui', 'p1-name-display', p1);
            document.getElementById('p1-health').textContent = Math.round(p1.health);
            document.getElementById('p1-health-bar').style.width = `${Math.max(0, Math.min(100, (p1.health / p1.maxHealth) * 100))}%`;
            document.getElementById('p1-level').textContent = p1.level;
            document.getElementById('p1-xp-multiplier').textContent = `${p1.getExpMultiplier().toFixed(0)}x`;
            document.getElementById('p1-exp').textContent = Math.round(p1.exp);
            document.getElementById('p1-exp-needed').textContent = Math.round(p1.expNeeded);
            document.getElementById('p1-exp-bar').style.width = `${Math.max(0, Math.min(100, (p1.exp / p1.expNeeded) * 100))}%`;
            document.getElementById('p1-projectiles').textContent = p1.projectileCount;
                document.getElementById('p1-ammo').textContent = `${Math.round(p1.ammo)}/${Math.round(p1.maxAmmo)}`;
                document.getElementById('p1-ammo-bar').style.width = `${Math.max(0, Math.min(100, (p1.ammo / p1.maxAmmo) * 100))}%`;
            const p1PotentializadorBonus = p1.potentializerBonusDamage || 0;
            document.getElementById('p1-damage').textContent = p1PotentializadorBonus > 0 ? `${Math.round(p1.damage)} (+${p1PotentializadorBonus})` : Math.round(p1.damage);
            // Display current fire rate, including the active speedy_trigger bonus when present
            document.getElementById('p1-fire-rate').textContent = getShotsPerSecondText(p1);
            document.getElementById('p1-speed').textContent = `${(p1.speed * (1 + ((p1.legendaryAbilitiesLevels && p1.legendaryAbilitiesLevels.speedy_trigger > 0) ? (p1.speedyTriggerMoveBonusPercent || 0) : 0))).toFixed(2)}`;
            document.getElementById('p1-gadget').textContent = getGadgetDisplayName(p1.activeGadget);
            document.getElementById('p1-gadget-cooldown').style.width = `${Math.round(getGadgetCooldownFill(p1) * 100)}%`;

            let abilitiesHTML_p1 = '';
            for (const abilityId in p1.specialAbilities) {
                const ability = p1.specialAbilities[abilityId];
                if (ability.level > 0) {
                    const levelText = ability.level === ability.maxLevel ? 'Nvl.Max' : `Nvl.${ability.level}`;
                    const abilityTextStyle = getAbilityTextStyle(abilityId);
                    abilitiesHTML_p1 += `<div class="ability-item" style="${abilityTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor(abilityId)};"></div> ${getAbilityDisplayName(abilityId)} ${levelText}</div>`;
                }
            }
            // Updated: 'automatic' to 'venom'
            if (p1.legendaryAbilitiesLevels.venom > 0) {
                const legendaryTextStyle = getAbilityTextStyle('venom');
                abilitiesHTML_p1 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('venom')};"></div> ${getAbilityDisplayName('venom')}</div>`;
            }
            if (p1.legendaryAbilitiesLevels.ricochet_bullets > 0) {
                const legendaryTextStyle = getAbilityTextStyle('ricochet_bullets');
                abilitiesHTML_p1 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('ricochet_bullets')};"></div> ${getAbilityDisplayName('ricochet_bullets')}</div>`;
            }
            if (p1.legendaryAbilitiesLevels.speedy_trigger > 0) {
                const legendaryTextStyle = getAbilityTextStyle('speedy_trigger');
                abilitiesHTML_p1 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('speedy_trigger')};"></div> ${getAbilityDisplayName('speedy_trigger')}</div>`;
            }
            if (p1.legendaryAbilitiesLevels.potentializer > 0) {
                const legendaryTextStyle = getAbilityTextStyle('potentializer');
                abilitiesHTML_p1 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('potentializer')};"></div> ${getAbilityDisplayName('potentializer')}</div>`;
            }
            if (p1.legendaryAbilitiesLevels.bomb_shots > 0) {
                const legendaryTextStyle = getAbilityTextStyle('bomb_shots');
                abilitiesHTML_p1 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('bomb_shots')};"></div> ${getAbilityDisplayName('bomb_shots')}</div>`;
            }
            if (p1.legendaryAbilitiesLevels.clone_shots > 0) {
                const legendaryTextStyle = getAbilityTextStyle('clone_shots');
                abilitiesHTML_p1 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('clone_shots')};"></div> ${getAbilityDisplayName('clone_shots')}</div>`;
            }

            document.getElementById('p1-abilities').innerHTML = abilitiesHTML_p1 || '<div style="color: #aaa;">Nenhuma Habilidade</div>';

            if (players.length > 1) {
                const p2 = players[1];
                setDownedHud('game-ui-right', 'p2-name-display', p2);
                document.getElementById('p2-health').textContent = Math.round(p2.health);
                document.getElementById('p2-health-bar').style.width = `${Math.max(0, Math.min(100, (p2.health / p2.maxHealth) * 100))}%`;
                document.getElementById('p2-level').textContent = p2.level;
                document.getElementById('p2-xp-multiplier').textContent = `${p2.getExpMultiplier().toFixed(0)}x`;
                document.getElementById('p2-exp').textContent = Math.round(p2.exp);
                document.getElementById('p2-exp-needed').textContent = Math.round(p2.expNeeded);
                document.getElementById('p2-exp-bar').style.width = `${Math.max(0, Math.min(100, (p2.exp / p2.expNeeded) * 100))}%`;
                document.getElementById('p2-projectiles').textContent = p2.projectileCount;
                document.getElementById('p2-ammo').textContent = `${Math.round(p2.ammo)}/${Math.round(p2.maxAmmo)}`;
                document.getElementById('p2-ammo-bar').style.width = `${Math.max(0, Math.min(100, (p2.ammo / p2.maxAmmo) * 100))}%`;
                const p2PotentializadorBonus = p2.potentializerBonusDamage || 0;
                document.getElementById('p2-damage').textContent = p2PotentializadorBonus > 0 ? `${Math.round(p2.damage)} (+${p2PotentializadorBonus})` : Math.round(p2.damage);
                // Display current fire rate, including the active speedy_trigger bonus when present
                document.getElementById('p2-fire-rate').textContent = getShotsPerSecondText(p2);
                document.getElementById('p2-speed').textContent = `${(p2.speed * (1 + ((p2.legendaryAbilitiesLevels && p2.legendaryAbilitiesLevels.speedy_trigger > 0) ? (p2.speedyTriggerMoveBonusPercent || 0) : 0))).toFixed(2)}`;
                document.getElementById('p2-gadget').textContent = getGadgetDisplayName(p2.activeGadget);
                document.getElementById('p2-gadget-cooldown').style.width = `${Math.round(getGadgetCooldownFill(p2) * 100)}%`;

                let abilitiesHTML_p2 = '';
                for (const abilityId in p2.specialAbilities) {
                    const ability = p2.specialAbilities[abilityId];
                    if (ability.level > 0) {
                        const levelText = ability.level === ability.maxLevel ? 'Nvl.Max' : `Nvl.${ability.level}`;
                        const abilityTextStyle = getAbilityTextStyle(abilityId);
                        abilitiesHTML_p2 += `<div class="ability-item" style="${abilityTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor(abilityId)};"></div> ${getAbilityDisplayName(abilityId)} ${levelText}</div>`;
                    }
                }
                // Updated: 'automatic' to 'venom'
                if (p2.legendaryAbilitiesLevels.venom > 0) {
                    const legendaryTextStyle = getAbilityTextStyle('venom');
                    abilitiesHTML_p2 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('venom')};"></div> ${getAbilityDisplayName('venom')}</div>`;
                }
                if (p2.legendaryAbilitiesLevels.ricochet_bullets > 0) {
                    const legendaryTextStyle = getAbilityTextStyle('ricochet_bullets');
                    abilitiesHTML_p2 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('ricochet_bullets')};"></div> ${getAbilityDisplayName('ricochet_bullets')}</div>`;
                }
                if (p2.legendaryAbilitiesLevels.speedy_trigger > 0) {
                    const legendaryTextStyle = getAbilityTextStyle('speedy_trigger');
                    abilitiesHTML_p2 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('speedy_trigger')};"></div> ${getAbilityDisplayName('speedy_trigger')}</div>`;
                }
                if (p2.legendaryAbilitiesLevels.potentializer > 0) {
                    const legendaryTextStyle = getAbilityTextStyle('potentializer');
                    abilitiesHTML_p2 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('potentializer')};"></div> ${getAbilityDisplayName('potentializer')}</div>`;
                }
                if (p2.legendaryAbilitiesLevels.bomb_shots > 0) {
                    const legendaryTextStyle = getAbilityTextStyle('bomb_shots');
                    abilitiesHTML_p2 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('bomb_shots')};"></div> ${getAbilityDisplayName('bomb_shots')}</div>`;
                }
                if (p2.legendaryAbilitiesLevels.clone_shots > 0) {
                    const legendaryTextStyle = getAbilityTextStyle('clone_shots');
                    abilitiesHTML_p2 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('clone_shots')};"></div> ${getAbilityDisplayName('clone_shots')}</div>`;
                }
                document.getElementById('p2-abilities').innerHTML = abilitiesHTML_p2 || '<div style="color: #aaa;">Nenhuma Habilidade</div>';
            }

            document.getElementById('enemies-defeated').textContent = enemiesDefeated;
            updateDifficultyIndicator();
        }

        // Estimates how tough a common enemy is versus the strongest player's damage
        let lastDifficultyText = '';
        function updateDifficultyIndicator() {
            const el = document.getElementById('difficulty-level');
            if (!el) return;
            const classes = ['difficulty-low', 'difficulty-moderate', 'difficulty-high', 'difficulty-extreme', 'difficulty-final'];

            let text, cssClass;
            if (waveLevel >= 50) {
                text = 'CHEFE FINAL';
                cssClass = 'difficulty-final';
            } else {
                if (!players || players.length === 0) return;
                const highestLevel = Math.max(...players.map(p => p.level || 1));
                const strongestDamage = Math.max(1, ...players.map(p => p.damage || 1));
                const stats = estimateCommonEnemyStats(waveLevel, highestLevel);
                const hitsToKill = stats.health / strongestDamage;

                let label;
                if (hitsToKill <= 1) { label = 'BAIXA'; cssClass = 'difficulty-low'; }
                else if (hitsToKill <= 3) { label = 'MODERADA'; cssClass = 'difficulty-moderate'; }
                else if (hitsToKill <= 6) { label = 'ALTA'; cssClass = 'difficulty-high'; }
                else { label = 'EXTREMA'; cssClass = 'difficulty-extreme'; }
                const band = getSpawnBandForWave(waveLevel);
                const density = `${band.batch} a cada ${(band.interval / 1000).toFixed(1)}s`;
                text = `${label} · VIDA ~${stats.health} · DANO ~${stats.damage} · ${density}`;
            }

            // updateUI runs every frame: only touch the DOM (and re-layout the pause button) when the text changes
            if (text === lastDifficultyText) return;
            lastDifficultyText = text;
            el.classList.remove(...classes);
            el.textContent = text;
            el.classList.add(cssClass);
            positionPauseButton();
        }

        function updateTimeUI() {
            const seconds = Math.floor(gameTime / 1000);
            const minutes = Math.floor(seconds / 60);
            const remainingSeconds = seconds % 60;

            document.getElementById('game-time').textContent =
                `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
        }

        function hideAllMenus() {
            document.getElementById('title-screen').style.display = 'none'; // Ensure title screen is hidden
            document.getElementById('main-menu').style.display = 'none';
            document.getElementById('player-select-menu').style.display = 'none';
            document.getElementById('how-to-play-menu').style.display = 'none'; // Hide new how to play menu
            document.getElementById('music-menu').style.display = 'none';
            document.getElementById('accessibility-menu').style.display = 'none';
            document.getElementById('player-image-menu').style.display = 'none';
            document.getElementById('equipments-menu').style.display = 'none';
            document.getElementById('upgrade-selection-menu').style.display = 'none'; // Unified menu
            document.getElementById('game-over').style.display = 'none';
            document.getElementById('pause-menu').style.display = 'none';
            document.getElementById('confirm-end-session-menu').style.display = 'none';
            upgradeSelectionMenuVisible = false; // Reset visibility flag
            currentActiveMenu = null; // Clear active menu
            gamePaused = false; // Ensure game is not paused when all menus are hidden
            debugLog('hideAllMenus called. gamePaused set to false.');
        }

        // Function to show the title screen
        function showTitleScreen() {
            const title = document.getElementById('title-screen');
            if (!title) return;
            // Ensure the container is visible and styled so content shows
            title.style.display = 'flex';
            const titleText = document.getElementById('title-screen-text');
            const pressText = document.getElementById('press-any-key-text');
            if (titleText) {
                titleText.style.display = 'block';
                titleText.style.color = '#8FEFFF';
                titleText.style.textShadow = '-4px -4px 0 #002244, 4px -4px 0 #002244, -4px 4px 0 #002244, 4px 4px 0 #002244, 8px 8px 0 #000';
                titleText.style.zIndex = 99999;
                titleText.textContent = 'SHOOT N\' SURVIVE';
            }
            if (pressText) {
                pressText.style.display = 'block';
                pressText.style.color = '#FF8BF7';
                pressText.style.textShadow = '2px 2px 0 #59006F, 4px 4px 0 #000';
                pressText.style.zIndex = 99999;
            }
            // Add event listeners to dismiss the title screen
            window.addEventListener('click', hideTitleScreen, { once: true });
            window.addEventListener('keydown', hideTitleScreen, { once: true });
            debugLog('showTitleScreen called.');
        }

        // Function to hide the title screen and show the main menu
        function hideTitleScreen() {
            const titleScreen = document.getElementById('title-screen');
            if (titleScreen.style.display === 'none') return; // o mesmo gesto chega aqui duas vezes
            Sfx.play('ui_start');
            // Remove the fade-out class immediately to ensure the element can be hidden
            // Even if the animation itself is not working for some reason.
            titleScreen.classList.remove('fade-out-effect'); 
            titleScreen.style.display = 'none'; // Directly hide the title screen
            showMainMenu(); // Show the main menu immediately
            playDefaultMusic('menu', true); // Force restart main menu music here
            debugLog('hideTitleScreen completed. Main Menu displayed, music restarted.');

            // Remove click/keydown event listeners from window.
            // These were set with {once: true} but explicit removal is good practice.
            window.removeEventListener('click', hideTitleScreen);
            window.removeEventListener('keydown', hideTitleScreen);
        }

        function showMainMenu() {
            debugLog('showMainMenu called.');
            hideAllMenus(); // This will set gamePaused = false
            const menuElement = document.getElementById('main-menu');
            menuElement.style.display = 'flex';
            document.getElementById('player1-name-input').value = player1CustomName;
            document.getElementById('player2-name-input').value = player2CustomName;
            updateMusicButtonsState();
            setupMenuNavigation(menuElement);
            // Music is now played explicitly from hideTitleScreen or back-to-main-from-final-screen
            // DO NOT call playDefaultMusic('menu') here to avoid resetting.
        }

        function showPlayerSelectMenu() {
            debugLog('showPlayerSelectMenu called.');
            const menuElement = document.getElementById('player-select-menu');
            menuElement.style.display = 'flex';
            setupMenuNavigation(menuElement);
        }

        // New function to show How to Play menu
        function showHowToPlayMenu(fromPause = false) { // Added fromPause parameter
            debugLog(`showHowToPlayMenu called. fromPause: ${fromPause}`);
            hideAllMenus();
            const menuElement = document.getElementById('how-to-play-menu');
            menuElement.style.display = 'flex';
            // Pause the game only if coming from the pause menu
            if (fromPause && gameRunning) {
                gamePaused = true;
                debugLog('Game paused from How to Play Menu.');
            } else {
                gamePaused = false; // Ensures it's not paused if not coming from pause menu
            }
            setupMenuNavigation(menuElement);
        }

        function showMusicMenu(fromPause = false) {
            debugLog(`showMusicMenu called. fromPause: ${fromPause}`);
            hideAllMenus();
            const menuElement = document.getElementById('music-menu');
            menuElement.style.display = 'flex';
            // Pause the game only if coming from the pause menu
            if (fromPause && gameRunning) {
                gamePaused = true;
                debugLog('Game paused from Music Menu.');
            } else {
                gamePaused = false; // Ensures it's not paused if not coming from pause menu
            }
            // Set initial volume slider value
            if (currentMusic) {
                musicVolumeSlider.value = currentMusic.volume;
            } else {
                musicVolumeSlider.value = mainMenuMusic.volume; // Use main menu music volume as default
            }
            sfxVolumeSlider.value = Sfx.getVolume();
            updateMusicButtonsState();
            setupMenuNavigation(menuElement);
        }

        function showAccessibilityMenu(fromPause = false) {
            debugLog(`showAccessibilityMenu called. fromPause: ${fromPause}`);
            hideAllMenus();
            const menuElement = document.getElementById('accessibility-menu');
            menuElement.style.display = 'flex';
            // Keep the game paused only if coming from the pause menu
            if (fromPause && gameRunning) {
                gamePaused = true;
            } else {
                gamePaused = false;
            }
            setupMenuNavigation(menuElement);
        }

        function showPlayerImageMenu() {
            debugLog('showPlayerImageMenu called.');
            const menuElement = document.getElementById('player-image-menu');
            menuElement.style.display = 'flex';
            setupMenuNavigation(menuElement);
        }

        // Equipments menu: pre-start selection of one common ability per player
        function showEquipmentsMenu() {
            debugLog('showEquipmentsMenu called.');
            const menuElement = document.getElementById('equipments-menu');
            const list = document.getElementById('equip-list');
            menuElement.style.display = 'flex';
            setupMenuNavigation(menuElement);
            list.innerHTML = '';
            const abilityOptions = [{ id: 'random', displayName: 'ALEATÓRIO' }].concat((SPECIAL_ABILITIES || []).filter(a => !(LEGENDARY_ABILITIES || []).some(l => l.id === a.id)));
            const gadgetOptions = [{ id: 'random', displayName: 'ALEATÓRIO' }].concat((COSMIC_GADGETS || []));

            const abilityRowMap = {};
            const gadgetRowMap = {};

            const abilityHeader = document.createElement('div');
            abilityHeader.className = 'menu-section-header';
            abilityHeader.textContent = 'HABILIDADES COMUNS';
            list.appendChild(abilityHeader);

            abilityOptions.forEach(option => {
                const row = document.createElement('div');
                row.className = 'ability-option-row';

                const p1Button = document.createElement('button');
                p1Button.className = 'ability-select-btn p1';
                p1Button.textContent = 'J1';
                p1Button.dataset.player = 'p1';
                p1Button.dataset.abilityId = option.id;
                p1Button.addEventListener('click', () => {
                    prestartEquipment.p1 = option.id;
                    updateListVisuals();
                });

                const label = document.createElement('div');
                label.className = 'upgrade-option-item equipment-ability-label';
                label.textContent = option.displayName;
                label.dataset.abilityId = option.id;
                if (option.id !== 'random') {
                    label.style.cssText = getAbilityTextStyle(option.id);
                }

                const p2Button = document.createElement('button');
                p2Button.className = 'ability-select-btn p2';
                p2Button.textContent = 'J2';
                p2Button.dataset.player = 'p2';
                p2Button.dataset.abilityId = option.id;
                p2Button.addEventListener('click', () => {
                    prestartEquipment.p2 = option.id;
                    updateListVisuals();
                });

                row.appendChild(p1Button);
                row.appendChild(label);
                row.appendChild(p2Button);
                list.appendChild(row);
                abilityRowMap[option.id] = { p1Button, p2Button };
            });

            const gadgetHeader = document.createElement('div');
            gadgetHeader.className = 'menu-section-header';
            gadgetHeader.textContent = 'BUGIGANGAS CÓSMICAS';
            list.appendChild(gadgetHeader);

            gadgetOptions.forEach(option => {
                const row = document.createElement('div');
                row.className = 'ability-option-row';

                const p1Button = document.createElement('button');
                p1Button.className = 'ability-select-btn p1';
                p1Button.textContent = 'J1';
                p1Button.dataset.player = 'p1Gadget';
                p1Button.dataset.abilityId = option.id;
                p1Button.addEventListener('click', () => {
                    prestartEquipment.p1Gadget = option.id;
                    updateListVisuals();
                });

                const label = document.createElement('div');
                label.className = 'upgrade-option-item equipment-ability-label';
                label.textContent = option.displayName;
                label.dataset.abilityId = option.id;
                if (option.id !== 'random') {
                    label.style.cssText = getGadgetTextStyle(option.id);
                }

                const p2Button = document.createElement('button');
                p2Button.className = 'ability-select-btn p2';
                p2Button.textContent = 'J2';
                p2Button.dataset.player = 'p2Gadget';
                p2Button.dataset.abilityId = option.id;
                p2Button.addEventListener('click', () => {
                    prestartEquipment.p2Gadget = option.id;
                    updateListVisuals();
                });

                row.appendChild(p1Button);
                row.appendChild(label);
                row.appendChild(p2Button);
                list.appendChild(row);
                gadgetRowMap[option.id] = { p1Button, p2Button };
            });

            function updateListVisuals() {
                for (const aid in abilityRowMap) {
                    const { p1Button, p2Button } = abilityRowMap[aid];
                    p1Button.classList.toggle('selected', prestartEquipment.p1 === aid);
                    p2Button.classList.toggle('selected', prestartEquipment.p2 === aid);
                }
                for (const aid in gadgetRowMap) {
                    const { p1Button, p2Button } = gadgetRowMap[aid];
                    p1Button.classList.toggle('selected', prestartEquipment.p1Gadget === aid);
                    p2Button.classList.toggle('selected', prestartEquipment.p2Gadget === aid);
                }
            }

            updateListVisuals();

            document.getElementById('equip-apply').onclick = () => {
                updateListVisuals();
                hideEquipmentsMenu();
                showMainMenu();
            };
            document.getElementById('back-to-main-from-equipments').onclick = () => {
                hideEquipmentsMenu();
                showMainMenu();
            };
        }

        function hideEquipmentsMenu() {
            const menuElement = document.getElementById('equipments-menu');
            menuElement.style.display = 'none';
            setupMenuNavigation(document.getElementById('main-menu'));
        }

        function showGameUI() {
            debugLog('showGameUI called.');
            document.getElementById('game-ui').style.display = 'block';
            document.getElementById('center-stats').style.display = 'block';
            document.getElementById('end-session-button-container').style.display = 'block';
            document.getElementById('controls-info').style.display = 'block';
            if (!singlePlayer) {
                document.getElementById('game-ui-right').style.display = 'block';
            }
            const controlsInfo = document.getElementById('controls-info');
            if (controlsInfo) {
                controlsInfo.innerHTML = '<div>J1: WASD + ESPAÇO para BUGIGANGA CÓSMICA</div><div>J2: SETAS + ENTER para BUGIGANGA CÓSMICA</div>';
            }
            positionPauseButton();
        }

        function hideGameUI() {
            debugLog('hideGameUI called.');
            document.getElementById('game-ui').style.display = 'none';
            document.getElementById('game-ui-right').style.display = 'none';
            document.getElementById('center-stats').style.display = 'none';
            document.getElementById('end-session-button-container').style.display = 'none';
            document.getElementById('controls-info').style.display = 'none';
        }

        // Function to get display description for special abilities
        function getSpecialAbilityDisplayDescription(abilityId, currentLevelOfAbility) {
            // Note: currentLevelOfAbility here is the player's current level of the ability
            // before the upgrade is applied.
            const ability = upgradingPlayer.specialAbilities[abilityId];
            if (!ability) return '';

            let abilityColor = getAbilityColor(abilityId);
            // Force specific outline colors for requested abilities
            if (abilityId === 'gravitational_orb') abilityColor = '#FF8C00'; // Orange outline for ORBE GRAVITACIONAL
            if (abilityId === 'tornado_grenade') abilityColor = '#D3D3D3'; // Light gray for GRANADA VORTEX
            if (abilityId === 'tactical_boomerang') abilityColor = '#8B4513'; // Brown for BUMERANGUE TÁTICO
            const outlineStyle = getAbilityTextOutlineStyle(abilityColor);

            let baseDescription = '';
            let gainDescription = '';
            let maxPowerDescription = '';
            let currentDamage = calculateSpecialAbilityDamage(upgradingPlayer, abilityId);
            let nextLevel = currentLevelOfAbility + 1;
            const maxLevelReached = nextLevel > (ability.maxLevel || Infinity);
            const abilityInterval = ability.interval != null ? ability.interval : (ability.originalInterval != null ? ability.originalInterval : 0);
            const cooldownSeconds = abilityInterval > 0 ? (abilityInterval / 1000).toFixed(1) : '0.0';

            // Calculate potential max power (assuming max level is 10 for specials)
            let maxDamage = currentDamage; // Start with current damage
            let maxEffect = '';

            // Temporarily set ability level to max to calculate max power
            const originalLevel = ability.level;
            ability.level = ability.maxLevel;
            maxDamage = calculateSpecialAbilityDamage(upgradingPlayer, abilityId);

            switch(abilityId) {
                case 'push':
                    baseDescription = `<br><b style="${outlineStyle}">DANO:</b> <span style="${outlineStyle}">${currentDamage}</span> <br><b style="${outlineStyle}">ESPERA:</b> <span style="${outlineStyle}">${cooldownSeconds}s</span><br>Cria uma barreira fixa que captura inimigos e os mantém presos até o fim do efeito, soltando-os apenas quando a barreira desaparece.<br>`;
                    gainDescription = `Cada nível aumenta o alcance do EMPURRÃO, permitindo agarrar inimigos mais distantes.`;
                    maxPowerDescription = `O EMPURRÃO dobra de tamanho, prendendo uma área muito maior.<br>`;
                    break;
                case 'plasma_explosion':
                    baseDescription = `<br><b style="${outlineStyle}">DANO:</b> <span style="${outlineStyle}">${currentDamage}</span> <br><b style="${outlineStyle}">ESPERA:</b> <span style="${outlineStyle}">${cooldownSeconds}s</span><br>Lança uma estrela que explode ao contato, incendiando a área e causando dano contínuo.<br>`;
                    gainDescription = `Cada nível adiciona +1 projétil e aumenta o raio da explosão em aproximadamente +15%, além de estender a duração das chamas em +1s por nível.`;
                    maxPowerDescription = `Dispara 3 estrelas adicionais em um cone.<br>`;
                    break;
                case 'lethal_shot':
                    baseDescription = `<br><b style="${outlineStyle}">DANO:</b> <span style="${outlineStyle}">${currentDamage}</span> <br><b style="${outlineStyle}">ESPERA:</b> <span style="${outlineStyle}">${cooldownSeconds}s</span><br>Dispara um projétil perfurante que atravessa inimigos e causa dano concentrado.<br>`;
                    gainDescription = `Cada nível aumenta levemente o dano; no Nvl.Max (10) os projéteis também recebem +10% de velocidade.`;
                    maxPowerDescription = `Dispara 3 tiros letais adicionais em direções cardeais.<br>`;
                    break;
                case 'zap':
                    baseDescription = `<br><b style="${outlineStyle}">DANO:</b> <span style="${outlineStyle}">${currentDamage}</span> <br><b style="${outlineStyle}">ESPERA:</b> <span style="${outlineStyle}">${cooldownSeconds}s</span><br>Acerta o primeiro inimigo e pode atingir mais <span style="${outlineStyle}">${nextLevel + 1}</span> inimigos próximos.<br>`;
                    gainDescription = `Cada nível adiciona +1 alvo adicional (a fórmula interna usa 2 + nível). Ex: Nvl.${nextLevel} alcança ${nextLevel + 2} alvos no total.`;
                    maxPowerDescription = `Além de paralisar, lança um novo ZAP na direção oposta do original, atingindo 12 alvos no total.<br>`;
                    break;
                case 'tactical_boomerang':
                    baseDescription = `<br><b style="${outlineStyle}">DANO:</b> <span style="${outlineStyle}">${currentDamage}</span> <br><b style="${outlineStyle}">ESPERA:</b> <span style="${outlineStyle}">${cooldownSeconds}s</span><br>Lança um bumerangue que vai e volta ao jogador, atingindo inimigos na ida e na volta.<br>`;
                    gainDescription = `Cada nível aumenta o número de bumerangues/projéteis disparados (mínimo 1 por nível).`;
                    maxPowerDescription = `Inimigos atingidos por um dos bumerangues são empurrados e geram uma explosão.<br>`;
                    break;
                case 'gravitational_orb':
                    baseDescription = `<br><b style="${outlineStyle}">DANO:</b> <span style="${outlineStyle}">${currentDamage}</span> <br><b style="${outlineStyle}">ESPERA:</b> <span style="${outlineStyle}">${cooldownSeconds}s</span><br>Cria um orbe que orbita o jogador por 4 segundos, puxando inimigos próximos. Inimigos capturados recebem dano a cada 0.5s.<br>`;
                    gainDescription = `Cada nível aumenta levemente o raio orbital (~+3% por nível) e a duração do orbe (+0.18s por nível).`;
                    maxPowerDescription = `O orbe também gera meteoros a cada 2 segundos, cada um causando ${Math.max(10, Math.floor(10 + currentDamage * 0.5))} de dano em área.<br>`;
                    break;
                case 'laser_slash':
                    baseDescription = `<br><b style="${outlineStyle}">DANO:</b> <span style="${outlineStyle}">${currentDamage}</span> <br><b style="${outlineStyle}">ESPERA:</b> <span style="${outlineStyle}">${cooldownSeconds}s</span><br>Executa um corte de energia em arco à frente do jogador, atingindo inimigos em seu caminho.<br>`;
                    gainDescription = `Cada nível aumenta a largura do arco (~+10% por nível) e reduz o intervalo de dano interno em ~0.002s por nível (mínimo 0.025s).`;
                    maxPowerDescription = `Enquanto o corte estiver ativo, todo projétil inimigo que entrar na área do corte é destruído e gera um projétil de vento perseguidor que ataca inimigos próximos.<br>`;
                    break;
                case 'tornado_grenade':
                    baseDescription = `<br><b style="${outlineStyle}">DANO:</b> <span style="${outlineStyle}">${currentDamage}</span> <br><b style="${outlineStyle}">ESPERA:</b> <span style="${outlineStyle}">${cooldownSeconds}s</span><br>Arremessa uma granada que cria um vórtice que puxa inimigos e causa dano ao longo do tempo.<br>`;
                    gainDescription = `Cada nível aumenta a duração do vórtice em +0.5s e expande sua área (~+14% acumulativo na escala da área por nível).`;
                    maxPowerDescription = `Puxa todos os inimigos no mapa em direção ao VORTEX, com força máxima perto do centro e força fraca à distância. CHEFES continuam imunes ao puxão.<br>`;
                    break;
                default:
                    baseDescription = `<br> ${ability.description} que causa ${currentDamage} de dano.<br>`;
                    maxPowerDescription = `Efeito máximo.<br>`;
            }

            // Restore original level
            ability.level = originalLevel;

            let levelInfo = '';
            if (maxLevelReached) {
                levelInfo = `Nvl.Max. <span style="${outlineStyle}">${maxPowerDescription}</span>`;
            } else {
                levelInfo = `${baseDescription}`;
                if (gainDescription) {
                    // Show what the ability gains per level in normal white text
                    levelInfo += `<br><span style="color: #FFFFFF">${gainDescription}</span>`;
                }
                if (ability.maxLevel > 0) { // Only show max power if it's a leveled ability
                    // Add an extra blank line before PODER X for separation
                    levelInfo += `<br><br><b style="${outlineStyle}">PODER X:</b> <span style="${outlineStyle}">${maxPowerDescription}</span>`;
                }
            }

            return levelInfo;
        }


        function resetSpeedyTriggerBonuses(player) {
            if (!player) return;
            player.speedyTriggerBonusShotsPerSec = 0;
            player.speedyTriggerLastHitTime = 0;
            player.speedyTriggerMoveBonusPercent = 0;
            player.speedyTriggerLastAttackTime = 0;
        }

        function weightedRandomChoice(options) {
            if (!Array.isArray(options) || options.length === 0) return null;
            const totalWeight = options.reduce((sum, option) => sum + (option.weight || 1), 0);
            if (totalWeight <= 0) return options[0];
            let roll = Math.random() * totalWeight;
            for (const option of options) {
                roll -= (option.weight || 1);
                if (roll <= 0) return option;
            }
            return options[options.length - 1];
        }

        function getExperienceMultiplier(player) {
            if (!player) return 1;
            return 1 + Math.max(0, Number(player.extraExpBonus || 0));
        }

        function hasMaxedAllSpecialAbilities(player) {
            if (!player || !player.specialAbilities) return false;
            return Object.values(player.specialAbilities).every(ability => ability.level >= (ability.maxLevel || 0));
        }

        function hasAllLegendaryAbilities(player) {
            if (!player || !player.legendaryAbilitiesLevels) return false;
            return Object.values(player.legendaryAbilitiesLevels).every(level => level > 0);
        }

        // Basic upgrades that would do nothing for this player are not offered
        function filterAvailableBasicUpgrades(options, player) {
            return options.filter(option => {
                if (option.id === 'experience') return (player.extraExpBonus || 0) < BALANCE.upgrades.maxExtraExpBonus;
                if (option.id === 'projectile') return player.projectileCount < MAX_PROJECTILES_PER_VOLLEY;
                return true;
            });
        }

        function pauseAllPlayersGadgetTimers() {
            if (!players || !players.length) return;
            const pauseTime = Date.now();
            players.forEach(player => {
                if (!player || player._gadgetMenuPauseStartTime) return;
                player._gadgetMenuPauseStartTime = pauseTime;
            });
        }

        function showUpgradeSelectionMenu(player) {
            debugLog('showUpgradeSelectionMenu called.');
            upgradingPlayer = player;
            upgradeSelectionMenuVisible = true;
            Game.pause();
            const menu = document.getElementById('upgrade-selection-menu');
            const optionsContainer = menu;

            // Determine border color and text color based on player number
            let borderColor;
            let textColor;
            let playerDisplayName = escapeHTML(player.name.toUpperCase());

            if (player.playerNumber === 1) {
                borderColor = '#00FFFF'; // Blue for player 1
                textColor = '#FFFFFF'; // Force white text for clarity
            } else { // Player 2
                borderColor = '#800080'; // Purple for player 2
                textColor = '#FFFFFF'; // Force white text for clarity
            }

            // Set menu border and shadow
            menu.style.borderColor = borderColor;
            menu.style.boxShadow = `0 0 0 4px #000, 0 0 0 7px ${borderColor}`;
            menu.style.backgroundColor = `rgba(${parseInt(borderColor.slice(1,3), 16) * 0.1}, ${parseInt(borderColor.slice(3,5), 16) * 0.1}, ${parseInt(borderColor.slice(5,7), 16) * 0.1}, 0.95)`;


            let titleText = `${playerDisplayName} ALCANÇOU O NÍVEL ${player.level}`;
            let subtitleText = 'ESCOLHA SUA MELHORIA:';

            // Check if it's a legendary upgrade level (multiples of 10) and if there are still legendary abilities to unlock.
            const isLegendaryMenu = player.level >= 10 && player.level % 10 === 0 && !hasAllLegendaryAbilities(player);
            const isGadgetMenu = !isLegendaryMenu && player.level % 12 === 0 && player.activeGadget;
            if (isLegendaryMenu) {
                subtitleText = 'ESCOLHA SUA MELHORIA LENDÁRIA:';
            } else if (isGadgetMenu) {
                subtitleText = 'ESCOLHA SUA MELHORIA DE BUGIGANGA:';
            }

            optionsContainer.innerHTML = `
                <div class="upgrade-selection-header">
                    <div id="upgrade-selection-title" style="color: ${textColor}; text-shadow: 3px 3px 0 #000;">${titleText}</div>
                    <div id="upgrade-selection-subtitle">${subtitleText}</div>
                </div>
                <div class="upgrade-selection-options"></div>
            `;
            const optionsGrid = optionsContainer.querySelector('.upgrade-selection-options');

            // Decide which type of upgrades to show
            let upgradesToShow = [];
            if (isLegendaryMenu) {
                let availableLegendaries = [];
                for (const legendaryAbility of LEGENDARY_ABILITIES) {
                    if (player.legendaryAbilitiesLevels[legendaryAbility.id] === 0) {
                        availableLegendaries.push({
                            type: 'legendary',
                            id: legendaryAbility.id,
                            name: legendaryAbility.displayName,
                            description: legendaryToDisplayDescription(legendaryAbility.id, player.legendaryAbilitiesLevels[legendaryAbility.id]),
                            color: getAbilityColor(legendaryAbility.id)
                        });
                    }
                }
                const shuffledAvailableLegendaries = shuffleArray(availableLegendaries);
                upgradesToShow = shuffledAvailableLegendaries.slice(0, Math.min(3, shuffledAvailableLegendaries.length));
            } else if (isGadgetMenu) {
                const gadgetId = player.activeGadget;
                const gadgetOptions = (GADGET_UPGRADE_POOLS[gadgetId] || []).map(option => ({
                    type: 'gadget',
                    id: option.id,
                    name: option.name,
                    description: option.description,
                    color: option.color || getAbilityColor(gadgetId)
                }));
                const shuffledGadgetOptions = shuffleArray(gadgetOptions.slice());
                upgradesToShow = shuffledGadgetOptions.slice(0, Math.min(3, shuffledGadgetOptions.length));
            } else {
                const basicOptions = [
                    { type: 'basic', id: 'projectile', name: '+1 PROJÉTIL', description: '<br> Aumenta o número de projéteis disparados em 1 por tiro.<br>' },
                    { type: 'basic', id: 'ammo', name: '+4 MUNIÇÃO', description: '<br> Aumenta sua capacidade de munição em 4 e recupera 4 a mais no reabastecimento.<br>' },
                    { type: 'basic', id: 'damage', name: '+5 DANO', description: '<br> Aumenta seu dano em 5 pontos.<br>' },
                    { type: 'basic', id: 'speed', name: '+VELOCIDADE', description: '<br> Aumenta sua velocidade de movimento em +0.5 e sua velocidade de ataque em +0.5.<br>' },
                    { type: 'basic', id: 'experience', name: '+EXP. EXTRA', description: '<br> Aumenta o multiplicador de XP em 1x por escolha, até o máximo de 5x.<br>' }
                ];

                const availableBasicOptions = filterAvailableBasicUpgrades(basicOptions, player);
                const specialOptions = [];
                const usedUpgradeIds = new Set();
                for (const abilityName in player.specialAbilities) {
                    const ability = player.specialAbilities[abilityName];
                    if (ability.level < ability.maxLevel || ability.level === (ability.maxLevel - 1)) {
                        const displayName = SPECIAL_ABILITIES.find(sa => sa.id === abilityName)?.displayName || abilityName.replace(/_/g, ' ').toUpperCase();
                        specialOptions.push({
                            type: 'special',
                            id: abilityName,
                            name: displayName,
                            description: getSpecialAbilityDisplayDescription(abilityName, ability.level),
                            color: getAbilityColor(abilityName)
                        });
                    }
                }

                const hasMaxedAllAbilities = hasMaxedAllSpecialAbilities(player);
                if (hasMaxedAllAbilities) {
                    const shuffledBasics = shuffleArray(availableBasicOptions);
                    upgradesToShow = shuffledBasics.slice(0, 3);
                } else {
                    const shuffledBasics = shuffleArray(availableBasicOptions);
                    const selectedSpecials = [];
                    const weightedSpecialPool = specialOptions.slice();
                    while (selectedSpecials.length < 2 && weightedSpecialPool.length > 0) {
                        const chosen = weightedRandomChoice(weightedSpecialPool);
                        const chosenIndex = weightedSpecialPool.indexOf(chosen);
                        if (chosenIndex >= 0) {
                            weightedSpecialPool.splice(chosenIndex, 1);
                        }
                        if (chosen && !usedUpgradeIds.has(chosen.id)) {
                            usedUpgradeIds.add(chosen.id);
                            selectedSpecials.push(chosen);
                        }
                    }
                    const selectedBonus = shuffledBasics[0];

                    if (selectedSpecials.length >= 2) {
                        upgradesToShow.push(selectedSpecials[0], selectedSpecials[1], selectedBonus);
                    } else if (selectedSpecials.length === 1) {
                        upgradesToShow.push(selectedSpecials[0], shuffledBasics[1] || availableBasicOptions[0], selectedBonus);
                    } else {
                        upgradesToShow.push(shuffledBasics[0], shuffledBasics[1] || availableBasicOptions[0], shuffledBasics[2] || availableBasicOptions[1]);
                    }
                }
            }

            const chosenUpgrades = upgradesToShow.slice(0, 3);
            if (isLegendaryMenu) {
                optionsGrid.classList.add('legendary');
                optionsGrid.classList.remove('normal');
                optionsGrid.classList.remove('gadget');
            } else if (isGadgetMenu) {
                optionsGrid.classList.add('gadget');
                optionsGrid.classList.remove('normal');
                optionsGrid.classList.remove('legendary');
            } else {
                optionsGrid.classList.add('normal');
                optionsGrid.classList.remove('legendary');
                optionsGrid.classList.remove('gadget');
            }
            chosenUpgrades.forEach(upgrade => {
                const optionDiv = document.createElement('div');
                optionDiv.classList.add('upgrade-option-item');
                optionDiv.setAttribute('data-upgrade', upgrade.id);
                optionDiv.setAttribute('data-category', upgrade.type);

                let iconHtml = '';
                if (upgrade.type === 'special' || upgrade.type === 'legendary' || upgrade.type === 'gadget') {
                    const color = upgrade.color || getAbilityColor(upgrade.id); // Use specific color or default
                    optionDiv.classList.add(upgrade.type); // Add type class for CSS styling
                    iconHtml = `<div class="ability-icon" style="background-color: ${color};"></div> `;
                }

                let displayLevel = '';
                const currentAbility = player.specialAbilities[upgrade.id];
                const abilityColor = upgrade.color || getAbilityColor(upgrade.id) || '#8BE1FF';
                const isLegendary = upgrade.type === 'legendary';

                if (upgrade.type === 'special' && currentAbility) {
                    if (currentAbility.level === currentAbility.maxLevel) {
                        displayLevel = ' (Nvl.Max)';
                    }
                }

                optionDiv.classList.add(upgrade.type === 'legendary' ? 'legendary' : upgrade.type === 'gadget' ? 'gadget' : 'special');

                const hoverColor = abilityColor === '#000000' ? '#FF8C00' : abilityColor;
                optionDiv.style.borderColor = hoverColor;
                optionDiv.style.color = '#FFFFFF';
                optionDiv.style.backgroundColor = 'rgba(16, 20, 34, 0.95)';
                optionDiv.style.textShadow = 'none';
                optionDiv.style.boxShadow = '6px 6px 0 rgba(0, 0, 0, 0.6)';
                optionDiv.style.setProperty('--upgrade-hover-color', hoverColor);

                if (abilityColor === '#000000') {
                    iconHtml = `<div class="ability-icon" style="background-color: ${abilityColor}; border: 1px solid #FF8C00;"></div> `;
                }

                const abilityNameBackground = 'rgba(255,255,255,0.05)';
                const abilityNameStyle = `${getAbilityTextStyle(upgrade.id)} font-size: 12px; padding: 5px 10px; border-radius: 0; background: ${abilityNameBackground};`;
                const footerColor = 'rgba(255, 255, 255, 0.08)';
                optionDiv.innerHTML = `
                    <div class="upgrade-option-head">
                        ${iconHtml}<span class="ability-name" style="${abilityNameStyle}">${upgrade.name}</span><span class="upgrade-level-tag">${displayLevel}</span>
                    </div>
                    <div class="upgrade-option-content">
                        <div class="upgrade-option-desc" style="font-size: 11px; line-height:1.15;">${upgrade.description}</div>
                    </div>
                    <div class="upgrade-option-footer" style="background-color: ${footerColor}; border-color: ${darkenHex(footerColor, 0.25)};"></div>
                `;
                optionsGrid.appendChild(optionDiv);
            });
            // Prepare flip animation: cards start face-down and will flip sequentially
            menu.style.display = 'block';
            const newlyCreatedCards = optionsGrid.querySelectorAll('.upgrade-option-item');
            const animDuration = 220; // ms
            const gapAfter = 100; // ms after each animation
            newlyCreatedCards.forEach((card, ci) => {
                // Start face-down
                card.style.transform = 'rotateY(180deg) scale(0.98)';
                card.style.opacity = '0';
                card.style.backfaceVisibility = 'hidden';
                // Staggered flip: each starts after previous finishes + small gap
                const delay = ci * (animDuration + gapAfter);
                setTimeout(() => {
                    card.classList.add('flip-in');
                    Sfx.play('ui_card', { pitch: ci * 2 });
                }, delay);
            });
            // Force fixed positioning and high z-index so the menu always appears centered
            menu.style.position = 'fixed';
            menu.style.top = '50%';
            menu.style.left = '50%';
            menu.style.transform = 'translate(-50%, -50%)';
            menu.style.zIndex = 9999;
            setupMenuNavigation(menu); // Setup navigation for upgrade menu
        }

        function resumeAllPlayersGadgetTimers() {
            if (!players || !players.length) return;
            const resumeTime = Date.now();
            players.forEach(player => {
                if (!player || !player._gadgetMenuPauseStartTime) return;
                const pauseDuration = resumeTime - player._gadgetMenuPauseStartTime;
                if (pauseDuration <= 0) {
                    player._gadgetMenuPauseStartTime = null;
                    return;
                }

                if (player.gadgetLastUsed) {
                    for (const gadgetId in player.gadgetLastUsed) {
                        if (player.gadgetLastUsed[gadgetId]) {
                            player.gadgetLastUsed[gadgetId] += pauseDuration;
                        }
                    }
                }

                const gs = player.gadgetState || {};
                if (gs.impulseEndTime) gs.impulseEndTime += pauseDuration;
                if (gs.impulseSpeedBoostEndTime) gs.impulseSpeedBoostEndTime += pauseDuration;
                if (gs.repairPulseEndTime) gs.repairPulseEndTime += pauseDuration;
                if (gs.repairDamageReductionEndTime) gs.repairDamageReductionEndTime += pauseDuration;
                if (gs.asteroidEndTime) gs.asteroidEndTime += pauseDuration;
                if (gs.temporalDilatorEndTime) gs.temporalDilatorEndTime += pauseDuration;

                player._gadgetMenuPauseStartTime = null;
            });
        }

        function hideUpgradeSelectionMenu() {
            debugLog('hideUpgradeSelectionMenu called.');
            document.getElementById('upgrade-selection-menu').style.display = 'none';
            Game.resume();
            upgradingPlayer = null;
            upgradeSelectionMenuVisible = false;
            currentActiveMenu = null; // Clear active menu
        }

        function getAbilityColor(abilityName) {
            const specialColors = {
                push: '#A66BFF',
                plasma_explosion: '#FF9A33',
                tornado_grenade: '#D3D3D3',
                zap: '#1F4C9A',
                laser_slash: '#39FF7A',
                gravitational_orb: '#FF8C00',
                lethal_shot: '#FF7BCB',
                tactical_boomerang: '#8B4513',
                // fallback if new abilities are added
                default: '#40E0D0'
            };

            const legendaryColor = '#FFD700';
            const legendaryList = ['venom','ricochet_bullets','speedy_trigger','potentializer','bomb_shots','clone_shots'];
            if (legendaryList.includes(abilityName)) return legendaryColor;
            return specialColors[abilityName] || specialColors.default;
        }

        function hexToRgb(hex) {
            const m = hex.replace('#', '');
            const r = parseInt(m.substring(0, 2), 16);
            const g = parseInt(m.substring(2, 4), 16);
            const b = parseInt(m.substring(4, 6), 16);
            return { r, g, b };
        }

        function rgbToHex(r, g, b) {
            const toHex = n => n.toString(16).padStart(2, '0');
            return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
        }

        function darkenHex(hex, amount) {
            try {
                const { r, g, b } = hexToRgb(hex);
                const darken = v => Math.max(0, Math.min(255, Math.floor(v * (1 - amount))));
                return rgbToHex(darken(r), darken(g), darken(b));
            } catch (e) {
                return hex;
            }
        }

        function getAbilityTextStyle(abilityName) {
            // 1px hard outline keeps small pixel text readable
            if (abilityName === 'gravitational_orb') {
                return 'color: #FF8C00; text-shadow: -1px -1px 0 #331800, 1px -1px 0 #331800, -1px 1px 0 #331800, 1px 1px 0 #331800;';
            }
            if (abilityName === 'tactical_boomerang') {
                return 'color: #8B4513; text-shadow: -1px -1px 0 #4C2B16, 1px -1px 0 #4C2B16, -1px 1px 0 #4C2B16, 1px 1px 0 #4C2B16;';
            }
            if (abilityName === 'tornado_grenade') {
                return 'color: #D3D3D3; text-shadow: -1px -1px 0 #555555, 1px -1px 0 #555555, -1px 1px 0 #555555, 1px 1px 0 #555555;';
            }
            const color = getAbilityColor(abilityName);
            const borderColor = darkenHex(color, 0.35);
            return `color: ${color}; text-shadow: -1px -1px 0 ${borderColor}, 1px -1px 0 ${borderColor}, -1px 1px 0 ${borderColor}, 1px 1px 0 ${borderColor};`;
        }

        function getGadgetTextStyle(gadgetName) {
            const gadgetColors = {
                impulse: '#00FFFF',
                repair: '#7CFC00',
                asteroid_belt: '#FFD700'
            };
            const color = gadgetColors[gadgetName] || '#FFFFFF';
            const borderColor = darkenHex(color, 0.35);
            return `color: ${color}; text-shadow: -1px -1px 0 ${borderColor}, 1px -1px 0 ${borderColor}, -1px 1px 0 ${borderColor}, 1px 1px 0 ${borderColor};`;
        }

        function getAbilityTextOutlineStyle(color) {
            const borderColor = darkenHex(color, 0.35);
            return `color: ${color}; text-shadow: -1px -1px 0 ${borderColor}, 1px -1px 0 ${borderColor}, -1px 1px 0 ${borderColor}, 1px 1px 0 ${borderColor};`;
        }

        function colorizeAbilityDescriptionText(html, color) {
            const style = getAbilityTextOutlineStyle(color);
            html = html.replace(/<b>(DANO|ESPERA|PODER X):<\/b>\s*([^<\r\n]*)/g, `<b style="${style}">$1:</b> <span style="${style}">$2</span>`);
            return html;
        }

        function shuffleArray(array) {
            for (let i = array.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [array[i], array[j]] = [array[j], array[i]];
            }
            return array;
        }

        function syncSpecialAbilityDerivedStats(player, abilityType) {
            if (!player || !player.specialAbilities) return;
            const ability = player.specialAbilities[abilityType];
            if (!ability) return;
            const hasSpeedyTrigger = player.legendaryAbilitiesLevels.speedy_trigger > 0;

            if (abilityType === 'push') {
                ability.interval = hasSpeedyTrigger
                    ? Math.max(1000, ability.originalInterval - 1000)
                    : ability.originalInterval;
            } else if (abilityType === 'plasma_explosion') {
                ability.projectileCount = 1 + (ability.level - 1);
                ability.interval = hasSpeedyTrigger
                    ? Math.max(1000, ability.originalInterval - 1000)
                    : ability.originalInterval;
            } else if (abilityType === 'zap') {
                ability.maxTargets = 2 + ability.level;
                ability.interval = hasSpeedyTrigger
                    ? Math.max(1000, ability.originalInterval - 1000)
                    : ability.originalInterval;
            } else if (abilityType === 'tactical_boomerang') {
                ability.projectileCount = Math.max(1, ability.level);
                ability.interval = hasSpeedyTrigger
                    ? Math.max(1000, ability.originalInterval - 1000)
                    : ability.originalInterval;
            } else if (abilityType === 'gravitational_orb') {
                ability.orbitRadius = 140;
                ability.angularVelocity = 0.003;
                ability.interval = ability.orbitDuration + ability.restDuration;
                if (hasSpeedyTrigger) {
                    ability.interval = Math.max(1000, ability.interval - 1000);
                }
            } else if (abilityType === 'laser_slash') {
                ability.range = 210;
                ability.arcWidth = ability.level === ability.maxLevel
                    ? Math.PI * 2
                    : Math.PI * (1 + 0.1 * (ability.level - 1));
                ability.damageInterval = Math.max(25, ability.originalDamageInterval - (ability.level - 1) * 2);
                ability.interval = hasSpeedyTrigger
                    ? Math.max(1000, ability.originalInterval - 1000)
                    : ability.originalInterval;
            } else if (abilityType === 'tornado_grenade') {
                ability.duration = (ability.originalDuration || 3500) + ability.level * 500;
                ability.areaScale = Math.sqrt(1 + 0.14 * (ability.level - 1));
                ability.interval = ability.duration + 3100;
                if (hasSpeedyTrigger) {
                    ability.interval = Math.max(1000, ability.interval - 1000);
                }
            }
        }

        function applyBasicUpgrade(type, targetPlayer = upgradingPlayer) {
            if (!targetPlayer) return;

            if (type === 'damage') {
                targetPlayer.damage += BALANCE.upgrades.damage;
            } else if (type === 'experience') {
                if ((targetPlayer.extraExpBonus || 0) >= BALANCE.upgrades.maxExtraExpBonus) return;
                targetPlayer.extraExpBonus = (targetPlayer.extraExpBonus || 0) + 1;
            } else if (type === 'projectile') {
                if (targetPlayer.projectileCount >= MAX_PROJECTILES_PER_VOLLEY) return;
                targetPlayer.projectileCount += 1;
            } else if (type === 'speed') {
                targetPlayer.speed += BALANCE.upgrades.moveSpeed;
                targetPlayer.projectileSpeedMultiplier += BALANCE.upgrades.projectileSpeedMultiplier;
                targetPlayer.shotInterval = Math.max(BALANCE.upgrades.minShotInterval, targetPlayer.shotInterval - BALANCE.upgrades.shotIntervalReduction);
            } else if (type === 'ammo') {
                targetPlayer.maxAmmo += BALANCE.upgrades.ammo;
                targetPlayer.ammo = Math.min(targetPlayer.maxAmmo, targetPlayer.ammo + BALANCE.upgrades.ammo);
            }
            targetPlayer.updateSpecialAbilityDamages(); // Recalculate damage after player's base damage or projectile speed increases
            updateUI();
        }

        function applySpecialUpgrade(type, targetPlayer = upgradingPlayer) {
            if (!targetPlayer) return;

            const ability = targetPlayer.specialAbilities[type];
            let wasFirstUnlock = false;
            if (ability && ability.level < ability.maxLevel) {
                wasFirstUnlock = ability.level === 0;
                ability.level += 1;

                if (wasFirstUnlock && targetPlayer.legendaryAbilitiesLevels.potentializer > 0) {
                    const maxPotentializerBonus = 10 * Object.keys(targetPlayer.specialAbilities).length;
                    if (!targetPlayer.potentializerUnlockedAbilityIds?.[type] && (targetPlayer.potentializerBonusDamage || 0) < maxPotentializerBonus) {
                        targetPlayer.damage += 10;
                        targetPlayer.potentializerBonusDamage = Math.min(maxPotentializerBonus, (targetPlayer.potentializerBonusDamage || 0) + 10);
                        targetPlayer.potentializerUnlockedAbilityIds[type] = true;
                        Sfx.play('lg_potentializer');
                    }
                }
                
                const hasSpeedyTrigger = targetPlayer.legendaryAbilitiesLevels.speedy_trigger > 0;

                // Ability cooldowns are fixed and do not decrease with level,
                // except when a legendary effect like GATILHO VELOZ explicitly reduces them.
                if (type === 'push') {
                    // Interval stays fixed at 4.8 seconds; only reach changes with level.
                    if (hasSpeedyTrigger) {
                        ability.interval = Math.max(1000, ability.originalInterval - 1000);
                    }
                } else if (type === 'plasma_explosion') {
                    ability.projectileCount = 1 + (ability.level - 1);
                    // Interval stays fixed at 4.4 seconds.
                    if (hasSpeedyTrigger) {
                        ability.interval = Math.max(1000, ability.originalInterval - 1000);
                    }
                } else if (type === 'lethal_shot') {
                    // Interval stays fixed at 4.2 seconds.
                    if (ability.level === 10) {
                        // TIRO LETAL - Level 10: aumenta a velocidade dos projéteis
                        targetPlayer.projectileSpeedMultiplier *= 1.1;
                    }
                    if (hasSpeedyTrigger) {
                        ability.interval = Math.max(1000, ability.originalInterval - 1000);
                    }
                } else if (type === 'zap') {
                    // Base Zap hits 4 enemies at level 1 (3 ricochetes), then adds 1 additional hit per level.
                    ability.maxTargets = 2 + (ability.level);
                    // Interval stays fixed at 3.3 seconds.
                    if (hasSpeedyTrigger) {
                        ability.interval = Math.max(1000, ability.originalInterval - 1000);
                    }
                } else if (type === 'tactical_boomerang') {
                    ability.projectileCount = Math.max(1, ability.level);
                    // Interval stays fixed at 4.2 seconds after return.
                    if (hasSpeedyTrigger) {
                        ability.interval = Math.max(1000, ability.originalInterval - 1000);
                    }
                } else if (type === 'gravitational_orb') {
                    ability.orbitRadius = 140;
                    ability.angularVelocity = 0.003;
                    ability.interval = ability.orbitDuration + ability.restDuration;
                    if (hasSpeedyTrigger) {
                        ability.interval = Math.max(1000, ability.interval - 1000);
                    }
                } else if (type === 'laser_slash') {
                    ability.range = 210;
                    ability.arcWidth = ability.level === ability.maxLevel
                        ? Math.PI * 2
                        : Math.PI * (1 + 0.1 * (ability.level - 1));
                    ability.damageInterval = Math.max(25, ability.originalDamageInterval - (ability.level - 1) * 2);
                    // Interval stays fixed at 3 seconds.
                    if (hasSpeedyTrigger) {
                        ability.interval = Math.max(1000, ability.originalInterval - 1000);
                    }
                } else if (type === 'tornado_grenade') {
                    ability.duration = (ability.originalDuration || 3500) + ability.level * 500;
                    ability.areaScale = Math.sqrt(1 + 0.14 * (ability.level - 1));
                    ability.interval = ability.duration + 3100;
                    if (hasSpeedyTrigger) {
                        ability.interval = Math.max(1000, ability.interval - 1000);
                    }
                }
            }
            targetPlayer.updateSpecialAbilityDamages(); // Recalculate damage after ability levels increase
            if (wasFirstUnlock) {
                activateSpecialAbilityInstantly(targetPlayer, type);
            }
            updateUI();
        }

        function applyGadgetUpgrade(type, targetPlayer = upgradingPlayer) {
            if (!targetPlayer || !targetPlayer.activeGadget) return;
            const gadgetId = targetPlayer.activeGadget;
            const choices = targetPlayer.gadgetUpgradeChoices[gadgetId] || {};

            if (gadgetId === 'impulse') {
                if (type === 'impulse_duration_bonus') {
                    choices.durationMultiplier = (choices.durationMultiplier || 1) * 2;
                } else if (type === 'impulse_post_speed') {
                    choices.postSpeedMultiplierBonus = (choices.postSpeedMultiplierBonus || 0) + 0.25;
                    choices.postSpeedDurationBonusMs = (choices.postSpeedDurationBonusMs || 0) + 2000;
                }
            } else if (gadgetId === 'repair') {
                if (type === 'repair_instant_heal') {
                    choices.instantHealBonus = (choices.instantHealBonus || 0) + 6;
                } else if (type === 'repair_regen_rate') {
                    choices.repairRegenIntervalReduction = (choices.repairRegenIntervalReduction || 0) + 100;
                } else if (type === 'repair_efficiency') {
                    choices.efficiencyBonus = (choices.efficiencyBonus || 0) + 1;
                }
            } else if (gadgetId === 'asteroid_belt') {
                if (type === 'asteroid_more_meteors') {
                    choices.extraMeteorCount = (choices.extraMeteorCount || 0) + 1;
                } else if (type === 'asteroid_damage_focus') {
                    choices.meteorDamageBonus = (choices.meteorDamageBonus || 0) + 2;
                } else if (type === 'asteroid_homing_matrix') {
                    choices.meteorHomingBonus = (choices.meteorHomingBonus || 0) + 1;
                }
            } else if (gadgetId === 'temporal_dilator') {
                if (type === 'temporal_duration_extend') {
                    choices.durationExtend = true;
                } else if (type === 'temporal_extreme_slowdown') {
                    choices.extremeSlowdown = true;
                } else if (type === 'temporal_speed_boost') {
                    choices.speedBoost = true;
                }
            }

            targetPlayer.gadgetUpgradeChoices[gadgetId] = choices;
            updateUI();
        }

        function activateCosmicGadget(player) {
            if (!player || !player.activeGadget || player.isDowned) return;
            const gadgetId = player.activeGadget;
            const gadget = COSMIC_GADGETS.find(g => g.id === gadgetId);
            if (!gadget) return;
            const now = Date.now();
            const cooldownMs = getGadgetCooldownMs(gadgetId);
            const lastUsed = player.gadgetLastUsed[gadgetId] || 0;
            const elapsed = now - lastUsed;
            if (elapsed < cooldownMs) {
                Sfx.play('gd_denied');
                return; // Still cooling down
            }
            Sfx.play({ impulse: 'gd_impulse', repair: 'gd_repair', asteroid_belt: 'gd_asteroid', temporal_dilator: 'gd_temporal' }[gadgetId]);
            player.gadgetLastUsed[gadgetId] = now;
            player.gadgetCooldowns[gadgetId] = cooldownMs;

            if (gadgetId === 'impulse') {
                const durationMultiplier = (player.gadgetUpgradeChoices.impulse?.durationMultiplier) || 1;
                const postSpeedBonus = (player.gadgetUpgradeChoices.impulse?.postSpeedMultiplierBonus) || 0;
                const postSpeedDurationBonusMs = (player.gadgetUpgradeChoices.impulse?.postSpeedDurationBonusMs) || 0;
                const impulseEffectDuration = Math.round(500 * durationMultiplier);

                player.gadgetState.impulseDashing = true;
                player.gadgetState.immuneShieldActive = true;
                player.gadgetState.impulseEndTime = now + impulseEffectDuration;
                player.gadgetState.impulseDashSpeed = Math.max(12, player.speed * 2.8);
                player.gadgetState.impulseDashAngle = 0;
                player.gadgetState.impulseDashDistanceRemaining = 350; // Fixed dash management distance
                player.gadgetState.impulseSpeedBoostActive = false;
                player.gadgetState.impulseSpeedBoostMultiplier = 1 + postSpeedBonus;
                player.gadgetState.impulseSpeedBoostEndTime = (postSpeedBonus > 0 || postSpeedDurationBonusMs > 0) ? now + 2000 + postSpeedDurationBonusMs : 0;

                const controls = player.controls || {};
                let dashDx = 0;
                let dashDy = 0;
                if (controls.up) dashDy -= 1;
                if (controls.down) dashDy += 1;
                if (controls.left) dashDx -= 1;
                if (controls.right) dashDx += 1;
                if (dashDx !== 0 || dashDy !== 0) {
                    player.gadgetState.impulseDashAngle = Math.atan2(dashDy, dashDx);
                } else {
                    const targetEnemy = typeof findClosestEnemy === 'function' ? findClosestEnemy(player) : null;
                    if (targetEnemy) {
                        player.gadgetState.impulseDashAngle = Math.atan2(targetEnemy.y - player.y, targetEnemy.x - player.x);
                    } else {
                        player.gadgetState.impulseDashAngle = -Math.PI / 2;
                    }
                }

                // Push nearby enemies away
                for (const enemy of enemies) {
                    if (!enemy || enemy.isDead || enemy.isBoss) continue;
                    const dx = enemy.x - player.x;
                    const dy = enemy.y - player.y;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    if (dist < 140) {
                        const pushPower = 11;
                        const angle = Math.atan2(dy, dx);
                        enemy.x += Math.cos(angle) * pushPower;
                        enemy.y += Math.sin(angle) * pushPower;
                    }
                }
                specialEffects.push({ type: 'gadget_impulse', player, x: player.x, y: player.y, radius: 132, timer: 0, duration: impulseEffectDuration, lastTrailSpawn: now });
            } else if (gadgetId === 'repair') {
                const instantHealBonus = (player.gadgetUpgradeChoices.repair?.instantHealBonus) || 0;
                const regenReduction = (player.gadgetUpgradeChoices.repair?.repairRegenIntervalReduction) || 0;
                const efficiencyBonus = (player.gadgetUpgradeChoices.repair?.efficiencyBonus) || 0;

                player.gadgetState.repairPulseActive = true;
                player.gadgetState.repairPulseEndTime = now + 3200;
                player.gadgetState.repairRegenInterval = Math.max(220, 500 - regenReduction);
                player.gadgetState.repairRegenAmount = 2 + efficiencyBonus;
                player.gadgetState.repairDamageReduction = true;
                player.gadgetState.repairDamageReductionEndTime = now + 3200;
                const instantHeal = 8 + instantHealBonus;
                player.health = Math.min(player.maxHealth, player.health + instantHeal);
                specialEffects.push({ type: 'gadget_repair', player, x: player.x, y: player.y, radius: 100, timer: 0, duration: 3200, lastPulse: now });
            } else if (gadgetId === 'asteroid_belt') {
                player.gadgetState.asteroidActive = true;
                player.gadgetState.asteroidEndTime = now + 4000;
                specialEffects.push({
                    type: 'asteroid_belt',
                    player,
                    x: player.x,
                    y: player.y,
                    radius: 160,
                    timer: 0,
                    duration: 4000,
                    spawnTimer: 0,
                    spawnInterval: 900,
                    meteorsPerWave: 3 + ((player.gadgetUpgradeChoices.asteroid_belt?.extraMeteorCount) || 0),
                    meteorDamageBonus: (player.gadgetUpgradeChoices.asteroid_belt?.meteorDamageBonus) || 0,
                    meteorHomingBonus: (player.gadgetUpgradeChoices.asteroid_belt?.meteorHomingBonus) || 0
                });
            } else if (gadgetId === 'temporal_dilator') {
                let effectDuration = 5000; // Base 5 seconds
                if (player.gadgetUpgradeChoices.temporal_dilator?.durationExtend) {
                    effectDuration += 3000; // +3 seconds upgrade
                }
                player.gadgetState.temporalDilatorActive = true;
                player.gadgetState.temporalDilatorEndTime = now + effectDuration;
                specialEffects.push({
                    type: 'temporal_dilator',
                    player,
                    x: player.x,
                    y: player.y,
                    radius: 0,
                    timer: 0,
                    duration: effectDuration
                });
            }
            updateUI();
        }

        // A newly unlocked ability fires on the next update, through the same path
        // as every later activation (which builds complete effects and projectiles)
        function activateSpecialAbilityInstantly(player, type) {
            const ability = player?.specialAbilities?.[type];
            if (ability) ability.timer = ability.interval;
        }

        const LEGENDARY_ABILITIES = [ // Renamed from legendaryAbilities to LEGENDARY_ABILITIES to avoid conflict if already defined in main script scope
            {
                id: 'venom', // Internal ID of the ability
                name: 'DISPAROS_ENVENENADOS', // Internal name of the ability in the code
                displayName: 'DISPAROS ENVENENADOS', // Name for display in the user interface (UI)
                description: '<br> A cada 4 tiros básicos, o 5º projétil libera uma poça venenosa presa ao inimigo atingido; ela causa 17 de dano a cada 0.5s por 4s e reduz a velocidade dos inimigos dentro em 50%. Se o alvo morrer, a poça continua no último ponto até expirar.<br>',
                maxLevel: 1 // Only one level
            },
            {
                id: 'ricochet_bullets',
                name: 'BALAS-RICOCHETE',
                displayName: 'BALAS-RICOCHETE',
                description: '<br> Seus projéteis básicos ricocheteiam em até 3 alvos no total, atingindo o alvo inicial e mais 2 inimigos adicionais. Esse efeito não altera as habilidades especiais.<br>',
                maxLevel: 1 // Only one level
            },
            {
                id: 'potentializer',
                name: 'POTENCIALIZADOR',
                displayName: 'POTENCIALIZADOR',
                description: '<br> Cada habilidade especial nova que você desbloqueia pela primeira vez concede +10 de dano, acumulando esse bônus até o limite de todas as habilidades do jogo.<br>',
                maxLevel: 1 // Only one level
            },
            {
                id: 'speedy_trigger',
                name: 'GATILHO VELOZ',
                displayName: 'GATILHO VELOZ',
                description: '<br> Ao acertar tiros básicos, você ganha bônus de cadência de tiro em +0.1 por acerto, acumulando até +3.5. A velocidade de ataque é limitada a 10 tiros/s. Enquanto atira, também ganha bônus de movimento de até +50%, que desaparece após 3 segundos sem disparar o tiro comum. Ao adquirir esta habilidade, você recebe +10 de munição.<br>',
                maxLevel: 1 // Only one level
            },
            {
                id: 'bomb_shots',
                name: 'TIROS-BOMBA',
                displayName: 'TIROS-BOMBA',
                description: '<br> Seus projéteis básicos explodem ao contato, causando dano em área e empurrando os inimigos atingidos. Esse efeito não altera as habilidades especiais.<br>',
                maxLevel: 1 // Only one level
            },
            {
                id: 'clone_shots',
                name: 'CLONAGEM',
                displayName: 'CLONAGEM',
                description: '<br> O atirador ganha uma arma clonada que dispara na direção oposta, criando um segundo fluxo de tiros sem mudar o efeito das habilidades especiais.<br>',
                maxLevel: 1 // Only one level
            },
            // ...adicione ou mantenha outras habilidades lendárias aqui conforme seu game.js original
        ];

        // --- Special Ability Definitions ---
        // Special abilities now have their names and display names updated.
        const SPECIAL_ABILITIES = [ // Renamed from specialAbilities to SPECIAL_ABILITIES
            {
                id: 'push',
                name: 'push', // Internal name
                displayName: 'EMPURRÃO',
                description: '<br><b>DANO:</b> dano no fim do efeito.<br><b>ESPERA:</b> 4.8s.<br>Cria uma barreira de energia que prende inimigos em uma área fixa até o efeito terminar.<br><b>PODER X:</b> dobra o tamanho da barreira e prende uma área muito maior.<br>',
                // ...
            },
            {
                id: 'plasma_explosion',
                name: 'plasma_explosion', // Internal name
                displayName: 'EXPLOSÃO DE PLASMA',
                description: '<br><b>DANO:</b> explosão e dano em área.<br><b>ESPERA:</b> 4.4s.<br>Lança uma estrela que explode ao contato, incendiando o chão e causando dano contínuo.<br><b>PODER X:</b> dispara 3 explosões adicionais em cone.<br>',
                // ...
            },
            {
                id: 'tactical_boomerang',
                name: 'tactical_boomerang', // Internal name
                displayName: 'BUMERANGUE TÁTICO',
                description: '<br><b>DANO:</b> na ida e na volta.<br><b>ESPERA:</b> 4.2s.<br>Lança bumerangues que retornam ao jogador após causar dano na ida e na volta.<br><b>PODER X:</b> os inimigos atingidos são empurrados e geram explosões ao redor.<br>',
                // ...
            },
            {
                id: 'gravitational_orb',
                name: 'gravitational_orb', // Internal name
                displayName: 'ORBE GRAVITACIONAL',
                description: '<br><b>DANO:</b> dano por contato.<br><b>ESPERA:</b> 7.0s.<br>Cria um orbe gravitacional que orbita o jogador, puxando inimigos próximos e causando dano contínuo.<br><b>PODER X:</b> gera meteoros adicionais a cada 2 segundos.<br>',
                // ...
            },
            {
                id: 'laser_slash',
                name: 'laser_slash', // Internal name
                displayName: 'CORTE LASER',
                description: '<br><b>DANO:</b> corte em arco.<br><b>ESPERA:</b> 3.0s.<br>Desliza uma lâmina de energia em um arco à frente do jogador, atingindo os inimigos em seu caminho.<br><b>PODER X:</b> executa um segundo corte rápido após 0.3 segundos.<br>',
                // ...
            },
            {
                id: 'lethal_shot',
                name: 'lethal_shot', // Internal name
                displayName: 'TIRO LETAL',
                description: '<br><b>DANO:</b> projétil perfurante.<br><b>ESPERA:</b> 4.2s.<br>Dispara um tiro perfurante que atravessa inimigos e cura 1 de vida por alvo atingido, com +1 de cura a cada nível.<br><b>PODER X:</b> dispara 3 tiros adicionais em direções cardeais.<br>',
                // ...
            },
            {
                id: 'tornado_grenade',
                name: 'tornado_grenade', // Internal name
                displayName: 'GRANADA VORTEX',
                description: '<br><b>DANO:</b> dano ao longo do tempo.<br><b>ESPERA:</b> 6.6s + 3.1s retorno.<br>Arremessa uma granada que cria um vórtice de energia capaz de puxar inimigos e causar dano contínuo.<br><b>PODER X:</b> lança uma segunda granada oposta.<br>',
                // ...
            },
            {
                id: 'zap',
                name: 'zap', // Internal name
                displayName: 'ZAP',
                description: '<br><b>DANO:</b> choque elétrico em cadeia.<br><b>ESPERA:</b> 3.3s.<br>Libera um raio que ricocheteia entre os inimigos, atingindo vários alvos em sequência.<br><b>PODER X:</b> paralisa os inimigos atingidos.<br>',
                // ...
            },
            // ...adicione ou mantenha outras habilidades especiais aqui conforme seu original game.js
        ];

        const COSMIC_GADGETS = [
            {
                id: 'impulse',
                displayName: 'IMPULSO',
                description: 'Avança com escudo energético, empurrando inimigos próximos para ganhar espaço.'
            },
            {
                id: 'repair',
                displayName: 'REPAROS TÉCNICOS',
                description: 'Regenera saúde e reduz o dano recebido por alguns segundos.'
            },
            {
                id: 'asteroid_belt',
                displayName: 'CINTURÃO DE ASTERÓIDES',
                description: 'Invoca detritos espaciais que empurram inimigos e causam caos ao redor.'
            },
            {
                id: 'temporal_dilator',
                displayName: 'DILATADOR TEMPORAL',
                description: 'Por 5 segundos, inimigos e projéteis são desacelerados drasticamente enquanto você se move normalmente.'
            }
        ];

        const GADGET_UPGRADE_POOLS = {
            impulse: [
                {
                    id: 'impulse_duration_bonus',
                    name: 'DURAÇÃO DO IMPULSO',
                    description: '<br> Duplica a duração do IMPULSO.',
                    color: '#00FFFF'
                },
                {
                    id: 'impulse_post_speed',
                    name: 'VELOCIDADE PÓS-IMPULSO',
                    description: '<br> Concede +25% de velocidade por 2 segundos após o fim do dash.',
                    color: '#00FFFF'
                }
            ],
            repair: [
                {
                    id: 'repair_instant_heal',
                    name: 'REPARO IMEDIATO',
                    description: '<br> Cura instantânea adicional ao ativar o reparo.',
                    color: '#7CFC00'
                },
                {
                    id: 'repair_regen_rate',
                    name: 'REGENERAÇÃO RÁPIDA',
                    description: '<br> Aumenta a frequência de regeneração durante o reparo.',
                    color: '#7CFC00'
                },
                {
                    id: 'repair_efficiency',
                    name: 'PROTOCOLO AVANÇADO',
                    description: '<br> Cada pulso de reparo cura ainda mais.',
                    color: '#7CFC00'
                }
            ],
            asteroid_belt: [
                {
                    id: 'asteroid_more_meteors',
                    name: 'MÉTEOROS EXTRAS',
                    description: '<br> Gera um meteoro adicional a cada onda de impacto.',
                    color: '#FFD700'
                },
                {
                    id: 'asteroid_damage_focus',
                    name: 'IMPACTO PRECISO',
                    description: '<br> Aumenta o dano causado por cada meteoro.',
                    color: '#FFD700'
                },
                {
                    id: 'asteroid_homing_matrix',
                    name: 'MATRIZ DE HOMEM',
                    description: '<br> Melhora a precisão de rastreamento dos meteoros.',
                    color: '#FFD700'
                }
            ],
            temporal_dilator: [
                {
                    id: 'temporal_duration_extend',
                    name: 'DURAÇÃO ESTENDIDA',
                    description: '<br> Aumenta a duração do efeito em +3 segundos.',
                    color: '#FF1493'
                },
                {
                    id: 'temporal_extreme_slowdown',
                    name: 'TRAVAMENTO EXTREMO',
                    description: '<br> Inimigos param completamente. Seus projéteis de habilidade ficam 50% mais lentos.',
                    color: '#FF1493'
                },
                {
                    id: 'temporal_speed_boost',
                    name: 'VELOCIDADE FANTASMAGÓRICA',
                    description: '<br> Você se move 75% mais rápido durante o efeito.',
                    color: '#FF1493'
                }
            ]
        };

        // --- Example of how you can access and display names ---
        // This function is an example of how you would use 'displayName' to show the ability name.
        function getAbilityDisplayName(abilityId) {
            // Check in SPECIAL_ABILITIES first
            const foundSpecialAbility = SPECIAL_ABILITIES.find(ability => ability.id === abilityId);
            if (foundSpecialAbility) {
                return foundSpecialAbility.displayName;
            }

            // If not found in SPECIAL_ABILITIES, check in LEGENDARY_ABILITIES
            const foundLegendaryAbility = LEGENDARY_ABILITIES.find(ability => ability.id === abilityId);
            if (foundLegendaryAbility) {
                return foundLegendaryAbility.displayName;
            }

            const foundGadget = COSMIC_GADGETS.find(g => g.id === abilityId);
            if (foundGadget) {
                return foundGadget.displayName;
            }

            return 'Habilidade Desconhecida';
        }

        function getGadgetDisplayName(gadgetId) {
            const gadget = COSMIC_GADGETS.find(g => g.id === gadgetId);
            return gadget ? gadget.displayName : 'BUGIGANGA';
        }

        function getGadgetCooldownMs(gadgetId) {
            return BALANCE.gadgetCooldownMs[gadgetId] || BALANCE.defaultGadgetCooldownMs;
        }

        function getTemporalDilatorSpeedMultiplier() {
            // Check if any player has temporal_dilator active
            for (const player of players) {
                if (player.gadgetState.temporalDilatorActive && Date.now() < player.gadgetState.temporalDilatorEndTime) {
                    const hasExtremeSlowdown = player.gadgetUpgradeChoices.temporal_dilator?.extremeSlowdown;
                    return hasExtremeSlowdown ? 0 : 0.25; // 0 if extreme, 0.25 (75% slowdown) otherwise
                }
            }
            return 1; // No slowdown if effect not active
        }

        function isTemporalDilatorExtreme() {
            // Check if any player has temporal_dilator with extreme slowdown upgrade
            for (const player of players) {
                if (player.gadgetState.temporalDilatorActive && Date.now() < player.gadgetState.temporalDilatorEndTime) {
                    return player.gadgetUpgradeChoices.temporal_dilator?.extremeSlowdown || false;
                }
            }
            return false;
        }

        function getProjectileTemporalSpeedMultiplier(projectileType) {
            // Projectiles with type 'basic' are not affected by temporal_dilator
            if (projectileType === 'basic') {
                return 1;
            }
            // Check if any player has temporal_dilator active
            for (const player of players) {
                if (player.gadgetState.temporalDilatorActive && Date.now() < player.gadgetState.temporalDilatorEndTime) {
                    const hasExtremeSlowdown = player.gadgetUpgradeChoices.temporal_dilator?.extremeSlowdown;
                    const has50PercentSlowdown = hasExtremeSlowdown ? 0.5 : 0.25; // 50% slower if extreme, 75% slower otherwise
                    return has50PercentSlowdown;
                }
            }
            return 1; // No slowdown if effect not active
        }

        function getGadgetCooldownFill(player) {
            if (!player || !player.activeGadget) return 1;
            const gadgetId = player.activeGadget;
            const cooldownMs = getGadgetCooldownMs(gadgetId);
            const lastUsed = player.gadgetLastUsed[gadgetId] || 0;
            if (upgradeSelectionMenuVisible && player._gadgetMenuPauseStartTime) {
                const elapsed = player._gadgetMenuPauseStartTime - lastUsed;
                return Math.min(1, Math.max(0, elapsed / cooldownMs));
            }
            const elapsed = Date.now() - lastUsed;
            return Math.min(1, Math.max(0, elapsed / cooldownMs));
        }

        // Modified legendaryToDisplayDescription to remove level information
        function legendaryToDisplayDescription(abilityId, currentLevel) {
            const ability = LEGENDARY_ABILITIES.find(a => a.id === abilityId);
            if (!ability) return '';

            const abilityColor = getAbilityColor(abilityId);
            return colorizeAbilityDescriptionText(ability.description, abilityColor);
        }

        // Compute effective shot interval (ms) including fixed bonus shots/sec from legendaries
        function getEffectiveShotInterval(player) {
            if (!player) return player ? player.shotInterval : 1000;
            const baseInterval = Math.max(30, player.shotInterval || 600);
            const baseShotsPerSec = 1000 / baseInterval;
            let bonus = 0;
            if (player.legendaryAbilitiesLevels && player.legendaryAbilitiesLevels.speedy_trigger > 0) {
                const now = Date.now();
                if (player.speedyTriggerLastAttackTime && now - player.speedyTriggerLastAttackTime <= 3000) {
                    bonus = Math.min(3.5, player.speedyTriggerBonusShotsPerSec || 0);
                } else {
                    resetSpeedyTriggerBonuses(player);
                }
            }
            const effectiveShotsPerSec = Math.min(10.0, baseShotsPerSec + bonus);
            return Math.max(16, Math.floor(1000 / effectiveShotsPerSec));
        }

        // Fire rate shown in the HUD and on the final screen (respects the 10/s cap)
        function getShotsPerSecondText(player) {
            return `${(1000 / getEffectiveShotInterval(player)).toFixed(1)}/s`;
        }

        function applyLegendaryCommand(type, targetPlayer = upgradingPlayer) {
            if (!targetPlayer) return;

            // Increment the level to mark it as acquired (level will be 1 after picking)
            targetPlayer.legendaryAbilitiesLevels[type]++;
            Sfx.play('lg_acquire');

            // Apply fixed effects, ignoring 'level - 1' scaling
            if (type === 'venom') {
                targetPlayer.trailEnabled = true;
                targetPlayer.trailDuration = 3000; // Fixed 3 seconds
            } else if (type === 'ricochet_bullets') {
                targetPlayer.ricochetBulletsEnabled = true;
            } else if (type === 'speedy_trigger') {
                resetSpeedyTriggerBonuses(targetPlayer);
                targetPlayer.maxAmmo += 10;
                targetPlayer.ammo = Math.min(targetPlayer.maxAmmo, targetPlayer.ammo + 10);

            } else if (type === 'bomb_shots') {
                targetPlayer.bombShotsEnabled = true;
            } else if (type === 'clone_shots') {
            }
            targetPlayer.updateSpecialAbilityDamages(); // Recalculate damage after legendary levels might affect it
            updateUI();
        }

        // Modified endGameSession to accept type of session end
        // Effects that follow their owner and must stop when the owner is downed
        const OWNER_BOUND_EFFECTS = ['gadget_impulse', 'gadget_repair', 'asteroid_belt', 'temporal_dilator', 'gravitational_orb', 'laser_slash'];

        // Solo: running out of health ends the match. Co-op: the player is downed
        // and the match is lost only when everyone is down.
        function onPlayerHealthDepleted(player) {
            if (victoryPendingMs > 0) return;
            if (players.length < 2) {
                Sfx.play('player_defeat');
                endGameSession('defeat');
                return;
            }
            player.isDowned = true;
            player.reviveProgress = 0;
            player.timesDowned++;
            Sfx.play('player_downed');
            HitFx.playerDowned(player);
            player.invincible = false;
            player.invincibleOverrideMs = 0;
            Object.assign(player.status, { paralyzed: false, slowed: false, poisoned: false, pushVelocityX: 0, pushVelocityY: 0 });
            Object.keys(player.gadgetState).forEach((key) => {
                if (typeof player.gadgetState[key] === 'boolean') player.gadgetState[key] = false;
            });
            player.boomerangLaunchQueue = [];
            specialEffects = specialEffects.filter((effect) => !(effect.player === player && OWNER_BOUND_EFFECTS.includes(effect.type)));
            if (players.every((other) => other.isDowned)) {
                endGameSession('defeat');
                return;
            }
            updateUI();
        }

        function revivePlayer(player, partner) {
            player.isDowned = false;
            player.reviveProgress = 0;
            player.health = Math.ceil(player.maxHealth * BALANCE.coop.reviveHealthFraction);
            player.invincible = true;
            player.invincibleTimer = 0;
            player.invincibleOverrideMs = BALANCE.coop.reviveInvulnerabilityMs;
            if (player.pendingKillHeal) {
                player.pendingKillHeal = false;
                player.health = Math.min(player.maxHealth, player.health + BALANCE.killHeal.amount);
            }
            partner.revivesGiven++;
            Sfx.play('player_revive');
            HitFx.playerRevived(player);
            updateUI();
        }

        function updateCoopRevive(deltaTime) {
            for (const player of players) {
                if (!player.isDowned) continue;
                const partner = players.find((other) => other !== player && !other.isDowned &&
                    distance(player.x, player.y, other.x, other.y) <= BALANCE.coop.reviveRadius);
                if (!partner) {
                    player.reviveProgress = 0;
                    continue;
                }
                const secondsBefore = Math.floor(player.reviveProgress / 1000);
                player.reviveProgress += deltaTime;
                const seconds = Math.floor(player.reviveProgress / 1000);
                if (seconds > secondsBefore && player.reviveProgress < BALANCE.coop.reviveMs) Sfx.play('revive_tick', { pitch: seconds * 2 });
                if (player.reviveProgress >= BALANCE.coop.reviveMs) revivePlayer(player, partner);
            }
        }

        function setDownedHud(panelId, nameId, player) {
            document.getElementById(nameId).textContent = player.isDowned ? `${player.name} (CAÍDO)` : player.name;
            document.getElementById(panelId).classList.toggle('player-downed', player.isDowned);
        }

        function endGameSession(type) {
            Game.end(type);
        }

        // Modified displayFinalStats to use sessionEndT
        // Modified displayFinalStats to use sessionEndType
        function displayFinalStats(sessionEndType) {
            debugLog('displayFinalStats called.');
            gameRunning = false;
            gamePaused = true;
            hideGameUI();
            hideConfirmEndSessionMenu();

            const finalScreenTitle = document.getElementById('final-screen-title');
            if (sessionEndType === 'defeat') {
                finalScreenTitle.textContent = 'GAME OVER';
                finalScreenTitle.style.color = '#B22222'; /* Firebrick red */
                finalScreenTitle.style.textShadow = '4px 4px 0 #B22222';
            } else if (sessionEndType === 'victory') {
                finalScreenTitle.textContent = 'FIM DE JOGO'; // Changed to FIM DE JOGO
                finalScreenTitle.style.color = '#00FF00'; /* Green */
                finalScreenTitle.style.textShadow = '4px 4px 0 #0A6B0A';
            } else if (sessionEndType === 'end_session') {
                finalScreenTitle.textContent = 'SESSÃO ENCERRADA';
                finalScreenTitle.style.color = '#FFD700'; /* Gold */
                finalScreenTitle.style.textShadow = '4px 4px 0 #7A4A00';
            }


            const seconds = Math.floor(gameTime / 1000);
            const minutes = Math.floor(seconds / 60);
            const remainingSeconds = seconds % 60;

            document.getElementById('final-time').textContent =
                `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;

            document.getElementById('final-enemies').textContent = enemiesDefeated;
            document.getElementById('final-wave').textContent = waveLevel === 50 && finalBossDefeated ? '50 (FINAL)' : waveLevel; // Display 50 (FINAL) for final boss defeat

            const finalPlayerStatsContainer = document.getElementById('final-player-stats');
            finalPlayerStatsContainer.innerHTML = ''; // Clear previous stats

            players.forEach(player => {
                const playerStatsDiv = document.createElement('div');
                playerStatsDiv.classList.add('player-final-stats');
                
                let playerAbilitiesHtml = '';
                for (const abilityId in player.specialAbilities) {
                    const ability = player.specialAbilities[abilityId];
                    if (ability.level > 0) {
                        const levelText = ability.level === ability.maxLevel ? 'Nvl.Max' : `Nv.${ability.level}`;
                        const abilityTextStyle = abilityId === 'gravitational_orb' ? 'color: #FF8C00; text-shadow: -1px -1px 0 #331800, 1px -1px 0 #331800, -1px 1px 0 #331800, 1px 1px 0 #331800; margin-bottom: 3px;' : `color: ${getAbilityColor(abilityId)}; margin-bottom: 3px;`;
                        playerAbilitiesHtml += `
                            <div class="ability-item" style="${abilityTextStyle}">
                                <div class="ability-icon" style="background-color: ${getAbilityColor(abilityId)};"></div>
                                ${getAbilityDisplayName(abilityId)} ${levelText}
                            </div>
                        `;
                    }
                }
                 for (const legendaryAbilityId in player.legendaryAbilitiesLevels) {
                    if (player.legendaryAbilitiesLevels[legendaryAbilityId] > 0) {
                        const legendaryTextStyle = legendaryAbilityId === 'gravitational_orb' ? 'color: #FF8C00; text-shadow: -1px -1px 0 #331800, 1px -1px 0 #331800, -1px 1px 0 #331800, 1px 1px 0 #331800; margin-bottom: 3px;' : `color: ${getAbilityColor(legendaryAbilityId)}; margin-bottom: 3px;`;
                        playerAbilitiesHtml += `
                            <div class="ability-item" style="${legendaryTextStyle}">
                                <div class="ability-icon" style="background-color: ${getAbilityColor(legendaryAbilityId)};"></div>
                                ${getAbilityDisplayName(legendaryAbilityId)}
                            </div>
                        `;
                    }
                }

                playerStatsDiv.innerHTML = `
                    <h3>${escapeHTML(player.name.toUpperCase())}</h3>
                    <div>NÍVEL ATINGIDO: ${player.level}</div>
                    <div>DANO: ${player.damage}${(player.potentializerBonusDamage || 0) > 0 ? ` (+${player.potentializerBonusDamage})` : ''}</div>
                    <div>VELOCIDADE: ${player.speed.toFixed(1)}</div>
                    <div>VELOCIDADE DE TIRO: ${getShotsPerSecondText(player)}</div>
                    <div>INIMIGOS DERROTADOS: ${player.kills}</div>
                    ${players.length > 1 ? `<div>VEZES ABATIDO: ${player.timesDowned}</div><div>REANIMAÇÕES: ${player.revivesGiven}</div>` : ''}
                    <div class="player-final-abilities">HABILIDADES: ${playerAbilitiesHtml || '<span style="color: #aaa;">Nenhuma</span>'}</div>
                `;
                finalPlayerStatsContainer.appendChild(playerStatsDiv);
            });

            document.getElementById('game-over').style.display = 'flex';
            debugLog('Final stats displayed.');
        }

        function showPauseMenu() {
            debugLog('showPauseMenu called.');
            Game.pause();
            Sfx.setPaused(true);
            document.getElementById('pause-menu').style.display = 'flex';
            hideGameUI();
        }

        function hidePauseMenu() {
            debugLog('hidePauseMenu called.');
            Game.resume();
            Sfx.setPaused(false);
            document.getElementById('pause-menu').style.display = 'none';
            showGameUI();
        }

        function showConfirmEndSessionMenu() {
            debugLog('showConfirmEndSessionMenu called.');
            gamePaused = true;
            document.getElementById('confirm-end-session-menu').style.display = 'flex';
        }

        function hideConfirmEndSessionMenu() {
            debugLog('hideConfirmEndSessionMenu called.');
            document.getElementById('confirm-end-session-menu').style.display = 'none';
        }

        function handleWindowResize() {
            positionPauseButton();
            debugLog('Window resized.');
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            // Players use world coordinates: clamp to the world, not to the viewport
            players.forEach(player => {
                player.x = Math.max(player.radius, Math.min(worldWidth - player.radius, player.x));
                player.y = Math.max(player.radius, Math.min(worldHeight - player.radius, player.y));
            });
        }
        window.addEventListener('resize', handleWindowResize);

        // Modificação no window.onload para mostrar a tela de título primeiro
        window.onload = () => {
            debugLog('Window loaded. Showing title screen.');
            showTitleScreen();
            initPlayerPreviews();
            // Ensure initial volume is set for all audio elements
            const initialVolume = musicVolumeSlider.value;
            mainMenuMusic.volume = initialVolume;
            gameMusic.volume = initialVolume;
            gameOverMusic.volume = initialVolume;
            // Load opt-in saved settings (if any) and apply them
            loadSettings();
            // Also update button states initially
            updateMusicButtonsState();
        };