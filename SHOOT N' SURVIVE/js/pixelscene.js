// Desenho da cena em pixel art: fundo, efeitos, projeteis, itens e textos.
// Usa o estado global declarado em gameFunctions.js; nao altera regras do jogo.
let worldBuffer = null;

const isHighContrast = () => !!(document.body.classList.contains && document.body.classList.contains('high-contrast'));

// ---------- fundo ----------
const SKY_BANDS = ['#03010A', '#08041A', '#0F0828', '#1A1030', '#0F0828', '#020108'];

function bakeSky(w, h) {
    const PX = PixelArt.PX;
    return PixelArt.cache(`sky|${w}x${h}`, () => {
        const cols = Math.ceil(w / PX);
        const rows = Math.ceil(h / PX);
        const sky = PixelArt.makeCanvas(cols, rows);
        const c = sky.getContext('2d');
        const bandHeight = rows / SKY_BANDS.length;
        SKY_BANDS.forEach((color, i) => {
            const top = Math.floor(i * bandHeight);
            c.fillStyle = color;
            c.fillRect(0, top, cols, Math.ceil(bandHeight) + 1);
            if (i === 0) return;
            // emenda pontilhada com a faixa anterior
            c.fillStyle = SKY_BANDS[i - 1];
            for (let row = 0; row < 6; row++) {
                const step = row < 2 ? 2 : row < 4 ? 4 : 8;
                for (let x = (row * 3) % step; x < cols; x += step) c.fillRect(x, top + row, 1, 1);
            }
        });
        return sky;
    });
}

// Sprite grande desenhado uma vez; as coordenadas do desenho sao relativas ao centro
function bakeScenery(key, extentX, extentY, draw) {
    const PX = PixelArt.PX;
    return PixelArt.cache(key, () => {
        const sprite = PixelArt.makeCanvas((extentX * 2) / PX, (extentY * 2) / PX);
        const c = sprite.getContext('2d');
        c.setTransform(1 / PX, 0, 0, 1 / PX, sprite.width / 2, sprite.height / 2);
        draw(c);
        return sprite;
    });
}

function bakePlanet(radius) {
    return bakeScenery(`planet|${Math.round(radius)}`, radius * 2.15, radius * 1.4, (c) => {
        const P = PixelArt;
        const rings = ['#D2BEA0', '#DCC8AA', '#B49678'];
        const drawRings = (from, to) => rings.forEach((color, i) => {
            P.pxEllipseRing(c, 0, 0, radius * (1.62 + i * 0.18), radius * 0.43, -0.2, P.rgba(color, 0.5 - i * 0.12), 3 - i, from, to);
        });
        P.pxDither(c, 0, 0, radius * 1.3, P.rgba('#ECF4FF', 0.12), 8);
        P.pxDisk(c, 0, 0, radius * 1.08, P.rgba('#ECF4FF', 0.12));
        drawRings(Math.PI, Math.PI * 2);
        P.pxDisk(c, 0, 0, radius, '#7C593C');
        P.pxDisk(c, -radius * 0.07, -radius * 0.07, radius * 0.89, '#B39269');
        P.pxDisk(c, -radius * 0.17, -radius * 0.16, radius * 0.66, '#E5CAB2');
        P.pxDisk(c, -radius * 0.3, -radius * 0.28, radius * 0.3, '#FFF0DB');
        P.pxDither(c, -radius * 0.17, -radius * 0.16, radius * 0.74, '#E5CAB2', 4);
        for (let band = 0; band < 4; band++) {
            const offset = -0.4 + band * 0.25;
            P.pxEllipseRing(c, 0, radius * offset, radius * (0.8 - band * 0.05), radius * 0.14, -0.14,
                P.rgba('#FFFFFF', 0.25), 1, 0.2, Math.PI - 0.2);
        }
        P.pxDither(c, radius * 0.3, -radius * 0.1, radius * 0.22, P.rgba('#140A0A', 0.5), 2);
        drawRings(0, Math.PI);
    });
}

function bakeGalaxyGlow(radius) {
    return bakeScenery(`galaxyGlow|${Math.round(radius)}`, radius, radius, (c) => {
        const P = PixelArt;
        P.pxDither(c, 0, 0, radius * 0.98, P.rgba('#6A4BC0', 0.25), 8);
        P.pxDisk(c, 0, 0, radius * 0.62, P.rgba('#B48CFF', 0.125));
        P.pxDither(c, 0, 0, radius * 0.5, P.rgba('#B48CFF', 0.25), 4);
        P.pxDisk(c, 0, 0, radius * 0.3, P.rgba('#F0B4FF', 0.25));
        P.pxDisk(c, 0, 0, radius * 0.18, P.rgba('#FFD7E1', 0.5));
    });
}

function bakeGalaxyArms(radius) {
    return bakeScenery(`galaxyArms|${Math.round(radius)}`, radius * 0.85, radius * 0.85, (c) => {
        const P = PixelArt;
        for (let arm = 0; arm < 3; arm++) {
            const base = arm * (Math.PI * 2 / 3);
            for (let t = 0; t <= 1; t += 0.012) {
                const r = radius * (0.14 + t * 0.58);
                const offset = Math.sin(t * Math.PI * 4) * radius * 0.07;
                const x = Math.cos(base) * r - Math.sin(base) * offset;
                const y = Math.sin(base) * r + Math.cos(base) * offset * 0.28;
                P.pxDither(c, x, y, 18 * (1 - t * 0.5), P.rgba('#FFBEDC', 0.25), 4);
            }
        }
    });
}

function bakeAccretionDisk(radius) {
    return bakeScenery(`accretion|${Math.round(radius)}`, radius * 2.1, radius * 2.1, (c) => {
        const P = PixelArt;
        for (let band = 0; band < 5; band++) {
            const r = radius * (1.1 + band * 0.18);
            P.pxEllipseRing(c, 0, 0, r, r * 0.28, -0.25,
                P.rgba([255, 150 - band * 22, 10 + band * 10], 0.9 - band * 0.15), 5 - band);
        }
    });
}

function drawStar(x, y, brightness, big) {
    const PX = PixelArt.PX;
    const color = brightness > 0.7 ? '#FFFFFF' : brightness > 0.42 ? '#B4BCCC' : '#4A5060';
    const sx = PixelArt.snap(x);
    const sy = PixelArt.snap(y);
    ctx.fillStyle = color;
    if (big && brightness > 0.7) {
        ctx.fillRect(sx - PX, sy, PX * 3, PX);
        ctx.fillRect(sx, sy - PX, PX, PX * 3);
    } else {
        ctx.fillRect(sx, sy, PX, PX);
    }
}

function drawGalaxyBackground() {
    const P = PixelArt;
    const PX = P.PX;
    const highContrast = isHighContrast();
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    if (highContrast) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
        const sky = bakeSky(canvas.width, canvas.height);
        ctx.drawImage(sky, 0, 0, sky.width * PX, sky.height * PX);
    }

    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    let index = 0;
    const twinkle = (star, speed) => reduceEffects ? 1 : Math.sin((backgroundAnimationTime / speed) + star.twinkle) * 0.3 + 0.75;
    for (const star of galaxyStars) {
        if (reduceEffects && (index++ & 1)) continue; // REDUZIR EFEITOS: metade das estrelas
        drawStar((star.worldX - cameraX) * star.parallax + centerX, (star.worldY - cameraY) * star.parallax + centerY,
            star.brightness * twinkle(star, 1200), star.radius > 1.6);
    }
    for (const star of screenStars) {
        if (reduceEffects && (index++ & 1)) continue;
        drawStar(star.x, star.y, star.brightness * twinkle(star, 1400) * 0.85, star.radius > 2);
    }
    if (highContrast) ctx.globalAlpha = 0.35;

    if (backgroundVariant === 'planet' && bigGalaxy) {
        const gx = (bigGalaxy.worldX - cameraX) * bigGalaxy.parallax + centerX;
        const gy = (bigGalaxy.worldY - cameraY) * bigGalaxy.parallax + centerY;
        const radius = bigGalaxy.radius;
        P.blit(ctx, bakePlanet(radius), gx, gy);
        for (let i = 0; i < 18; i++) {
            const angle = i * (Math.PI * 2 / 18) + (backgroundAnimationTime / 900) * (i % 2 === 0 ? 1 : -1);
            P.pxRect(ctx, gx + Math.cos(angle) * radius * (0.55 + (i % 3) * 0.05),
                gy + Math.sin(angle) * radius * (0.55 + (i % 3) * 0.03), PX, PX, P.rgba('#FFFFFF', 0.25));
        }
    } else if (backgroundVariant === 'galaxy') {
        const gx = centerX;
        const gy = centerY * 0.78;
        const radius = Math.min(canvas.width, canvas.height) * 0.58;
        P.blit(ctx, bakeGalaxyGlow(radius), gx, gy);
        P.blit(ctx, bakeGalaxyArms(radius), gx, gy, (backgroundAnimationTime / 12000) % (Math.PI * 2));
        P.pxEllipseRing(ctx, gx, gy, radius * 0.85, radius * 0.16, -0.22, P.rgba('#FFC8F0', 0.25), 3);
        P.pxDisk(ctx, gx, gy, radius * 0.09, '#FFD7E1');
        P.pxDisk(ctx, gx, gy, radius * 0.05, '#FFFFF0');
        for (let i = 0; i < 5; i++) {
            const orbit = radius * (0.28 + i * 0.08);
            const angle = i * (Math.PI * 2 / 5) + backgroundAnimationTime / 1800;
            P.blit(ctx, P.orbSprite(3 + (i >> 1), i % 2 === 0 ? '#F7D6FF' : '#B2E0FF'),
                gx + Math.cos(angle) * orbit, gy + Math.sin(angle) * orbit * 0.45);
        }
        for (let i = 0; i < 30; i++) {
            const spiral = i / 30;
            const angle = spiral * Math.PI * 5 + backgroundAnimationTime / 450;
            const r = radius * (0.18 + spiral * 0.42);
            P.pxRect(ctx, gx + Math.cos(angle) * r * (0.9 + spiral * 0.12), gy + Math.sin(angle) * r * (0.34 + spiral * 0.08),
                PX, PX, P.rgba('#FFFFFF', i % 3 === 0 ? 0.625 : 0.375));
        }
    } else if (backgroundVariant === 'blackhole') {
        const gx = centerX;
        const gy = centerY * 0.82;
        const radius = Math.min(canvas.width, canvas.height) * 0.16;
        P.pxDither(ctx, gx, gy, radius * 2.6, P.rgba('#D2A0FF', 0.25), 8);
        P.pxDither(ctx, gx, gy, radius * 1.6, P.rgba('#FFFFC8', 0.25), 4);
        P.blit(ctx, bakeAccretionDisk(radius), gx, gy, backgroundAnimationTime / 1800);
        P.pxDisk(ctx, gx, gy, radius, '#000000');
        P.pxRing(ctx, gx, gy, radius, 2, '#F0DCFF');
        for (let i = 0; i < 24; i++) {
            const angle = i * (Math.PI * 2 / 24) + backgroundAnimationTime / 700;
            const r = radius * (1.6 + Math.sin(angle * 3) * 0.15);
            P.pxRect(ctx, gx + Math.cos(angle) * r, gy + Math.sin(angle) * r * 0.35, PX, PX, P.rgba('#FFFFFF', 0.375));
        }
    }
    ctx.restore();
}

// ---------- efeitos ----------
function drawPixelEffect(effect) {
    const P = PixelArt;
    const PX = P.PX;
    const progress = Math.max(0, Math.min(1, effect.timer / Math.max(1, effect.duration)));
    const owner = effect.player || effect;

    if (effect.type === 'push') {
        const travel = Math.min(1, effect.distanceTraveled / Math.max(1, effect.maxDistance));
        const alpha = 0.9 * (1 - travel);
        const half = effect.barrierLength * (1 + Math.sin(effect.timer / 180) * 0.035) / 2;
        const thick = effect.barrierHalfThickness * (1 + Math.sin(effect.timer / 140) * 0.06);
        ctx.save();
        ctx.translate(effect.x, effect.y);
        ctx.rotate(effect.direction);
        P.pxRect(ctx, -half - PX, -thick - PX, half * 2 + PX * 2, thick * 2 + PX * 2, P.rgba('#B45AFF', alpha * 0.4));
        P.pxRect(ctx, -half, -thick, half * 2, thick * 2, P.rgba('#D782FF', alpha));
        P.pxRect(ctx, -half + PX, -thick + PX, half * 2 - PX * 2, thick * 2 - PX * 2, P.rgba('#8732DC', alpha * 0.7));
        P.pxRect(ctx, -half + PX, -thick * 0.35, half * 2 - PX * 2, thick * 0.7, P.rgba('#EBB4FF', alpha * 0.5));
        for (let i = 0; i < 8; i++) {
            const x = -half + ((i * 37 + effect.timer / 6) % Math.max(1, half * 2));
            P.pxRect(ctx, x, (i % 2 ? thick : -thick) - PX, PX * 2, PX * 2, P.rgba('#FFFFFF', alpha));
        }
        ctx.restore();
    } else if (effect.type === 'gadget_impulse') {
        const alpha = 0.9 * (1 - progress);
        const radius = (effect.player ? effect.player.radius * 3.2 : effect.radius) * (1 + Math.sin(effect.timer / 160) * 0.08);
        P.pxDither(ctx, owner.x, owner.y, radius * 0.86, P.rgba('#50B4FF', alpha * 0.6), 4);
        P.pxRing(ctx, owner.x, owner.y, radius + PX * 2, 2, P.rgba('#64BEFF', alpha * 0.35));
        P.pxRing(ctx, owner.x, owner.y, radius, 2, P.rgba('#82E6FF', alpha));
        for (let i = 0; i < 12; i++) {
            const angle = i * (Math.PI / 6) + effect.timer / 220;
            const size = Math.cos(effect.timer / 110 + i) > 0 ? PX * 3 : PX * 2;
            P.pxRect(ctx, owner.x + Math.cos(angle) * radius * 0.92, owner.y + Math.sin(angle) * radius * 0.92, size, size, P.rgba('#AAEBFF', alpha));
        }
    } else if (effect.type === 'gadget_repair') {
        const alpha = 0.8 * (1 - progress);
        const radius = (effect.radius || 100) * (0.94 + Math.sin(effect.timer / 180) * 0.04);
        P.pxDither(ctx, owner.x, owner.y, radius * 0.62, P.rgba('#78FFA0', alpha * 0.7), 4);
        P.pxRing(ctx, owner.x, owner.y, radius * 1.06, 1, P.rgba('#87FFB4', alpha * 0.4));
        P.pxRing(ctx, owner.x, owner.y, radius, 2, P.rgba('#78FFA0', alpha), [4, 3], effect.timer / 90);
        for (let i = 0; i < 4; i++) {
            const angle = i * (Math.PI / 2) + effect.timer / 500;
            const x = owner.x + Math.cos(angle) * radius * 0.6;
            const y = owner.y + Math.sin(angle) * radius * 0.6;
            P.pxRect(ctx, x - PX * 3, y - PX, PX * 7, PX * 3, P.rgba('#2EEC15', alpha));
            P.pxRect(ctx, x - PX, y - PX * 3, PX * 3, PX * 7, P.rgba('#2EEC15', alpha));
        }
    } else if (effect.type === 'asteroid_belt') {
        const alpha = 0.85 * (1 - progress);
        const radius = (effect.radius || 160) * (1 + Math.sin(effect.timer / 150) * 0.065);
        P.pxDither(ctx, owner.x, owner.y, radius * 0.42, P.rgba('#FFF5D2', alpha * 0.5), 4);
        P.pxRing(ctx, owner.x, owner.y, radius * 0.92, 1, P.rgba('#E1CD91', alpha), [6, 3], effect.timer / 60);
        const rock = P.sprite('asteroid', P.ASTEROID_MAP);
        for (let i = 0; i < 7; i++) {
            const angle = i * (Math.PI * 2 / 7) + effect.timer / 190;
            P.blit(ctx, rock, owner.x + Math.cos(angle) * radius * 0.9, owner.y + Math.sin(angle) * radius * 0.9, 0, i % 2 ? 1 : 0.75);
        }
    } else if (effect.type === 'plasma_explosion') {
        const alpha = 0.9 * (1 - progress);
        const radius = effect.radius * (1 + progress * 1.5);
        P.pxDisk(ctx, effect.x, effect.y, radius, P.rgba('#FF4500', alpha * 0.55));
        P.pxDisk(ctx, effect.x, effect.y, radius * 0.58, P.rgba('#FFA500', alpha * 0.75));
        P.pxDisk(ctx, effect.x, effect.y, radius * 0.28, P.rgba('#FFF000', alpha * 0.95));
        const sparks = ['#FFFFB4', '#FF9628', '#FF5000'];
        for (let i = 0; i < 32; i++) {
            const angle = i * (Math.PI / 16) + backgroundAnimationTime / 300;
            const d = radius * (0.5 + ((i * 7) % 5) * 0.12);
            P.pxRect(ctx, effect.x + Math.cos(angle) * d, effect.y + Math.sin(angle) * d, PX * 2, PX * 2, P.rgba(sparks[i % 3], alpha));
        }
        P.pxRing(ctx, effect.x, effect.y, radius * 1.2, 1, P.rgba('#FFD278', alpha * 0.55), [5, 3]);
    } else if (effect.type === 'meteor_explosion') {
        const alpha = 0.95 * (1 - progress);
        const radius = effect.radius * (0.6 + progress * 1.6);
        P.pxDisk(ctx, effect.x, effect.y, radius, P.rgba('#FF5A14', alpha * 0.6));
        P.pxDisk(ctx, effect.x, effect.y, radius * 0.7, P.rgba('#FF8C00', alpha * 0.8));
        P.pxDisk(ctx, effect.x, effect.y, radius * 0.25, P.rgba('#FFC850', alpha));
    } else if (effect.type === 'bossDeathDamage') {
        const alpha = 1 - progress;
        const radius = effect.radius * (1 + progress * 2);
        P.pxDisk(ctx, effect.x, effect.y, radius, P.rgba('#FF4500', alpha * 0.65));
        P.pxDisk(ctx, effect.x, effect.y, radius * 0.3, P.rgba('#FFFF96', alpha));
        const thickness = Math.max(1, Math.round(3 * (1 - progress)));
        P.pxRing(ctx, effect.x, effect.y, radius * 0.8, thickness, P.rgba('#FF0000', alpha));
        P.pxRing(ctx, effect.x, effect.y, radius * 1.1, 1, P.rgba('#FFA500', alpha * 0.75), [4, 2]);
    } else if (effect.type === 'tornado_grenade') {
        const alpha = 0.85 * (1 - progress);
        const radius = effect.radius;
        const speed = 0.5 + ((effect.level || 1) * 0.2);
        for (let i = 0; i < 6; i++) {
            const start = (gameTime + backgroundAnimationTime) / (400 / speed) + i * (Math.PI / 3);
            P.pxArc(ctx, effect.x, effect.y, radius * (0.5 + i * 0.08), start, start + Math.PI * 1.2, P.rgba('#E6E6E6', alpha), 1);
        }
        P.pxDisk(ctx, effect.x, effect.y, radius * 0.4, P.rgba('#D2D2D2', alpha * 0.5));
        P.pxDither(ctx, effect.x, effect.y, radius * 0.4, P.rgba('#FFFFFF', alpha), 4);
        P.pxDisk(ctx, effect.x, effect.y, radius * 0.18, P.rgba('#FFFFFF', alpha * 0.6));
    } else if (effect.type === 'plasma') {
        const alpha = 0.55 * (1 - progress);
        const radius = effect.radius * (0.8 + 0.5 * progress);
        P.pxDisk(ctx, effect.x, effect.y, radius, P.rgba('#FF0000', alpha * 0.6));
        P.pxDisk(ctx, effect.x, effect.y, radius * 0.6, P.rgba('#FF8C00', alpha));
        P.pxDisk(ctx, effect.x, effect.y, radius * (Math.sin(backgroundAnimationTime / 150) > 0 ? 0.32 : 0.24), P.rgba('#FFFF00', alpha));
        for (let i = 0; i < 10; i++) {
            const angle = i * 2.4 + backgroundAnimationTime / 500;
            const d = radius * (0.25 + (i % 5) * 0.15);
            P.pxRect(ctx, effect.x + Math.cos(angle) * d, effect.y + Math.sin(angle) * d, PX * 2, PX * 2, P.rgba('#FFD700', alpha * 1.5));
        }
    } else if (effect.type === 'venom_trail') {
        const alpha = 0.75 * (1 - progress);
        const radius = effect.radius * (0.8 + 0.5 * progress);
        P.pxDisk(ctx, effect.x, effect.y, radius, P.rgba('#006400', alpha * 0.55));
        P.pxDither(ctx, effect.x, effect.y, radius * 0.9, P.rgba('#1FA82E', alpha), 4);
        P.pxDisk(ctx, effect.x, effect.y, radius * 0.4, P.rgba('#ADFF2F', alpha));
        P.pxRing(ctx, effect.x, effect.y, radius * (Math.sin(backgroundAnimationTime / 100) > 0 ? 0.82 : 0.76), 1, P.rgba('#00FF00', alpha));
    } else if (effect.type === 'gravitational_orb') {
        const alpha = 0.95 * (1 - progress);
        const pulse = effect.radius * (0.5 + Math.sin(backgroundAnimationTime / 110) * 0.06);
        if (effect.player) {
            P.pxRing(ctx, effect.player.x, effect.player.y, effect.orbitRadius, 1, P.rgba('#FF8C00', Math.max(0.25, alpha * 0.3)), [1, 3]);
        }
        P.pxRing(ctx, effect.x, effect.y, effect.radius * 0.9, 2, P.rgba('#FFA500', alpha * 0.45), [6, 3], backgroundAnimationTime / 70);
        P.pxRing(ctx, effect.x, effect.y, pulse, 1, P.rgba('#FF8C00', alpha));
        P.pxDisk(ctx, effect.x, effect.y, effect.radius * 0.34, '#FF8C00');
        P.pxDisk(ctx, effect.x, effect.y, effect.radius * 0.26, '#000000');
    } else if (effect.type === 'laser_slash') {
        const alpha = 0.85 * (1 - progress);
        const start = effect.sweepStart;
        const end = start + effect.sweepDirection * effect.arcWidth * progress;
        const outer = effect.range * (0.98 + progress * 0.05);
        const { x, y } = effect.player;
        P.pxAnnularSector(ctx, x, y, Math.max(6, effect.range * 0.05), outer, start, end, P.rgba('#00FF7F', alpha * 0.22));
        P.pxAnnularSector(ctx, x, y, outer - PX * 3, outer + PX * 3, start, end, P.rgba('#00FF7F', alpha * 0.35));
        P.pxAnnularSector(ctx, x, y, outer * 0.9, outer * 0.95, start, end, P.rgba('#00FF7F', alpha));
        P.pxLine(ctx, x, y, x + Math.cos(end) * outer, y + Math.sin(end) * outer, P.rgba('#CCFFE6', alpha), 1);
    } else if (effect.type === 'enemyAttack') {
        const colors = { poison: '#00E65A', slow: '#4696FF', push: '#FFA500', stun: '#FFDC64', pierce: '#FF5AB4', melee: '#FF6E6E' };
        const color = colors[effect.attackType] || '#FFFFFF';
        const alpha = Math.max(0, 0.8 * (1 - progress));
        const size = effect.radius * (0.7 + progress * 0.8);
        P.pxDisk(ctx, effect.x, effect.y, size * 0.55, P.rgba(color, 0.25));
        P.pxRing(ctx, effect.x, effect.y, size, 1, P.rgba(color, alpha));
    }
}

// ---------- particulas e projeteis ----------
function drawPixelParticle(particle) {
    const P = PixelArt;
    const alpha = particle.alpha === undefined ? 1 : particle.alpha;
    if (alpha <= 0.05) return;
    const stepped = alpha > 0.66 ? 0.875 : alpha > 0.33 ? 0.625 : 0.375;
    const size = Math.max(P.PX, P.snap((particle.radius || 1) * 2));
    P.pxRect(ctx, particle.x - size / 2, particle.y - size / 2, size, size, P.rgba(particle.color, stepped));
}

function drawProjectileTrail(projectile) {
    if (!(projectile.maxTrailPoints > 0) || !projectile.trailPoints) return;
    const P = PixelArt;
    const points = projectile.trailPoints;
    let color = projectile.type === 'basic' ? (projectile.trailColor || projectile.color) : projectile.color;
    const hostile = projectile.type === 'enemy_projectile';
    if (hostile) color = P.shade(color, 0.45);
    const maxWidth = Math.max(1, Math.round((projectile.radius * 0.5) / P.PX));
    for (let i = points.length - 1; i > 0; i--) {
        const strength = i / points.length;
        if (strength < 0.2) break;
        P.pxLine(ctx, points[i].x, points[i].y, points[i - 1].x, points[i - 1].y,
            P.rgba(color, hostile ? Math.min(1, strength * 0.95) : strength * 0.65), Math.max(1, Math.round(maxWidth * strength)));
    }
}

// Escala em passos de 0.5 para que um sprite de "cells" celulas chegue perto de "size" no mundo
const spriteScale = (size, cells) => Math.max(1, Math.round((size / (cells * PixelArt.PX)) * 2) / 2);

function laserSprite(color, length) {
    return PixelArt.cache(`laser|${color}|${length}`, () => {
        const sprite = PixelArt.makeCanvas(length, 3);
        const c = sprite.getContext('2d');
        c.fillStyle = PixelArt.rgba(color, 0.5);
        c.fillRect(1, 0, length - 2, 3);
        c.fillStyle = PixelArt.rgba(color, 1);
        c.fillRect(0, 1, length, 1);
        c.fillStyle = '#FFFFFF';
        c.fillRect(Math.floor(length / 2), 1, Math.ceil(length / 2) - 1, 1);
        return sprite;
    });
}

function drawPixelProjectile(projectile) {
    const P = PixelArt;
    const PX = P.PX;
    const { x, y, radius } = projectile;
    let angle = projectile.angle || 0;
    drawProjectileTrail(projectile);

    switch (projectile.type) {
        case 'basic':
            P.blit(ctx, laserSprite(projectile.color, Math.max(5, Math.round((radius * 6) / PX))), x, y, angle);
            break;
        case 'laser_slash_projectile':
            P.blit(ctx, P.tinted('wind', '#00FF7F', '#8CFFC4'), x, y, angle, spriteScale(radius * 4, 5));
            break;
        case 'tactical_boomerang':
            P.blit(ctx, P.tinted('boomerang', '#FFD750', '#FFF8B4', '#FFFFFF', '#333333'), x, y,
                angle + tacticalBoomerangAnimationState, spriteScale(radius * 4.8, 7));
            break;
        case 'explosive': {
            const frame = Math.floor(backgroundAnimationTime / 80) & 1 ? 'fireB' : 'fireA';
            P.blit(ctx, P.sprite(frame, P.FIRE_MAP), x, y, 0, spriteScale(radius * 3.2, 7));
            break;
        }
        case 'lethal_shot':
            P.blit(ctx, P.needleSprite(Math.max(30, Math.round((radius * 9) / PX)), Math.max(7, Math.round((radius * 0.65) / PX) | 1)), x, y, angle);
            break;
        case 'enemy_projectile':
            P.blit(ctx, P.enemyShotSprite(radius / PX, projectile.color), x, y);
            break;
        case 'zap': {
            angle += projectile.zapRotation || 0;
            const pulse = Math.max(0.75, Math.round((projectile.zapCurrentScale || 1) * 4) / 4);
            P.blit(ctx, P.tinted('zap', '#00FFFF', '#8FEFFF', '#FFFFFF', '#004466'), x, y, angle, spriteScale(radius * 3.4, 8) * pulse);
            for (let i = 0; i < 4; i++) {
                const a = i * 1.7 + backgroundAnimationTime / 90;
                P.pxRect(ctx, x + Math.cos(a) * radius * 2, y + Math.sin(a) * radius * 2, PX, PX, '#FFFFFF');
            }
            break;
        }
        case 'tornado_grenade_launcher':
            P.blit(ctx, P.tinted('grenade', '#49C8FF', '#B4F0FF', '#FFFFFF', '#004D66'), x, y, angle, spriteScale(radius * 2.4, 7));
            break;
        case 'meteor':
            P.pxLine(ctx, x, y, x - Math.cos(angle) * radius * 3, y - Math.sin(angle) * radius * 3, '#FF8C00', 2);
            P.blit(ctx, P.sprite('asteroid', { ...P.ASTEROID_MAP, L: '#FFF0B4', R: '#FFD780', r: '#C07830' }, 'meteor'),
                x, y, 0, spriteScale(radius * 2.4, 7));
            break;
        default:
            P.blit(ctx, P.orbSprite(radius / PX, projectile.color, isHighContrast() ? '#FFFFFF' : P.OUTLINE), x, y);
    }
}

// ---------- municao e jogadores caidos ----------
function getAmmoDropVisual(drop) {
    const age = Date.now() - drop.spawnTime;
    const spawn = Math.min(1, age / (drop.spawnAnimDuration || 260));
    const remaining = drop.duration - age;
    const blinking = remaining < 3000 && (Math.floor(age / 150) & 1);
    return {
        scale: Math.ceil((0.2 + 0.8 * spawn) * 5) / 5,
        alpha: blinking ? 0.35 : Math.max(0.375, Math.ceil(Math.max(0, 1 - age / drop.duration) * 8) / 8)
    };
}

function drawPixelAmmoDrop(drop) {
    const P = PixelArt;
    const { scale, alpha } = getAmmoDropVisual(drop);
    const radius = drop.radius * scale;
    ctx.save();
    ctx.globalAlpha = alpha;
    P.pxRing(ctx, drop.x, drop.y, radius + P.PX * 2, 1, P.rgba(drop.borderColor, 0.5));
    P.pxDisk(ctx, drop.x, drop.y, radius + P.PX, P.OUTLINE);
    P.pxDisk(ctx, drop.x, drop.y, radius, drop.borderColor);
    P.pxDisk(ctx, drop.x, drop.y, radius - P.PX * 2, '#FFC864');
    P.pxArc(ctx, drop.x, drop.y, radius - P.PX * 4, Math.PI, Math.PI * 1.5, '#FFF0DB', 2);
    P.pxArc(ctx, drop.x, drop.y, radius - P.PX * 4, 0, Math.PI * 0.5, '#B3200F', 1);
    ctx.restore();
}

// Anel vermelho e progresso de reanimacao de um jogador caido
function drawDownedMarker(player) {
    const P = PixelArt;
    P.pxRing(ctx, player.x, player.y, player.radius + 9 + (Math.sin(backgroundAnimationTime / 180) > 0 ? P.PX : 0), 1, '#FF4646');
    if (player.reviveProgress > 0) {
        const lit = Math.min(16, Math.floor((player.reviveProgress / BALANCE.coop.reviveMs) * 16));
        for (let i = 0; i < 16; i++) {
            const from = -Math.PI / 2 + i * (Math.PI / 8);
            P.pxArc(ctx, player.x, player.y, player.radius + 20, from, from + Math.PI / 12, i < lit ? '#00FF66' : '#02520F', 2);
        }
    }
}

// ---------- textos (resolucao cheia, para continuarem legiveis) ----------
function drawDamagePopup(popup, x, y) {
    const progress = Math.min(1, popup.timer / Math.max(1, popup.duration || 700));
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress);
    ctx.textAlign = 'center';
    PixelArt.textOutlined(ctx, popup.value, x, y - PixelArt.snap(progress * (popup.risePixels || 26)) - 8,
        progress < 0.25 ? 16 : 12, popup.color || '#00FFD5');
    ctx.restore();
}

function drawWorldText() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const enemy of enemies) {
        if (enemy.drawOverlay) enemy.drawOverlay(ctx);
    }
    for (const drop of ammoDrops) {
        const { alpha } = getAmmoDropVisual(drop);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        PixelArt.textOutlined(ctx, drop.valueLabel, drop.x, drop.y, 12, '#000000', '#FFF0DB');
        ctx.restore();
    }
    for (const player of players) {
        if (!player.isDowned) continue;
        PixelArt.textOutlined(ctx, player.reviveProgress > 0 ? 'REANIMANDO' : 'CAÍDO',
            player.x, player.y - player.radius - 32, 8, '#FFFFFF');
    }
    for (const popup of floatingDamagePopups) drawDamagePopup(popup, popup.x, popup.y);
}

function drawWaveHud() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (waveLevel >= BALANCE.waves.finalWave) {
        const finalBoss = enemies.find((e) => e.isBoss && !e.isSummon);
        const message = victoryPendingMs > 0 ? 'O SENHOR DO CAOS FOI DERROTADO!' : `AMEAÇA UNIVERSAL: ${finalBoss ? finalBoss.bossTitle : 'AGUARDANDO...'}`;
        PixelArt.textOutlined(ctx, message,
            canvas.width / 2, canvas.height - 22, 16, '#FFD700', '#3A2A00');
        return;
    }
    const progress = currentWaveEnemyCount > 0 ? Math.min(1, Math.max(0, enemiesDefeatedThisWave / currentWaveEnemyCount)) : 0;
    const left = 21;
    const width = canvas.width - 42;
    const top = canvas.height - 33;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(left - 3, top - 3, width + 6, 18);
    ctx.fillStyle = '#000000';
    ctx.fillRect(left, top, width, 12);
    ctx.fillStyle = '#FFE600';
    const filled = width * progress;
    for (let x = 0; x < filled; x += 9) ctx.fillRect(left + x, top, Math.min(6, filled - x), 12);

    if (showWaveClearedText) {
        const appear = Math.min(1, waveClearTimer / 300);
        const fade = waveClearTimer > 1100 ? Math.max(0, 1 - (waveClearTimer - 1100) / 300) : 1;
        const even = waveLevel % 2 === 0;
        const size = appear < 1 || canvas.width < 1000 ? 24 : 40;
        ctx.save();
        ctx.globalAlpha = appear * fade;
        ctx.textBaseline = 'middle';
        PixelArt.textOutlined(ctx, `PRÓXIMA ONDA: ${waveLevel + 1}`, canvas.width / 2, canvas.height / 2, size,
            even ? '#AB7BFF' : '#66D8FF', even ? '#800080' : '#003366');
        PixelArt.textOutlined(ctx, 'PREPARE-SE PARA A PRÓXIMA ONDA', canvas.width / 2, canvas.height / 2 + 56, 8, '#FFFFFF');
        ctx.restore();
    }
    PixelArt.textOutlined(ctx, `ONDA ${waveLevel}`, canvas.width / 2, canvas.height - 44, 16, '#FFFFFF');
    PixelArt.textOutlined(ctx, `${enemiesDefeatedThisWave}/${currentWaveEnemyCount}`, canvas.width / 2, canvas.height - 6, 8, '#FFFFFF');
}

// ---------- quadro completo ----------
function ensureWorldBuffer() {
    const width = Math.ceil(canvas.width / PixelArt.PX);
    const height = Math.ceil(canvas.height / PixelArt.PX);
    if (!worldBuffer) worldBuffer = PixelArt.makeCanvas(width, height);
    if (worldBuffer.width !== width) worldBuffer.width = width;
    if (worldBuffer.height !== height) worldBuffer.height = height;
    return worldBuffer;
}

// ---------- DILATADOR TEMPORAL: o tempo para ----------
const TIME_STOP = { expandMs: 350, snapMs: 200, reducedExpandMs: 250, tickPulseMs: 450,
    negativeColor: '#B4A878' }; // negativo atenuado, para o clarao nao ofuscar

// Distancia do jogador ate o canto mais distante da tela, com uma folga
function timeStopReach(owner, offsetX, offsetY) {
    const x = owner.x + offsetX;
    const y = owner.y + offsetY;
    return Math.hypot(Math.max(x, canvas.width - x), Math.max(y, canvas.height - y)) + 8 * PixelArt.PX;
}

// Estado do circulo cinza e da onda de cores invertidas em cada momento do efeito
function timeStopShape(effect, reach) {
    const easeOut = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
    const expandMs = reduceEffects ? TIME_STOP.reducedExpandMs : TIME_STOP.expandMs;
    if (effect.fading) {
        const left = 1 - Math.min(1, effect.fadeTimer / (effect.fadeDuration || 800));
        return { grey: reach * (reduceEffects ? Math.max(0, 1 - effect.fadeTimer / expandMs) : left * left), invert: 0, edge: true };
    }
    if (effect.timer < expandMs) {
        const radius = reach * easeOut(effect.timer / expandMs);
        // a onda de ida mostra as cores em negativo; o cinza vem logo atras
        return { grey: radius, invert: reduceEffects ? 0 : radius, edge: true, negative: !reduceEffects };
    }
    const snap = (effect.timer - expandMs) / TIME_STOP.snapMs;
    return { grey: reach, invert: !reduceEffects && snap < 1 ? reach * (1 - snap) : 0, edge: false };
}

// Preenche a area da tela que esta dentro do disco (recorte em celulas, sem bordas suaves)
function fillTimeStopDisk(owner, radius, reach, offsetX, offsetY, blend, color) {
    const P = PixelArt;
    const PX = P.PX;
    ctx.save();
    try {
        if (radius < reach) {
            const r = Math.round(radius / PX);
            const spans = P.diskSpans(r);
            const x = P.snap(owner.x);
            const y = P.snap(owner.y);
            ctx.beginPath();
            for (let i = 0; i < spans.length; i++) {
                const half = Math.min(r, spans[i]);
                ctx.rect(x - half * PX, y + (i - r) * PX, (half * 2 + 1) * PX, PX);
            }
            ctx.clip();
        }
        ctx.globalCompositeOperation = blend;
        ctx.fillStyle = color;
        ctx.fillRect(-offsetX, -offsetY, canvas.width, canvas.height);
    } finally {
        ctx.restore();
    }
}

// Fica acima do cenario e das entidades e abaixo dos jogadores, que seguem coloridos
function drawTimeStop(offsetX, offsetY) {
    const P = PixelArt;
    const PX = P.PX;
    const active = specialEffects.filter((effect) => effect.type === 'temporal_dilator' && effect.player);
    if (!active.length) return;
    let flash = null; // so a ativacao mais recente inverte: duas inversoes se anulariam
    for (const effect of active) {
        const owner = effect.player;
        const reach = timeStopReach(owner, offsetX, offsetY);
        const shape = timeStopShape(effect, reach);
        if (shape.grey > 0 && !shape.negative) {
            fillTimeStopDisk(owner, shape.grey, reach, offsetX, offsetY, 'saturation', '#808080');
            fillTimeStopDisk(owner, shape.grey, reach, offsetX, offsetY, 'multiply', '#BFC0CC');
        }
        if (shape.invert > 0 && (!flash || effect.timer < flash.effect.timer)) flash = { effect, owner, reach, radius: shape.invert };
        if (shape.edge && shape.grey > 0) {
            P.pxRing(ctx, owner.x, owner.y, shape.grey + PX, 1, P.OUTLINE);
            P.pxRing(ctx, owner.x, owner.y, shape.grey, 3, '#FFFFFF');
        } else if (!effect.fading && !reduceEffects) {
            // pulso do relogio: um anel curto a cada segundo
            const beat = effect.timer % 1000;
            if (effect.timer >= 1000 && beat < TIME_STOP.tickPulseMs) {
                P.pxRing(ctx, owner.x, owner.y, owner.radius + 12 + beat * 0.45, 1,
                    P.rgba('#FFFFFF', 0.7 * (1 - beat / TIME_STOP.tickPulseMs)), [3, 3]);
            }
        }
    }
    if (flash) {
        fillTimeStopDisk(flash.owner, flash.radius, flash.reach, offsetX, offsetY, 'difference', TIME_STOP.negativeColor);
        P.pxRing(ctx, flash.owner.x, flash.owner.y, flash.radius, 2, '#FFFFFF');
    }
}

function drawWorld(offsetX, offsetY) {
    drawGalaxyBackground();
    ctx.save();
    ctx.translate(offsetX, offsetY);
    for (const effect of specialEffects) drawPixelEffect(effect);
    BossAbilities.drawUnder();
    for (const particle of particles) drawPixelParticle(particle);
    for (const projectile of projectiles) drawPixelProjectile(projectile);
    for (const enemy of enemies) enemy.draw();
    BossAbilities.drawOver();
    BossDefeatFx.draw();
    for (const drop of ammoDrops) drawPixelAmmoDrop(drop);
    drawTimeStop(offsetX, offsetY);
    for (const player of players) {
        ctx.save();
        if (player.isDowned) ctx.globalAlpha = 0.45;
        player.draw();
        ctx.restore();
        if (player.isDowned) drawDownedMarker(player);
    }
    ctx.restore();
}

function draw() {
    const PX = PixelArt.PX;
    ctx = screenCtx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
    // deslocamento da camera encaixado na grade
    const shake = HitFx.shakeOffset();
    const offsetX = PixelArt.snap(canvas.width / 2 - cameraX) + shake.x;
    const offsetY = PixelArt.snap(canvas.height / 2 - cameraY) + shake.y;

    if (PIXEL.useWorldBuffer) {
        const buffer = ensureWorldBuffer();
        try {
            ctx = buffer.getContext('2d');
            ctx.setTransform(1 / PX, 0, 0, 1 / PX, 0, 0);
            ctx.imageSmoothingEnabled = false;
            drawWorld(offsetX, offsetY);
        } finally {
            ctx = screenCtx;
        }
        ctx.drawImage(buffer, 0, 0, buffer.width * PX, buffer.height * PX);
    } else {
        drawWorld(offsetX, offsetY);
    }

    ctx.save();
    ctx.translate(offsetX, offsetY);
    drawWorldText();
    ctx.restore();
    drawWaveHud();
    updateUI();
}
