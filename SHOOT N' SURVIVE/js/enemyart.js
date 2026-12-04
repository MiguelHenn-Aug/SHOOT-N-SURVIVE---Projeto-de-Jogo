// Aparencia dos inimigos: paletas por classe e semente, modelos (receitas vetoriais
// rasterizadas em pixel art) e animacoes de ataque. Nada aqui muda regras do jogo.
// Unidades das receitas: raios do inimigo, y para baixo, origem no centro.

// ---------- paletas ----------
function seededRandom(seed) {
    let state = Math.floor(seed * 4294967296) >>> 0;
    return () => {
        state = (state + 0x6D2B79F5) >>> 0;
        let t = state;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// [matiz, saturacao, luminosidade]
const ENEMY_THEME_PALETTES = Object.freeze({
    drone: { hull: [210, 0.12, 0.50], second: [210, 0.10, 0.32], plate: [200, 0.15, 0.62], accentHues: [190, 45, 140] },
    robotSentinel: { hull: [35, 0.20, 0.46], second: [220, 0.10, 0.30], plate: [35, 0.22, 0.60], accentHues: [0, 120, 200] },
    spaceThief: { hull: [265, 0.18, 0.30], second: [265, 0.12, 0.20], plate: [280, 0.15, 0.45], accentHues: [50, 160, 320] },
    galacticPirate: { hull: [25, 0.35, 0.36], second: [20, 0.20, 0.25], plate: [40, 0.30, 0.70], accentHues: [0, 45, 200] },
    invaderAlien: { hull: [100, 0.35, 0.45], second: [280, 0.25, 0.35], plate: [180, 0.20, 0.60], accentHues: [300, 60, 170] },
    otherworldlyBeast: { hull: [15, 0.30, 0.35], second: [340, 0.25, 0.25], plate: [40, 0.25, 0.70], accentHues: [10, 50, 90] },
    intergalacticHunter: { hull: [140, 0.15, 0.30], second: [30, 0.20, 0.35], plate: [45, 0.15, 0.70], accentHues: [0, 30, 180] },
    universeSentinel: { hull: [225, 0.25, 0.55], second: [225, 0.20, 0.35], plate: [45, 0.40, 0.60], accentHues: [190, 270, 45] },
    voidWarrior: { hull: [260, 0.20, 0.18], second: [260, 0.15, 0.28], plate: [250, 0.12, 0.42], accentHues: [280, 190, 340] },
    voidBeast: { hull: [270, 0.25, 0.16], second: [290, 0.20, 0.24], plate: [0, 0, 0.70], accentHues: [0, 280, 120] },
    chaosLord: { hull: [0, 0.15, 0.14], second: [270, 0.25, 0.25], plate: [30, 0.20, 0.40], accentHues: [0, 30, 280] },
    defaultSpace: { hull: [220, 0.10, 0.45], second: [220, 0.10, 0.30], plate: [220, 0.12, 0.60], accentHues: [0, 45, 200] }
});

const ENEMY_CLASS_TINT = Object.freeze({
    comum: [0, 0, 0],
    tanque: [-10, -0.08, -0.08],
    fragil: [18, 0.04, 0.06],
    boss: [0, -0.04, -0.05]
});

const PALETTE_LIMITS = Object.freeze({
    base: { s: 0.40, l: [0.14, 0.72] },
    accent: { s: 0.60, l: [0.42, 0.60] },
    light: { s: 0.70, l: [0.55, 0.70] }
});

// Cores de um inimigo: tema define a familia, a classe desloca o tom e a semente varia cada um
function makeEnemyPalette(theme, enemyClass, variant, seed, isBoss) {
    const base = ENEMY_THEME_PALETTES[theme] || ENEMY_THEME_PALETTES.defaultSpace;
    const tint = ENEMY_CLASS_TINT[isBoss ? 'boss' : enemyClass] || ENEMY_CLASS_TINT.comum;
    const rng = seededRandom(seed);
    const jitter = isBoss ? 0.5 : 1;
    const hueJitter = (rng() * 28 - 14) * jitter;
    const lightJitter = (rng() * 0.12 - 0.06) * jitter;
    const saturationScale = 0.85 + rng() * 0.15;
    const accentHue = base.accentHues[Math.floor(rng() * 3) % 3];
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    const make = (spec, limit) => [
        (spec[0] + tint[0] + hueJitter + 360) % 360,
        clamp((spec[1] + tint[1]) * saturationScale, 0, limit.s),
        clamp(spec[2] + tint[2] + lightJitter, limit.l[0], limit.l[1])
    ];
    const mixHue = (color, hue) => {
        const delta = ((hue - color[0] + 540) % 360) - 180;
        return [(color[0] + delta * 0.35 + 360) % 360, Math.max(color[1], 0.3), color[2]];
    };

    let plate = make(base.plate, PALETTE_LIMITS.base);
    let accent = make([accentHue, 0.58, 0.52], PALETTE_LIMITS.accent);
    let light = make([accentHue + 20, 0.68, 0.64], PALETTE_LIMITS.light);
    if (variant === 'escudeiro') plate = mixHue(plate, 200);
    if (variant === 'resistente') plate = mixHue(plate, 280);
    if (variant === 'atirador') light = mixHue(light, 0);
    if (variant === 'dispersor' || variant === 'hiperativo') accent = mixHue(accent, 48);

    const hex = (color) => PixelArt.hsl(color[0], color[1], color[2]);
    return {
        hullColor: hex(make(base.hull, PALETTE_LIMITS.base)),
        engineColor: hex(make(base.second, PALETTE_LIMITS.base)),
        weaponColor: hex(accent),
        shieldColor: hex(plate),
        sensorColor: hex(light)
    };
}

// ---------- tamanhos ----------
// Ate onde cada desenho chega a partir do centro, em multiplos do raio
const ENEMY_VISUAL_EXTENT = Object.freeze({
    drone: 1.2, robotSentinel: 1.5, spaceThief: 1.5, galacticPirate: 1.6, invaderAlien: 1.5,
    otherworldlyBeast: 1.9, intergalacticHunter: 1.7, universeSentinel: 1.7, voidWarrior: 1.7,
    voidBeast: 2.0, chaosLord: 3.5, defaultSpace: 1.15, pylon: 1.5, egg: 1.2
});
const BOSS_VISUAL_EXTENT = Object.freeze({
    drone: 1.5, robotSentinel: 1.6, spaceThief: 1.6, galacticPirate: 1.7, invaderAlien: 1.7,
    otherworldlyBeast: 1.8, intergalacticHunter: 1.8, universeSentinel: 1.8, voidWarrior: 1.8,
    voidBeast: 2.0, chaosLord: 3.5, defaultSpace: 1.2
});
// Distancia da barra de vida abaixo do centro, em multiplos do raio
const ENEMY_HEALTH_BAR_FACTOR = Object.freeze({
    drone: 1.4, robotSentinel: 1.6, spaceThief: 1.5, galacticPirate: 1.6, invaderAlien: 1.6,
    otherworldlyBeast: 2.0, intergalacticHunter: 1.8, universeSentinel: 1.8, voidWarrior: 1.9,
    voidBeast: 2.1, chaosLord: 3.0, defaultSpace: 1.4, pylon: 1.6, egg: 1.4
});

// ---------- caneta das receitas ----------
function makePen(c, R, e) {
    const K = '#000000';
    const edge = Math.min(PixelArt.PX, R * 0.1);
    const finish = (color) => {
        c.fillStyle = color;
        c.fill();
        c.strokeStyle = K;
        c.lineWidth = edge;
        c.stroke();
    };
    const path = (points, close = true) => {
        c.beginPath();
        points.forEach(([x, y], i) => (i ? c.lineTo(x * R, y * R) : c.moveTo(x * R, y * R)));
        if (close) c.closePath();
    };
    const pen = {
        c, R, K, Wh: '#FFFFFF',
        H: e.hullColor, E: e.engineColor, W: e.weaponColor, S: e.shieldColor, L: e.sensorColor,
        poly(color, points) { path(points); finish(color); },
        rect(color, x0, y0, x1, y1) { pen.poly(color, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); },
        ell(color, x, y, rx, ry, rotation = 0) {
            c.beginPath();
            c.ellipse(x * R, y * R, rx * R, ry * R, rotation, 0, Math.PI * 2);
            finish(color);
        },
        disk(color, x, y, radius) { pen.ell(color, x, y, radius, radius); },
        // anel aberto (halo): arco de elipse com espessura em raios
        ring(color, x, y, rx, ry, width, from = 0, to = Math.PI * 2) {
            c.beginPath();
            c.ellipse(x * R, y * R, rx * R, ry * R, 0, from, to);
            c.strokeStyle = color;
            c.lineWidth = Math.max(PixelArt.PX, width * R);
            c.stroke();
        },
        ngon(color, sides, radius, turn = 0, x = 0, y = 0) {
            const points = [];
            for (let i = 0; i < sides; i++) {
                const a = turn + (i / sides) * Math.PI * 2;
                points.push([x + Math.cos(a) * radius, y + Math.sin(a) * radius]);
            }
            pen.poly(color, points);
        },
        // traco grosso com borda escura
        line(color, points, width) {
            c.lineCap = 'butt';
            path(points, false);
            c.strokeStyle = K;
            c.lineWidth = width * R + edge * 1.6;
            c.stroke();
            path(points, false);
            c.strokeStyle = color;
            c.lineWidth = Math.max(PixelArt.PX, width * R);
            c.stroke();
        },
        // forma de curvas: start = [x, y]; curves = [[cx, cy, x, y], ...]
        blob(color, start, curves) {
            c.beginPath();
            c.moveTo(start[0] * R, start[1] * R);
            curves.forEach(([cx, cy, x, y]) => c.quadraticCurveTo(cx * R, cy * R, x * R, y * R));
            c.closePath();
            finish(color);
        },
        // pixels soltos, sem contorno (tamanho em celulas)
        dot(color, x, y, w = 1, h = w) {
            const P = PixelArt.PX;
            c.fillStyle = color;
            c.fillRect(x * R - (w * P) / 2, y * R - (h * P) / 2, w * P, h * P);
        },
        mirror(draw) { draw(1); draw(-1); }
    };
    return pen;
}

// ---------- modelos dos inimigos comuns ----------
const MINION_RECIPES = {
    drone(p, e) {
        const { H, E, W, S, L, Wh } = p;
        const rotor = (x, y, r) => { p.disk(S, x, y, r); p.line(E, [[x - r, y], [x + r, y]], 0.09); };
        if (e.enemyClass === 'tanque') {
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                p.line(E, [[0, 0], [Math.cos(a) * 0.8, Math.sin(a) * 0.8]], 0.14);
                rotor(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0.22);
            }
            p.mirror((s) => p.rect(W, s * 0.12, 0.35, s * 0.34, 0.8));
            p.ngon(H, 6, 0.55);
            p.ngon(S, 6, 0.38, Math.PI / 6);
            p.disk(L, 0, 0, 0.2);
        } else if (e.enemyClass === 'fragil') {
            p.mirror((s) => { p.line(E, [[0, 0], [s * 0.65, 0]], 0.16); rotor(s * 0.68, 0, 0.34); });
            p.line(W, [[0, 0.45], [0, 0.98]], 0.18);
            p.poly(H, [[0, -0.7], [0.34, 0], [0, 0.65], [-0.34, 0]]);
            p.disk(L, 0, -0.1, 0.25);
        } else {
            p.mirror((s) => {
                p.line(E, [[0, 0], [s * 0.62, -0.62]], 0.16);
                p.line(E, [[0, 0], [s * 0.62, 0.62]], 0.16);
                rotor(s * 0.62, -0.62, 0.3);
                rotor(s * 0.62, 0.62, 0.3);
            });
            p.line(E, [[0, -0.4], [0, -0.78]], 0.1);
            p.dot(L, 0, -0.82);
            p.ngon(H, 8, 0.48, Math.PI / 8);
            p.disk(L, 0, 0, 0.22);
        }
        p.dot(Wh, -0.07, -0.08);
        if (e.variant === 'escudeiro') p.ring(S, 0, 0, 0.72, 0.72, 0.18, -Math.PI * 0.83, -Math.PI * 0.17);
        if (e.variant === 'resistente') {
            p.mirror((s) => { p.poly(S, [[s * 0.8, -0.25], [s * 1.12, 0], [s * 0.8, 0.25]]); p.dot(Wh, s * 0.35, -0.28); p.dot(Wh, s * 0.35, 0.28); });
        }
        if (e.variant === 'atirador') p.rect(W, -0.09, -1.15, 0.09, -0.2);
        if (e.variant === 'dispersor') [-0.4, 0, 0.4].forEach((a) => p.line(W, [[a * 0.5, -0.3], [a * 1.6, -1.05]], 0.12));
        if (e.variant === 'hiperativo') p.mirror((s) => p.line(L, [[s * 0.2, 0.55], [s * 0.35, 1.1]], 0.1));
    },

    robotSentinel(p, e) {
        const { H, E, W, S, L } = p;
        if (e.enemyClass === 'tanque') {
            p.rect(E, -0.82, 0.45, 0.82, 0.98);
            for (let i = -2; i <= 2; i++) p.disk(S, i * 0.3, 0.72, 0.12);
            p.rect(W, 0.45, -1.12, 0.72, -0.4);
            p.rect(H, -0.72, -0.42, 0.72, 0.48);
            p.rect(S, -0.4, -0.18, 0.4, 0.28);
            p.mirror((s) => p.rect(S, s * 0.72, -0.5, s * 1.0, 0.2));
            p.rect(S, -0.34, -0.74, 0.2, -0.38);
            p.rect(L, -0.28, -0.66, 0.14, -0.52);
            p.dot(L, 0, 0.05, 2);
        } else if (e.enemyClass === 'fragil') {
            p.mirror((s) => p.line(E, [[s * 0.15, 0.3], [s * 0.45, 0.6], [s * 0.3, 1.05]], 0.14));
            p.rect(H, -0.24, -0.22, 0.24, 0.42);
            p.mirror((s) => p.line(E, [[s * 0.2, -0.1], [s * 0.6, 0.25]], 0.13));
            p.disk(S, 0, -0.6, 0.45);
            p.disk(L, 0, -0.6, 0.23);
            p.line(E, [[0.25, -0.95], [0.5, -1.25]], 0.08);
        } else {
            p.mirror((s) => { p.rect(E, s * 0.14, 0.35, s * 0.44, 0.98); p.rect(S, s * 0.12, 0.85, s * 0.52, 1.0); });
            p.rect(H, -0.55, -0.42, 0.55, 0.4);
            p.rect(S, -0.3, -0.25, 0.3, 0.18);
            p.disk(L, 0, -0.02, 0.12);
            p.rect(H, -0.86, -0.35, -0.6, 0.38);
            p.rect(E, 0.6, -0.35, 0.86, 0.1);
            p.rect(W, 0.62, 0.1, 0.84, 0.58);
            p.mirror((s) => p.disk(S, s * 0.62, -0.38, 0.2));
            p.rect(S, -0.32, -0.9, 0.32, -0.45);
            p.rect(L, -0.28, -0.76, 0.28, -0.6);
            p.line(E, [[0.2, -0.9], [0.36, -1.18]], 0.08);
        }
        if (e.variant === 'escudeiro') { p.rect(S, -1.12, -0.55, -0.62, 0.68); p.rect(L, -0.93, -0.45, -0.81, 0.55); }
        if (e.variant === 'resistente') p.mirror((s) => { p.poly(S, [[s * 0.55, -0.55], [s * 1.05, -0.95], [s * 0.95, -0.4]]); p.dot(L, s * 0.5, 0.3); });
        if (e.variant === 'atirador') { p.rect(W, 0.6, -1.3, 0.78, 0.15); p.dot(L, 0.69, -1.3); }
        if (e.variant === 'dispersor') [-0.35, 0, 0.35].forEach((a) => p.line(W, [[0.6, 0], [0.75 + a, -0.8]], 0.11));
        if (e.variant === 'hiperativo') p.mirror((s) => { p.rect(E, s * 0.5, 0.1, s * 0.75, 0.45); p.line(L, [[s * 0.62, 0.55], [s * 0.72, 1.1]], 0.1); });
    },

    spaceThief(p, e) {
        const { H, E, W, S, L, K, Wh } = p;
        const wide = e.enemyClass === 'tanque' ? 0.82 : (e.enemyClass === 'fragil' ? 0.36 : 0.6);
        const sack = (x, y, r) => {
            p.disk(S, x, y, r);
            p.poly(S, [[x - r * 0.4, y - r * 1.4], [x + r * 0.4, y - r * 1.4], [x, y - r * 0.8]]);
            p.disk(W, x, y + r * 0.15, r * 0.42);
            p.dot(Wh, x - r * 0.15, y);
        };
        if (e.enemyClass !== 'fragil') sack(wide + 0.14, 0.25, 0.32);
        if (e.enemyClass === 'tanque') sack(-wide - 0.14, 0.3, 0.3);
        p.poly(H, [[0, -1.0], [wide * 0.75, -0.6], [wide, 0.9], [wide * 0.4, 0.72], [0, 0.92], [-wide * 0.4, 0.72], [-wide, 0.9], [-wide * 0.75, -0.6]]);
        p.ell(E, 0, -0.5, 0.33, 0.27);
        p.rect(K, -0.34, -0.62, 0.34, -0.45);
        if (e.enemyClass === 'fragil') p.mirror((s) => p.disk(L, s * 0.17, -0.53, 0.14));
        else p.mirror((s) => p.dot(Wh, s * 0.15, -0.53));
        p.line(E, [[-wide * 0.8, 0.2], [wide * 0.8, 0.02]], 0.1);
        if (e.enemyClass === 'tanque') p.line(W, [[-0.75, 0.6], [0.55, -0.35], [0.8, -0.3]], 0.17);
        else p.line(W, [[-wide, 0.15], [-wide - 0.42, -0.25]], e.enemyClass === 'fragil' ? 0.17 : 0.13);
        if (e.variant === 'escudeiro') { p.disk(S, -0.72, 0.2, 0.43); p.line(W, [[-1.02, 0.2], [-0.42, 0.2]], 0.11); }
        if (e.variant === 'resistente') p.mirror((s) => p.poly(S, [[s * 0.45, -0.65], [s * 1.0, -0.8], [s * 0.7, -0.25]]));
        if (e.variant === 'atirador') { p.line(W, [[0.25, 0.2], [0.25, -1.3]], 0.14); p.dot(L, 0.25, -1.3, 2); }
        if (e.variant === 'dispersor') { p.line(E, [[0.2, 0.35], [0.7, -0.35]], 0.16); p.poly(W, [[0.5, -0.4], [1.15, -0.85], [1.2, -0.15]]); }
        if (e.variant === 'hiperativo') p.mirror((s) => p.line(L, [[s * 0.3, 0.95], [s * 0.55, 1.35]], 0.11));
    },

    galacticPirate(p, e) {
        const { H, E, W, S, L, K, Wh } = p;
        const ports = (y, count) => {
            for (let i = 0; i < count; i++) p.disk(W, -0.55 + (i * 1.1) / Math.max(1, count - 1), y, 0.11);
        };
        const flag = (x, y) => {
            p.rect(K, x, y - 0.12, x + 0.42, y + 0.18);
            p.dot(Wh, x + 0.2, y - 0.01, 2);
            p.dot(Wh, x + 0.1, y + 0.12); p.dot(Wh, x + 0.32, y + 0.12);
        };
        if (e.enemyClass === 'fragil') {
            p.line(E, [[0, -1.05], [0, 0.3]], 0.1);
            p.poly(S, [[0.04, -1.0], [0.75, 0.05], [0.04, 0.05]]);
            p.poly(H, [[-0.8, 0.22], [0.98, 0.18], [0.55, 0.62], [-0.5, 0.62]]);
            p.disk(W, 0.2, 0.4, 0.13);
            flag(-0.45, -0.95);
        } else if (e.enemyClass === 'tanque') {
            [-0.42, 0.38].forEach((x) => { p.line(E, [[x, -1.12], [x, 0]], 0.09); p.rect(S, x - 0.34, -0.9, x + 0.34, -0.28); });
            flag(0.4, -1.1);
            p.rect(E, -1.0, -0.38, -0.62, 0.05);
            p.poly(H, [[-1.02, -0.05], [1.02, -0.05], [0.8, 0.82], [-0.85, 0.82]]);
            ports(0.2, 4); ports(0.55, 4);
            p.line(E, [[0.9, 0], [1.35, -0.2]], 0.09);
        } else {
            p.line(E, [[0, -1.08], [0, 0.15]], 0.1);
            p.poly(S, [[-0.52, -0.82], [0.56, -0.82], [0.46, -0.12], [-0.44, -0.12]]);
            p.line(E, [[-0.46, -0.46], [0.5, -0.46]], 0.05);
            flag(0.06, -1.04);
            p.line(E, [[0.85, 0.12], [1.28, -0.12]], 0.09);
            p.poly(H, [[-0.98, 0.12], [0.98, 0.12], [0.7, 0.68], [-0.76, 0.68]]);
            p.line(E, [[-0.88, 0.28], [0.9, 0.28]], 0.05);
            ports(0.45, 3);
        }
        if (e.variant === 'escudeiro') p.poly(S, [[0.72, -0.05], [1.4, 0.15], [0.62, 0.85]]);
        if (e.variant === 'resistente') for (let i = -3; i <= 3; i++) p.dot(L, i * 0.25, 0.04, 2);
        if (e.variant === 'atirador') { p.line(W, [[0.55, -0.02], [1.5, -0.45]], 0.17); p.dot(L, 1.5, -0.45, 2); }
        if (e.variant === 'dispersor') [-0.45, 0, 0.45].forEach((a) => p.line(W, [[a * 0.6, 0.7], [a * 1.5, 1.2]], 0.12));
        if (e.variant === 'hiperativo') p.mirror((s) => p.line(L, [[-0.9, 0.35 + s * 0.15], [-1.45, 0.35 + s * 0.25]], 0.1));
    },

    invaderAlien(p, e) {
        const { H, E, W, S, L, K, Wh } = p;
        const eye = (x, y, rx, ry) => { p.ell(K, x, y, rx, ry); p.dot(Wh, x - rx * 0.35, y - ry * 0.35); };
        if (e.enemyClass === 'tanque') {
            p.poly(L, [[-0.35, 0.4], [0.35, 0.4], [0.55, 0.95], [-0.55, 0.95]]);
            p.disk(E, 0, -0.18, 0.62);
            p.ell(H, 0, -0.28, 0.34, 0.38);
            p.mirror((s) => eye(s * 0.15, -0.32, 0.1, 0.14));
            p.ell(S, 0, 0.25, 1.1, 0.34);
            for (let i = -2; i <= 2; i++) p.disk(L, i * 0.42, 0.27, 0.09);
        } else if (e.enemyClass === 'fragil') {
            [-0.5, -0.18, 0.18, 0.5].forEach((x, i) => {
                const s = i < 2 ? -1 : 1;
                p.line(W, [[x * 0.6, 0.05], [x, 0.55], [x + s * 0.25, 0.8], [x + s * 0.05, 1.1]], 0.14);
            });
            p.ell(H, 0, -0.35, 0.55, 0.6);
            p.mirror((s) => eye(s * 0.22, -0.28, 0.14, 0.2));
        } else {
            p.mirror((s) => {
                p.line(E, [[s * 0.28, -0.4], [s * 0.45, -0.95]], 0.1);
                p.disk(L, s * 0.48, -0.98, 0.14);
                [0.15, 0.4, 0.62].forEach((x) => p.line(W, [[s * x, 0.3], [s * (x + 0.18), 0.78]], 0.13));
                p.line(E, [[s * 0.65, -0.05], [s * 0.95, 0]], 0.14);
                p.poly(W, [[s * 0.9, -0.28], [s * 1.2, -0.12], [s * 1.0, 0], [s * 1.2, 0.14], [s * 0.9, 0.26]]);
            });
            p.poly(H, [[-0.45, -0.52], [0.45, -0.52], [0.45, -0.35], [0.72, -0.35], [0.72, 0.4], [-0.72, 0.4], [-0.72, -0.35], [-0.45, -0.35]]);
            p.mirror((s) => eye(s * 0.3, -0.1, 0.17, 0.21));
            p.line(K, [[-0.22, 0.24], [0.22, 0.24]], 0.06);
        }
        if (e.variant === 'escudeiro') p.ring(S, 0, 0, 1.0, 1.0, 0.18, -Math.PI * 0.8, -Math.PI * 0.2);
        if (e.variant === 'resistente') p.mirror((s) => p.poly(S, [[s * 0.55, -0.5], [s * 1.15, -0.75], [s * 0.85, -0.22]]));
        if (e.variant === 'atirador') { p.rect(W, -0.1, -1.35, 0.1, -0.6); p.dot(L, 0, -1.35, 2); }
        if (e.variant === 'dispersor') [-0.55, 0, 0.55].forEach((a) => p.line(W, [[a * 0.5, -0.8], [a, -1.3]], 0.12));
        if (e.variant === 'hiperativo') p.mirror((s) => p.line(L, [[s * 0.4, 0.9], [s * 0.6, 1.35]], 0.11));
    },

    otherworldlyBeast(p, e) {
        const { H, E, W, S, L, K, Wh } = p;
        const teeth = (y, count, width, dir) => {
            for (let i = 0; i < count; i++) {
                const x = -width + (i * width * 2) / (count - 1);
                p.poly(Wh, [[x - 0.07, y], [x + 0.07, y], [x, y + dir * 0.16]]);
            }
        };
        if (e.enemyClass === 'fragil') {
            [-0.15, 0.2, 0.55].forEach((y) => p.mirror((s) => p.line(E, [[s * 0.15, y], [s * 0.7, y - 0.12], [s * 0.85, y + 0.25]], 0.1)));
            p.line(W, [[0, 0.7], [0.25, 1.05], [0.5, 0.9]], 0.15);
            p.disk(H, 0, 0.52, 0.24);
            p.disk(H, 0, 0.12, 0.32);
            p.disk(H, 0, -0.42, 0.45);
            p.mirror((s) => { p.disk(L, s * 0.19, -0.5, 0.13); p.line(S, [[s * 0.22, -0.75], [s * 0.4, -1.1], [s * 0.1, -1.2]], 0.12); });
            teeth(-0.2, 4, 0.2, 1);
        } else {
            if (e.enemyClass === 'tanque') [-0.45, 0, 0.45].forEach((x) => p.poly(S, [[x - 0.2, -0.65], [x, -1.35], [x + 0.2, -0.65]]));
            const w = e.enemyClass === 'tanque' ? 1.05 : 0.85;
            p.mirror((s) => [0.45, 0.65, 0.85].forEach((y, i) => p.line(W, [[s * (w - 0.1 * i), y - 0.15], [s * (w + 0.3 - 0.1 * i), y + 0.12]], 0.1)));
            p.poly(H, [[-0.35, -0.75], [0.35, -0.75], [w, -0.35], [w * 0.92, 0.35], [0.5, 0.95], [0.22, 0.7], [-0.22, 0.7], [-0.5, 0.95], [-w * 0.92, 0.35], [-w, -0.35]]);
            p.mirror((s) => {
                p.poly(S, [[s * 0.22, -0.68], [s * 0.75, -1.2], [s * 0.7, -0.95], [s * 0.55, -0.6]]);
                p.disk(L, s * 0.27, -0.38, 0.13);
                p.disk(L, s * 0.55, -0.22, 0.08);
            });
            p.ell(K, 0, 0.2, 0.48, 0.27);
            teeth(0.0, 5, 0.34, 1);
            teeth(0.43, 4, 0.28, -1);
            if (e.enemyClass === 'tanque') p.mirror((s) => p.poly(Wh, [[s * 0.4, 0.35], [s * 0.72, -0.15], [s * 0.62, 0.45]]));
        }
        if (e.variant === 'escudeiro') p.poly(S, [[-1.2, -0.35], [-0.68, -0.55], [-0.62, 0.45], [-1.05, 0.65]]);
        if (e.variant === 'resistente') p.mirror((s) => p.line(S, [[s * 0.6, -0.5], [s * 1.2, -0.75]], 0.15));
        if (e.variant === 'atirador') [-0.7, -0.35, 0, 0.35, 0.7].forEach((a) => p.line(W, [[a * 0.35, -0.75], [a, -1.5 + Math.abs(a) * 0.3]], 0.09));
        if (e.variant === 'dispersor') [-0.6, 0, 0.6].forEach((a) => p.disk(W, a, -1.15 + Math.abs(a) * 0.4, 0.17));
        if (e.variant === 'hiperativo') p.mirror((s) => p.line(L, [[s * 0.55, 0.75], [s * 1.0, 1.3]], 0.1));
    },

    intergalacticHunter(p, e) {
        const { H, E, W, S, L, Wh, K } = p;
        const mask = (y) => {
            p.mirror((s) => [0.3, 0.46].forEach((x, i) => p.line(E, [[s * 0.22, y - 0.28], [s * x, y], [s * (x + 0.06), y + 0.35 + i * 0.1]], 0.09)));
            p.poly(S, [[-0.27, y - 0.38], [0.27, y - 0.38], [0.33, y + 0.02], [0, y + 0.17], [-0.33, y + 0.02]]);
            p.mirror((s) => p.line(L, [[s * 0.06, y - 0.12], [s * 0.22, y - 0.2]], 0.09));
            p.dot(L, 0, y - 0.31); p.dot(L, -0.07, y - 0.22); p.dot(L, 0.07, y - 0.22);
        };
        if (e.enemyClass === 'fragil') {
            p.poly(E, [[-0.25, -0.35], [0.25, -0.35], [0.55, 0.65], [-0.55, 0.65]]);
            p.mirror((s) => p.line(H, [[s * 0.14, 0.3], [s * 0.35, 1.05]], 0.16));
            p.poly(H, [[-0.28, -0.35], [0.28, -0.35], [0.18, 0.38], [-0.18, 0.38]]);
            p.line(E, [[0.55, 0.9], [0.72, -0.8]], 0.09);
            p.poly(W, [[0.72, -1.25], [1.05, -0.75], [0.62, -0.72]]);
            mask(-0.55);
        } else {
            const w = e.enemyClass === 'tanque' ? 0.72 : 0.52;
            if (e.enemyClass === 'tanque') { p.line(E, [[-0.95, 0.98], [-0.95, -1.2]], 0.1); p.poly(W, [[-1.12, -1.1], [-0.95, -1.55], [-0.78, -1.1]]); }
            p.mirror((s) => { p.line(H, [[s * 0.22, 0.35], [s * 0.35, 0.98]], 0.22); p.line(E, [[s * w, -0.3], [s * (w + 0.2), 0.3]], 0.17); p.poly(W, [[s * (w + 0.12), 0.25], [s * (w + 0.3), 0.8], [s * (w + 0.3), 0.25]]); });
            p.poly(H, [[-w, -0.45], [w, -0.45], [0.3, 0.45], [-0.3, 0.45]]);
            p.rect(E, -0.36, 0.34, 0.36, 0.52);
            p.disk(Wh, 0.2, 0.55, 0.12); p.dot(K, 0.2, 0.55);
            p.rect(W, 0.42, -0.85, 0.68, -0.55);
            if (e.enemyClass === 'tanque') { p.rect(W, -0.68, -0.85, -0.42, -0.55); p.mirror((s) => p.disk(S, s * w, -0.38, 0.28)); }
            mask(-0.62);
        }
        if (e.variant === 'escudeiro') { p.disk(S, -0.75, 0.15, 0.4); p.disk(Wh, -0.75, 0.1, 0.14); p.dot(K, -0.75, 0.1); }
        if (e.variant === 'resistente') p.mirror((s) => p.poly(S, [[s * 0.5, -0.55], [s * 1.05, -0.85], [s * 0.85, -0.2]]));
        if (e.variant === 'atirador') { p.rect(W, 0.45, -1.45, 0.65, -0.55); p.dot(L, 0.55, -1.45, 2); }
        if (e.variant === 'dispersor') { p.ngon(W, 3, 0.4, -Math.PI / 2, -0.82, 0.15); p.ngon(W, 3, 0.4, Math.PI / 2, -0.82, 0.15); p.dot(L, -0.82, 0.15, 2); }
        if (e.variant === 'hiperativo') p.mirror((s) => p.line(L, [[s * 0.5, 0.75], [s * 0.9, 1.25]], 0.1));
    },

    universeSentinel(p, e) {
        const { H, E, W, S, L, K, Wh } = p;
        const eye = (y, w) => { p.ell(Wh, 0, y, w, w * 0.62); p.disk(L, 0, y, w * 0.46); p.dot(K, 0, y); };
        const halo = (y, rx, back) => p.ring(E, 0, y, rx, rx * 0.28, 0.13, back ? Math.PI : 0, back ? Math.PI * 2 : Math.PI);
        const shard = (x, y) => p.poly(W, [[x, y - 0.24], [x + 0.14, y], [x, y + 0.24], [x - 0.14, y]]);
        if (e.enemyClass === 'fragil') {
            halo(-0.05, 0.95, true);
            p.disk(H, 0, -0.05, 0.6);
            p.disk(S, 0, -0.05, 0.45);
            eye(-0.05, 0.42);
            halo(-0.05, 0.95, false);
            shard(0, 0.9);
        } else {
            halo(-0.55, 0.7, true);
            if (e.enemyClass === 'tanque') {
                halo(0.35, 0.9, true);
                p.mirror((s) => p.poly(S, [[s * 0.68, -0.35], [s * 1.02, -0.25], [s * 0.95, 0.7], [s * 0.68, 0.55]]));
            }
            const w = e.enemyClass === 'tanque' ? 0.56 : 0.42;
            p.poly(H, [[0, -1.05], [w, -0.32], [w * 0.8, 0.75], [0, 1.02], [-w * 0.8, 0.75], [-w, -0.32]]);
            p.poly(S, [[0, -0.82], [w * 0.62, -0.28], [w * 0.48, 0.62], [0, 0.8], [-w * 0.48, 0.62], [-w * 0.62, -0.28]]);
            p.poly(H, [[0, -0.68], [w * 0.45, -0.25], [w * 0.33, 0.52], [0, 0.65], [-w * 0.33, 0.52], [-w * 0.45, -0.25]]);
            eye(-0.05, 0.34);
            halo(-0.55, 0.7, false);
            if (e.enemyClass === 'tanque') halo(0.35, 0.9, false);
            else p.mirror((s) => { shard(s * 0.82, -0.15); shard(s * 0.72, 0.6); });
        }
        if (e.variant === 'escudeiro') p.ring(S, 0, 0, 1.12, 1.12, 0.16, -Math.PI * 0.75, -Math.PI * 0.25);
        if (e.variant === 'resistente') p.mirror((s) => p.poly(S, [[s * 0.75, -0.75], [s * 1.2, -1.0], [s * 1.05, -0.55]]));
        if (e.variant === 'atirador') { p.line(W, [[0, -0.95], [0, -1.5]], 0.14); p.dot(L, 0, -1.52, 2); }
        if (e.variant === 'dispersor') [-0.6, 0, 0.6].forEach((a) => shard(a, -1.25 + Math.abs(a) * 0.45));
        if (e.variant === 'hiperativo') p.mirror((s) => p.line(L, [[s * 0.3, 0.9], [s * 0.55, 1.4]], 0.1));
    },

    voidWarrior(p, e) {
        const { H, E, W, S, L } = p;
        const horns = (y, span) => p.mirror((s) => p.line(S, [[s * 0.18, y], [s * span, y - 0.18], [s * span, y - 0.5]], 0.12));
        if (e.variant === 'hiperativo') p.poly(E, [[-0.5, -0.65], [0.25, -0.65], [0.15, 0.95], [-0.75, 0.9]]);
        if (e.enemyClass === 'fragil') {
            p.poly(E, [[-0.3, -0.35], [0.3, -0.35], [0.55, 0.6], [0.2, 0.45], [0, 0.65], [-0.2, 0.45], [-0.55, 0.6]]);
            p.mirror((s) => { p.line(H, [[s * 0.12, 0.3], [s * 0.3, 1.0]], 0.15); p.line(E, [[s * 0.2, -0.15], [s * 0.6, 0.2]], 0.12); p.poly(W, [[s * 0.55, 0.15], [s * 1.08, -0.45], [s * 0.72, 0.3]]); });
            p.poly(H, [[-0.26, -0.35], [0.26, -0.35], [0.18, 0.4], [-0.18, 0.4]]);
            p.poly(H, [[0, -1.12], [0.38, -0.65], [0.28, -0.25], [-0.28, -0.25], [-0.38, -0.65]]);
            p.line(L, [[-0.2, -0.55], [0.2, -0.55]], 0.11);
        } else {
            const w = e.enemyClass === 'tanque' ? 0.68 : 0.46;
            p.poly(E, [[-w, -0.45], [w, -0.45], [w + 0.32, 0.95], [w * 0.55, 0.72], [0.2, 1.0], [0, 0.75], [-0.2, 1.0], [-w * 0.55, 0.72], [-w - 0.32, 0.95]]);
            p.mirror((s) => p.line(H, [[s * 0.2, 0.35], [s * 0.3, 0.98]], 0.24));
            p.poly(H, [[-w, -0.45], [w, -0.45], [0.3, 0.45], [-0.3, 0.45]]);
            p.disk(L, 0, -0.12, 0.14);
            if (e.enemyClass === 'tanque') {
                p.line(E, [[0.95, 1.0], [0.95, -1.15]], 0.12);
                p.mirror((s) => p.poly(W, [[0.95, -1.05], [0.95 + s * 0.42, -1.3], [0.95 + s * 0.45, -0.65], [0.95, -0.82]]));
                p.mirror((s) => p.rect(S, s * 0.5, -0.82, s * 0.92, -0.28));
            } else {
                p.line(W, [[0.62, 0.22], [0.86, -1.2]], 0.16);
                p.line(L, [[0.64, 0.1], [0.85, -1.1]], 0.05);
                p.line(S, [[0.45, 0.14], [0.85, 0.24]], 0.1);
                p.mirror((s) => p.poly(S, [[s * 0.3, -0.55], [s * 0.8, -0.72], [s * 0.7, -0.22]]));
            }
            p.rect(H, -0.3, -0.92, 0.3, -0.42);
            p.line(L, [[-0.22, -0.74], [0.22, -0.74]], 0.09);
            p.line(L, [[0, -0.74], [0, -0.5]], 0.09);
            horns(-0.8, 0.48);
        }
        if (e.variant === 'escudeiro') p.poly(S, [[-1.15, -0.45], [-0.6, -0.45], [-0.62, 0.35], [-0.88, 0.7], [-1.13, 0.35]]);
        if (e.variant === 'resistente') p.mirror((s) => [0, 0.35].forEach((y) => p.poly(S, [[s * 0.72, y - 0.2], [s * 1.18, y], [s * 0.72, y + 0.1]])));
        if (e.variant === 'atirador') { p.ring(W, -0.45, -0.1, 0.55, 0.9, 0.11, Math.PI * 0.6, Math.PI * 1.4); p.line(L, [[-0.6, -0.1], [-1.35, -0.1]], 0.08); }
        if (e.variant === 'dispersor') [-0.55, 0, 0.55].forEach((a) => p.poly(W, [[a - 0.12, -1.2], [a, -1.55], [a + 0.12, -1.2]]));
        if (e.variant === 'hiperativo') p.mirror((s) => p.line(L, [[s * 0.45, 0.95], [s * 0.7, 1.4]], 0.1));
    },

    voidBeast(p, e) {
        const { H, E, W, S, L, K, Wh } = p;
        const eyes = (list) => list.forEach(([x, y, r]) => { p.disk(L, x, y, r); p.dot(K, x, y); });
        const fangs = (y, width, count, dir) => {
            for (let i = 0; i < count; i++) {
                const x = -width + (i * width * 2) / (count - 1);
                p.poly(Wh, [[x - 0.08, y], [x + 0.08, y], [x, y + dir * 0.19]]);
            }
        };
        if (e.enemyClass === 'fragil') {
            p.blob(E, [0, -0.2], [[0.55, 0.5, 0.15, 0.85], [0.6, 1.2, -0.25, 1.35], [0.05, 0.9, -0.35, 0.65], [-0.55, 0.4, 0, -0.2]]);
            p.blob(H, [0, -1.15], [[0.35, -0.7, 0.62, -0.25], [0.55, 0.42, 0, 0.45], [-0.55, 0.42, -0.62, -0.25], [-0.35, -0.7, 0, -1.15]]);
            eyes([[0, -0.2, 0.32]]);
        } else {
            [-0.55, -0.28, 0, 0.28, 0.55].forEach((x, i) => p.line(E, [[x, 0.55], [x * 1.35 + (i % 2 ? 0.15 : -0.15), 0.98], [x * 1.2, 1.35]], 0.13));
            p.mirror((s) => {
                p.line(W, [[s * 0.6, -0.25], [s * 1.15, -0.65], [s * 1.5, -0.35]], 0.14);
                p.line(W, [[s * 0.65, 0.2], [s * 1.2, 0.45], [s * 1.4, 0.15]], 0.14);
            });
            if (e.enemyClass === 'tanque') [-0.6, -0.2, 0.2, 0.6].forEach((x) => p.poly(S, [[x - 0.17, -0.7], [x, -1.35], [x + 0.17, -0.7]]));
            const w = e.enemyClass === 'tanque' ? 1.02 : 0.85;
            p.blob(H, [0, -0.92], [[w, -0.95, w * 0.95, 0], [w * 1.1, 0.78, 0, 0.8], [-w * 1.1, 0.78, -w * 0.95, 0], [-w, -0.95, 0, -0.92]]);
            if (e.enemyClass === 'tanque') {
                p.ell(K, 0, 0.18, 0.68, 0.45);
                fangs(-0.2, 0.52, 6, 1); fangs(0.57, 0.46, 5, -1);
                eyes([[-0.55, -0.45, 0.13], [-0.2, -0.58, 0.1], [0.15, -0.5, 0.15], [0.55, -0.42, 0.1], [-0.82, -0.1, 0.09], [0.84, -0.12, 0.11]]);
            } else {
                p.blob(K, [-0.55, 0.12], [[0, 0.35, 0.55, 0.12], [0.1, 0.82, -0.55, 0.12]]);
                fangs(0.24, 0.3, 4, 1); fangs(0.5, 0.18, 3, -1);
                eyes([[-0.4, -0.42, 0.17], [0.12, -0.58, 0.11], [0.45, -0.25, 0.14], [-0.05, -0.18, 0.09], [-0.62, -0.1, 0.08]]);
            }
        }
        if (e.variant === 'escudeiro') p.ring(S, 0, 0, 1.15, 1.15, 0.2, -Math.PI * 0.78, -Math.PI * 0.22);
        if (e.variant === 'resistente') p.mirror((s) => p.poly(S, [[s * 0.75, -0.65], [s * 1.35, -1.1], [s * 1.05, -0.35]]));
        if (e.variant === 'atirador') { p.line(W, [[0, -0.85], [0, -1.6]], 0.18); p.disk(L, 0, -1.65, 0.19); }
        if (e.variant === 'dispersor') [-0.65, 0, 0.65].forEach((a) => p.disk(L, a, -1.4 + Math.abs(a) * 0.5, 0.15));
        if (e.variant === 'hiperativo') p.mirror((s) => p.line(L, [[s * 0.8, 0.8], [s * 1.25, 1.4]], 0.1));
    },

    // construcoes invocadas pelos chefes
    pylon(p) {
        p.poly(p.E, [[-0.95, 1.2], [0.95, 1.2], [0.6, 0.72], [-0.6, 0.72]]);
        p.rect(p.H, -0.34, -0.35, 0.34, 0.75);
        p.mirror((s) => p.poly(p.S, [[s * 0.34, -0.1], [s * 0.85, 0.2], [s * 0.34, 0.5]]));
        p.line(p.E, [[-0.34, 0.18], [0.34, 0.18]], 0.12);
        p.poly(p.L, [[0, -1.35], [0.48, -0.75], [0, -0.2], [-0.48, -0.75]]);
        p.dot(p.Wh, -0.14, -0.86, 2);
    },
    egg(p) {
        p.ell(p.E, 0, 0.72, 1.0, 0.35);
        p.blob(p.S, [0, -1.05], [[0.8, -0.85, 0.8, 0.15], [0.75, 0.95, 0, 0.95], [-0.75, 0.95, -0.8, 0.15], [-0.8, -0.85, 0, -1.05]]);
        [[-0.35, -0.35, 0.18], [0.3, 0.05, 0.22], [-0.15, 0.5, 0.14]].forEach(([x, y, r]) => p.disk(p.H, x, y, r));
        p.line(p.L, [[-0.1, -0.8], [0.18, -0.52], [-0.02, -0.3]], 0.1);
    },

    defaultSpace(p) {
        p.disk(p.H, 0, 0, 0.95);
        p.disk(p.S, 0, 0, 0.55);
        p.disk(p.L, 0, 0, 0.22);
        p.mirror((s) => p.rect(p.W, s * 0.8, -0.14, s * 1.1, 0.14));
    }
};

// ---------- modelos dos chefes ----------
const BOSS_RECIPES = {
    drone(p, e, pose) {
        const { H, E, W, S, L, Wh } = p;
        [-0.7, 0, 0.7].forEach((x) => { p.line(E, [[x * 0.5, -0.5], [x, -1.25 + Math.abs(x) * 0.2]], 0.06); p.disk(L, x, -1.28 + Math.abs(x) * 0.2, 0.07); });
        p.ngon(H, 6, 0.9);
        p.ngon(S, 6, 0.68, Math.PI / 6);
        p.ngon(H, 6, 0.52);
        p.disk(E, 0, 0, pose === 'bays_open' ? 0.46 : 0.4);
        p.disk(L, 0, 0, pose === 'bays_open' ? 0.34 : 0.27);
        p.disk(pose === 'charge' ? Wh : W, 0, 0, 0.13);
        p.dot(Wh, -0.12, -0.12, 2);
        p.mirror((s) => { p.rect(W, s * 0.2, 0.72, s * 0.42, 1.12); p.rect(E, s * 0.72, -0.1, s * 1.0, 0.1); });
    },
    // anel de ancoradouros do Nucleo (gira separado)
    droneBays(p, e, pose) {
        const { H, E, S, L } = p;
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
            const x = Math.cos(a) * 1.16;
            const y = Math.sin(a) * 1.16;
            p.line(E, [[Math.cos(a) * 0.85, Math.sin(a) * 0.85], [x, y]], 0.08);
            p.disk(S, x, y, 0.2);
            if (pose === 'bays_open') p.disk(p.K, x, y, 0.12);
            else { p.disk(H, x, y, 0.12); p.dot(L, x - 0.12, y, 2); p.dot(L, x + 0.12, y, 2); }
        }
    },
    robotSentinel(p, e, pose) {
        const { H, E, W, S, L, Wh } = p;
        p.rect(E, -0.9, 0.75, 0.9, 1.2);
        for (let i = -3; i <= 3; i++) p.disk(S, i * 0.25, 0.98, 0.1);
        p.mirror((s) => p.rect(E, s * 0.2, 0.5, s * 0.5, 0.8));
        p.rect(H, -0.62, -0.45, 0.62, 0.55);
        p.rect(E, -0.3, 0.3, 0.3, 0.5);
        p.ngon(W, 5, 0.27, -Math.PI / 2, 0, -0.05);
        p.dot(Wh, 0, -0.07, 2);
        p.rect(E, -1.05, -0.35, -0.7, 0.25);
        p.rect(S, -1.25, 0.2, -0.65, 0.72);
        [-1.1, -0.95, -0.8].forEach((x) => p.line(H, [[x, 0.5], [x, 0.75]], 0.08));
        p.rect(H, 0.65, -0.55, 1.12, 0.55);
        p.rect(S, 0.72, -0.4, 1.05, 0.1);
        p.disk(pose === 'vents' ? Wh : L, 0.88, 0.55, 0.19);
        if (pose === 'vents') [-0.35, -0.15, 0.05].forEach((y) => p.line(L, [[0.76, y], [1.02, y]], 0.07));
        p.mirror((s) => {
            p.ell(S, s * 0.7, -0.52, 0.32, 0.18);
            [0.52, 0.66, 0.8, 0.94].forEach((x) => p.line(W, [[s * x, -0.4], [s * x, -0.24]], 0.06));
        });
        p.rect(S, -0.34, -1.0, 0.34, -0.48);
        p.rect(L, -0.28, -0.84, 0.28, -0.68);
        p.poly(W, [[-0.08, -0.98], [0.02, -1.38], [0.3, -1.2], [0.12, -0.98]]);
        if (pose === 'emit') { p.line(E, [[-0.26, -0.98], [-0.5, -1.36]], 0.07); p.disk(Wh, -0.52, -1.4, 0.12); }
        else p.line(E, [[-0.26, -0.98], [-0.42, -1.22]], 0.07);
    },
    spaceThief(p, e, pose) {
        const { H, E, W, S, L, K, Wh } = p;
        const flare = pose === 'cloak' ? 1.2 : 0.92;
        const sack = (x, y, r) => {
            p.disk(S, x, y, r);
            p.poly(S, [[x - r * 0.4, y - r * 1.45], [x + r * 0.4, y - r * 1.45], [x, y - r * 0.75]]);
            [[-0.3, -0.05], [0.2, -0.3], [0.1, 0.3]].forEach(([dx, dy]) => { p.disk(W, x + dx * r, y + dy * r, r * 0.26); p.dot(Wh, x + dx * r, y + dy * r); });
        };
        sack(-0.95, 0.45, 0.42);
        sack(0.9, 0.62, 0.36);
        p.poly(H, [[0, -1.15], [0.55, -0.75], [0.7, -0.15], [flare, 1.15], [0.45, 0.92], [0.2, 1.2], [0, 0.95], [-0.2, 1.2], [-0.45, 0.92], [-flare, 1.15], [-0.7, -0.15], [-0.55, -0.75]]);
        p.line(E, [[0, -0.1], [0, 0.9]], 0.07);
        p.line(E, [[-0.65, 0.3], [0.65, 0.2]], 0.15);
        p.disk(W, 0, 0.25, 0.13);
        p.ell(K, 0, -0.62, 0.42, 0.37);
        p.poly(W, [[-0.32, -0.85], [0.32, -0.85], [0.36, -0.55], [0, -0.3], [-0.36, -0.55]]);
        p.mirror((s) => p.line(L, [[s * 0.07, -0.64], [s * 0.25, -0.72]], 0.09));
        const reach = pose === 'grapple' ? 1.45 : 1.1;
        p.line(E, [[0.55, -0.25], [0.95, -0.35], [reach, -0.55]], 0.14);
        [[0.2, -0.28], [0.3, 0], [0.18, 0.28]].forEach(([dx, dy]) => p.line(S, [[reach, -0.55], [reach + dx * 0.7, -0.55 + dy], [reach + dx, -0.55 + dy * 0.4]], 0.08));
    },
    galacticPirate(p, e, pose) {
        const { H, E, W, S, L, K, Wh } = p;
        [[-0.85, -1.1], [0.05, -1.5], [0.9, -1.0]].forEach(([x, top]) => p.line(E, [[x, top], [x, 0.2]], 0.09));
        p.poly(S, [[-1.18, -0.9], [-0.55, -0.9], [-0.62, -0.12], [-1.1, -0.12]]);
        p.poly(S, [[0.62, -0.82], [1.2, -0.82], [1.12, -0.12], [0.68, -0.12]]);
        p.poly(S, [[-0.45, -1.28], [0.55, -1.28], [0.48, -0.08], [-0.38, -0.08]]);
        p.disk(Wh, 0.05, -0.78, 0.24);
        p.rect(Wh, -0.08, -0.62, 0.18, -0.46);
        p.mirror((s) => p.disk(K, 0.05 + s * 0.1, -0.8, 0.07));
        p.line(Wh, [[-0.28, -0.45], [0.38, -0.18]], 0.07);
        p.line(Wh, [[0.38, -0.45], [-0.28, -0.18]], 0.07);
        p.rect(K, 0.09, -1.52, 0.55, -1.3); p.dot(W, 0.3, -1.41, 2);
        p.line(E, [[1.1, 0.12], [1.62, -0.18]], 0.1);
        p.poly(E, [[-1.35, -0.35], [-0.8, -0.35], [-0.72, 0.15], [-1.28, 0.15]]);
        p.poly(K, [[-1.45, -0.3], [-1.08, -0.58], [-0.68, -0.3]]);
        p.poly(H, [[-1.35, 0.02], [1.28, 0.02], [0.92, 0.98], [-1.02, 0.98]]);
        p.line(E, [[-1.22, 0.28], [1.18, 0.28]], 0.07);
        [0.46, 0.76].forEach((y) => [-0.75, -0.28, 0.19, 0.66].forEach((x) => p.disk(pose === 'broadside' ? L : W, x, y, 0.12)));
        if (pose === 'hooks') p.mirror((s) => p.line(W, [[s * 1.1, 0.4], [s * 1.55, 0.15], [s * 1.45, -0.2], [s * 1.25, -0.08]], 0.1));
    },
    invaderAlien(p, e, pose) {
        const { H, E, W, S, L, K, Wh } = p;
        const beam = pose === 'tractor';
        p.poly(beam ? L : W, [[-0.45, 0.4], [0.45, 0.4], [beam ? 0.95 : 0.65, beam ? 1.35 : 1.0], [beam ? -0.95 : -0.65, beam ? 1.35 : 1.0]]);
        p.disk(E, 0, -0.32, 0.82);
        p.ell(H, 0, -0.34, 0.46, 0.55);
        [-0.55, -0.28, 0, 0.28, 0.55].forEach((x, i) => {
            const y = -1.3 + Math.abs(x) * 0.5;
            p.line(H, [[x * 0.5, -0.8], [x, y]], 0.06);
            p.disk(i % 2 ? W : L, x, y, 0.09);
        });
        p.mirror((s) => { p.ell(K, s * 0.2, -0.38, 0.13, 0.18, s * 0.45); p.dot(Wh, s * 0.17, -0.45); });
        p.ell(K, 0, -0.66, 0.09, 0.12); p.dot(Wh, -0.02, -0.7);
        p.line(K, [[-0.2, 0], [0, -0.06], [0.2, 0]], 0.05);
        p.ell(S, 0, 0.25, 1.62, 0.45);
        p.ell(H, 0, 0.13, 1.1, 0.17);
        for (let i = -4; i <= 4; i++) p.disk(pose === 'rim' ? Wh : L, i * 0.34, 0.4 - i * i * 0.012, 0.1);
    },
    otherworldlyBeast(p, e, pose) {
        const { H, E, W, S, L, K, Wh } = p;
        const brood = pose === 'brood' ? 1.2 : 1;
        const low = pose === 'charge' ? 0.25 : 0;
        p.mirror((s) => [[0.35, -0.75], [0.6, -0.15], [0.62, 0.45], [0.35, 0.95]].forEach(([x, y]) => p.line(W, [[s * 0.3, y * 0.4], [s * (x + 0.65), y], [s * (x + 1.1), y + 0.35]], 0.13)));
        p.ell(E, 0, -0.55, 0.95 * brood, 0.72 * brood);
        [[-0.5, -0.65], [0, -0.95], [0.5, -0.65], [-0.25, -0.3], [0.28, -0.32]].forEach(([x, y]) => p.disk(pose === 'brood' ? L : S, x * brood, y * brood, 0.2 * brood));
        p.poly(H, [[-0.55, 0.0 + low], [0.55, 0.0 + low], [0.78, 0.5 + low], [0.42, 1.12 + low], [-0.42, 1.12 + low], [-0.78, 0.5 + low]]);
        [-0.5, -0.25, 0, 0.25, 0.5].forEach((x) => p.poly(S, [[x - 0.1, 0.05 + low], [x * 1.75, -0.4 + low + Math.abs(x) * 0.2], [x + 0.1, 0.05 + low]]));
        p.mirror((s) => { p.disk(L, s * 0.18, 0.28 + low, 0.11); p.disk(L, s * 0.45, 0.3 + low, 0.09); p.disk(L, s * 0.32, 0.48 + low, 0.07); });
        p.ell(K, 0, 0.8 + low, 0.4, 0.22);
        p.mirror((s) => p.poly(Wh, [[s * 0.36, 0.68 + low], [s * 0.2, 1.1 + low], [s * 0.12, 0.65 + low]]));
        [-0.07, 0.07].forEach((x) => p.dot(Wh, x, 0.65 + low));
    },
    intergalacticHunter(p, e, pose) {
        const { H, E, W, S, L, Wh, K } = p;
        const skull = (x, y, r) => { p.disk(Wh, x, y, r); p.dot(K, x - r * 0.4, y); p.dot(K, x + r * 0.4, y); };
        p.poly(E, [[-0.6, -0.55], [0.6, -0.55], [1.12, 1.25], [0.55, 1.0], [0.2, 1.3], [-0.2, 1.0], [-0.62, 1.3], [-1.12, 1.0]]);
        const raised = pose === 'throw';
        p.line(E, raised ? [[0.4, -1.55], [1.25, 0.5]] : [[-1.3, 1.35], [1.25, -1.2]], 0.1);
        p.poly(W, raised ? [[0.22, -1.7], [0.58, -1.62], [0.25, -1.3]] : [[1.05, -1.2], [1.42, -1.45], [1.3, -0.95]]);
        p.mirror((s) => p.line(H, [[s * 0.24, 0.4], [s * 0.4, 1.15]], 0.25));
        p.poly(H, [[-0.72, -0.5], [0.72, -0.5], [0.34, 0.52], [-0.34, 0.52]]);
        p.line(H, [[-0.65, -0.3], [-0.92, 0.35]], 0.2);
        p.line(H, raised ? [[0.65, -0.35], [1.0, -0.75]] : [[0.65, -0.3], [0.92, 0.3]], 0.2);
        p.rect(E, -0.42, 0.38, 0.42, 0.58);
        skull(-0.2, 0.62, 0.13); skull(0.22, 0.62, 0.13);
        p.mirror((s) => [0.34, 0.52, 0.7].forEach((x, i) => p.line(E, [[s * 0.22, -1.05], [s * x, -0.7], [s * (x + 0.08), -0.2 + i * 0.12]], 0.09)));
        p.poly(S, [[-0.34, -1.1], [0.34, -1.1], [0.42, -0.62], [0, -0.42], [-0.42, -0.62]]);
        p.mirror((s) => p.line(L, [[s * 0.07, -0.76], [s * 0.28, -0.88]], 0.11));
        skull(0, -1.38, 0.16); skull(-0.34, -1.26, 0.13); skull(0.34, -1.26, 0.13);
        p.rect(S, -0.95, -0.95, -0.55, -0.58);
        p.disk(pose === 'aim' ? Wh : W, -0.75, -0.98, 0.15);
        [[-0.82, -1.12], [-0.68, -1.12], [-0.75, -1.22]].forEach(([x, y]) => p.dot(L, x, y, pose === 'aim' ? 2 : 1));
        if (raised) { p.line(S, [[0.8, -1.35], [1.45, -0.75]], 0.06); p.line(S, [[1.45, -1.35], [0.8, -0.75]], 0.06); p.ring(S, 1.12, -1.05, 0.38, 0.38, 0.06); }
    },
    universeSentinel(p, e, pose) {
        const { H, E, W, S, L, K, Wh } = p;
        const vertical = pose === 'bastion';
        const wide = pose === 'gaze' ? 1.25 : 1;
        const halos = (back) => {
            const from = back ? Math.PI : 0;
            const to = back ? Math.PI * 2 : Math.PI;
            if (vertical) { if (back) { p.ring(E, 0, 0, 0.4, 1.5, 0.1); p.ring(S, 0, 0, 0.92, 1.4, 0.07); } return; }
            p.ring(E, 0, -0.45, 1.5, 0.38, 0.12, from, to);
            p.ring(S, 0, 0.38, 1.18, 0.3, 0.09, from, to);
        };
        halos(true);
        for (let i = 0; i < 8; i++) {
            const a = -Math.PI * 0.95 + (i / 7) * Math.PI * 0.9;
            const x = Math.cos(a) * 1.18;
            const y = -0.35 + Math.sin(a) * 1.28;
            p.poly(W, [[x, y - 0.18], [x + 0.11, y], [x, y + 0.18], [x - 0.11, y]]);
        }
        p.poly(H, [[0, -1.38], [0.68, -0.58], [0.55, 1.12], [0, 1.45], [-0.55, 1.12], [-0.68, -0.58]]);
        p.poly(S, [[0, -1.12], [0.5, -0.52], [0.4, 0.98], [0, 1.22], [-0.4, 0.98], [-0.5, -0.52]]);
        p.poly(H, [[0, -0.98], [0.4, -0.48], [0.31, 0.9], [0, 1.08], [-0.31, 0.9], [-0.4, -0.48]]);
        [-0.55, 0.05, 0.62].forEach((y, i) => {
            const w = (i === 1 ? 0.34 : 0.25) * wide;
            p.ell(Wh, 0, y, w, w * 0.6);
            p.disk(L, 0, y, w * 0.45);
            p.dot(K, 0, y, i === 1 ? 2 : 1);
        });
        halos(false);
    },
    voidWarrior(p, e, pose) {
        const { H, E, W, S, L } = p;
        const spread = pose === 'step' ? 1.75 : 1.3;
        p.poly(E, [[-0.7, -0.65], [0.7, -0.65], [spread, 1.3], [0.85, 0.95], [0.6, 1.45], [0.25, 1.0], [0, 1.4], [-0.25, 1.0], [-0.6, 1.45], [-0.85, 0.95], [-spread, 1.3]]);
        p.mirror((s) => p.line(H, [[s * 0.28, 0.4], [s * 0.4, 1.3]], 0.28));
        p.poly(H, [[-0.8, -0.58], [0.8, -0.58], [0.38, 0.55], [-0.38, 0.55]]);
        p.disk(S, 0, -0.1, 0.3); p.disk(L, 0, -0.1, 0.2);
        p.mirror((s) => { p.poly(S, [[s * 0.42, -0.75], [s * 1.12, -0.9], [s * 0.98, -0.25]]); p.poly(W, [[s * 0.85, -0.82], [s * 1.3, -1.28], [s * 1.08, -0.7]]); });
        p.rect(H, -0.36, -1.12, 0.36, -0.55);
        p.line(L, [[-0.28, -0.9], [0.28, -0.9]], 0.1);
        p.line(L, [[0, -0.9], [0, -0.64]], 0.1);
        [[-0.34, -0.62, -1.45], [-0.17, -0.25, -1.55], [0, 0, -1.65], [0.17, 0.25, -1.55], [0.34, 0.62, -1.45]].forEach(([x, tx, ty]) => p.line(S, [[x, -1.08], [tx, ty]], 0.1));
        const raised = pose === 'raise';
        const staff = raised ? [[-1.35, -1.35], [1.35, -1.35]] : [[-1.35, 0.95], [1.35, -0.45]];
        p.line(E, staff, 0.11);
        if (raised) p.mirror((s) => p.poly(W, [[s * 1.2, -1.35], [s * 1.7, -1.68], [s * 1.55, -1.05]]));
        else { p.poly(W, [[1.2, -0.4], [1.62, -0.92], [1.62, -0.25]]); p.poly(W, [[-1.2, 0.9], [-1.62, 1.42], [-1.62, 0.72]]); }
    },
    voidBeast(p, e, pose) {
        const { H, E, W, S, L, K, Wh } = p;
        const open = pose === 'open' || pose === 'roar';
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + 0.25;
            const turn = i % 2 ? 0.35 : -0.35;
            p.line(W, [[Math.cos(a) * 0.9, Math.sin(a) * 0.9], [Math.cos(a + turn) * 1.45, Math.sin(a + turn) * 1.45], [Math.cos(a) * 1.9, Math.sin(a) * 1.9]], 0.15);
        }
        [-0.65, -0.32, 0, 0.32, 0.65].forEach((x) => p.poly(S, [[x - 0.14, -0.9], [x * 1.5, -1.75 + Math.abs(x) * 0.6], [x + 0.14, -0.9]]));
        p.disk(E, 0, 0, 1.2);
        p.disk(H, 0, 0, 1.02);
        const maw = open ? 0.68 : 0.52;
        p.disk(K, 0, 0.08, maw);
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            p.poly(Wh, [[Math.cos(a - 0.16) * maw, 0.08 + Math.sin(a - 0.16) * maw], [Math.cos(a) * maw * 0.6, 0.08 + Math.sin(a) * maw * 0.6], [Math.cos(a + 0.16) * maw, 0.08 + Math.sin(a + 0.16) * maw]]);
        }
        if (pose === 'roar') p.disk(W, 0, 0.08, 0.17);
        for (let i = 0; i < 7; i++) {
            const a = -Math.PI + (i / 6) * Math.PI;
            p.disk(L, Math.cos(a) * 0.85, Math.sin(a) * 0.82, i % 2 ? 0.1 : 0.15);
            p.dot(K, Math.cos(a) * 0.85, Math.sin(a) * 0.82);
        }
    }
};

// ---------- Senhor do Caos (camadas) ----------
function bakeChaosLayers(e, phase, highContrast) {
    const size = e.radius * 0.8;
    const bake = (extent, recipe) => e.bakeLayer(size * extent, (c) => recipe(makePen(c, size, e)), highContrast);
    const core = bake(3.6, (p) => {
        p.disk(p.H, 0, 0, 2.75);
        p.ring(p.E, 0, 0, 2.3, 2.3, 0.16);
        // coroa e caveira
        [-1.3, -0.65, 0, 0.65, 1.3].forEach((x) => p.poly(p.S, [[x - 0.28, -1.45], [x * 1.35, -2.75 + Math.abs(x) * 0.35], [x + 0.28, -1.45]]));
        p.blob(p.S, [0, -1.65], [[1.75, -1.6, 1.55, 0.1], [1.35, 0.85, 0.85, 1.0], [0.8, 1.85, 0, 1.85], [-0.8, 1.85, -0.85, 1.0], [-1.35, 0.85, -1.55, 0.1], [-1.75, -1.6, 0, -1.65]]);
        p.mirror((s) => p.poly(p.K, [[s * 0.25, -0.35], [s * 1.15, -0.75], [s * 1.1, 0.2], [s * 0.4, 0.35]]));
        p.poly(p.K, [[0, 0.35], [0.22, 0.85], [-0.22, 0.85]]);
        p.rect(p.K, -0.75, 1.15, 0.75, 1.6);
        [-0.55, -0.27, 0, 0.27, 0.55].forEach((x) => p.rect(p.Wh, x - 0.09, 1.2, x + 0.09, 1.52));
        if (phase >= 1) {
            [[[-0.2, -1.55], [0.1, -1.05], [-0.15, -0.65]], [[1.45, -0.2], [1.9, 0.3], [1.75, 0.9]], [[-1.5, 0.45], [-2.05, 0.65], [-2.3, 1.25]], [[0.25, 1.85], [0.45, 2.3], [0.2, 2.65]]]
                .forEach((crack) => p.line(p.L, crack, 0.11));
        }
    });
    const armour = bake(3.9, (p) => {
        for (let i = 0; i < 8; i++) {
            if (phase >= 2 && i % 2) continue;
            const a = (i / 8) * Math.PI * 2;
            const at = (angle, d) => [Math.cos(angle) * d, Math.sin(angle) * d];
            p.line(p.E, [at(a, 2.65), at(a, 3.35)], 0.3);
            p.poly(p.E, [at(a - 0.17, 3.2), at(a, 3.85), at(a + 0.17, 3.2)]);
        }
    });
    const eye = bake(0.55, (p) => { p.disk(p.L, 0, 0, 0.42); p.ell(p.K, 0, 0, 0.1, 0.34); p.dot(p.Wh, -0.18, -0.16, 2); });
    const tendrils = [0, 1, 2, 3].map((frame) => bake(4.35, (p) => {
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
            const bend = Math.sin(i * 1.7 + (frame * Math.PI) / 2) * 0.2;
            const at = (angle, d) => [Math.cos(angle) * d, Math.sin(angle) * d];
            p.line(p.W, [at(a, 2.55), at(a + bend, 3.45), at(a - bend * 0.4, 4.2)], 0.24);
        }
    }));
    return { highContrast, phase, core, armour, eye, tendrils };
}

// ---------- animacoes de ataque dos inimigos (tempos em ms) ----------
const ENEMY_ATTACK_ANIM = Object.freeze({
    comum: Object.freeze({ windup: 350, strike: 120, recover: 200, recoil: 2, kind: 'muzzle' }),
    escudeiro: Object.freeze({ windup: 350, strike: 120, recover: 200, recoil: 2, kind: 'shieldRaise' }),
    tanque: Object.freeze({ windup: 600, strike: 160, recover: 300, recoil: 3, squash: [2, -2], kind: 'charge' }),
    resistente: Object.freeze({ windup: 300, strike: 150, recover: 250, recoil: 0, squash: [3, -3], kind: 'stomp' }),
    atirador: Object.freeze({ windup: 250, strike: 80, recover: 150, recoil: 1, kind: 'aim' }),
    dispersor: Object.freeze({ windup: 300, strike: 100, recover: 180, recoil: 1, kind: 'fan' }),
    hiperativo: Object.freeze({ windup: 400, strike: 100, recover: 200, recoil: 1, jitter: 1, kind: 'line' }),
    boss: Object.freeze({ windup: 500, strike: 200, recover: 250, recoil: 0, squash: [4, -4], kind: 'ring' })
});
const ENEMY_CONTACT_ANIM = Object.freeze({ lunge: 90, back: 140, cells: Object.freeze({ comum: 3, tanque: 2, fragil: 4, boss: 3 }) });
const SHIELD_BREAK_MS = 250;

function getAttackAnimConfig(enemy) {
    if (enemy.isBoss) return ENEMY_ATTACK_ANIM.boss;
    return ENEMY_ATTACK_ANIM[enemy.variant] || ENEMY_ATTACK_ANIM[enemy.enemyClass] || ENEMY_ATTACK_ANIM.comum;
}

// Deslocamento e deformacao do sprite no quadro atual (somente visual)
function getAttackPose(enemy) {
    const P = PixelArt.PX;
    const pose = { dx: 0, dy: 0, squashW: 0, squashH: 0 };
    const { state, t } = enemy.anim;
    const cfg = getAttackAnimConfig(enemy);
    if (state !== 'idle') {
        let weight = 0; // 0..1 do golpe
        if (state === 'strike') weight = 1;
        else if (state === 'recover') weight = Math.max(0, 1 - t / cfg.recover);
        if (cfg.recoil && weight) {
            pose.dx -= Math.cos(enemy.facing) * cfg.recoil * P * weight;
            pose.dy -= Math.sin(enemy.facing) * cfg.recoil * P * weight;
        }
        if (cfg.squash) {
            const wind = state === 'windup' ? Math.min(1, t / cfg.windup) : 0;
            pose.squashW = Math.round(cfg.squash[0] * weight - cfg.squash[0] * 0.6 * wind);
            pose.squashH = Math.round(cfg.squash[1] * weight - cfg.squash[1] * 0.6 * wind);
        }
        if (cfg.jitter && state === 'windup') pose.dx += (Math.floor(t / 50) % 2 ? 1 : -1) * cfg.jitter * P;
    }
    if (enemy.contactAnimT > 0) {
        const total = ENEMY_CONTACT_ANIM.lunge + ENEMY_CONTACT_ANIM.back;
        const elapsed = total - enemy.contactAnimT;
        const reach = elapsed < ENEMY_CONTACT_ANIM.lunge
            ? elapsed / ENEMY_CONTACT_ANIM.lunge
            : Math.max(0, 1 - (elapsed - ENEMY_CONTACT_ANIM.lunge) / ENEMY_CONTACT_ANIM.back);
        const cells = ENEMY_CONTACT_ANIM.cells[enemy.isBoss ? 'boss' : enemy.enemyClass] || 3;
        pose.dx += Math.cos(enemy.contactAngle) * cells * P * reach;
        pose.dy += Math.sin(enemy.contactAngle) * cells * P * reach;
    }
    return pose;
}

function getEnemyShotColor(enemy) {
    if (enemy.isBoss) return '#C77DFF';
    if (enemy.enemyClass === 'tanque') return '#FF8C00';
    return enemy.enemyClass === 'fragil' ? '#FFD700' : '#FF4D4D';
}

// Efeitos desenhados por cima do corpo durante o ataque
function drawAttackAnim(c, enemy) {
    const { PX, pxRect, pxDisk, pxRing, pxArc, pxLine, pxDither, rgba } = PixelArt;
    const { x, y, radius, facing } = enemy;
    const cos = Math.cos(facing);
    const sin = Math.sin(facing);

    if (enemy.contactAnimT > ENEMY_CONTACT_ANIM.back - 60) {
        const cx = x + Math.cos(enemy.contactAngle) * (radius + 6);
        const cy = y + Math.sin(enemy.contactAngle) * (radius + 6);
        [[0, 0], [2, -2], [-2, 2]].forEach(([dx, dy]) => pxRect(c, cx + dx * PX, cy + dy * PX, PX * 2, PX * 2, '#FFFFFF'));
    }
    if (enemy.shieldBreakT > 0) {
        const travel = 1 - enemy.shieldBreakT / SHIELD_BREAK_MS;
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const d = radius + 8 + travel * 30;
            pxRect(c, x + Math.cos(a) * d, y + Math.sin(a) * d, PX * 2, PX * 2, i % 2 ? '#00B4FF' : '#BFEFFF');
        }
    }

    const { state, t } = enemy.anim;
    if (state === 'idle') return;
    const cfg = getAttackAnimConfig(enemy);
    const color = getEnemyShotColor(enemy);
    const wind = state === 'windup' ? Math.min(1, t / cfg.windup) : 1;
    const muzzle = radius * 0.95;
    const mx = x + cos * muzzle;
    const my = y + sin * muzzle;
    const flashAt = (fx, fy) => PixelArt.blit(c, PixelArt.sprite(t < cfg.strike / 2 ? 'flashA' : 'flashB', { W: '#FFFFFF', Y: color, O: PixelArt.shade(color, -0.35) }, `enemy|${color}`), fx, fy);

    if (cfg.kind === 'muzzle' || cfg.kind === 'shieldRaise') {
        if (cfg.kind === 'shieldRaise') pxArc(c, x, y, radius + 6 + wind * 6, facing - 0.7, facing + 0.7, '#BFEFFF', 2);
        if (state === 'windup') pxDisk(c, mx, my, PX + wind * PX * 2, color);
        else if (state === 'strike') flashAt(mx, my);
    } else if (cfg.kind === 'charge') {
        if (state === 'windup') {
            pxDisk(c, mx, my, PX * 2 + wind * PX * 4, rgba(color, 0.75));
            pxDisk(c, mx, my, PX + wind * PX * 2, '#FFE9B0');
            pxRing(c, mx, my, PX * 12 * (1 - wind) + PX * 3, 1, color, [2, 3], t / 40);
        } else if (state === 'strike') {
            pxDisk(c, mx, my, PX * 5, color);
            flashAt(mx, my);
        }
    } else if (cfg.kind === 'stomp') {
        const reach = radius + enemy.areaDamageRadius;
        if (state === 'windup') {
            pxRing(c, x, y, reach + (1 - wind) * 24, 1, rgba('#B43CFF', 0.25 + wind * 0.75), [4, 3], t / 30);
        } else {
            const spread = state === 'strike' ? Math.min(1, t / cfg.strike) : 1;
            const alpha = state === 'strike' ? 1 : Math.max(0, 1 - t / cfg.recover);
            pxDither(c, x, y, reach * spread, rgba('#B43CFF', alpha * 0.6), 4);
            pxRing(c, x, y, reach * spread, 2, rgba('#E6B4FF', alpha));
        }
    } else if (cfg.kind === 'aim') {
        if (state === 'windup' && Math.floor(t / 60) % 2 === 0) {
            for (let d = muzzle; d < muzzle + 60; d += PX * 3) pxRect(c, x + cos * d, y + sin * d, PX, PX, '#FF3B3B');
        } else if (state === 'strike') {
            pxLine(c, mx, my, mx + cos * 36, my + sin * 36, '#FFFFFF', 1);
            flashAt(mx, my);
        }
    } else if (cfg.kind === 'fan') {
        [-0.18, 0, 0.18].forEach((offset) => {
            const fx = x + Math.cos(facing + offset) * (muzzle + 6);
            const fy = y + Math.sin(facing + offset) * (muzzle + 6);
            if (state === 'windup') pxDisk(c, fx, fy, PX + wind * PX, color);
            else if (state === 'strike') flashAt(fx, fy);
        });
    } else if (cfg.kind === 'line') {
        const step = Math.max(36, radius * 1.6);
        for (let i = -2; i <= 2; i++) {
            const lx = x - sin * i * step * wind + cos * muzzle;
            const ly = y + cos * i * step * wind + sin * muzzle;
            if (state === 'windup') pxRect(c, lx, ly, PX * 2, PX * 2, color);
            else if (state === 'strike') flashAt(lx, ly);
        }
    } else if (cfg.kind === 'ring') {
        if (state === 'windup') {
            pxRing(c, x, y, radius * (1.7 - wind * 0.6), 2, rgba('#8A2BE2', 0.35 + wind * 0.65), [3, 2], t / 30);
        } else if (state === 'strike') {
            pxRing(c, x, y, radius * (1.1 + (t / cfg.strike) * 0.6), 2, '#D7B0FF');
        }
        if (state !== 'recover') {
            for (let i = 0; i < 8; i++) {
                const a = (i / 8) * Math.PI * 2;
                pxDisk(c, x + Math.cos(a) * radius * 1.05, y + Math.sin(a) * radius * 1.05, PX + wind * PX * 2, '#8A2BE2');
            }
        }
    }
}
