// Pixel art: grade global, paleta, primitivas encaixadas na grade e sprites em cache.
// Nada aqui toca no DOM durante o carregamento; os canvases sao criados sob demanda.
const PIXEL = { useWorldBuffer: true };

const PixelArt = (() => {
    const PX = 3; // 1 "pixel" do jogo = 3 x 3 pixels de tela
    const OUTLINE = '#0B0614';
    const CACHE_LIMIT = 400;
    const snap = (v) => Math.round(v / PX) * PX;

    // ---------- cores ----------
    const colorCache = new Map();
    function parseColor(color) {
        if (Array.isArray(color)) return color;
        let parsed = colorCache.get(color);
        if (parsed) return parsed;
        const text = String(color).trim();
        if (text[0] === '#') {
            let hex = text.slice(1);
            if (hex.length === 3) hex = hex.split('').map((ch) => ch + ch).join('');
            parsed = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16), 1];
        } else {
            const numbers = (text.match(/-?\d*\.?\d+/g) || []).map(Number);
            parsed = numbers.length >= 3
                ? [numbers[0], numbers[1], numbers[2], numbers.length > 3 ? numbers[3] : 1]
                : [255, 255, 255, 1];
        }
        if (colorCache.size > 2000) colorCache.clear();
        colorCache.set(color, parsed);
        return parsed;
    }

    const rgbaCache = new Map();
    // Alpha em degraus de 0.125, como nas camadas "duras" de um sprite
    function rgba(color, alpha) {
        const [r, g, b, a] = parseColor(color);
        const stepped = Math.max(0, Math.min(8, Math.round((alpha === undefined ? a : alpha) * 8))) / 8;
        const key = `${r | 0},${g | 0},${b | 0},${stepped}`;
        let value = rgbaCache.get(key);
        if (!value) {
            value = `rgba(${key})`;
            if (rgbaCache.size > 4000) rgbaCache.clear();
            rgbaCache.set(key, value);
        }
        return value;
    }

    // k > 0 clareia (ate branco), k < 0 escurece (ate preto)
    function shade(color, k) {
        const [r, g, b] = parseColor(color);
        const mix = (v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
        return `#${[mix(r), mix(g), mix(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    }

    function nearest(color, list) {
        const [r, g, b] = parseColor(color);
        let best = list[0];
        let bestDistance = Infinity;
        for (const candidate of list) {
            const [cr, cg, cb] = parseColor(candidate);
            const d = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
            if (d < bestDistance) { bestDistance = d; best = candidate; }
        }
        return best;
    }

    // matiz em graus, saturacao e luminosidade de 0 a 1 -> #rrggbb
    function hsl(h, s, l) {
        const a = s * Math.min(l, 1 - l);
        const channel = (n) => {
            const k = (n + h / 30) % 12;
            const value = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
            return Math.round(value * 255).toString(16).padStart(2, '0');
        };
        return `#${channel(0)}${channel(8)}${channel(4)}`;
    }

    // ---------- primitivas (coordenadas do mundo, encaixadas na grade) ----------
    function pxRect(c, x, y, w, h, color) {
        c.fillStyle = color;
        c.fillRect(snap(x), snap(y), Math.max(PX, snap(w)), Math.max(PX, snap(h)));
    }

    const spanCache = new Map();
    // Meia largura (em celulas) de cada linha de um disco de raio rCells, de -r a r
    function diskSpans(rCells) {
        const r = Math.max(0, Math.round(rCells));
        let spans = spanCache.get(r);
        if (!spans) {
            spans = [];
            for (let row = -r; row <= r; row++) {
                spans.push(Math.floor(Math.sqrt(Math.max(0, (r + 0.4) * (r + 0.4) - row * row))));
            }
            spanCache.set(r, spans);
        }
        return spans;
    }

    function pxDisk(c, cx, cy, radius, color) {
        const r = Math.round(radius / PX);
        const x = snap(cx);
        const y = snap(cy);
        const spans = diskSpans(r);
        c.fillStyle = color;
        for (let i = 0; i < spans.length; i++) {
            const half = Math.min(r, spans[i]);
            c.fillRect(x - half * PX, y + (i - r) * PX, (half * 2 + 1) * PX, PX);
        }
    }

    // Anel de "thickness" celulas; dash = [ligadas, desligadas] desenha anel tracejado
    function pxRing(c, cx, cy, radius, thickness, color, dash, phase = 0) {
        const r = Math.round(radius / PX);
        if (r <= 0 || thickness <= 0) return;
        const x = snap(cx);
        const y = snap(cy);
        c.fillStyle = color;
        if (dash) {
            const [on, off] = dash;
            const steps = Math.max(8, Math.round(Math.PI * 2 * r));
            const shift = Math.floor(phase);
            for (let i = 0; i < steps; i++) {
                if ((((i + shift) % (on + off)) + (on + off)) % (on + off) >= on) continue;
                const a = (i / steps) * Math.PI * 2;
                c.fillRect(x + Math.round(Math.cos(a) * r) * PX, y + Math.round(Math.sin(a) * r) * PX, thickness * PX, thickness * PX);
            }
            return;
        }
        const outer = diskSpans(r);
        const innerR = r - thickness;
        const inner = innerR >= 0 ? diskSpans(innerR) : null;
        for (let i = 0; i < outer.length; i++) {
            const row = i - r;
            const half = Math.min(r, outer[i]);
            const yy = y + row * PX;
            if (!inner || Math.abs(row) > innerR) {
                c.fillRect(x - half * PX, yy, (half * 2 + 1) * PX, PX);
            } else {
                const hole = Math.min(innerR, inner[row + innerR]);
                const width = Math.max(1, half - hole) * PX;
                c.fillRect(x - half * PX, yy, width, PX);
                c.fillRect(x + (hole + 1) * PX, yy, width, PX);
            }
        }
    }

    function pxArc(c, cx, cy, radius, a0, a1, color, width = 1) {
        if (radius <= 0) return;
        const step = PX / radius;
        const x = cx - (width * PX) / 2;
        const y = cy - (width * PX) / 2;
        c.fillStyle = color;
        const from = Math.min(a0, a1);
        const to = Math.max(a0, a1);
        for (let a = from; a <= to; a += step) {
            c.fillRect(snap(x + Math.cos(a) * radius), snap(y + Math.sin(a) * radius), width * PX, width * PX);
        }
    }

    function pxAnnularSector(c, cx, cy, r0, r1, a0, a1, color) {
        const from = Math.min(a0, a1);
        const span = Math.min(Math.PI * 2, Math.abs(a1 - a0));
        const cells = Math.ceil(r1 / PX);
        const x = snap(cx);
        const y = snap(cy);
        c.fillStyle = color;
        for (let row = -cells; row <= cells; row++) {
            let runStart = null;
            for (let col = -cells; col <= cells + 1; col++) {
                let inside = false;
                if (col <= cells) {
                    const d = Math.hypot(col, row) * PX;
                    if (d >= r0 && d <= r1) {
                        let delta = (Math.atan2(row, col) - from) % (Math.PI * 2);
                        if (delta < 0) delta += Math.PI * 2;
                        inside = delta <= span;
                    }
                }
                if (inside && runStart === null) runStart = col;
                if (!inside && runStart !== null) {
                    c.fillRect(x + runStart * PX, y + row * PX, (col - runStart) * PX, PX);
                    runStart = null;
                }
            }
        }
    }

    function pxLine(c, x0, y0, x1, y1, color, width = 1) {
        let cx = Math.round(x0 / PX);
        let cy = Math.round(y0 / PX);
        const ex = Math.round(x1 / PX);
        const ey = Math.round(y1 / PX);
        const dx = Math.abs(ex - cx);
        const dy = -Math.abs(ey - cy);
        const sx = cx < ex ? 1 : -1;
        const sy = cy < ey ? 1 : -1;
        let error = dx + dy;
        const offset = Math.floor(width / 2);
        c.fillStyle = color;
        for (let guard = 0; guard < 2000; guard++) {
            c.fillRect((cx - offset) * PX, (cy - offset) * PX, width * PX, width * PX);
            if (cx === ex && cy === ey) break;
            const twice = 2 * error;
            if (twice >= dy) { error += dy; cx += sx; }
            if (twice <= dx) { error += dx; cy += sy; }
        }
    }

    function pxEllipseRing(c, cx, cy, rx, ry, rotation, color, thickness = 1, from = 0, to = Math.PI * 2) {
        const step = PX / Math.max(PX, Math.max(rx, ry));
        const cos = Math.cos(rotation);
        const sin = Math.sin(rotation);
        c.fillStyle = color;
        for (let a = from; a < to; a += step) {
            const ex = Math.cos(a) * rx;
            const ey = Math.sin(a) * ry;
            c.fillRect(snap(cx + ex * cos - ey * sin), snap(cy + ex * sin + ey * cos), thickness * PX, thickness * PX);
        }
    }

    // Preenchimento pontilhado (meio-tom) de um disco; every = 2 (50%), 4 (25%)...
    function pxDither(c, cx, cy, radius, color, every = 4) {
        const r = Math.round(radius / PX);
        const x = snap(cx);
        const y = snap(cy);
        const spans = diskSpans(r);
        const columns = every === 2 ? 2 : Math.max(2, every / 2);
        c.fillStyle = color;
        for (let i = 0; i < spans.length; i += every === 2 ? 1 : 2) {
            const half = Math.min(r, spans[i]);
            const shift = (every === 2 ? i : i / 2) % columns;
            for (let col = -half + shift; col <= half; col += columns) {
                c.fillRect(x + col * PX, y + (i - r) * PX, PX, PX);
            }
        }
    }

    // ---------- sprites ----------
    function makeCanvas(w, h) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.ceil(w));
        canvas.height = Math.max(1, Math.ceil(h));
        return canvas;
    }

    const spriteCache = new Map();
    function cache(key, factory) {
        let value = spriteCache.get(key);
        if (value === undefined) {
            value = factory();
            spriteCache.set(key, value);
            if (spriteCache.size > CACHE_LIMIT) spriteCache.delete(spriteCache.keys().next().value);
        }
        return value;
    }

    // Grade de caracteres -> canvas (1 caractere = 1 pixel do sprite)
    function fromGrid(rows, map) {
        const canvas = makeCanvas(rows[0].length, rows.length);
        const c = canvas.getContext('2d');
        rows.forEach((row, y) => {
            for (let x = 0; x < row.length; x++) {
                const color = map[row[x]];
                if (!color) continue;
                c.fillStyle = color;
                c.fillRect(x, y, 1, 1);
            }
        });
        return canvas;
    }

    // Desenha o sprite centrado em (x, y) do mundo; cada pixel do sprite vira PX
    function blit(c, sprite, x, y, angle = 0, scale = 1) {
        if (!sprite) return;
        const w = sprite.width * PX * scale;
        const h = sprite.height * PX * scale;
        c.save();
        c.imageSmoothingEnabled = false;
        c.translate(snap(x), snap(y));
        if (angle) c.rotate(angle);
        c.drawImage(sprite, -snap(w / 2), -snap(h / 2), w, h);
        c.restore();
    }

    // Como blit, com tamanho em celulas (achatar e esticar sem sair da grade)
    function blitCells(c, sprite, x, y, wCells, hCells, angle = 0) {
        if (!sprite) return;
        const w = Math.max(1, wCells) * PX;
        const h = Math.max(1, hCells) * PX;
        c.save();
        c.imageSmoothingEnabled = false;
        c.translate(snap(x), snap(y));
        if (angle) c.rotate(angle);
        c.drawImage(sprite, -snap(w / 2), -snap(h / 2), w, h);
        c.restore();
    }

    // Rasteriza um desenho vetorial em baixa resolucao e limpa: sem anti-aliasing,
    // cores restritas, contorno escuro e luz vinda de cima/esquerda.
    function bakeVector(extent, draw, options = {}) {
        const cells = Math.ceil((extent * 2) / PX) + 2;
        const canvas = makeCanvas(cells, cells);
        const c = canvas.getContext('2d', { willReadFrequently: true });
        c.save();
        c.setTransform(1 / PX, 0, 0, 1 / PX, cells / 2, cells / 2);
        c.lineWidth = PX;
        c.strokeStyle = '#000000';
        draw(c);
        c.restore();
        const image = c.getImageData && c.getImageData(0, 0, cells, cells);
        if (!image || !image.data) return canvas; // sem leitura de pixels (testes)
        cleanPixels(image.data, cells, cells, options.colors || ['#FFFFFF', '#000000'], options.outline || OUTLINE);
        c.putImageData(image, 0, 0);
        return canvas;
    }

    function cleanPixels(data, w, h, colors, outline) {
        const palette = [];
        colors.forEach((color) => palette.push(color, shade(color, 0.35), shade(color, -0.35)));
        palette.push('#FFFFFF', '#000000');
        const parsed = palette.map(parseColor);
        const index = new Int16Array(w * h).fill(-1);
        for (let i = 0; i < w * h; i++) {
            const o = i * 4;
            if (data[o + 3] < 90) continue;
            let best = 0;
            let bestDistance = Infinity;
            for (let p = 0; p < parsed.length; p++) {
                const d = (data[o] - parsed[p][0]) ** 2 + (data[o + 1] - parsed[p][1]) ** 2 + (data[o + 2] - parsed[p][2]) ** 2;
                if (d < bestDistance) { bestDistance = d; best = p; }
            }
            index[i] = best;
        }
        const empty = (x, y) => x < 0 || y < 0 || x >= w || y >= h || index[y * w + x] < 0;
        const edge = parseColor(outline);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                const i = y * w + x;
                const o = i * 4;
                let color = null;
                if (index[i] >= 0) {
                    color = parsed[index[i]];
                    if (index[i] < colors.length * 3 && index[i] % 3 === 0) {
                        if (empty(x - 1, y) || empty(x, y - 1)) color = parsed[index[i] + 1];
                        else if (empty(x + 1, y) || empty(x, y + 1)) color = parsed[index[i] + 2];
                    }
                } else if (!empty(x - 1, y) || !empty(x + 1, y) || !empty(x, y - 1) || !empty(x, y + 1)) {
                    color = edge;
                }
                data[o] = color ? color[0] : 0;
                data[o + 1] = color ? color[1] : 0;
                data[o + 2] = color ? color[2] : 0;
                data[o + 3] = color ? 255 : 0;
            }
        }
    }

    // Esfera pixelada com contorno e brilho (projeteis inimigos, municao, planetas)
    function orbSprite(radiusCells, color, outline = OUTLINE) {
        const r = Math.max(2, Math.round(radiusCells));
        return cache(`orb|${r}|${color}|${outline}`, () => {
            const canvas = makeCanvas(r * 2 + 1, r * 2 + 1);
            const c = canvas.getContext('2d');
            const disk = (cx, cy, radius, fill) => {
                const spans = diskSpans(radius);
                c.fillStyle = fill;
                spans.forEach((half, i) => {
                    const h = Math.min(radius, half);
                    c.fillRect(cx - h, cy + i - radius, h * 2 + 1, 1);
                });
            };
            disk(r, r, r, outline);
            disk(r, r, r - 1, shade(color, -0.35));
            if (r > 2) disk(r - 1, r - 1, r - 2, color);
            if (r > 4) disk(r - 2, r - 2, Math.round(r * 0.4), shade(color, 0.35));
            c.fillStyle = '#FFFFFF';
            const glint = Math.max(1, Math.round(r / 5));
            c.fillRect(r - Math.round(r * 0.45), r - Math.round(r * 0.45), glint, glint);
            return canvas;
        });
    }

    // Projetil inimigo: halo, corpo claro e miolo branco para se destacar no fundo escuro
    function enemyShotSprite(radiusCells, color) {
        const r = Math.max(2, Math.round(radiusCells));
        return cache(`enemyShot|${r}|${color}`, () => {
            const size = (r + 2) * 2 + 1;
            const canvas = makeCanvas(size, size);
            const c = canvas.getContext('2d');
            const mid = r + 2;
            const disk = (radius, fill) => {
                c.fillStyle = fill;
                diskSpans(radius).forEach((half, i) => {
                    const h = Math.min(radius, half);
                    c.fillRect(mid - h, mid + i - radius, h * 2 + 1, 1);
                });
            };
            disk(r + 2, rgba(shade(color, 0.35), 0.35));
            disk(r + 1, '#FFFFFF');
            disk(r, shade(color, 0.35));
            disk(Math.max(1, Math.round(r * 0.55)), shade(color, 0.7));
            if (r > 3) disk(Math.max(1, Math.round(r * 0.28)), '#FFFFFF');
            return canvas;
        });
    }

    // Agulha do Tiro Letal: cabeca com olho vazado, haste fina e ponta longa e afiada
    function needleSprite(length, thickness) {
        return cache(`needle|${length}|${thickness}`, () => {
            const canvas = makeCanvas(length, thickness + 2);
            const c = canvas.getContext('2d');
            const half = (thickness - 1) / 2;
            const middle = half + 1;
            const head = Math.max(8, Math.round(length * 0.22));
            const shaft = Math.max(1, half - 1);
            const tipStart = Math.round(length * 0.5);
            const column = (x) => {
                if (x < head) return Math.min(half, x + shaft, head - x + shaft);
                if (x <= tipStart) return shaft;
                return Math.round(shaft * (1 - (x - tipStart) / (length - 1 - tipStart)));
            };
            const fill = (color, x, from, to) => {
                c.fillStyle = color;
                c.fillRect(x, middle + from, 1, to - from + 1);
            };
            for (let x = 0; x < length; x++) {
                const h = column(x);
                fill('#8E1F5C', x, -h - 1, h + 1);
                fill(x > length * 0.88 ? '#FFFFFF' : '#FF69B4', x, -h, h);
                if (h > 0) fill('#FFE0F0', x, -Math.ceil(h / 2), -Math.ceil(h / 2));
            }
            // olho da agulha
            const gap = Math.max(0, half - 2);
            for (let x = 3; x < head - 3; x++) {
                fill('#8E1F5C', x, -gap - 1, gap + 1);
                c.clearRect(x, middle - gap, 1, gap * 2 + 1);
            }
            return canvas;
        });
    }

    function textOutlined(c, text, x, y, size, fill, outline = '#000000') {
        c.font = `${size}px "Press Start 2P", monospace`;
        const d = Math.max(2, Math.round(size / 8));
        c.fillStyle = outline;
        for (let ox = -1; ox <= 1; ox++) {
            for (let oy = -1; oy <= 1; oy++) {
                if (ox || oy) c.fillText(text, Math.round(x) + ox * d, Math.round(y) + oy * d);
            }
        }
        c.fillStyle = fill;
        c.fillText(text, Math.round(x), Math.round(y));
    }

    // ---------- sprites desenhados a mao ----------
    const GRIDS = {
        player: [
            '.....KKKKKK.....', '...KKBBBBBBKK...', '..KBBLLLLLLBBK..', '.KBLLBBBBBBLLBK.',
            '.KBLBBCCCCBBLBK.', 'KBLBBCWWCCCBBLBK', 'KBLBCWWCCCCCBLBK', 'KBBBCCCCCCCCBBBK',
            'KBBBCCCCCCCCBBDK', 'KDBBBCCCCCCBBBDK', 'KDBBBBCCCCBBBBDK', '.KDBBBBBBBBBBDK.',
            '.KDDBBBBBBBBDDK.', '..KDDBBBBBBDDK..', '...KKDDDDDDKK...', '.....KKKKKK.....'
        ],
        asteroid: ['..KKK..', '.KLLRK.', 'KLRRRrK', 'KRRrRrK', 'KRrRRrK', '.KrrrK.', '..KKK..'],
        flashA: ['..O..', '.OYO.', 'OYWYO', '.OYO.', '..O..'],
        flashB: ['O...O', '.YOY.', '.OWO.', '.YOY.', 'O...O'],
        fireA: ['..RRR..', '.ROOOR.', 'ROYYYOR', 'ROYWYOR', 'ROYYYOR', '.ROOOR.', '..RRR..'],
        fireB: ['.R.R.R.', '.ROOOR.', 'RROYYOR', '.OYWYOR', 'ROYYOOR', '.ROORR.', '..R.R..'],
        // projeteis apontam para a direita (angulo 0)
        arrow: ['....KK...', '....KLK..', 'KKKKKBLK.', 'KBBBBBLWK', 'KKKKKBLK.', '....KLK..', '....KK...'],
        wind: ['K...', 'BK..', 'LBK.', 'WLBK', 'LBK.', 'BK..', 'K...'],
        zap: ['....KK...', '...KLWK..', '..KLWK...', '.KLWWWWK.', '...KWLK..', '..KWLK...', '..KK.....'],
        boomerang: ['.KKKKK.', 'KLLLLBK', 'KLBKKK.', 'KLK....', 'KLBKKK.', 'KBBBBBK', '.KKKKK.'],
        grenade: ['..KKK..', '.KBWBK.', 'KBBWBLK', 'KBLBBBK', 'KBBBLBK', '.KBBBK.', '..KKK..']
    };

    const PLAYER_MAPS = {
        1: { K: '#082B54', D: '#0A4A7A', B: '#00C8E6', L: '#8FEFFF', C: '#001F36', W: '#FFFFFF' },
        2: { K: '#2D003F', D: '#59006F', B: '#8A2BE2', L: '#DDA0FF', C: '#1A0026', W: '#FFFFFF' }
    };
    const ASTEROID_MAP = { K: OUTLINE, L: '#E1CD91', R: '#BEAF82', r: '#7C6A48' };
    const FIRE_MAP = { W: '#FFFFB4', Y: '#FFF000', O: '#FFA500', R: '#FF4500' };

    const sprite = (name, map, key = name) => cache(`grid|${key}`, () => fromGrid(GRIDS[name], map));
    const playerSprite = (number) => sprite('player', PLAYER_MAPS[number] || PLAYER_MAPS[1], `player${number}`);
    const tinted = (name, base, light, core = '#FFFFFF', outline = OUTLINE) =>
        sprite(name, { K: outline, B: base, L: light, W: core }, `${name}|${base}|${light}|${core}|${outline}`);

    // Imagem escolhida pelo jogador -> sprite 16x16 com o mesmo formato da nave
    function pixelateImage(img, number = 1) {
        const canvas = makeCanvas(16, 16);
        const c = canvas.getContext('2d');
        const map = PLAYER_MAPS[number] || PLAYER_MAPS[1];
        c.imageSmoothingEnabled = true;
        c.drawImage(img, 1, 1, 14, 14);
        c.globalCompositeOperation = 'destination-in';
        c.drawImage(fromGrid(GRIDS.player, { K: '#000', D: '#000', B: '#000', L: '#000', C: '#000', W: '#000' }), 0, 0);
        c.globalCompositeOperation = 'source-over';
        try {
            const image = c.getImageData && c.getImageData(0, 0, 16, 16);
            if (image && image.data) {
                for (let i = 0; i < image.data.length; i += 4) {
                    for (let k = 0; k < 3; k++) image.data[i + k] = Math.round(image.data[i + k] / 36) * 36;
                    image.data[i + 3] = image.data[i + 3] > 110 ? 255 : 0;
                }
                c.putImageData(image, 0, 0);
            }
        } catch (error) {
            // imagem sem permissao de leitura: fica sem posterizacao
        }
        c.drawImage(fromGrid(GRIDS.player, { K: map.K }), 0, 0);
        return canvas;
    }

    function spriteDataURL(spriteCanvas, scale = 4) {
        const canvas = makeCanvas(spriteCanvas.width * scale, spriteCanvas.height * scale);
        const c = canvas.getContext('2d');
        c.imageSmoothingEnabled = false;
        c.drawImage(spriteCanvas, 0, 0, canvas.width, canvas.height);
        const url = canvas.toDataURL && canvas.toDataURL();
        return typeof url === 'string' ? url : null;
    }

    return {
        PX, OUTLINE, snap, parseColor, rgba, shade, nearest, hsl, blitCells,
        pxRect, diskSpans, pxDisk, pxRing, pxArc, pxAnnularSector, pxLine, pxEllipseRing, pxDither,
        makeCanvas, cache, fromGrid, blit, bakeVector, cleanPixels, orbSprite, enemyShotSprite, needleSprite, textOutlined,
        GRIDS, PLAYER_MAPS, ASTEROID_MAP, FIRE_MAP, sprite, playerSprite, tinted, pixelateImage, spriteDataURL,
        get cacheSize() { return spriteCache.size; }
    };
})();
