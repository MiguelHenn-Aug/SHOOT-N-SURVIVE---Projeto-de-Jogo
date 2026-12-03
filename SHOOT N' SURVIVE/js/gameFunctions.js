// Game settings
        const canvas = document.getElementById('gameCanvas');
        const ctx = canvas.getContext('2d');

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
        let expOrbs = [];
        let ammoDrops = [];
        let ammoDropTimer = 0;
        const AMMO_DROP_INTERVAL = 4000; // Spawn ammo drop every 4 seconds
        const MAX_AMMO_DROPS_SINGLE = 3;
        const MAX_AMMO_DROPS_MULTI = 5;
        function getMaxAmmoDrops() {
            return players.length > 1 ? MAX_AMMO_DROPS_MULTI : MAX_AMMO_DROPS_SINGLE;
        }
        let specialEffects = [];
        // Floating damage popups that persist after enemy death
        let floatingDamagePopups = [];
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
        let enemiesDefeatedSinceLastPotion = 0;
        let enemiesDefeated = 0; // total kills in the session (reset in startGame)
        let gameTime = 0; // advanced by the game timer (reset in startGame)
        let lastTime = 0;
        let upgradeSelectionMenuVisible = false;
        let upgradingPlayer = null;
        let waveLevel = 1;
        let waveTimer = 0;
        let waveDuration = 30000; // Waves last less (more action)
        let bossSpawned = false;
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
        const PROJECTILE_SPREAD_ANGLE = 0.03; // More focused

        // Global variables to track boomerang drone animation state
        let tactic_boomerangAnimationState = 0;
        const tactic_BOOMERANG_ROTATION_SPEED = 0.18; // Slightly faster rotation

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

        function drawGalaxyBackground() {
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;

            // Space background gradient
            const bgGradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
            bgGradient.addColorStop(0, '#03010a');
            bgGradient.addColorStop(0.3, '#08041a');
            bgGradient.addColorStop(0.65, '#0f0828');
            bgGradient.addColorStop(1, '#020108');
            ctx.fillStyle = bgGradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            const screenCenterX = canvas.width / 2;
            const screenCenterY = canvas.height / 2;

            // Draw subtle twinkling stars across the map
            let decorativeStarIndex = 0;
            for (const star of galaxyStars) {
                if (reduceEffects && (decorativeStarIndex++ & 1)) continue; // REDUZIR EFEITOS: draw only half of the decorative stars
                const px = ((star.worldX - cameraX) * star.parallax) + screenCenterX;
                const py = ((star.worldY - cameraY) * star.parallax) + screenCenterY;
                const twinklePhase = Math.sin((backgroundAnimationTime / 1200) + star.twinkle) * 0.35 + 0.65;
                const opacity = Math.max(0.12, Math.min(0.9, star.brightness * twinklePhase));
                ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
                ctx.beginPath();
                ctx.arc(px, py, star.radius, 0, Math.PI * 2);
                ctx.fill();
            }

            // Screen-aligned stars ensure the whole canvas feels filled, even at the borders
            for (const star of screenStars) {
                if (reduceEffects && (decorativeStarIndex++ & 1)) continue;
                const opacity = Math.max(0.06, Math.min(0.7, star.brightness * (Math.sin((backgroundAnimationTime / 1400) + star.twinkle) * 0.3 + 0.7)));
                ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
                ctx.beginPath();
                ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
                ctx.fill();
            }


            if (backgroundVariant === 'planet' && bigGalaxy) {
                const gx = ((bigGalaxy.worldX - cameraX) * bigGalaxy.parallax) + screenCenterX;
                const gy = ((bigGalaxy.worldY - cameraY) * bigGalaxy.parallax) + screenCenterY;
                const baseRadius = bigGalaxy.radius;
                const ringAngle = -0.18;

                // Planet glow and subtle atmosphere
                const planetAtmosphere = ctx.createRadialGradient(gx, gy, baseRadius * 0.15, gx, gy, baseRadius * 1.8);
                planetAtmosphere.addColorStop(0, 'rgba(236, 244, 255, 0.22)');
                planetAtmosphere.addColorStop(0.65, 'rgba(26, 18, 45, 0.08)');
                planetAtmosphere.addColorStop(1, 'rgba(6, 4, 12, 0)');
                ctx.fillStyle = planetAtmosphere;
                ctx.beginPath();
                ctx.arc(gx, gy, baseRadius * 1.6, 0, Math.PI * 2);
                ctx.fill();

                // Main planet body
                const planetGradient = ctx.createRadialGradient(gx - baseRadius * 0.22, gy - baseRadius * 0.18, baseRadius * 0.18, gx, gy, baseRadius);
                planetGradient.addColorStop(0, '#fff0db');
                planetGradient.addColorStop(0.35, '#e5cab2');
                planetGradient.addColorStop(0.75, '#b39269');
                planetGradient.addColorStop(1, '#7c593c');
                ctx.fillStyle = planetGradient;
                ctx.beginPath();
                ctx.arc(gx, gy, baseRadius, 0, Math.PI * 2);
                ctx.fill();

                // Surface bands and cloud streaks
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
                ctx.lineWidth = 6;
                for (let band = 0; band < 4; band++) {
                    const bandOffset = -0.4 + band * 0.25;
                    ctx.beginPath();
                    ctx.ellipse(gx, gy + baseRadius * bandOffset, baseRadius * (0.88 - band * 0.06), baseRadius * 0.18, -0.14, 0, Math.PI * 2);
                    ctx.stroke();
                }

                ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
                for (let i = 0; i < 10; i++) {
                    const angle = i * (Math.PI * 2 / 10) + (i % 2) * 0.5;
                    const x = gx + Math.cos(angle) * baseRadius * (0.35 + i * 0.02);
                    const y = gy + Math.sin(angle) * baseRadius * 0.2;
                    ctx.beginPath();
                    ctx.ellipse(x, y, baseRadius * 0.05, baseRadius * 0.01, angle, 0, Math.PI * 2);
                    ctx.fill();
                }

                // Shaded atmospheric fleck
                ctx.fillStyle = 'rgba(20, 10, 10, 0.14)';
                ctx.beginPath();
                ctx.ellipse(gx + baseRadius * 0.28, gy - baseRadius * 0.12, baseRadius * 0.34, baseRadius * 0.12, -0.2, 0, Math.PI * 2);
                ctx.fill();

                // Ring shadows and details
                ctx.save();
                ctx.translate(gx, gy);
                ctx.rotate(ringAngle);

                const ringColors = [
                    'rgba(210, 190, 160, 0.22)',
                    'rgba(220, 200, 170, 0.16)',
                    'rgba(180, 150, 120, 0.1)'
                ];

                for (let ringIndex = 0; ringIndex < 3; ringIndex++) {
                    ctx.strokeStyle = ringColors[ringIndex];
                    ctx.lineWidth = 12 - ringIndex * 3;
                    ctx.beginPath();
                    ctx.ellipse(0, 0, baseRadius * (1.65 + ringIndex * 0.18), baseRadius * 0.45, ringAngle, 0, Math.PI * 2);
                    ctx.stroke();
                }

                ctx.lineWidth = 2;
                ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
                for (let offset = -2; offset <= 2; offset++) {
                    ctx.beginPath();
                    ctx.ellipse(0, 0, baseRadius * (1.55 + offset * 0.08), baseRadius * 0.4, -0.18, 0, Math.PI * 2);
                    ctx.stroke();
                }

                ctx.restore();

                for (let i = 0; i < 18; i++) {
                    const angle = i * (Math.PI * 2 / 18) + (backgroundAnimationTime / 900) * (i % 2 === 0 ? 1 : -1);
                    const x = gx + Math.cos(angle) * baseRadius * (0.55 + (i % 3) * 0.05);
                    const y = gy + Math.sin(angle) * baseRadius * (0.55 + (i % 3) * 0.03);
                    ctx.fillStyle = `rgba(255, 255, 255, ${0.05 + Math.sin(backgroundAnimationTime / 800 + i) * 0.02})`;
                    ctx.beginPath();
                    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else if (backgroundVariant === 'galaxy') {
                const gx = screenCenterX;
                const gy = screenCenterY * 0.78;
                const galaxyRadius = Math.min(canvas.width, canvas.height) * 0.58;

                // Galaxy core glow with more color
                const galaxyGlow = ctx.createRadialGradient(gx, gy, galaxyRadius * 0.05, gx, gy, galaxyRadius * 1.0);
                galaxyGlow.addColorStop(0, 'rgba(255, 255, 220, 0.85)');
                galaxyGlow.addColorStop(0.2, 'rgba(255, 180, 220, 0.45)');
                galaxyGlow.addColorStop(0.45, 'rgba(180, 140, 255, 0.24)');
                galaxyGlow.addColorStop(1, 'rgba(12, 8, 28, 0)');
                ctx.fillStyle = galaxyGlow;
                ctx.beginPath();
                ctx.arc(gx, gy, galaxyRadius * 1.0, 0, Math.PI * 2);
                ctx.fill();

                // Galaxy arms
                ctx.save();
                ctx.translate(gx, gy);
                ctx.rotate((backgroundAnimationTime / 12000) % (Math.PI * 2));

                for (let arm = 0; arm < 3; arm++) {
                    const armAngle = arm * (Math.PI * 2 / 3);
                    const armPath = new Path2D();
                    armPath.moveTo(0, 0);
                    for (let t = 0; t <= 1.0; t += 0.06) {
                        const radius = galaxyRadius * (0.18 + t * 0.52);
                        const offset = Math.sin(t * Math.PI * 4) * galaxyRadius * 0.07;
                        const x = Math.cos(armAngle) * radius - Math.sin(armAngle) * offset;
                        const y = Math.sin(armAngle) * radius + Math.cos(armAngle) * offset * 0.28;
                        if (t === 0) armPath.moveTo(x, y);
                        else armPath.lineTo(x, y);
                    }
                    ctx.strokeStyle = `rgba(255, 190, 220, ${0.14 + 0.05 * Math.sin(backgroundAnimationTime / 1200 + arm)})`;
                    ctx.lineWidth = 24;
                    ctx.stroke(armPath);
                }
                ctx.restore();

                // Galaxy inner glow ring
                ctx.save();
                ctx.translate(gx, gy);
                ctx.rotate(-0.22);
                const innerRing = ctx.createLinearGradient(-galaxyRadius * 0.75, 0, galaxyRadius * 0.75, 0);
                innerRing.addColorStop(0, 'rgba(255, 140, 210, 0.10)');
                innerRing.addColorStop(0.5, 'rgba(255, 255, 220, 0.22)');
                innerRing.addColorStop(1, 'rgba(120, 90, 240, 0.08)');
                ctx.strokeStyle = innerRing;
                ctx.lineWidth = 40;
                ctx.beginPath();
                ctx.ellipse(0, 0, galaxyRadius * 0.85, galaxyRadius * 0.16, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();

                // Bright galaxy center
                const coreGlow = ctx.createRadialGradient(gx, gy, 0, gx, gy, galaxyRadius * 0.14);
                coreGlow.addColorStop(0, 'rgba(255, 255, 240, 1)');
                coreGlow.addColorStop(0.2, 'rgba(255, 215, 225, 0.9)');
                coreGlow.addColorStop(0.5, 'rgba(240, 180, 255, 0.35)');
                coreGlow.addColorStop(1, 'rgba(240, 180, 255, 0)');
                ctx.fillStyle = coreGlow;
                ctx.beginPath();
                ctx.arc(gx, gy, galaxyRadius * 0.24, 0, Math.PI * 2);
                ctx.fill();

                // Add a few subtle planets in the galaxy
                const galaxyPlanetsCount = 5;
                for (let i = 0; i < galaxyPlanetsCount; i++) {
                    const orbitRadius = galaxyRadius * (0.28 + i * 0.08);
                    const angle = i * (Math.PI * 2 / galaxyPlanetsCount) + backgroundAnimationTime / 1800;
                    const px = gx + Math.cos(angle) * orbitRadius;
                    const py = gy + Math.sin(angle) * orbitRadius * 0.45;
                    const planetRadius = 8 + i * 2;
                    const planetColor = i % 2 === 0 ? '#f7d6ff' : '#b2e0ff';
                    ctx.fillStyle = planetColor;
                    ctx.beginPath();
                    ctx.arc(px, py, planetRadius, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
                    ctx.lineWidth = 1.4;
                    ctx.stroke();
                }

                // Add clustered star dust in the galaxy
                for (let i = 0; i < 30; i++) {
                    const spiral = i / 30;
                    const angle = spiral * Math.PI * 5 + backgroundAnimationTime / 450;
                    const radius = galaxyRadius * (0.18 + spiral * 0.42);
                    const x = gx + Math.cos(angle) * radius * (0.9 + spiral * 0.12);
                    const y = gy + Math.sin(angle) * radius * (0.34 + spiral * 0.08);
                    const starSize = 0.9 + Math.random() * 1.4;
                    const alpha = 0.22 + Math.random() * 0.28;
                    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
                    ctx.beginPath();
                    ctx.arc(x, y, starSize, 0, Math.PI * 2);
                    ctx.fill();
                }
            } else if (backgroundVariant === 'blackhole') {
                const gx = screenCenterX;
                const gy = screenCenterY * 0.82;
                const radius = Math.min(canvas.width, canvas.height) * 0.16;

                // Outer black hole halo
                const halo = ctx.createRadialGradient(gx, gy, radius * 0.25, gx, gy, radius * 2.8);
                halo.addColorStop(0, 'rgba(255, 255, 200, 0.14)');
                halo.addColorStop(0.4, 'rgba(210, 160, 255, 0.08)');
                halo.addColorStop(1, 'rgba(10, 8, 18, 0)');
                ctx.fillStyle = halo;
                ctx.beginPath();
                ctx.arc(gx, gy, radius * 2.8, 0, Math.PI * 2);
                ctx.fill();

                // Accretion disk
                ctx.save();
                ctx.translate(gx, gy);
                ctx.rotate(backgroundAnimationTime / 1800);
                for (let band = 0; band < 5; band++) {
                    const bandRadius = radius * (1.1 + band * 0.18);
                    const bandAlpha = 0.18 - band * 0.03;
                    ctx.strokeStyle = `rgba(255, ${140 - band * 20}, ${0 + band * 5}, ${bandAlpha})`;
                    ctx.lineWidth = 16 - band * 2;
                    ctx.beginPath();
                    ctx.ellipse(0, 0, bandRadius, bandRadius * 0.28, -0.25, 0, Math.PI * 2);
                    ctx.stroke();
                }
                ctx.restore();

                // Black hole core
                const coreGradient = ctx.createRadialGradient(gx, gy, 0, gx, gy, radius);
                coreGradient.addColorStop(0, 'rgba(20, 20, 30, 0.0)');
                coreGradient.addColorStop(0.25, 'rgba(10, 10, 15, 0.35)');
                coreGradient.addColorStop(0.6, 'rgba(3, 3, 5, 0.88)');
                coreGradient.addColorStop(1, 'rgba(0, 0, 0, 1)');
                ctx.fillStyle = coreGradient;
                ctx.beginPath();
                ctx.arc(gx, gy, radius, 0, Math.PI * 2);
                ctx.fill();

                // Light ring around the black hole
                ctx.strokeStyle = 'rgba(240, 220, 255, 0.55)';
                ctx.lineWidth = 5;
                ctx.beginPath();
                ctx.arc(gx, gy, radius * 0.98, 0, Math.PI * 2);
                ctx.stroke();

                // Warped lens stars around the black hole
                for (let i = 0; i < 24; i++) {
                    const angle = i * (Math.PI * 2 / 24) + backgroundAnimationTime / 700;
                    const pRadius = radius * (1.6 + Math.sin(angle * 3) * 0.15);
                    const x = gx + Math.cos(angle) * pRadius;
                    const y = gy + Math.sin(angle) * pRadius * 0.35;
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
                    ctx.beginPath();
                    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            // Soft nebula haze for depth
            const hazeGradient = ctx.createRadialGradient(screenCenterX, screenCenterY, canvas.width * 0.18, screenCenterX, screenCenterY, canvas.width * 0.8);
            hazeGradient.addColorStop(0, 'rgba(100, 110, 165, 0.06)');
            hazeGradient.addColorStop(0.6, 'rgba(20, 10, 40, 0.12)');
            hazeGradient.addColorStop(1, 'rgba(5, 3, 12, 0.45)');
            ctx.fillStyle = hazeGradient;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.restore();
        }

        // Helper function to fire basic projectiles

        // Helper function to fire basic projectiles
        function fireBasicProjectiles(player, baseAngle, isDuplicateProjectile = false) {
            // A volley (including the CLONAGEM copy) never exceeds 5 projectiles
            const shotCount = Math.min(player.projectileCount, 5);
            if (!isDuplicateProjectile) {
                if (player.ammo <= 0) {
                    return false;
                }
                player.ammo = Math.max(0, player.ammo - 1);
            }

            let finalDamage = player.damage;
            
            let projectileRicochet_bulletsMaxTargets = 0;
            if (player.ricochet_bulletsEnabled) {
                // Fixed ricochet_bullets targets for Ricochet Bullets (Legendary Ability)
                projectileRicochet_bulletsMaxTargets = 3; // Initial hit + 2 extra targets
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
                    ricochet_bulletsEnabled: player.ricochet_bulletsEnabled,
                    maxRicochet_bulletss: projectileRicochet_bulletsMaxTargets,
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
                    targetX = canvas.width - originalProjectileInfo.initialTargetX;
                    targetY = canvas.height - originalProjectileInfo.initialTargetY;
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

            // Base fixed damage values for each special ability.
            // The hierarchy from highest to lowest is: TIRO LETAL, EXPLOSÃO DE PLASMA,
            // BUMERANGUE TÁTICO, EMPURRÃO, GRANADA VORTEX, ZAP.
            const baseDamageByAbility = {
                letal_shot: 35,
                plasma_explosion: 20,
                tactic_boomerang: 17,
                gravitational_orb: 4,
                laser_slash: 15,
                push: 20,
                tornado_grenade: 7,
                zap: 13
            };

            const baseDamage = baseDamageByAbility[abilityType];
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
                    options = Array.from(activeMenuElement.querySelectorAll('.menu-option, .menu-button, .file-input, #music-volume'));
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
                } else if (activeMenuElement.id === 'music-menu' && options[selectedMenuOptionIndex] && options[selectedMenuOptionIndex].id === 'music-volume') {
                    // Handle volume control with A/D or Left/Right arrows
                    if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
                        e.preventDefault();
                        let currentVolume = parseFloat(musicVolumeSlider.value);
                        musicVolumeSlider.value = Math.max(0, currentVolume - 0.1).toFixed(1);
                        musicVolumeSlider.dispatchEvent(new Event('input')); // Trigger input event
                    } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
                        e.preventDefault();
                        let currentVolume = parseFloat(musicVolumeSlider.value);
                        musicVolumeSlider.value = Math.min(1, currentVolume + 0.1).toFixed(1);
                        musicVolumeSlider.dispatchEvent(new Event('input')); // Trigger input event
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
                        case 'upgrade-selection-menu':
                            hideUpgradeSelectionMenu();
                            gamePaused = false;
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
                    } else {
                        showPauseMenu();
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
        function updateSelectedMenuOption(options) {
            options.forEach((option, index) => {
                option.classList.remove('selected');
                // Remove focus from input elements when navigating with keys
                if (option.tagName === 'INPUT' && (option.type === 'file' || option.type === 'text' || option.type === 'range')) {
                    option.blur();
                }
            });
            if (options[selectedMenuOptionIndex]) {
                options[selectedMenuOptionIndex].classList.add('selected');
                // Ensure the selected option is visible if the menu is scrollable
                options[selectedMenuOptionIndex].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }
        }

        // Function to reset and set up menu navigation when a menu is shown
        function setupMenuNavigation(menuElement) {
            currentActiveMenu = menuElement;
            selectedMenuOptionIndex = 0; // Default to first option

            // Add mouseover listeners to update selected index on mouse move
            const options = Array.from(menuElement.querySelectorAll('.menu-option, .menu-button, .upgrade-option-item, .file-input, .name-input, #music-volume'));
            options.forEach((option, index) => {
                option.addEventListener('mouseover', () => {
                    selectedMenuOptionIndex = index;
                    updateSelectedMenuOption(options);
                });
                // Remove mouseout to avoid issues when transitioning from mouse to keyboard
                option.addEventListener('mouseout', () => {
                    option.classList.remove('selected');
                });
            });
            updateSelectedMenuOption(options.filter(option => 
                option.offsetParent !== null && !option.disabled && (option.tagName !== 'INPUT' || (option.type !== 'text' && option.type !== 'file'))
            ));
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
            loadPlayerImage(event, 'player1');
        });

        player2ImageInput.addEventListener('change', (event) => {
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
        const persistCheckbox = document.getElementById('persist-settings-checkbox');

        function collectSettings() {
            return {
                volume: Math.max(0, Math.min(1, parseFloat(musicVolumeSlider.value) || 0)),
                musicEnabled: toggleMusicButton.textContent === 'DESLIGAR MÚSICA',
                player1Name: sanitizePlayerName(player1CustomName, 1),
                player2Name: sanitizePlayerName(player2CustomName, 2),
                highContrast: document.body.classList.contains('high-contrast'),
                hudLarge: document.body.classList.contains('hud-large'),
                reduceEffects: reduceEffects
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
            persistCheckbox.checked = true;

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
            updateMusicButtonsState();
        }

        persistCheckbox.addEventListener('change', () => {
            persistSettingsEnabled = persistCheckbox.checked;
            if (persistSettingsEnabled) {
                saveSettings();
            } else {
                clearSavedSettings();
            }
        });


        function loadPlayerImage(event, playerNum) {
            const file = event.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const img = new Image();
                    img.onload = () => {
                        if (playerNum === 'player1') {
                            player1Image = img;
                            player1Preview.src = e.target.result;
                            // CYAN outline for Player 1 with image
                            player1Preview.classList.add('player1-border'); 
                            player1Preview.classList.remove('player2-border');
                            player1Preview.style.display = 'block';
                            if (players[0]) players[0].image = player1Image;
                        } else if (playerNum === 'player2') {
                            player2Image = img;
                            player2Preview.src = e.target.result;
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
                gamePaused = false;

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

        function startGame() {
            debugLog('startGame called.');
            hideAllMenus();
            showGameUI();

            players = [];
            players.push(new Player(
                canvas.width / 2 - (singlePlayer ? 0 : 50),
                canvas.height / 2,
                // Player 1: CYAN BLUE, light blue outline
                'rgba(0, 255, 255, 0.8)', 
                controls.player1,
                sanitizePlayerName(player1CustomName, 1),
                player1Image
            ));

            if (!singlePlayer) {
                players.push(new Player(
                    canvas.width / 2 + 50,
                    canvas.height / 2,
                    // Player 2: PURPLE, deep pink outline
                    'rgba(128, 0, 128, 0.8)', 
                    controls.player2,
                    sanitizePlayerName(player2CustomName, 2),
                    player2Image
                ));
            }

                // Apply pre-start equipment selection: set chosen special ability to level 5
                try {
                    if (players[0]) {
                        const choice = prestartEquipment.p1;
                        if (!choice || choice === 'random' || !players[0].specialAbilities[choice]) {
                            // pick random common ability from player's available specials
                            const commons = Object.keys(players[0].specialAbilities).filter(id => id && (SPECIAL_ABILITIES || []).some(sa => sa.id === id));
                            const pick = commons[Math.floor(Math.random() * commons.length)];
                            if (pick && players[0].specialAbilities[pick]) {
                                players[0].specialAbilities[pick].level = 5;
                                syncSpecialAbilityDerivedStats(players[0], pick);
                            }
                        } else {
                            players[0].specialAbilities[choice].level = 5;
                            syncSpecialAbilityDerivedStats(players[0], choice);
                        }
                        players[0].activeGadget = prestartEquipment.p1Gadget && prestartEquipment.p1Gadget !== 'random' ? prestartEquipment.p1Gadget : null;
                        if (!players[0].activeGadget) {
                            const randomGadget = COSMIC_GADGETS[Math.floor(Math.random() * COSMIC_GADGETS.length)];
                            players[0].activeGadget = randomGadget ? randomGadget.id : null;
                        }
                        if (players[0].activeGadget) {
                            const gadgetCooldown = getGadgetCooldownMs(players[0].activeGadget);
                            players[0].gadgetLastUsed[players[0].activeGadget] = Date.now() - gadgetCooldown;
                            players[0].gadgetCooldowns[players[0].activeGadget] = 0;
                        }
                        players[0].updateSpecialAbilityDamages();
                    }
                    if (!singlePlayer && players[1]) {
                        const choice2 = prestartEquipment.p2;
                        if (!choice2 || choice2 === 'random' || !players[1].specialAbilities[choice2]) {
                            const commons = Object.keys(players[1].specialAbilities).filter(id => id && (SPECIAL_ABILITIES || []).some(sa => sa.id === id));
                            const pick2 = commons[Math.floor(Math.random() * commons.length)];
                            if (pick2 && players[1].specialAbilities[pick2]) {
                                players[1].specialAbilities[pick2].level = 5;
                                syncSpecialAbilityDerivedStats(players[1], pick2);
                            }
                        } else {
                            players[1].specialAbilities[choice2].level = 5;
                            syncSpecialAbilityDerivedStats(players[1], choice2);
                        }
                        players[1].activeGadget = prestartEquipment.p2Gadget && prestartEquipment.p2Gadget !== 'random' ? prestartEquipment.p2Gadget : null;
                        if (!players[1].activeGadget) {
                            const randomGadget = COSMIC_GADGETS[Math.floor(Math.random() * COSMIC_GADGETS.length)];
                            players[1].activeGadget = randomGadget ? randomGadget.id : null;
                        }
                        if (players[1].activeGadget) {
                            const gadgetCooldown = getGadgetCooldownMs(players[1].activeGadget);
                            players[1].gadgetLastUsed[players[1].activeGadget] = Date.now() - gadgetCooldown;
                            players[1].gadgetCooldowns[players[1].activeGadget] = 0;
                        }
                        players[1].updateSpecialAbilityDamages();
                    }
                } catch (e) {
                    console.warn('Error applying prestart equipment:', e);
                }

            enemies = [];
            projectiles = [];
            particles = [];
            expOrbs = [];
            ammoDrops = [];
            ammoDropTimer = 0;
            specialEffects = [];
            enemySpawnTimer = 0;
            enemySpawnInterval = 700; // Wave 1 spawns every 0.7 seconds
            currentEnemiesPerBatch = 1;
            currentWaveEnemyCount = getWaveEnemyCount(1);
            enemiesSpawnedThisWave = 0;
            enemiesDefeatedThisWave = 0;
            waveClearTimer = 0;
            showWaveClearedText = false;
            
            gameTime = 0;
            enemiesDefeated = 0;
            enemiesDefeatedSinceLastPotion = 0;
            gameRunning = true;
            gamePaused = false; // Ensure game is not paused when starting
            waveLevel = 1;
            waveTimer = 0;
            waveDuration = 35000; // Reset wave duration for new game to 35s
            bossSpawned = false;
            bossCount = 0; // NEW: Reset boss count for new game
            finalBossDefeated = false; // Reset final boss flag

            playDefaultMusic('game'); // Play game music when starting

            updateUI();
            document.getElementById('wave-level').textContent = waveLevel;

            // Start the game timer interval
            if (gameTimerIntervalId) {
                clearInterval(gameTimerIntervalId);
            }
            gameTimerIntervalId = setInterval(() => {
                if (!gamePaused) {
                    gameTime += 1000; // Increment gameTime by 1 second (1000 ms)
                    updateTimeUI();
                }
            }, 1000); // Update every 1 second

            lastTime = Date.now();
            // Initialize world and camera for the new game
            worldWidth = canvas.width * 3;
            worldHeight = canvas.height * 3;
            // Position players roughly in the center of the world
            cameraX = (players[0].x + (players[1]?.x || players[0].x)) / 2;
            cameraY = (players[0].y + (players[1]?.y || players[0].y)) / 2;
            updateCamera();
            window.worldWidth = worldWidth;
            window.worldHeight = worldHeight;

            debugLog('startGame: players=', players.length, 'enemySpawnInterval=', enemySpawnInterval, 'world=', worldWidth, 'x', worldHeight);
            if (enemies.length === 0 && waveLevel < 50) {
                spawnEnemy();
            }

            // Initialize starfield and background variant
            backgroundAnimationTime = 0;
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

            // No comets or asteroids are used in this refined background.

            debugLog('Game started. gameRunning:', gameRunning, 'gamePaused:', gamePaused);
            requestAnimationFrame(gameLoop);
        }

        function resetGame() {
            debugLog('resetGame called.');
            gameRunning = false;
            if (gameTimerIntervalId) {
                clearInterval(gameTimerIntervalId); // Clear the timer when resetting
                gameTimerIntervalId = null;
            }
            players = [];
            enemies = [];
            projectiles = [];
            particles = [];
            expOrbs = [];
            specialEffects = [];
            currentEnemiesPerBatch = 1;
            currentWaveEnemyCount = 0;
            enemiesSpawnedThisWave = 0;
            enemiesDefeatedThisWave = 0;
            waveClearTimer = 0;
            showWaveClearedText = false;
            bossCount = 0; // Reset boss count
            finalBossDefeated = false; // Reset final boss flag

            // Stop any custom music and ensure default music for menu plays next
            stopAllMusic();
            
            // Reset UI for time if not already handled
            document.getElementById('game-time').textContent = '00:00';
            document.getElementById('enemies-defeated').textContent = '0';
            document.getElementById('wave-level').textContent = '1';
            debugLog('Game reset. gameRunning:', gameRunning, 'gamePaused:', gamePaused);
        }

        function gameLoop() {
            // debugLog('Game loop running. gameRunning:', gameRunning, 'gamePaused:', gamePaused); // Too much spam, enable if needed
            if (!gameRunning) {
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

            requestAnimationFrame(gameLoop);
        }

        function update(deltaTime) {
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
                if (waveClearTimer >= 1400) {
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
                            updateUI();
                        }
                        break;
                    }
                }
            }

            for (const player of players) {
                player.update(deltaTime);
            }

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

                // Remove projectiles that go far outside the current viewport, EXCEPT tactic_boomerangs, tornado_grenade_launcher and zap after its first hit
                const MARGIN = 200; // allow some offscreen persistence
                if (projectile.type !== 'tactic_boomerang' && projectile.type !== 'tornado_grenade_launcher' && !(projectile.type === 'zap' && projectile.targetsHitCount > 0)) {
                    if (projectile.x < window.viewLeft - MARGIN ||
                        projectile.x > window.viewRight + MARGIN ||
                        projectile.y < window.viewTop - MARGIN ||
                        projectile.y > window.viewBottom + MARGIN) {
                        removedThisFrame = true;
                    }
                }

                // Handle specific projectile types
                const projectileTemporalMultiplier = getProjectileTemporalSpeedMultiplier(projectile.type);
                if (projectile.type === 'tactic_boomerang') {
                    // Boomerang logic (doesn't return on hit, only on max distance)
                    if (!projectile.returning) {
                        const adjustedSpeed = projectile.speed * projectileTemporalMultiplier;
                        projectile.x += Math.cos(projectile.angle) * adjustedSpeed;
                        projectile.y += Math.sin(projectile.angle) * adjustedSpeed;
                        projectile.currentDistance = distance(projectile.initialX, projectile.initialY, projectile.x, projectile.y);
                        if (projectile.currentDistance >= projectile.maxDistance) {
                            projectile.returning = true;
                            projectile.returnTargetX = projectile.player.x;
                            projectile.returnTargetY = projectile.player.y;
                            // Reset enemiesHit when tactic_boomerang starts returning so it can hit them again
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
                            if (projectile.player && projectile.player.specialAbilities && projectile.player.specialAbilities.tactic_boomerang) {
                                const playerBoomerangsRemaining = projectiles.some(other =>
                                    other !== projectile &&
                                    other.type === 'tactic_boomerang' &&
                                    other.player === projectile.player
                                );
                                if (!playerBoomerangsRemaining) {
                                    projectile.player.specialAbilities.tactic_boomerang.lastReturnTime = now;
                                }
                            }
                        }
                    }
                    projectile.rotation = (projectile.rotation + tactic_BOOMERANG_ROTATION_SPEED) % (Math.PI * 2); // Keep rotating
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
                            const enemyDied = enemy.takeDamage(projectile.damage); // Use projectile.damage here
                            projectile.enemiesHit.add(enemy.id); // Add enemy to the hit list
                            enemy.lastHitProjectileColor = projectile.color; // Store color for death effect

                            // VENOM / DISPAROS ENVENENADOS: Legendary ability changed behavior.
                            // Only create one poison pool per venomous shot volley, on the first projectile that actually hits an enemy.
                            if (projectile.isBasicProjectile && projectile.player.legendaryAbilitiesLevels.venom > 0 && projectile.isVenomousShot && projectile.venomVolleyToken !== null) {
                                const owner = projectile.player;
                                if (owner.lastVenomPoolAppliedVolleyToken !== projectile.venomVolleyToken) {
                                    owner.lastVenomPoolAppliedVolleyToken = projectile.venomVolleyToken;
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
                                owner.speedyTriggerBonusShotsPerSec = Math.min(3.5, (owner.speedyTriggerBonusShotsPerSec || 0) + 0.1);
                            }

                            // --- Projectile specific hit behavior (removal or continued action) ---
                            if (projectile.type === 'explosive') {
                                specialEffects.push({ type: 'plasma_explosion', x: projectile.x, y: projectile.y, radius: (projectile.player.specialAbilities.plasma_explosion.baseRadius * 0.35 * (1 + 0.15 * projectile.player.specialAbilities.plasma_explosion.level)), damage: projectile.damage, timer: 0, duration: 300, player: projectile.player });
                                specialEffects.push({ type: 'plasma', x: projectile.x, y: projectile.y, radius: (projectile.player.specialAbilities.plasma_explosion.baseRadius * 0.35 * (1 + 0.15 * projectile.player.specialAbilities.plasma_explosion.level)), damage: calculateSpecialAbilityDamage(projectile.player, 'plasma_area'), timer: 0, duration: projectile.player.specialAbilities.plasma_explosion.baseDuration + (projectile.player.specialAbilities.plasma_explosion.level - 1) * 1000, player: projectile.player, damageInterval: 500, lastDamageTime: now, hitEnemies: new Set() });
                                removedThisFrame = true; // Explosive projectiles always disappear on hit
                            } else if (projectile.type === 'meteor') {
                                const enemyDied = enemy.takeDamage(projectile.damage);
                                if (enemyDied) {
                                    enemy.isDead = true;
                                    handleEnemyDefeat(enemy, projectile.player);
                                }
                                removedThisFrame = true;
                            } else if (projectile.type === 'zap') {
                                // ZAP ricochet logic
                                projectile.targetsHitCount++;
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
                            } else if (projectile.type === 'letal_shot') {
                                if (projectile.player && projectile.player.health > 0) {
                                    const letalHealAmount = 1 + Math.max(0, (projectile.player.specialAbilities?.letal_shot?.level || 1) - 1);
                                    projectile.player.health = Math.min(projectile.player.maxHealth, projectile.player.health + letalHealAmount);
                                }
                                // These types are NOT removed on hit; they continue to pierce/return.
                                // If the enemy died, the letal_shot projectile still continues
                                if (enemyDied) {
                                    // No additional 'removedThisFrame = true' here for these types
                                    // if an enemy dies, they just keep going.
                                } else {
                                    // If not dead and still letal_shot, do nothing to removedThisFrame
                                }
                            } else if (projectile.type === 'tactic_boomerang') {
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
                                    const explosionDamage = calculateSpecialAbilityDamage(projectile.player, 'tactic_boomerang') * 0.5; // Half of boomerang's damage for explosion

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
                            } else if (projectile.isBasicProjectile && projectile.ricochet_bulletsEnabled) {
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

                                if (projectile.targetsHitCount < projectile.maxRicochet_bulletss && nextTarget) {
                                    // Ricochet to the next target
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
                            if (projectile.isBasicProjectile && projectile.player && projectile.player.bomb_shotsEnabled) {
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
            const MAX_EXPORBS = 80;

            if (projectiles.length > MAX_PROJECTILES) projectiles.length = MAX_PROJECTILES;
            if (particles.length > MAX_PARTICLES) particles.length = MAX_PARTICLES;
            if (specialEffects.length > MAX_SPECIAL_EFFECTS) specialEffects.length = MAX_SPECIAL_EFFECTS;
            if (expOrbs.length > MAX_EXPORBS) expOrbs.length = MAX_EXPORBS;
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

                        if (distance < player.radius + enemy.radius) {
                            player.takeDamage(Math.floor(enemy.damage)); // Ensure damage applied to player is integer
                            updateUI();
                        }
                    }
                }
            }

            for (let i = expOrbs.length - 1; i >= 0; i--) {
                const orb = expOrbs[i];

                let closestPlayer = null;
                let minDist = Infinity;

                for (const player of players) {
                    if (player.health > 0) {
                        const dx = player.x - orb.x;
                        const dy = player.y - orb.y; // Corrected to dx and dy for proper distance calculation
                        const dist = Math.sqrt(dx * dx + dy * dy);

                        if (dist < minDist) {
                            minDist = dist;
                            closestPlayer = player;
                        }
                    }
                }

                if (closestPlayer) {
                    const angle = Math.atan2(closestPlayer.y - orb.y, closestPlayer.x - orb.x);
                    orb.x += Math.cos(angle) * 5;
                    orb.y += Math.sin(angle) * 5;

                    const dx = closestPlayer.x - orb.x;
                    const dy = closestPlayer.y - orb.y;
                    const distance = Math.sqrt(dx * dx + dy * dy);

                    if (distance < closestPlayer.radius + orb.radius) {
                        if (orb.type === 'exp') {
                            closestPlayer.gainExp(orb.value);
                        } else if (orb.type === 'healthPotion') {
                            closestPlayer.health = Math.min(closestPlayer.maxHealth, closestPlayer.health + orb.value);
                        }
                        expOrbs.splice(i, 1);
                        updateUI();
                    }
                }
            }
            // Update tactic_boomerang animation state outside of individual projectile update loop
            tactic_boomerangAnimationState = (tactic_boomerangAnimationState + tactic_BOOMERANG_ROTATION_SPEED) % (Math.PI * 2);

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
                        effect.hitEnemies.clear(); 
                    }
                } else if (effect.type === 'tornado_grenade') {
                    if (now - effect.lastDamageTime >= 500) {
                        effect.lastDamageTime = now;
                        effect.hitEnemies.clear();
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
                        for (let j = enemies.length - 1; j >= 0; j--) {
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
            for (let i = floatingDamagePopups.length - 1; i >= 0; i--) {
                const p = floatingDamagePopups[i];
                p.timer += deltaTime;
                if (p.timer >= (p.duration || 700)) {
                    floatingDamagePopups.splice(i, 1);
                }
            }
            // plasma_Explosion visual effect is handled inside the projectile hit logic.
            // Boss plasma_explosion visual effect is handled in handleEnemyDefeat.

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

            if (waveLevel === 50) {
                debugLog("Onda 50 alcançada! Preparando-se para O SENHOR DO CAOS.");
                currentWaveEnemyCount = 0;
                enemySpawnInterval = Infinity;
                enemies = [];
                projectiles = [];
                expOrbs = [];
                specialEffects = [];
                document.getElementById('wave-level').textContent = "CHEFE FINAL";
                spawnEnemy(true, 'chaosLord');
                bossSpawned = true;
                updateDifficultyIndicator();
                return;
            }

            currentWaveEnemyCount = getWaveEnemyCount(waveLevel);
            if (waveLevel >= 5) {
                enemySpawnInterval = 500; // Waves 5+ spawn faster and in small bursts
                currentEnemiesPerBatch = 4;
            } else if (waveLevel >= 2) {
                enemySpawnInterval = 600; // Waves 2-4 spawn slightly faster than wave 1
                currentEnemiesPerBatch = 2;
            } else {
                enemySpawnInterval = 700; // Wave 1 starts more slowly
                currentEnemiesPerBatch = 1;
            }

            if (waveLevel % 5 === 0) {
                bossCount++;
                spawnEnemy(true);
            }

            document.getElementById('wave-level').textContent = waveLevel;
            updateDifficultyIndicator();
        }

        function getWaveEnemyCount(level) {
            const isTwoPlayer = !singlePlayer;
            const baseCount = isTwoPlayer ? 17 : 12;
            return Math.ceil(baseCount * Math.pow(1.1, level - 1));
        }

        function spawnEnemy(isBoss = false, forcedTheme = null) {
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

            let chosenAngle = 0;
            for (let attempt = 0; attempt < maxAttempts; attempt++) {
                const angle = Math.random() * Math.PI * 2;
                chosenAngle = angle;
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
                if (roll < 0.50) {
                    subtype = 'normal';
                } else if (roll < 0.75) {
                    subtype = 'tank';
                } else {
                    subtype = 'fragil';
                }
            }

            // Compute a tangential velocity so the enemy orbits briefly around the anchor before homing
            let initialVel = { vx: 0, vy: 0 };
            let spawnOrbitDuration = 0;
            if (!isBoss) {
                // Tangential (perpendicular) direction to vector from anchor to spawn
                const orbitSpeedBase = 1.0 + Math.random() * 1.2; // base tangential speed
                const waveSpeedFactor = 1 + Math.min(0.35, waveLevel * 0.01);
                const orbitSpeed = orbitSpeedBase * waveSpeedFactor * (GAME_SCALE_FACTOR * 0.6);
                initialVel.vx = -Math.sin(chosenAngle) * orbitSpeed;
                initialVel.vy = Math.cos(chosenAngle) * orbitSpeed;
                spawnOrbitDuration = 700 + Math.floor(Math.random() * 900); // 700-1600 ms
            }

            // Return true if enemy was successfully added to the array
            enemies.push(new Enemy(x, y, isBoss, subtype, forcedTheme, initialVel, spawnOrbitDuration));
            debugLog(`Spawned enemy: ${isBoss ? 'Boss' : 'Normal'} (Subtype: ${subtype}, Theme: ${forcedTheme || 'N/A'}) at (${x.toFixed(0)}, ${y.toFixed(0)})`);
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
            enemiesDefeated++;
            playerWhoKilled.kills++;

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
                // Reduction of 65% in boss death plasma explosion radius
                const plasma_explosionRadius = (enemy.radius * 3 * 0.35); // 65% reduction
                const plasma_explosionDamage = 100;

                specialEffects.push({
                    type: 'bossDeathDamage',
                    x: enemy.x,
                    y: enemy.y,
                    radius: plasma_explosionRadius,
                    timer: 0,
                    duration: 800,
                });

                for (const targetEnemy of enemies) {
                    // Check if the targetEnemy is already marked as dead
                    if (targetEnemy !== enemy && !targetEnemy.isDead) {
                        const dx = enemy.x - targetEnemy.x;
                        const dy = enemy.y - targetEnemy.y; // Corrected to dx and dy for proper distance calculation
                        const distanceToTarget = Math.sqrt(dx * dx + dy * dy);

                        if (distanceToTarget < plasma_explosionRadius + targetEnemy.radius) {
                            const targetEnemyDied = targetEnemy.takeDamage(Math.floor(plasma_explosionDamage)); // Ensure damage is integer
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

            if (playerWhoKilled && playerWhoKilled.health > 0 && playerWhoKilled.kills === 35) {
                playerWhoKilled.health = Math.min(playerWhoKilled.maxHealth, playerWhoKilled.health + 15);
                updateUI();
            }

            // Only level up player if the enemy was a boss and was actually killed by a player
            if (enemy.isBoss && playerWhoKilled && enemy.health <= 0) {
                // If it's the final boss, mark it as defeated and end the game
                if (enemy.theme === 'chaosLord') {
                    finalBossDefeated = true;
                    endGameSession('victory'); // End game with victory state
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

        function draw() {
            // debugLog('Draw called.'); // Uncomment this if canvas drawing issues persist.
            ctx.setTransform(1, 0, 0, 1, 0, 0); // Reset any previous transform before drawing
            ctx.globalCompositeOperation = 'source-over';
            ctx.globalAlpha = 1;
            ctx.imageSmoothingEnabled = false;
            drawGalaxyBackground();

            // Prepare world-to-screen transform based on camera
            ctx.save();
            ctx.translate(Math.floor(canvas.width / 2 - cameraX), Math.floor(canvas.height / 2 - cameraY));

            // Removed meteor boundary chain to keep the world focused on galaxy and planets.

            for (const effect of specialEffects) {
                if (effect.type === 'push') {
                    const progress = Math.min(1, effect.distanceTraveled / Math.max(1, effect.maxDistance));
                    const alpha = 0.88 * (1 - progress);
                    const pulse = 1 + Math.sin(effect.timer / 140) * 0.06;
                    const stretch = 1 + Math.sin(effect.timer / 180) * 0.035;
                    const displayLength = effect.barrierLength * stretch;
                    const barrierHalf = displayLength / 2;
                    const thickness = effect.barrierHalfThickness;
                    const displayThickness = thickness * pulse;

                    ctx.save();
                    ctx.translate(effect.x, effect.y);
                    ctx.rotate(effect.direction);

                    ctx.shadowBlur = 18;
                    ctx.shadowColor = `rgba(180, 90, 255, ${alpha * 0.55})`;

                    ctx.fillStyle = `rgba(135, 50, 220, ${alpha * 0.46})`;
                    ctx.fillRect(-barrierHalf, -displayThickness, displayLength, displayThickness * 2);

                    ctx.strokeStyle = `rgba(215, 130, 255, ${alpha})`;
                    ctx.lineWidth = Math.max(4, displayThickness * 0.55);
                    ctx.strokeRect(-barrierHalf, -displayThickness, displayLength, displayThickness * 2);

                    ctx.fillStyle = `rgba(235, 180, 255, ${alpha * 0.24})`;
                    ctx.fillRect(-barrierHalf, -displayThickness * 0.35, displayLength, displayThickness * 0.7);

                    ctx.restore();
                } else if (effect.type === 'gadget_impulse') {
                    const progress = Math.min(1, effect.timer / effect.duration);
                    const alpha = 0.9 * (1 - progress);
                    const shieldRadius = effect.player ? effect.player.radius * 3.2 : effect.radius;
                    const pulse = 1 + Math.sin(effect.timer / 160) * 0.08;

                    ctx.save();
                    if (effect.player) {
                        ctx.translate(effect.player.x, effect.player.y);
                    } else {
                        ctx.translate(effect.x, effect.y);
                    }

                    ctx.shadowBlur = 20;
                    ctx.shadowColor = `rgba(100, 190, 255, ${alpha * 0.72})`;
                    ctx.strokeStyle = `rgba(130, 230, 255, ${alpha})`;
                    ctx.lineWidth = 6;
                    ctx.beginPath();
                    ctx.arc(0, 0, shieldRadius * pulse, 0, Math.PI * 2);
                    ctx.stroke();

                    ctx.fillStyle = `rgba(80, 180, 255, ${alpha * 0.16})`;
                    ctx.beginPath();
                    ctx.arc(0, 0, shieldRadius * 0.88 * pulse, 0, Math.PI * 2);
                    ctx.fill();

                    for (let i = 0; i < 12; i++) {
                        const angle = i * (Math.PI * 2 / 12) + effect.timer / 220;
                        const x = Math.cos(angle) * shieldRadius * 0.92 * pulse;
                        const y = Math.sin(angle) * shieldRadius * 0.92 * pulse;
                        ctx.fillStyle = `rgba(170, 235, 255, ${alpha * 0.65})`;
                        ctx.beginPath();
                        ctx.arc(x, y, 3 + Math.cos(effect.timer / 110 + i) * 1.2, 0, Math.PI * 2);
                        ctx.fill();
                    }

                    ctx.restore();
                } else if (effect.type === 'gadget_repair') {
                    const progress = Math.min(1, effect.timer / effect.duration);
                    const alpha = 0.75 * (1 - progress);
                    const ringRadius = (effect.radius || 100) * (0.94 + Math.sin(effect.timer / 180) * 0.04);

                    ctx.save();
                    if (effect.player) {
                        ctx.translate(effect.player.x, effect.player.y);
                    } else {
                        ctx.translate(effect.x, effect.y);
                    }

                    ctx.strokeStyle = `rgba(120, 255, 160, ${alpha})`;
                    ctx.lineWidth = 5;
                    ctx.setLineDash([10, 8]);
                    ctx.beginPath();
                    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.setLineDash([]);

                    ctx.fillStyle = `rgba(120, 255, 160, ${alpha * 0.14})`;
                    ctx.beginPath();
                    ctx.arc(0, 0, ringRadius * 0.6, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.shadowBlur = 18;
                    ctx.shadowColor = `rgba(135, 255, 180, ${alpha * 0.65})`;
                    ctx.fillStyle = `rgba(135, 255, 180, ${alpha * 0.1})`;
                    ctx.beginPath();
                    ctx.arc(0, 0, ringRadius * 1.05, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.shadowBlur = 0;
                    ctx.restore();
                } else if (effect.type === 'asteroid_belt') {
                    const progress = Math.min(1, effect.timer / effect.duration);
                    const alpha = 0.82 * (1 - progress);
                    const radius = effect.radius || 160;
                    const orbitPulse = 1 + Math.sin(effect.timer / 150) * 0.065;

                    ctx.save();
                    if (effect.player) {
                        ctx.translate(effect.player.x, effect.player.y);
                    } else {
                        ctx.translate(effect.x, effect.y);
                    }

                    ctx.strokeStyle = `rgba(225, 205, 145, ${alpha * 0.9})`;
                    ctx.lineWidth = 4;
                    ctx.beginPath();
                    ctx.arc(0, 0, radius * 0.92 * orbitPulse, 0, Math.PI * 2);
                    ctx.stroke();

                    ctx.fillStyle = `rgba(255, 245, 210, ${alpha * 0.16})`;
                    ctx.beginPath();
                    ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
                    ctx.fill();

                    for (let i = 0; i < 7; i++) {
                        const angle = i * (Math.PI * 2 / 7) + effect.timer / 190;
                        const orbitR = radius * 0.9 * orbitPulse;
                        const x = Math.cos(angle) * orbitR;
                        const y = Math.sin(angle) * orbitR;
                        const size = 7 + Math.sin(effect.timer / 90 + i) * 1.8;
                        ctx.fillStyle = `rgba(190, 175, 130, ${alpha})`;
                        ctx.beginPath();
                        ctx.arc(x, y, size, 0, Math.PI * 2);
                        ctx.fill();
                    }
                    ctx.restore();
                } else if (effect.type === 'plasma_explosion') {
                    const progress = effect.timer / effect.duration;
                    const alpha = 0.9 * (1 - progress); // Increased alpha for more solid fire
                    const currentRadius = effect.radius * (1 + progress * 1.5); // Expand faster and further

                    ctx.save();
                    ctx.translate(effect.x, effect.y);
                    ctx.rotate(backgroundAnimationTime / 900 + progress * 2.2);

                    // Main fiery core - most intense, yellow-white
                    ctx.fillStyle = `rgba(255, 240, 0, ${alpha * 0.95})`; // Brighter yellow-white center
                    ctx.beginPath();
                    ctx.arc(0, 0, currentRadius * 0.28, 0, Math.PI * 2);
                    ctx.fill();

                    // Middle fiery layer - bright orange
                    ctx.fillStyle = `rgba(255, 165, 0, ${alpha * 0.75})`; // Bright Orange
                    ctx.beginPath();
                    ctx.arc(0, 0, currentRadius * 0.58, 0, Math.PI * 2);
                    ctx.fill();

                    // Outer fiery layer - vibrant red
                    ctx.fillStyle = `rgba(255, 69, 0, ${alpha * 0.55})`; // Vibrant Red (Orange-Red)
                    ctx.beginPath();
                    ctx.arc(0, 0, currentRadius, 0, Math.PI * 2);
                    ctx.fill();

                    // Pixelated rotating fire bits
                    const particleCount = 32; // More particles for a denser fire effect
                    const pixelSize = 3; // For pixelated fire
                    for (let i = 0; i < particleCount; i++) {
                        const angle = i * (Math.PI * 2 / particleCount) + backgroundAnimationTime / 300;
                        const pDist = currentRadius * 0.5 + Math.sin(backgroundAnimationTime / 600 + i) * 4;
                        const particleAlpha = (0.3 + Math.random() * 0.4) * alpha;
                        let fireParticleColor;
                        const randColor = Math.random();
                        if (randColor < 0.33) {
                            fireParticleColor = `rgba(255, 255, 180, ${particleAlpha})`; // Yellow
                        } else if (randColor < 0.66) {
                            fireParticleColor = `rgba(255, 150, 40, ${particleAlpha})`; // Orange
                        } else {
                            fireParticleColor = `rgba(255, 80, 0, ${particleAlpha})`; // Red
                        }
                        ctx.fillStyle = fireParticleColor;
                        ctx.fillRect(Math.cos(angle) * pDist - pixelSize / 2, Math.sin(angle) * pDist - pixelSize / 2, pixelSize, pixelSize);
                    }

                    // Add a twinkling ring of stars around
                    ctx.strokeStyle = `rgba(255, 210, 120, ${alpha * 0.45})`;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.arc(0, 0, currentRadius * 1.2, 0, Math.PI * 2);
                    ctx.stroke();

                    ctx.shadowBlur = 0; // Reset shadow
                    ctx.restore(); // Restore context after drawing plasma_explosion
                } else if (effect.type === 'meteor_explosion') {
                    const progress = effect.timer / effect.duration;
                    const alpha = 0.95 * (1 - progress);
                    const currentRadius = effect.radius * (0.6 + progress * 1.6);

                    ctx.save();
                    ctx.translate(effect.x, effect.y);
                    // Bright core
                    ctx.fillStyle = `rgba(255, 200, 80, ${alpha * 0.95})`;
                    ctx.beginPath();
                    ctx.arc(0, 0, currentRadius * 0.2, 0, Math.PI * 2);
                    ctx.fill();

                    // Orange flash
                    ctx.fillStyle = `rgba(255, 140, 0, ${alpha * 0.8})`;
                    ctx.beginPath();
                    ctx.arc(0, 0, currentRadius * 0.7, 0, Math.PI * 2);
                    ctx.fill();

                    // Outer ring
                    ctx.fillStyle = `rgba(255, 90, 20, ${alpha * 0.6})`;
                    ctx.beginPath();
                    ctx.arc(0, 0, currentRadius, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.restore();
                } else if (effect.type === 'bossDeathDamage') {
                    const progress = effect.timer / effect.duration;
                    const alpha = 1 - progress;
                    // Current radius should be based on initial boss radius or a fixed large radius
                    const currentRadius = effect.radius * (1 + progress * 2); // Expanding for visual effect

                    ctx.fillStyle = `rgba(255, 255, 150, ${alpha * 0.8})`;
                    ctx.beginPath();
                    ctx.arc(effect.x, effect.y, currentRadius * 0.3, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.fillStyle = `rgba(255, 69, 0, ${alpha * 0.7})`;
                    ctx.beginPath();
                    ctx.arc(effect.x, effect.y, currentRadius, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.strokeStyle = `rgba(255, 0, 0, ${alpha})`;
                    ctx.lineWidth = 5 * (1 - progress);
                    ctx.beginPath();
                    ctx.arc(effect.x, effect.y, currentRadius * 0.8, 0, Math.PI * 2);
                    ctx.stroke();

                    ctx.strokeStyle = `rgba(255, 165, 0, ${alpha * 0.6})`;
                    ctx.lineWidth = 3 * (1 - progress);
                    ctx.beginPath();
                    ctx.arc(effect.x, effect.y, currentRadius * 1.1, 0, Math.PI * 2);
                    ctx.stroke();
                } else if (effect.type === 'tornado_grenade') {
                    const progress = effect.timer / effect.duration;
                    const alpha = 0.8 * (1 - progress);
                    const currentRadius = effect.radius;
                    const pixelDensity = 5; // Smaller value = more pixels

                    // Outer swirling lines - white/gray vortex style
                    ctx.strokeStyle = `rgba(230, 230, 230, ${alpha * 0.9})`; // Brighter gray-white for lines
                    ctx.lineWidth = 3; // Thicker lines
                    for (let i = 0; i < 6; i++) { // More lines
                        // Vortex Grenade: The VORTEX animation should be faster to show the vortex's strength,
                        // at each Level this rotation should be even faster!
                        const rotationSpeed = 0.5 + (effect.level * 0.2); // Base 0.5, Increased to 0.2 per level
                        const startAngle = (gameTime / (400 / rotationSpeed)) + i * (Math.PI * 2 / 6); // Faster rotation based on level
                        const endAngle = startAngle + Math.PI * 1.6; // Longer arcs
                        ctx.beginPath();
                        ctx.arc(effect.x, effect.y, currentRadius * 0.5 + i * (currentRadius * 0.08), startAngle, endAngle);
                        ctx.stroke();
                    }

                    // Central pixelated core - denser, more varied
                    ctx.fillStyle = `rgba(210, 210, 210, ${alpha * 0.9})`; // Soft gray-white for core
                    const innerPulseRadius = currentRadius * 0.4;
                    for (let x = -innerPulseRadius; x <= innerPulseRadius; x += pixelDensity) {
                        for (let y = -innerPulseRadius; y <= innerPulseRadius; y += pixelDensity) {
                            if (distance(0, 0, x, y) < innerPulseRadius) {
                                ctx.fillRect(x, y, pixelDensity, pixelDensity);
                            }
                        }
                    }

                    // Subtle inner glow
                    ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.2 + Math.sin(gameTime / 200) * 0.1})`; // Pulsating white glow
                    ctx.beginPath();
                    ctx.arc(effect.x, effect.y, innerPulseRadius * 0.5, 0, Math.PI * 2);
                    ctx.fill();

                } else if (effect.type === 'plasma') {
                    // Just draw the area, particles are handled separately
                    const progress = effect.timer / effect.duration;
                    const alpha = 0.5 * (1 - progress);
                    // Updated drawing for Plasma Area effect
                    ctx.save();
                    ctx.translate(effect.x, effect.y);

                    const currentPlasmaRadius = effect.radius * (0.8 + 0.5 * progress); // Slightly expand and fade out
                    const pixelSize = 4;

                    // Inner, more solid orange plasma
                    ctx.fillStyle = `rgba(255, 140, 0, ${alpha})`; // Dark orange
                    for (let x = -currentPlasmaRadius * 0.6; x <= currentPlasmaRadius * 0.6; x += pixelSize) {
                        for (let y = -currentPlasmaRadius * 0.6; y <= currentPlasmaRadius * 0.6; y += pixelSize) {
                            if (distance(0, 0, x, y) < currentPlasmaRadius * 0.6) {
                                ctx.fillRect(x, y, pixelSize, pixelSize);
                            }
                        }
                    }

                    // Outer, more diffuse red plasma
                    ctx.fillStyle = `rgba(255, 0, 0, ${alpha * 0.6})`; // Red
                    for (let x = -currentPlasmaRadius; x <= currentPlasmaRadius; x += pixelSize) {
                        for (let y = -currentPlasmaRadius; y <= currentPlasmaRadius; y += pixelSize) {
                            if (distance(0, 0, x, y) < currentPlasmaRadius) {
                                ctx.fillRect(x, y, pixelSize, pixelSize);
                            }
                        }
                    }

                    // Subtle yellow core pulsating glow
                    ctx.fillStyle = `rgba(255, 255, 0, ${alpha * 0.4 + Math.sin(gameTime / 150) * 0.2})`; // Yellow
                    ctx.beginPath();
                    ctx.arc(0, 0, currentPlasmaRadius * 0.3, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.restore();
                } else if (effect.type === 'venom_trail') {
                    const progress = effect.timer / effect.duration;
                    const alpha = 0.7 * (1 - progress); // Starts with higher opacity
                    const currentRadius = effect.radius * (0.8 + 0.5 * progress); // Expands slightly

                    ctx.save();
                    ctx.translate(effect.x, effect.y);

                    // Inner, denser green-yellow core
                    ctx.fillStyle = `rgba(173, 255, 47, ${alpha})`; // GreenYellow
                    ctx.beginPath();
                    ctx.arc(0, 0, currentRadius * 0.4, 0, Math.PI * 2);
                    ctx.fill();

                    // Outer, more diffuse green-black area
                    ctx.fillStyle = `rgba(0, 100, 0, ${alpha * 0.6})`; // DarkGreen
                    for (let x = -currentRadius; x <= currentRadius; x += 5) { // Pixelated effect
                        for (let y = -currentRadius; y <= currentRadius; y += 5) {
                            if (distance(0, 0, x, y) < currentRadius) {
                                ctx.fillRect(x, y, 5, 5);
                            }
                        }
                    }

                    // Pulsating outline
                    ctx.strokeStyle = `rgba(0, 255, 0, ${alpha * 0.8 + Math.sin(gameTime / 100) * 0.2})`; // Bright Green
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(0, 0, currentRadius * 0.8, 0, Math.PI * 2);
                    ctx.stroke();

                    ctx.restore();
                } else if (effect.type === 'gravitational_orb') {
                    const progress = effect.timer / effect.duration;
                    const alpha = 0.95 * (1 - progress);
                    const pulseRadius = effect.radius * (0.5 + Math.sin(gameTime / 110) * 0.06);

                    ctx.save();
                    ctx.translate(effect.x, effect.y);
                    // Inner core: black hole look
                    ctx.shadowBlur = 16 * (1 - progress);
                    ctx.shadowColor = 'rgba(255,140,0,0.9)'; // orange glow

                    ctx.fillStyle = `rgba(0,0,0,${0.95})`;
                    ctx.beginPath();
                    ctx.arc(0, 0, effect.radius * 0.28, 0, Math.PI * 2);
                    ctx.fill();

                    // Bright orange orbit ring
                    ctx.strokeStyle = `rgba(255,140,0,${alpha * 0.9})`;
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    ctx.arc(0, 0, pulseRadius, 0, Math.PI * 2);
                    ctx.stroke();

                    // Subtle outer glow ring
                    ctx.strokeStyle = `rgba(255,165,0,${alpha * 0.45})`;
                    ctx.lineWidth = 6;
                    ctx.beginPath();
                    ctx.arc(0, 0, effect.radius * 0.9, 0, Math.PI * 2);
                    ctx.stroke();

                    ctx.restore();

                    // Orbit path around player: orange dashed-ish ring
                    ctx.save();
                    ctx.strokeStyle = `rgba(255,140,0,${Math.max(0.12, alpha * 0.28)})`;
                    ctx.lineWidth = 1.8;
                    ctx.beginPath();
                    ctx.arc(effect.player.x, effect.player.y, effect.orbitRadius, 0, Math.PI * 2);
                    ctx.stroke();
                    ctx.restore();
                } else if (effect.type === 'laser_slash') {
                    const progress = effect.timer / effect.duration;
                    const alpha = 0.82 * (1 - progress);

                    const sweepProgress = Math.min(1, effect.timer / Math.max(1, effect.duration));
                    const sweepArc = effect.arcWidth * sweepProgress;
                    const start = effect.sweepStart;
                    const end = start + effect.sweepDirection * sweepArc;
                    const outerRadius = effect.range * (0.98 + progress * 0.05);
                    const tipRadius = Math.max(6, effect.range * 0.05);

                    ctx.save();
                    ctx.shadowBlur = 18;
                    ctx.shadowColor = 'rgba(0, 255, 127, 0.65)';

                    ctx.strokeStyle = `rgba(0, 255, 127, ${alpha * 0.22})`;
                    ctx.lineWidth = 18;
                    ctx.beginPath();
                    ctx.arc(effect.player.x, effect.player.y, outerRadius, start, end, effect.sweepDirection === 1);
                    ctx.stroke();

                    ctx.strokeStyle = `rgba(0, 255, 127, ${alpha * 0.72})`;
                    ctx.lineWidth = 8;
                    ctx.beginPath();
                    ctx.arc(effect.player.x, effect.player.y, outerRadius * 0.92, start, end, effect.sweepDirection === 1);
                    ctx.stroke();

                    ctx.fillStyle = `rgba(0, 255, 127, ${alpha * 0.18})`;
                    ctx.beginPath();
                    ctx.moveTo(effect.player.x + Math.cos(start) * tipRadius, effect.player.y + Math.sin(start) * tipRadius);
                    ctx.arc(effect.player.x, effect.player.y, outerRadius, start, end, effect.sweepDirection === -1);
                    ctx.lineTo(effect.player.x + Math.cos(end) * tipRadius, effect.player.y + Math.sin(end) * tipRadius);
                    ctx.closePath();
                    ctx.fill();

                    ctx.shadowBlur = 0;
                    ctx.restore();
                } else if (effect.type === 'enemyAttack') {
                    const progress = effect.timer / effect.duration;
                    const alpha = Math.max(0, 0.75 * (1 - progress));
                    const size = effect.radius * (0.7 + progress * 0.8);

                    const attackColorMap = {
                        poison: 'rgba(0, 230, 90, 0.85)',
                        slow: 'rgba(70, 150, 255, 0.85)',
                        push: 'rgba(255, 165, 0, 0.9)',
                        stun: 'rgba(255, 220, 100, 0.95)',
                        pierce: 'rgba(255, 90, 180, 0.85)',
                        melee: 'rgba(255, 110, 110, 0.9)'
                    };
                    const color = attackColorMap[effect.attackType] || 'rgba(255, 255, 255, 0.8)';
                    const fillColor = color.replace(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*[\d.]+\)/, 'rgba($1,$2,$3,0.18)');

                    ctx.save();
                    ctx.strokeStyle = color.replace(/rgba\((\d+),\s*(\d+),\s*(\d+),\s*[\d.]+\)/, `rgba($1,$2,$3,${alpha})`);
                    ctx.lineWidth = 3 * (1 - progress) + 1;
                    ctx.beginPath();
                    ctx.arc(effect.x, effect.y, size, 0, Math.PI * 2);
                    ctx.stroke();

                    ctx.fillStyle = fillColor;
                    ctx.beginPath();
                    ctx.arc(effect.x, effect.y, size * 0.55, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.restore();
                }
            }

            for (const orb of expOrbs) {
                ctx.beginPath();
                ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
                ctx.fillStyle = orb.color;
                ctx.fill();
                ctx.stroke(); // Outline for orbs

                if (orb.value > 1 || orb.type === 'healthPotion') {
                    ctx.beginPath();
                    ctx.arc(orb.x, orb.y, orb.radius * 1.5 + Math.sin(gameTime / 150) * 2, 0, Math.PI * 2);
                    ctx.strokeStyle = orb.color.replace(')', ', 0.5)');
                    ctx.lineWidth = 3;
                    ctx.stroke();
                }
            }

            for (const particle of particles) {
                ctx.beginPath();
                ctx.rect(particle.x - particle.radius, particle.y - particle.radius, particle.radius * 2, particle.radius * 2); // Draw as square for pixelated look
                ctx.fillStyle = particle.color.replace(')', `, ${particle.alpha})`);
                ctx.fill();
            }

            for (const projectile of projectiles) {
                // Draw projectile trail (the "drawing" trace)
                if (projectile.maxTrailPoints > 0) { // Only draw if trail is enabled (i.e. not boomerang)
                    for (let i = projectile.trailPoints.length - 1; i > 0; i--) {
                        const point1 = projectile.trailPoints[i];
                        const point2 = projectile.trailPoints[i - 1];
                        
                        const alphaFactor = (i / projectile.trailPoints.length);
                        const trailAlpha = Math.max(0, Math.min(1, alphaFactor));

                        // Main trail color (fading)
                        ctx.beginPath();
                        ctx.moveTo(point1.x, point1.y);
                        ctx.lineTo(point2.x, point2.y);
                        
                        // Use a dedicated trail color for basic projectiles so the hue remains consistent
                        if (projectile.type === 'basic') {
                            const trailColor = projectile.trailColor || projectile.color;
                            ctx.strokeStyle = trailColor.replace(')', `, ${trailAlpha * 0.9})`);
                            ctx.lineWidth = (projectile.radius * 0.45) * trailAlpha;
                        } else {
                            ctx.strokeStyle = projectile.color.replace(')', `, ${trailAlpha * 0.8})`);
                            ctx.lineWidth = (projectile.radius * 0.5) * trailAlpha;
                        }
                        ctx.stroke();

                        if (projectile.type !== 'basic') {
                            ctx.beginPath(); // New path for outline
                            ctx.moveTo(point1.x, point1.y);
                            ctx.lineTo(point2.x, point2.y);
                            ctx.strokeStyle = `rgba(0, 0, 0, ${trailAlpha * 0.5})`;
                            ctx.lineWidth = ((projectile.radius * 0.5) + 2) * trailAlpha;
                            ctx.stroke();
                        }
                    }
                }

                ctx.save();
                ctx.translate(projectile.x, projectile.y);
                
                // tactic_Boomerang always rotates while active
                if (projectile.type === 'tactic_boomerang') {
                    ctx.rotate(projectile.angle + tactic_boomerangAnimationState); // Use global state
                } else if (projectile.type === 'zap') {
                    // Apply ZAP specific rotation and scaling
                    ctx.rotate(projectile.angle + projectile.zapRotation);
                    ctx.scale(projectile.zapCurrentScale, projectile.zapCurrentScale);
                } else {
                    ctx.rotate(projectile.angle);
                }

                if (projectile.type === 'basic') {
                    const length = projectile.radius * 6; // Longer for laser
                    const width = projectile.radius * 0.6; // Thinner for laser

                    ctx.fillStyle = projectile.color;
                    ctx.shadowBlur = 25; // Increased glow for laser (was 12)
                    ctx.shadowColor = projectile.color;

                    // Draw the main body of the laser as a single filled rectangle
                    // Adjusted to start slightly behind center to give space for the point
                    ctx.fillRect(-length * 0.4, -width / 2, length * 0.8, width);

                    // Draw a pointed, triangular tip for laser effect at the front
                    ctx.beginPath();
                    ctx.moveTo(length * 0.4, 0); // Point of the laser
                    ctx.lineTo(length * 0.4 - width, -width / 2); // Top base of triangle
                    ctx.lineTo(length * 0.4 - width, width / 2); // Bottom base of triangle
                    ctx.closePath();
                    ctx.fill();

                    // Optional: Draw a rounded back for the laser (small arc)
                    ctx.beginPath();
                    ctx.arc(-length * 0.4, 0, width / 2, Math.PI / 2, 3 * Math.PI / 2, false);
                    ctx.closePath();
                    ctx.fill();

                    ctx.shadowBlur = 0; // Reset shadow
                } else if (projectile.type === 'laser_slash_projectile') {
                    const projLength = projectile.radius * 4;
                    const projWidth = projectile.radius * 1.8;
                    ctx.fillStyle = projectile.color;
                    ctx.shadowBlur = 22;
                    ctx.shadowColor = projectile.color;

                    ctx.fillRect(-projLength / 2, -projWidth / 2, projLength, projWidth);
                    ctx.beginPath();
                    ctx.moveTo(projLength / 2, 0);
                    ctx.lineTo(projLength / 2 - projWidth, -projWidth / 1.5);
                    ctx.lineTo(projLength / 2 - projWidth, projWidth / 1.5);
                    ctx.closePath();
                    ctx.fill();

                    ctx.shadowBlur = 0;
                } else if (projectile.type === 'tactic_boomerang') {
                    const visualSize = projectile.radius * 2.4;
                    const thickness = projectile.radius * 0.9;

                    ctx.fillStyle = projectile.color; // Golden boomerang
                    ctx.strokeStyle = '#333333'; // Dark outline
                    ctx.lineWidth = 2;
                    ctx.shadowBlur = 12;
                    ctx.shadowColor = 'rgba(255, 215, 80, 0.9)';

                    // Draw the distinctive boomerang loop
                    ctx.beginPath();
                    ctx.arc(0, 0, visualSize, -Math.PI * 0.45, Math.PI * 0.45);
                    ctx.lineTo(visualSize * 0.28, thickness);
                    ctx.arc(0, 0, visualSize * 0.62, Math.PI * 0.45, -Math.PI * 0.45, true);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();

                    // Add pixel detail to emphasize the drone effect
                    const detailPixelSize = 2;
                    for (let i = 0; i < 32; i++) {
                        const xOffset = (Math.random() - 0.5) * visualSize * 1.8;
                        const yOffset = (Math.random() - 0.5) * visualSize * 1.8;
                        if (ctx.isPointInPath(xOffset, yOffset)) {
                            ctx.fillStyle = `rgba(255, 248, 180, ${Math.random() * 0.35 + 0.2})`;
                            ctx.fillRect(xOffset, yOffset, detailPixelSize, detailPixelSize);
                        }
                    }
                    ctx.shadowBlur = 0;

                } else if (projectile.type === 'explosive') {
                    // Refactored PLASMA EXPLOSION appearance completely, keeping original color (Orange)
                    const radius = projectile.radius * 1.5; // Overall size
                    const numSegments = 6; // Number of "petals" or segments
                    const innerRadius = radius * 0.4;
                    const outerRadius = radius * 1.0;
                    const jitter = radius * 0.1; // Randomness for jagged edges

                    ctx.shadowBlur = 20;
                    ctx.shadowColor = projectile.color; // Orange glow

                    ctx.fillStyle = projectile.color.replace(')', ', 0.9)'); // Solid orange for main body

                    ctx.beginPath();
                    ctx.moveTo(innerRadius, 0);
                    for (let i = 0; i <= numSegments; i++) {
                        const angle = i * (Math.PI * 2 / numSegments);
                        const nextAngle = (i + 0.5) * (Math.PI * 2 / numSegments);

                        // Outer point (petal tip) with jitter
                        const currentOuterRadius = outerRadius + (Math.random() - 0.5) * jitter;
                        ctx.lineTo(Math.cos(angle) * currentOuterRadius, Math.sin(angle) * currentOuterRadius);

                        // Inner point (between petals) with jitter
                        const currentInnerRadius = innerRadius + (Math.random() - 0.5) * jitter;
                        ctx.lineTo(Math.cos(nextAngle) * currentInnerRadius, Math.sin(nextAngle) * currentInnerRadius);
                    }
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke(); // Outline

                    // Central glowing core
                    ctx.fillStyle = `rgba(255, 255, 0, ${0.8 + Math.sin(gameTime / 100) * 0.2})`; // Yellow core, pulsating
                    ctx.beginPath();
                    ctx.arc(0, 0, radius * 0.3, 0, Math.PI * 2);
                    ctx.fill();

                    // Small fire particles within
                    const particleCount = 15;
                    for (let i = 0; i < particleCount; i++) {
                        const pAngle = Math.random() * Math.PI * 2;
                        const pDist = Math.random() * radius * 0.8;
                        const pSize = 2 + Math.random() * 3;
                        ctx.fillStyle = `rgba(255, ${Math.floor(100 + Math.random() * 155)}, 0, ${0.5 + Math.random() * 0.5})`;
                        ctx.fillRect(Math.cos(pAngle) * pDist, Math.sin(pAngle) * pDist, pSize, pSize);
                    }
                    ctx.shadowBlur = 0;

                } else if (projectile.type === 'letal_shot') {
                    ctx.fillStyle = projectile.color; // Pink
                    ctx.strokeStyle = 'black'; // Black outline
                    ctx.lineWidth = 2;
                    ctx.shadowBlur = 15;
                    ctx.shadowColor = projectile.color;

                    const length = projectile.radius * 6; // Longer laser
                    const width = projectile.radius * 0.6;

                    // Draw as a pixelated pink arrow with outline
                    const tipX = length / 2;
                    const tipY = 0;
                    const backX = -length / 2;
                    const halfWidth = width / 2;

                    ctx.beginPath();
                    // Top line of arrow
                    ctx.moveTo(tipX, tipY);
                    ctx.lineTo(backX, -halfWidth);
                    // Bottom line of arrow
                    ctx.lineTo(backX, halfWidth);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke(); // Outline for letal_shot

                    ctx.shadowBlur = 0;

                } else if (projectile.type === 'zap') {
                    const visualSize = projectile.radius * 2.2;
                    ctx.fillStyle = projectile.color; // Neon cyan
                    ctx.strokeStyle = '#004466'; // Dark blue outline
                    ctx.lineWidth = 2;
                    ctx.shadowBlur = 18;
                    ctx.shadowColor = '#00FFFF';

                    const boltWidth = visualSize * 0.25;
                    const boltHeight = visualSize * 1.7;

                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(boltWidth * 0.3, -boltHeight * 0.18);
                    ctx.lineTo(-boltWidth * 0.23, -boltHeight * 0.45);
                    ctx.lineTo(boltWidth * 0.75, -boltHeight * 0.55);
                    ctx.lineTo(boltWidth * 0.2, -boltHeight * 0.85);
                    ctx.lineTo(-boltWidth * 0.65, -boltHeight * 0.6);
                    ctx.lineTo(-boltWidth * 0.1, -boltHeight * 0.4);
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();

                    // White core line for additional contrast
                    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    ctx.moveTo(0, -visualSize * 0.05);
                    ctx.lineTo(boltWidth * 0.28, -boltHeight * 0.2);
                    ctx.lineTo(-boltWidth * 0.15, -boltHeight * 0.4);
                    ctx.lineTo(boltWidth * 0.55, -boltHeight * 0.5);
                    ctx.stroke();

                    const sparkCount = 12;
                    const sparkSize = 1.8;
                    for (let i = 0; i < sparkCount; i++) {
                        const pAngle = Math.random() * Math.PI * 2;
                        const pDist = Math.random() * visualSize * 0.9;
                        ctx.fillStyle = `rgba(255, 255, 255, ${0.45 + Math.random() * 0.35})`;
                        ctx.fillRect(Math.cos(pAngle) * pDist, Math.sin(pAngle) * pDist, sparkSize, sparkSize);
                    }
                    ctx.shadowBlur = 0;

                } else if (projectile.type === 'tornado_grenade_launcher') {
                     ctx.fillStyle = projectile.color; // Cyan grenade
                     ctx.strokeStyle = '#004D66'; // Dark teal outline
                     ctx.lineWidth = 2;
                     const grenadeSize = projectile.radius * 2;
                     ctx.shadowBlur = 18;
                     ctx.shadowColor = projectile.color;

                     // Draw a swirling orb body with pixel texture
                     const pixelSize = 2;
                     for (let x = -grenadeSize / 2; x <= grenadeSize / 2; x += pixelSize) {
                         for (let y = -grenadeSize / 2; y <= grenadeSize / 2; y += pixelSize) {
                             if (distance(0, 0, x, y) < grenadeSize * 0.45) {
                                 if (Math.random() < 0.65) {
                                     ctx.fillRect(x, y, pixelSize, pixelSize);
                                 }
                             }
                         }
                     }

                     // Outline and ring
                     ctx.beginPath();
                     ctx.arc(0, 0, grenadeSize / 2, 0, Math.PI * 2);
                     ctx.stroke();
                     ctx.beginPath();
                     ctx.ellipse(0, 0, grenadeSize * 0.55, grenadeSize * 0.35, Math.PI / 6, 0, Math.PI * 2);
                     ctx.stroke();

                     // Draw the pin/handle
                     ctx.fillStyle = '#FFFFFF';
                     ctx.fillRect(-2, -grenadeSize / 2 - 4, 4, 4);
                     ctx.fillRect(-4, -grenadeSize / 2 - 6, 8, 2);
                     ctx.strokeStyle = '#004D66';
                     ctx.strokeRect(-2, -grenadeSize / 2 - 4, 4, 4);
                     ctx.strokeRect(-4, -grenadeSize / 2 - 6, 8, 2);
                     ctx.shadowBlur = 0;

                } else {
                    // Default behavior for other projectiles (if any, still pixelated)
                    ctx.fillStyle = projectile.color;
                    ctx.strokeStyle = 'black'; // Black outline for general projectiles
                    ctx.lineWidth = 2;
                    ctx.shadowBlur = 5;
                    ctx.shadowColor = projectile.color;
                    // Draw as square for pixelated look
                    ctx.fillRect(-projectile.radius, -projectile.radius, projectile.radius * 2, projectile.radius * 2);
                    ctx.strokeRect(-projectile.radius, -projectile.radius, projectile.radius * 2, projectile.radius * 2); // Outline
                    ctx.shadowBlur = 0;
                }

                ctx.restore();
            }

            for (const enemy of enemies) {
                enemy.draw();
            }

            for (const drop of ammoDrops) {
                ctx.save();
                const nowTime = Date.now();
                const dropAge = nowTime - drop.spawnTime;
                const alpha = Math.max(0, 1 - dropAge / drop.duration);
                // Spawn animation progress (scale from small to full)
                const spawnDur = drop.spawnAnimDuration || 260;
                const spawnProgress = Math.min(1, dropAge / spawnDur);
                const scale = 0.2 + 0.8 * spawnProgress;
                ctx.globalAlpha = alpha;
                ctx.translate(drop.x, drop.y);
                ctx.scale(scale, scale);
                ctx.fillStyle = 'rgba(255, 200, 100, 0.95)';
                ctx.strokeStyle = drop.borderColor;
                ctx.lineWidth = 5;
                ctx.shadowBlur = 20;
                ctx.shadowColor = drop.borderColor;
                ctx.beginPath();
                ctx.arc(0, 0, drop.radius, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.shadowBlur = 0;
                ctx.fillStyle = '#000000';
                ctx.font = 'bold 14px "Press Start 2P"';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(drop.valueLabel, 0, -2);
                ctx.restore();
            }

            for (const player of players) {
                player.draw();
            }

            // Draw floating damage popups (persisting after enemy death)
            for (const p of floatingDamagePopups) {
                ctx.save();
                ctx.translate(p.x, p.y);
                const t = p.timer;
                const d = Math.max(1, p.duration || 700);
                const progress = Math.min(1, t / d);
                const rise = p.risePixels || 26;
                const y = - (progress * rise) - 8;
                const alpha = 1 - progress;
                const scale = 1 + (0.18 * (1 - progress));

                ctx.globalAlpha = Math.max(0, alpha);
                const color = p.color || '#00FFD5';
                // Outline
                ctx.font = `bold ${Math.round((p.fontSize || 14) * scale)}px "Press Start 2P", monospace`;
                ctx.textAlign = 'center';
                ctx.lineWidth = 2;
                ctx.strokeStyle = 'rgba(0,0,0,' + (0.8 * alpha) + ')';
                ctx.strokeText(p.value, 0, y);
                // Glow fill
                ctx.shadowColor = color;
                ctx.shadowBlur = 10 * (1 - progress);
                ctx.fillStyle = color;
                ctx.fillText(p.value, 0, y);
                ctx.shadowBlur = 0;
                ctx.restore();
            }

            // restore to screen space for HUD
            ctx.restore();

            // Only draw wave progress if not on the final boss wave
            if (waveLevel < 50) {
                const waveProgress = currentWaveEnemyCount > 0 ? Math.min(1, Math.max(0, enemiesDefeatedThisWave / currentWaveEnemyCount)) : 0;
                ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
                ctx.fillRect(20, canvas.height - 30, canvas.width - 40, 10);

                ctx.fillStyle = 'rgba(255, 255, 0, 0.7)';
                ctx.fillRect(20, canvas.height - 30, (canvas.width - 40) * waveProgress, 10);

                ctx.strokeStyle = 'white';
                ctx.lineWidth = 1;
                ctx.strokeRect(20, canvas.height - 30, canvas.width - 40, 10);

                ctx.fillStyle = 'white';
                ctx.textAlign = 'center';
                if (showWaveClearedText) {
                    const appear = Math.min(1, waveClearTimer / 300);
                    const fade = waveClearTimer > 1100 ? Math.max(0, 1 - (waveClearTimer - 1100) / 300) : 1;
                    const alpha = appear * fade;
                    const scale = 1 + 0.22 * alpha;
                    const textX = canvas.width / 2;
                    const textY = canvas.height / 2;
                    const waveColorEven = ['#AB7BFF', '#DDA0FF'];
                    const waveColorOdd = ['#66D8FF', '#9CEBFF'];
                    const gradient = ctx.createLinearGradient(textX - 220, textY - 20, textX + 220, textY + 20);

                    if (waveLevel % 2 === 0) {
                        gradient.addColorStop(0, waveColorEven[0]);
                        gradient.addColorStop(1, waveColorEven[1]);
                    } else {
                        gradient.addColorStop(0, waveColorOdd[0]);
                        gradient.addColorStop(1, waveColorOdd[1]);
                    }

                    ctx.save();
                    ctx.globalAlpha = alpha;
                    ctx.textBaseline = 'middle';
                    ctx.font = `bold ${Math.round(46 * scale)}px "Press Start 2P"`;
                    ctx.fillStyle = gradient;
                    // Choose outline color based on current gradient (pink/purple -> purple outline, blue -> dark blue)
                    const outlineColor = (waveLevel % 2 === 0) ? '#800080' : '#003366';
                    ctx.lineWidth = 6; // slightly thinner contour
                    ctx.shadowColor = waveLevel % 2 === 0 ? 'rgba(180, 120, 255, 0.92)' : 'rgba(90, 215, 255, 0.92)';
                    ctx.shadowBlur = 20 * alpha;
                    ctx.strokeStyle = outlineColor;
                    ctx.strokeText(`PRÓXIMA ONDA: ${waveLevel + 1}`, textX, textY);
                    ctx.fillText(`PRÓXIMA ONDA: ${waveLevel + 1}`, textX, textY);

                    ctx.font = `12px "Press Start 2P"`;
                    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
                    ctx.shadowBlur = 0;
                    // Add black stroke to the prepare text for better contrast
                    ctx.lineWidth = 3;
                    ctx.strokeStyle = '#000000';
                    ctx.strokeText('PREPARE-SE PARA A PRÓXIMA ONDA', textX, textY + Math.round(52 * scale));
                    ctx.fillText('PREPARE-SE PARA A PRÓXIMA ONDA', textX, textY + Math.round(52 * scale));
                    ctx.restore();
                }
                ctx.font = '16px "Press Start 2P"';
                ctx.fillText(`ONDA ${waveLevel}`, canvas.width / 2, canvas.height - 46);
                ctx.font = '12px "Press Start 2P"';
                ctx.fillText(`${enemiesDefeatedThisWave}/${currentWaveEnemyCount}`, canvas.width / 2, canvas.height - 18);
            } else {
                ctx.font = '16px "Press Start 2P"';
                ctx.fillStyle = '#FFD700'; // Gold color for final boss indicator
                ctx.textAlign = 'center';
                ctx.fillText(`AMEAÇA UNIVERSAL: ${enemies.length > 0 ? enemies[0].bossTitle : 'AGUARDANDO...'}`, canvas.width / 2, canvas.height - 25);
            }


            updateUI();
        }

        function updateUI() {
            const p1 = players[0];
            document.getElementById('p1-name-display').textContent = p1.name;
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
            const p1PotentializadorBonus = p1.potentializadorBonusDamage || 0;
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
            if (p1.legendaryAbilitiesLevels.potencializador > 0) {
                const legendaryTextStyle = getAbilityTextStyle('potencializador');
                abilitiesHTML_p1 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('potencializador')};"></div> ${getAbilityDisplayName('potencializador')}</div>`;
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
                document.getElementById('p2-name-display').textContent = p2.name;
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
                const p2PotentializadorBonus = p2.potentializadorBonusDamage || 0;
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
                if (p2.legendaryAbilitiesLevels.potencializador > 0) {
                    const legendaryTextStyle = getAbilityTextStyle('potencializador');
                    abilitiesHTML_p2 += `<div class="ability-item" style="${legendaryTextStyle}"><div class="ability-icon" style="background-color: ${getAbilityColor('potencializador')};"></div> ${getAbilityDisplayName('potencializador')}</div>`;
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
                text = `${label} · VIDA ~${stats.health} · DANO ~${stats.damage}`;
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
                titleText.style.textShadow = '-2px -2px 0 #002244, 2px -2px 0 #002244, -2px 2px 0 #002244, 2px 2px 0 #002244, 0 0 18px rgba(0, 255, 255, 0.45)';
                titleText.style.zIndex = 99999;
                titleText.textContent = 'SHOOT N\' SURVIVE';
            }
            if (pressText) {
                pressText.style.display = 'block';
                pressText.style.color = '#FF8BF7';
                pressText.style.textShadow = '0 0 2px #8A00FF, 0 0 12px rgba(138, 0, 255, 0.35)';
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
            if (abilityId === 'tactic_boomerang') abilityColor = '#8B4513'; // Brown for BUMERANGUE TÁTICO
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
                case 'letal_shot':
                    baseDescription = `<br><b style="${outlineStyle}">DANO:</b> <span style="${outlineStyle}">${currentDamage}</span> <br><b style="${outlineStyle}">ESPERA:</b> <span style="${outlineStyle}">${cooldownSeconds}s</span><br>Dispara um projétil perfurante que atravessa inimigos e causa dano concentrado.<br>`;
                    gainDescription = `Cada nível aumenta levemente o dano; no Nvl.Max (10) os projéteis também recebem +10% de velocidade.`;
                    maxPowerDescription = `Dispara 3 tiros letais adicionais em direções cardeais.<br>`;
                    break;
                case 'zap':
                    baseDescription = `<br><b style="${outlineStyle}">DANO:</b> <span style="${outlineStyle}">${currentDamage}</span> <br><b style="${outlineStyle}">ESPERA:</b> <span style="${outlineStyle}">${cooldownSeconds}s</span><br>Acerta o primeiro inimigo e pode atingir mais <span style="${outlineStyle}">${nextLevel + 1}</span> inimigos próximos.<br>`;
                    gainDescription = `Cada nível adiciona +1 alvo adicional (a fórmula interna usa 2 + nível). Ex: Nvl.${nextLevel} alcança ${nextLevel + 2} alvos no total.`;
                    maxPowerDescription = `Além de paralisar, lança um novo ZAP na direção oposta do original, atingindo 12 alvos no total.<br>`;
                    break;
                case 'tactic_boomerang':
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

        function pauseAllPlayersGadgetTimers() {
            if (!players || !players.length) return;
            const pauseTime = Date.now();
            players.forEach(player => {
                if (!player) return;
                player._gadgetMenuPauseStartTime = pauseTime;
            });
        }

        function showUpgradeSelectionMenu(player) {
            debugLog('showUpgradeSelectionMenu called.');
            upgradingPlayer = player;
            gamePaused = true;
            upgradeSelectionMenuVisible = true;
            pauseAllPlayersGadgetTimers();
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
            menu.style.boxShadow = `0 0 25px ${borderColor}, 0 0 40px rgba(${parseInt(borderColor.slice(1,3), 16)}, ${parseInt(borderColor.slice(3,5), 16)}, ${parseInt(borderColor.slice(5,7), 16)}, 0.3)`;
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
                    <div id="upgrade-selection-title" style="color: ${textColor}; text-shadow: 0 0 10px ${textColor};">${titleText}</div>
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

                const availableBasicOptions = basicOptions.filter(option => option.id !== 'experience' || (player.extraExpBonus || 0) < 4);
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
                optionDiv.style.boxShadow = '0 0 12px rgba(0, 0, 0, 0.14)';
                optionDiv.style.setProperty('--upgrade-hover-color', hoverColor);

                if (abilityColor === '#000000') {
                    iconHtml = `<div class="ability-icon" style="background-color: ${abilityColor}; border: 1px solid #FF8C00;"></div> `;
                }

                const abilityNameBackground = 'rgba(255,255,255,0.05)';
                const abilityNameStyle = `${getAbilityTextStyle(upgrade.id)} font-size: 12px; padding: 5px 10px; border-radius: 12px; background: ${abilityNameBackground};`;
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

                player._gadgetMenuPauseStartTime = null;
            });
        }

        function hideUpgradeSelectionMenu() {
            debugLog('hideUpgradeSelectionMenu called.');
            document.getElementById('upgrade-selection-menu').style.display = 'none';
            resumeAllPlayersGadgetTimers();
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
                letal_shot: '#FF7BCB',
                tactic_boomerang: '#8B4513',
                // fallback if new abilities are added
                default: '#40E0D0'
            };

            const legendaryColor = '#FFD700';
            const legendaryList = ['venom','ricochet_bullets','speedy_trigger','potencializador','bomb_shots','clone_shots'];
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
            // Slightly thinner outline shadows (-0.6px) for cleaner text contours
            if (abilityName === 'gravitational_orb') {
                return 'color: #FF8C00; text-shadow: -0.6px -0.6px 0 #331800, 0.6px -0.6px 0 #331800, -0.6px 0.6px 0 #331800, 0.6px 0.6px 0 #331800;';
            }
            if (abilityName === 'tactic_boomerang') {
                return 'color: #8B4513; text-shadow: -0.6px -0.6px 0 #4C2B16, 0.6px -0.6px 0 #4C2B16, -0.6px 0.6px 0 #4C2B16, 0.6px 0.6px 0 #4C2B16;';
            }
            if (abilityName === 'tornado_grenade') {
                return 'color: #D3D3D3; text-shadow: -0.6px -0.6px 0 #555555, 0.6px -0.6px 0 #555555, -0.6px 0.6px 0 #555555, 0.6px 0.6px 0 #555555;';
            }
            const color = getAbilityColor(abilityName);
            const borderColor = darkenHex(color, 0.35);
            return `color: ${color}; text-shadow: -0.6px -0.6px 0 ${borderColor}, 0.6px -0.6px 0 ${borderColor}, -0.6px 0.6px 0 ${borderColor}, 0.6px 0.6px 0 ${borderColor};`;
        }

        function getGadgetTextStyle(gadgetName) {
            const gadgetColors = {
                impulse: '#00FFFF',
                repair: '#7CFC00',
                asteroid_belt: '#FFD700'
            };
            const color = gadgetColors[gadgetName] || '#FFFFFF';
            const borderColor = darkenHex(color, 0.35);
            return `color: ${color}; text-shadow: -0.6px -0.6px 0 ${borderColor}, 0.6px -0.6px 0 ${borderColor}, -0.6px 0.6px 0 ${borderColor}, 0.6px 0.6px 0 ${borderColor};`;
        }

        function getAbilityTextOutlineStyle(color) {
            const borderColor = darkenHex(color, 0.35);
            return `color: ${color}; text-shadow: -0.6px -0.6px 0 ${borderColor}, 0.6px -0.6px 0 ${borderColor}, -0.6px 0.6px 0 ${borderColor}, 0.6px 0.6px 0 ${borderColor};`;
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
            } else if (abilityType === 'tactic_boomerang') {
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
                targetPlayer.damage += 5; // Damage per Level to 5
            } else if (type === 'experience') {
                if ((targetPlayer.extraExpBonus || 0) >= 4) return;
                targetPlayer.extraExpBonus = (targetPlayer.extraExpBonus || 0) + 1;
            } else if (type === 'projectile') {
                // No more level limit for +1 PROJECTILE
                targetPlayer.projectileCount += 1;
            } else if (type === 'speed') {
                targetPlayer.speed += 0.5;
                targetPlayer.projectileSpeedMultiplier += 0.5;
                targetPlayer.shotInterval = Math.max(16, targetPlayer.shotInterval - 25);
            } else if (type === 'ammo' || type === 'health') {
                targetPlayer.maxAmmo += 4;
                targetPlayer.ammo = Math.min(targetPlayer.maxAmmo, targetPlayer.ammo + 4);
            }
            targetPlayer.updateSpecialAbilityDamages(); // Recalculate damage after player's base damage or projectile speed increases
            updateUI();
        }

        function applySpecialUpgrade(type, targetPlayer = upgradingPlayer) {
            if (!targetPlayer) return;

            const ability = targetPlayer.specialAbilities[type];
            if (ability && ability.level < ability.maxLevel) {
                const wasFirstUnlock = ability.level === 0;
                ability.level += 1;

                if (wasFirstUnlock && targetPlayer.legendaryAbilitiesLevels.potencializador > 0) {
                    const maxPotentializadorBonus = 10 * Object.keys(targetPlayer.specialAbilities).length;
                    if (!targetPlayer.potentializadorUnlockedAbilityIds?.[type] && (targetPlayer.potentializadorBonusDamage || 0) < maxPotentializadorBonus) {
                        targetPlayer.damage += 10;
                        targetPlayer.potentializadorBonusDamage = Math.min(maxPotentializadorBonus, (targetPlayer.potentializadorBonusDamage || 0) + 10);
                        targetPlayer.potentializadorUnlockedAbilityIds[type] = true;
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
                } else if (type === 'letal_shot') {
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
                } else if (type === 'tactic_boomerang') {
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
                    choices.repair_efficiencyBonus = (choices.repair_efficiencyBonus || 0) + 1;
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
            if (!player || !player.activeGadget) return;
            const gadgetId = player.activeGadget;
            const gadget = COSMIC_GADGETS.find(g => g.id === gadgetId);
            if (!gadget) return;
            const now = Date.now();
            const cooldownMs = getGadgetCooldownMs(gadgetId);
            const lastUsed = player.gadgetLastUsed[gadgetId] || 0;
            const elapsed = now - lastUsed;
            if (elapsed < cooldownMs) {
                return; // Still cooling down
            }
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
                const efficiencyBonus = (player.gadgetUpgradeChoices.repair?.repair_efficiencyBonus) || 0;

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

        function activateSpecialAbilityInstantly(player, type) {
            if (!player || !player.specialAbilities || !player.specialAbilities[type]) return;
            const now = Date.now();
            const ability = player.specialAbilities[type];
            const nearestEnemy = findClosestEnemy(player);
            const angleToTarget = nearestEnemy ? Math.atan2(nearestEnemy.y - player.y, nearestEnemy.x - player.x) : Math.random() * Math.PI * 2;

            switch (type) {
                case 'push':
                    specialEffects.push({
                        type: 'push',
                        x: player.x,
                        y: player.y,
                        radius: ability.baseRadius || 80,
                        damage: ability.damage || calculateSpecialAbilityDamage(player, type),
                        timer: 0,
                        duration: ability.duration || 1200,
                        level: ability.level,
                        player
                    });
                    break;
                case 'plasma_explosion':
                    projectiles.push({
                        x: player.x,
                        y: player.y,
                        radius: 14,
                        speed: 6,
                        angle: angleToTarget,
                        damage: ability.damage || calculateSpecialAbilityDamage(player, type),
                        color: '#FF8C00',
                        type: 'explosive',
                        isBasicProjectile: false,
                        player,
                        enemiesHit: new Set(),
                        isDuplicate: false,
                        spawnTime: now,
                        trailPoints: [],
                        maxTrailPoints: 8
                    });
                    break;
                case 'letal_shot':
                    projectiles.push({
                        x: player.x,
                        y: player.y,
                        radius: (14 * GAME_SCALE_FACTOR),
                        speed: 8 * player.projectileSpeedMultiplier,
                        angle: angleToTarget,
                        damage: ability.damage || calculateSpecialAbilityDamage(player, type),
                        color: '#ff00ff',
                        type: 'letal_shot',
                        isBasicProjectile: false,
                        player,
                        enemiesHit: new Set(),
                        pierceCount: 1,
                        isDuplicate: false,
                        spawnTime: now,
                        trailPoints: [],
                        maxTrailPoints: 8
                    });
                    break;
                case 'zap':
                    const zapAbilityMaxTargets = ability.maxTargets > 0 ? ability.maxTargets : 4;
                    const zapSpawnConfig = {
                        x: player.x,
                        y: player.y,
                        radius: (14 * GAME_SCALE_FACTOR),
                        speed: 8 * player.projectileSpeedMultiplier,
                        damage: ability.damage || calculateSpecialAbilityDamage(player, type),
                        color: '#00FFFF',
                        type: 'zap',
                        isBasicProjectile: false,
                        player,
                        enemiesHit: new Set(),
                        targetsHitCount: 0,
                        maxTargets: zapAbilityMaxTargets,
                        lastHitEnemyId: null,
                        pierceCount: 0,
                        trailPoints: [],
                        maxTrailPoints: 15,
                        zapAnimationState: 0,
                        zapCurrentScale: 1,
                        zapAnimationDirection: 1,
                        zapRotation: 0,
                        paralyzeOnHit: ability.level === ability.maxLevel,
                        homingRange: 140,
                        homingStrength: 0.2,
                        maxDistance: Infinity
                    };
                    projectiles.push({ ...zapSpawnConfig, angle: angleToTarget, primaryTargetId: nearestEnemy ? nearestEnemy.id : null, isDuplicate: false });
                    if (ability.level === ability.maxLevel) {
                        projectiles.push({ ...zapSpawnConfig, angle: normalizeAngle(angleToTarget + Math.PI), primaryTargetId: null, isDuplicate: true });
                    }
                    break;
                case 'tactic_boomerang':
                    projectiles.push({
                        x: player.x,
                        y: player.y,
                        radius: 18,
                        speed: 7.5, // Increased by 50%
                        angle: angleToTarget,
                        damage: ability.damage || calculateSpecialAbilityDamage(player, type),
                        color: '#DAA520',
                        type: 'tactic_boomerang',
                        isBasicProjectile: false,
                        player,
                        enemiesHit: new Set(),
                        pierceCount: 1,
                        isDuplicate: false,
                        spawnTime: now,
                        trailPoints: [],
                        maxTrailPoints: 6,
                        rotation: 0,
                        maxDistance: ability.baseDistance || 300,
                        returning: false,
                        initialX: player.x,
                        initialY: player.y,
                        pushOnHit: ability.level === ability.maxLevel,
                        explodeOnHit: ability.level === ability.maxLevel
                    });
                    break;
                case 'tornado_grenade':
                    specialEffects.push({
                        type: 'tornado_grenade',
                        x: player.x,
                        y: player.y,
                        radius: ability.baseRadius || 90,
                        damage: ability.damage || calculateSpecialAbilityDamage(player, type),
                        timer: 0,
                        duration: ability.duration || 3500,
                        player,
                        damageInterval: ability.damageInterval || 180,
                        lastDamageTime: now,
                        hitEnemies: new Set(),
                        level: ability.level
                    });
                    break;
                case 'gravitational_orb':
                    specialEffects.push({
                        type: 'gravitational_orb',
                        player,
                        angle: Math.random() * Math.PI * 2,
                        orbitRadius: ability.orbitRadius,
                        angularVelocity: ability.angularVelocity,
                        radius: (28 * GAME_SCALE_FACTOR) * (1 + ability.level * 0.03),
                        damage: ability.damage || calculateSpecialAbilityDamage(player, type),
                        damageInterval: ability.damageInterval,
                        lastDamageTime: now,
                        timer: 0,
                        duration: 4200 + ability.level * 180,
                        shotTimer: now,
                        shotInterval: ability.level === ability.maxLevel ? ability.shotInterval : 0,
                        maxLevel: ability.maxLevel
                    });
                    break;
                case 'laser_slash':
                    specialEffects.push({
                        type: 'laser_slash',
                        player,
                        angle: angleToTarget,
                        range: ability.range,
                        arcWidth: ability.arcWidth,
                        damage: ability.damage || calculateSpecialAbilityDamage(player, type),
                        timer: 0,
                        duration: 260,
                        damageInterval: ability.damageInterval,
                        lastDamageTime: now,
                        maxLevel: ability.maxLevel
                    });
                    break;
                default:
                    break;
            }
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
                id: 'potencializador',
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
                id: 'tactic_boomerang',
                name: 'tactic_boomerang', // Internal name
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
                id: 'letal_shot',
                name: 'letal_shot', // Internal name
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
            if (gadgetId === 'impulse') return 3000;
            if (gadgetId === 'repair') return 20000;
            if (gadgetId === 'asteroid_belt') return 13500;
            if (gadgetId === 'temporal_dilator') return 22000;
            return 12000;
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

            // Apply fixed effects, ignoring 'level - 1' scaling
            if (type === 'venom') {
                targetPlayer.trailEnabled = true;
                targetPlayer.trailDuration = 3000; // Fixed 3 seconds
            } else if (type === 'ricochet_bullets') {
                targetPlayer.ricochet_bulletsEnabled = true;
            } else if (type === 'speedy_trigger') {
                resetSpeedyTriggerBonuses(targetPlayer);
                targetPlayer.maxAmmo += 10;
                targetPlayer.ammo = Math.min(targetPlayer.maxAmmo, targetPlayer.ammo + 10);

            } else if (type === 'bomb_shots') {
                targetPlayer.bomb_shotsEnabled = true;
            } else if (type === 'clone_shots') {
                targetPlayer.clone_shotsEnabled = true;
            }
            targetPlayer.updateSpecialAbilityDamages(); // Recalculate damage after legendary levels might affect it
            updateUI();
        }

        // Modified endGameSession to accept type of session end
        function endGameSession(type) {
            debugLog(`endGameSession called with type: ${type}`);
            for (const player of players) {
                if (!player) continue;
                resetSpeedyTriggerBonuses(player);
            }
            gameRunning = false;
            if (gameTimerIntervalId) {
                clearInterval(gameTimerIntervalId); // Stop the timer when game ends
                gameTimerIntervalId = null;
            }
            displayFinalStats(type);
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
                finalScreenTitle.style.textShadow = '0 0 5px #B22222';
            } else if (sessionEndType === 'victory') {
                finalScreenTitle.textContent = 'FIM DE JOGO'; // Changed to FIM DE JOGO
                finalScreenTitle.style.color = '#00FF00'; /* Green */
                finalScreenTitle.style.textShadow = '0 0 5px #00FF00';
            } else if (sessionEndType === 'end_session') {
                finalScreenTitle.textContent = 'SESSÃO ENCERRADA';
                finalScreenTitle.style.color = '#FFD700'; /* Gold */
                finalScreenTitle.style.textShadow = '0 0 5px #FFD700';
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
                    <div>DANO: ${player.damage}${(player.potentializadorBonusDamage || 0) > 0 ? ` (+${player.potentializadorBonusDamage})` : ''}</div>
                    <div>VELOCIDADE: ${player.speed.toFixed(1)}</div>
                    <div>VELOCIDADE DE TIRO: ${getShotsPerSecondText(player)}</div>
                    <div>INIMIGOS DERROTADOS: ${player.kills}</div>
                    <div class="player-final-abilities">HABILIDADES: ${playerAbilitiesHtml || '<span style="color: #aaa;">Nenhuma</span>'}</div>
                `;
                finalPlayerStatsContainer.appendChild(playerStatsDiv);
            });

            document.getElementById('game-over').style.display = 'flex';
            debugLog('Final stats displayed.');
        }

        function showPauseMenu() {
            debugLog('showPauseMenu called.');
            gamePaused = true;
            document.getElementById('pause-menu').style.display = 'flex';
            hideGameUI();
        }

        function hidePauseMenu() {
            debugLog('hidePauseMenu called.');
            gamePaused = false;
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