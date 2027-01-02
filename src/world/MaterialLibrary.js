import * as THREE from '../../vendor/three.module.min.js';

/**
 * Deterministic PRNG (Mulberry32) so procedural PBR textures are crisp, rich,
 * and visually identical across runs without flickering randomness.
 */
function createRng(seed = 1337) {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Generates high-detail procedural PBR canvas textures (chamfered ceramic-titanium hull plates,
 * ribbed carbon-weave astronaut fabric, translucent sci-fi hex energy grids, industrial chevron
 * hazard stripes, seamless turbulent gas-giant exoplanets + drifting cloud layer, silky Cassini
 * planetary rings, soft nebula & diffraction flare sprites) and a rich cinematic PMREM orbital
 * environment map. Zero external network assets required.
 */
export class MaterialLibrary {
    constructor(renderer) {
        this.renderer = renderer;
        this.textures = {};
        this.envMap = null;

        this._buildTextures();
        this._buildEnvironmentMap();
    }

    _makeCanvas(w = 512, h = w) {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        return { canvas, ctx: canvas.getContext('2d') };
    }

    _makeTex(canvas, { isColor = false, repeat = true } = {}) {
        const tex = new THREE.CanvasTexture(canvas);
        if (repeat) {
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
        } else {
            tex.wrapS = THREE.ClampToEdgeWrapping;
            tex.wrapT = THREE.ClampToEdgeWrapping;
        }
        const maxAniso = this.renderer?.capabilities?.getMaxAnisotropy?.() || 4;
        tex.anisotropy = Math.min(8, maxAniso);
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        return tex;
    }

    _buildHullTextures() {
        const size = 512;
        const rng = createRng(4091);
        const { canvas: albC, ctx: alb } = this._makeCanvas(size);
        const { canvas: bmpC, ctx: bmp } = this._makeCanvas(size);
        const { canvas: rghC, ctx: rgh } = this._makeCanvas(size);

        // Luminous neutral ceramic-titanium base (multiplied cleanly by platform material color)
        alb.fillStyle = '#e7edf5';
        alb.fillRect(0, 0, size, size);
        bmp.fillStyle = '#8a8a8a';
        bmp.fillRect(0, 0, size, size);
        rgh.fillStyle = '#7c7c7c';
        rgh.fillRect(0, 0, size, size);

        // Subtle quadrant armor plates with varied tonal sheen & roughness so light dances on flips
        const quads = [
            { x: 0, y: 0, w: 256, h: 256, col: '#f2f6fb', rough: '#6e6e6e', bump: '#929292' },
            { x: 256, y: 0, w: 256, h: 256, col: '#dfe7f1', rough: '#888888', bump: '#848484' },
            { x: 0, y: 256, w: 256, h: 256, col: '#e3eaf4', rough: '#848484', bump: '#868686' },
            { x: 256, y: 256, w: 256, h: 256, col: '#edf3fa', rough: '#686868', bump: '#949494' },
        ];

        const traceChamferRect = (ctx, x, y, w, h, c) => {
            ctx.beginPath();
            ctx.moveTo(x + c, y);
            ctx.lineTo(x + w - c, y);
            ctx.lineTo(x + w, y + c);
            ctx.lineTo(x + w, y + h - c);
            ctx.lineTo(x + w - c, y + h);
            ctx.lineTo(x + c, y + h);
            ctx.lineTo(x, y + h - c);
            ctx.lineTo(x, y + c);
            ctx.closePath();
        };

        for (const q of quads) {
            // Base chamfered armor tile
            traceChamferRect(alb, q.x + 5, q.y + 5, q.w - 10, q.h - 10, 14);
            alb.fillStyle = q.col;
            alb.fill();

            traceChamferRect(rgh, q.x + 6, q.y + 6, q.w - 12, q.h - 12, 14);
            rgh.fillStyle = q.rough;
            rgh.fill();

            traceChamferRect(bmp, q.x + 6, q.y + 6, q.w - 12, q.h - 12, 14);
            bmp.fillStyle = q.bump;
            bmp.fill();
        }

        // Anisotropic brushed titanium micro-grain
        for (let i = 0; i < 640; i++) {
            const y = Math.floor(rng() * size);
            const x = Math.floor(rng() * size) - 60;
            const w = 90 + Math.floor(rng() * 240);
            const bright = rng() > 0.48;
            const a = 0.015 + rng() * 0.032;
            alb.fillStyle = bright ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(15,23,42,${a.toFixed(3)})`;
            alb.fillRect(x, y, w, 1);
            rgh.fillStyle = bright ? 'rgba(218,218,218,0.06)' : 'rgba(56,56,56,0.06)';
            rgh.fillRect(x, y, w, 1);
            bmp.fillStyle = bright ? 'rgba(170,170,170,0.04)' : 'rgba(100,100,100,0.04)';
            bmp.fillRect(x, y, w, 1);
        }

        // Detailed chamfered seams, seam grime/AO, edge-wear micro-scratches, sub-panels & micro-rivets
        for (let idx = 0; idx < quads.length; idx++) {
            const { x: qx, y: qy, w: qw, h: qh } = quads[idx];

            // Outer recessed armor gap
            alb.strokeStyle = 'rgba(12, 19, 34, 0.48)';
            alb.lineWidth = 7;
            alb.strokeRect(qx + 3.5, qy + 3.5, qw - 7, qh - 7);

            // Faint oil / docking grime AO bleeding softly inward from seams
            const grimeSpecs = [
                [qx + 7, qy + 7, qx + 7, qy + 36, qx + 7, qy + 7, qw - 14, 29],
                [qx + 7, qy + qh - 7, qx + 7, qy + qh - 36, qx + 7, qy + qh - 36, qw - 14, 29],
                [qx + 7, qy + 7, qx + 36, qy + 7, qx + 7, qy + 7, 29, qh - 14],
                [qx + qw - 7, qy + 7, qx + qw - 36, qy + 7, qx + qw - 36, qy + 7, 29, qh - 14],
            ];
            for (const [x0, y0, x1, y1, rx, ry, rw, rh] of grimeSpecs) {
                const g = alb.createLinearGradient(x0, y0, x1, y1);
                g.addColorStop(0.0, 'rgba(18, 24, 36, 0.22)');
                g.addColorStop(0.45, 'rgba(30, 38, 52, 0.08)');
                g.addColorStop(1.0, 'rgba(30, 38, 52, 0.0)');
                alb.fillStyle = g;
                alb.fillRect(rx, ry, rw, rh);

                const rg = rgh.createLinearGradient(x0, y0, x1, y1);
                rg.addColorStop(0.0, 'rgba(218, 218, 218, 0.42)');
                rg.addColorStop(1.0, 'rgba(180, 180, 180, 0.0)');
                rgh.fillStyle = rg;
                rgh.fillRect(rx, ry, rw, rh);
            }

            // Inner chamfered bevel highlight lip (top-left bright, bottom-right shadowed)
            traceChamferRect(alb, qx + 11, qy + 11, qw - 22, qh - 22, 11);
            alb.strokeStyle = 'rgba(255, 255, 255, 0.62)';
            alb.lineWidth = 2.2;
            alb.stroke();

            alb.strokeStyle = 'rgba(15, 23, 42, 0.24)';
            alb.lineWidth = 2.2;
            alb.beginPath();
            alb.moveTo(qx + qw - 22, qy + 11);
            alb.lineTo(qx + qw - 11, qy + 22);
            alb.lineTo(qx + qw - 11, qy + qh - 22);
            alb.lineTo(qx + qw - 22, qy + qh - 11);
            alb.lineTo(qx + 22, qy + qh - 11);
            alb.stroke();

            // Chamfered groove & raised lip in bump/roughness (catches crisp specular glints!)
            bmp.strokeStyle = '#1d1d1d';
            bmp.lineWidth = 8;
            bmp.strokeRect(qx + 3.5, qy + 3.5, qw - 7, qh - 7);
            traceChamferRect(bmp, qx + 11, qy + 11, qw - 22, qh - 22, 11);
            bmp.strokeStyle = '#d4d4d4';
            bmp.lineWidth = 3;
            bmp.stroke();

            rgh.strokeStyle = '#e5e5e5';
            rgh.lineWidth = 8;
            rgh.strokeRect(qx + 3.5, qy + 3.5, qw - 7, qh - 7);
            traceChamferRect(rgh, qx + 11, qy + 11, qw - 22, qh - 22, 11);
            rgh.strokeStyle = '#383838'; // glossy polished chamfer edge!
            rgh.lineWidth = 2.5;
            rgh.stroke();

            // Inner recessed sub-panel inset
            traceChamferRect(alb, qx + 36, qy + 36, qw - 72, qh - 72, 8);
            alb.strokeStyle = 'rgba(15, 23, 42, 0.22)';
            alb.lineWidth = 2;
            alb.stroke();
            traceChamferRect(alb, qx + 38, qy + 38, qw - 76, qh - 76, 7);
            alb.strokeStyle = 'rgba(255, 255, 255, 0.34)';
            alb.lineWidth = 1.2;
            alb.stroke();

            traceChamferRect(bmp, qx + 36, qy + 36, qw - 72, qh - 72, 8);
            bmp.strokeStyle = '#424242';
            bmp.lineWidth = 2.5;
            bmp.stroke();

            // Subtle technical alignment ticks / panel stencils
            alb.strokeStyle = 'rgba(15, 23, 42, 0.26)';
            alb.lineWidth = 2.5;
            alb.beginPath();
            alb.moveTo(qx + 48, qy + 52);
            alb.lineTo(qx + 72, qy + 52);
            alb.moveTo(qx + qw - 72, qy + qh - 52);
            alb.lineTo(qx + qw - 48, qy + qh - 52);
            alb.stroke();
            alb.fillStyle = 'rgba(15, 23, 42, 0.2)';
            for (let t = 0; t < 4; t++) {
                alb.fillRect(qx + 52 + t * 7, qy + qh - 56, 4, 6);
            }

            // Corner micro-rivets (recessed bezel + metallic fastener dome + slot indent)
            const rivets = [
                [qx + 24, qy + 24], [qx + qw - 24, qy + 24],
                [qx + 24, qy + qh - 24], [qx + qw - 24, qy + qh - 24],
                [qx + qw * 0.5, qy + 20], [qx + qw * 0.5, qy + qh - 20],
                [qx + 20, qy + qh * 0.5], [qx + qw - 20, qy + qh * 0.5],
            ];
            for (const [rx, ry] of rivets) {
                alb.fillStyle = 'rgba(15, 23, 42, 0.42)';
                alb.beginPath();
                alb.arc(rx, ry, 4.4, 0, Math.PI * 2);
                alb.fill();
                alb.fillStyle = 'rgba(255, 255, 255, 0.58)';
                alb.beginPath();
                alb.arc(rx - 0.9, ry - 0.9, 2.3, 0, Math.PI * 2);
                alb.fill();
                alb.strokeStyle = 'rgba(15, 23, 42, 0.35)';
                alb.lineWidth = 1;
                alb.beginPath();
                alb.moveTo(rx - 1.7, ry);
                alb.lineTo(rx + 1.7, ry);
                alb.stroke();

                bmp.fillStyle = '#2c2c2c';
                bmp.beginPath();
                bmp.arc(rx, ry, 5.2, 0, Math.PI * 2);
                bmp.fill();
                bmp.fillStyle = '#e8e8e8';
                bmp.beginPath();
                bmp.arc(rx, ry, 2.8, 0, Math.PI * 2);
                bmp.fill();
                bmp.fillStyle = '#404040';
                bmp.fillRect(rx - 2, ry - 0.5, 4, 1);

                rgh.fillStyle = '#424242';
                rgh.beginPath();
                rgh.arc(rx, ry, 3.2, 0, Math.PI * 2);
                rgh.fill();
            }

            // Subtle titanium edge-wear micro-scratches near seams and panel faces
            for (let s = 0; s < 14; s++) {
                const edgeSide = s % 4;
                let sx, sy;
                if (edgeSide === 0) { sx = qx + 18 + rng() * (qw - 36); sy = qy + 9 + rng() * 14; }
                else if (edgeSide === 1) { sx = qx + 18 + rng() * (qw - 36); sy = qy + qh - 23 + rng() * 14; }
                else if (edgeSide === 2) { sx = qx + 9 + rng() * 14; sy = qy + 18 + rng() * (qh - 36); }
                else { sx = qx + qw - 23 + rng() * 14; sy = qy + 18 + rng() * (qh - 36); }

                const ang = (rng() - 0.5) * 1.1 + (edgeSide >= 2 ? Math.PI * 0.5 : 0);
                const len = 5 + rng() * 18;
                const ex = sx + Math.cos(ang) * len;
                const ey = sy + Math.sin(ang) * len;

                alb.strokeStyle = 'rgba(255, 255, 255, 0.42)';
                alb.lineWidth = 1;
                alb.beginPath();
                alb.moveTo(sx, sy);
                alb.lineTo(ex, ey);
                alb.stroke();

                rgh.strokeStyle = '#303030'; // bare exposed metal gleams brighter
                rgh.lineWidth = 1.2;
                rgh.beginPath();
                rgh.moveTo(sx, sy);
                rgh.lineTo(ex, ey);
                rgh.stroke();

                bmp.strokeStyle = '#5e5e5e';
                bmp.lineWidth = 1;
                bmp.beginPath();
                bmp.moveTo(sx, sy);
                bmp.lineTo(ex, ey);
                bmp.stroke();
            }
        }

        // Recessed micro-vent louvers on top-right & bottom-left quadrants
        const drawLouverBay = (lx, ly, lw, count) => {
            const bayH = count * 11 + 10;
            alb.fillStyle = 'rgba(15, 23, 42, 0.16)';
            alb.fillRect(lx - 6, ly - 5, lw + 12, bayH);
            bmp.fillStyle = '#4e4e4e';
            bmp.fillRect(lx - 6, ly - 5, lw + 12, bayH);
            rgh.fillStyle = '#b4b4b4';
            rgh.fillRect(lx - 6, ly - 5, lw + 12, bayH);

            for (let s = 0; s < count; s++) {
                const sy = ly + s * 11;
                // Slotted shadow cavity
                alb.fillStyle = 'rgba(10, 16, 28, 0.42)';
                alb.fillRect(lx, sy, lw, 5.5);
                // Raised metallic louver lip
                alb.fillStyle = 'rgba(255, 255, 255, 0.48)';
                alb.fillRect(lx, sy + 5.5, lw, 1.8);

                bmp.fillStyle = '#181818';
                bmp.fillRect(lx, sy, lw, 5.5);
                bmp.fillStyle = '#cfcfcf';
                bmp.fillRect(lx, sy + 5.5, lw, 2);

                rgh.fillStyle = '#e0e0e0';
                rgh.fillRect(lx, sy, lw, 5.5);
                rgh.fillStyle = '#454545';
                rgh.fillRect(lx, sy + 5.5, lw, 1.8);
            }
        };
        drawLouverBay(308, 96, 152, 6);
        drawLouverBay(52, 344, 152, 5);

        // Cross-hair access hatch detail on bottom-right quadrant
        alb.strokeStyle = 'rgba(15, 23, 42, 0.2)';
        alb.lineWidth = 2;
        alb.beginPath();
        alb.arc(384, 384, 42, 0, Math.PI * 2);
        alb.stroke();
        alb.beginPath();
        alb.moveTo(334, 384);
        alb.lineTo(434, 384);
        alb.moveTo(384, 334);
        alb.lineTo(384, 434);
        alb.stroke();
        bmp.strokeStyle = '#363636';
        bmp.lineWidth = 3;
        bmp.beginPath();
        bmp.arc(384, 384, 42, 0, Math.PI * 2);
        bmp.stroke();
        rgh.strokeStyle = '#505050';
        rgh.lineWidth = 2;
        rgh.beginPath();
        rgh.arc(384, 384, 42, 0, Math.PI * 2);
        rgh.stroke();

        this.textures.hullMap = this._makeTex(albC, { isColor: true });
        this.textures.hullBump = this._makeTex(bmpC, { isColor: false });
        this.textures.hullRoughness = this._makeTex(rghC, { isColor: false });
    }

    _buildFabricTextures() {
        // Dark ribbed carbon-weave diagonal/hex technical fabric for astronaut joints & mechanical frames
        const size = 256;
        const { canvas: fAlbC, ctx: fAlb } = this._makeCanvas(size);
        const { canvas: fBmpC, ctx: fBmp } = this._makeCanvas(size);

        fAlb.fillStyle = '#18202d';
        fAlb.fillRect(0, 0, size, size);
        fBmp.fillStyle = '#505050';
        fBmp.fillRect(0, 0, size, size);

        // Interlocking 2x2 diagonal twill carbon weave
        const cell = 16;
        for (let y = 0; y < size; y += cell) {
            for (let x = 0; x < size; x += cell) {
                const phase = ((x / cell) + (y / cell)) % 2 === 0;
                const gA = phase
                    ? fAlb.createLinearGradient(x, y, x + cell, y + cell)
                    : fAlb.createLinearGradient(x + cell, y, x, y + cell);
                gA.addColorStop(0.0, '#121824');
                gA.addColorStop(0.45, phase ? '#2d3a4f' : '#253145');
                gA.addColorStop(0.55, phase ? '#334259' : '#28354a');
                gA.addColorStop(1.0, '#101620');
                fAlb.fillStyle = gA;
                fAlb.fillRect(x + 1, y + 1, cell - 2, cell - 2);

                // Subtle fiber sheen highlight
                fAlb.strokeStyle = phase ? 'rgba(148,163,184,0.18)' : 'rgba(100,116,139,0.12)';
                fAlb.lineWidth = 1;
                fAlb.beginPath();
                if (phase) {
                    fAlb.moveTo(x + 2, y + cell - 2);
                    fAlb.lineTo(x + cell - 2, y + 2);
                } else {
                    fAlb.moveTo(x + 2, y + 2);
                    fAlb.lineTo(x + cell - 2, y + cell - 2);
                }
                fAlb.stroke();

                const gB = phase
                    ? fBmp.createLinearGradient(x, y, x + cell, y + cell)
                    : fBmp.createLinearGradient(x + cell, y, x, y + cell);
                gB.addColorStop(0.0, '#2a2a2a');
                gB.addColorStop(0.5, '#dcdcdc');
                gB.addColorStop(1.0, '#2a2a2a');
                fBmp.fillStyle = gB;
                fBmp.fillRect(x + 1, y + 1, cell - 2, cell - 2);
            }
        }

        // Subtle horizontal ribbed seam channels (gives authentic flex-joint silhouette)
        for (let y = 0; y < size; y += 64) {
            fAlb.fillStyle = 'rgba(6, 10, 18, 0.55)';
            fAlb.fillRect(0, y, size, 4);
            fAlb.fillStyle = 'rgba(148, 163, 184, 0.16)';
            fAlb.fillRect(0, y + 4, size, 2);

            fBmp.fillStyle = '#181818';
            fBmp.fillRect(0, y, size, 4);
            fBmp.fillStyle = '#f0f0f0';
            fBmp.fillRect(0, y + 4, size, 2);
        }

        this.textures.fabricMap = this._makeTex(fAlbC, { isColor: true });
        this.textures.fabricBump = this._makeTex(fBmpC, { isColor: false });
    }

    _buildEnergyGridTexture() {
        // Translucent sci-fi hex-grid energy pattern for shields & disappearing phase matrices
        const size = 256;
        const { canvas: eC, ctx: e } = this._makeCanvas(size);
        e.clearRect(0, 0, size, size);

        // Seamless hex tiling grid
        const cols = 6;
        const rows = 4;
        const r = size / (cols * 1.5);
        const hexH = Math.sqrt(3) * r;
        const dx = r * 1.5;

        const drawHex = (cx, cy, rad) => {
            e.beginPath();
            for (let k = 0; k < 6; k++) {
                const ang = (Math.PI / 3) * k;
                const vx = cx + Math.cos(ang) * rad;
                const vy = cy + Math.sin(ang) * rad;
                if (k === 0) e.moveTo(vx, vy);
                else e.lineTo(vx, vy);
            }
            e.closePath();
        };

        for (let row = -1; row <= rows + 2; row++) {
            for (let col = -1; col <= cols + 2; col++) {
                const cx = col * dx;
                const cy = row * hexH + (Math.abs(col) % 2 === 1 ? hexH * 0.5 : 0);

                // Subtle translucent hex cell body
                drawHex(cx, cy, r * 0.9);
                e.fillStyle = 'rgba(196, 181, 253, 0.14)';
                e.fill();

                // Soft outer glow stroke
                drawHex(cx, cy, r * 0.94);
                e.strokeStyle = 'rgba(216, 180, 254, 0.42)';
                e.lineWidth = 3.2;
                e.stroke();

                // Razor crisp bright core lattice line
                drawHex(cx, cy, r * 0.94);
                e.strokeStyle = 'rgba(255, 255, 255, 0.88)';
                e.lineWidth = 1.1;
                e.stroke();

                // Inner faint energy facet
                drawHex(cx, cy, r * 0.62);
                e.strokeStyle = 'rgba(233, 213, 255, 0.25)';
                e.lineWidth = 0.8;
                e.stroke();
            }
        }

        // Bright junction micro-nodes at hex vertices
        e.fillStyle = 'rgba(255, 255, 255, 0.85)';
        for (let row = -1; row <= rows + 2; row++) {
            for (let col = -1; col <= cols + 2; col++) {
                const cx = col * dx;
                const cy = row * hexH + (Math.abs(col) % 2 === 1 ? hexH * 0.5 : 0);
                for (let k = 0; k < 3; k++) {
                    const ang = (Math.PI / 3) * k;
                    e.beginPath();
                    e.arc(cx + Math.cos(ang) * r * 0.94, cy + Math.sin(ang) * r * 0.94, 1.8, 0, Math.PI * 2);
                    e.fill();
                }
            }
        }

        this.textures.energyGridMap = this._makeTex(eC, { isColor: true, repeat: true });
    }

    _buildHazardTexture() {
        // Crisp high-contrast industrial chevron stripes with subtle wear scratches
        const size = 256;
        const rng = createRng(9123);
        const { canvas: hazC, ctx: haz } = this._makeCanvas(size);

        haz.fillStyle = '#1b0c12';
        haz.fillRect(0, 0, size, size);

        // Angled industrial chevron bands meeting cleanly across vertical midline
        const stripePeriod = 48;
        const stripeW = 24;
        for (let y = -size; y < size * 2; y += stripePeriod) {
            // Left angled chevron half
            haz.fillStyle = '#ef4444';
            haz.beginPath();
            haz.moveTo(0, y + 64);
            haz.lineTo(size * 0.5, y);
            haz.lineTo(size * 0.5, y + stripeW);
            haz.lineTo(0, y + 64 + stripeW);
            haz.closePath();
            haz.fill();

            // Thin warm amber leading bevel highlight
            haz.strokeStyle = 'rgba(253, 186, 116, 0.58)';
            haz.lineWidth = 1.6;
            haz.beginPath();
            haz.moveTo(0, y + 64);
            haz.lineTo(size * 0.5, y);
            haz.stroke();

            // Right mirrored chevron half
            haz.fillStyle = '#ef4444';
            haz.beginPath();
            haz.moveTo(size * 0.5, y);
            haz.lineTo(size, y + 64);
            haz.lineTo(size, y + 64 + stripeW);
            haz.lineTo(size * 0.5, y + stripeW);
            haz.closePath();
            haz.fill();

            haz.strokeStyle = 'rgba(253, 186, 116, 0.58)';
            haz.beginPath();
            haz.moveTo(size * 0.5, y);
            haz.lineTo(size, y + 64);
            haz.stroke();
        }

        // Dark steel spine groove along center chevron joint
        haz.fillStyle = 'rgba(10, 6, 9, 0.45)';
        haz.fillRect(size * 0.5 - 3, 0, 6, size);

        // Subtle metallic wear scratches & edge scuffing
        for (let i = 0; i < 65; i++) {
            const x = rng() * size;
            const y = rng() * size;
            const len = 6 + rng() * 22;
            const ang = (rng() - 0.5) * 0.9;
            haz.strokeStyle = rng() > 0.45 ? 'rgba(255,235,235,0.22)' : 'rgba(12,6,10,0.42)';
            haz.lineWidth = 1;
            haz.beginPath();
            haz.moveTo(x, y);
            haz.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
            haz.stroke();
        }

        // Recessed plate perimeter border + grime
        haz.strokeStyle = 'rgba(0, 0, 0, 0.52)';
        haz.lineWidth = 8;
        haz.strokeRect(4, 4, size - 8, size - 8);
        haz.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        haz.lineWidth = 1.5;
        haz.strokeRect(10, 10, size - 20, size - 20);

        this.textures.hazardMap = this._makeTex(hazC, { isColor: true });
    }

    _buildPlanetAndSprites() {
        // Soft Radial Nebula Glow Sprite (256x256)
        const { canvas: nebC, ctx: neb } = this._makeCanvas(256);
        const grad = neb.createRadialGradient(128, 128, 2, 128, 128, 126);
        grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
        grad.addColorStop(0.22, 'rgba(220, 238, 255, 0.55)');
        grad.addColorStop(0.52, 'rgba(130, 178, 255, 0.18)');
        grad.addColorStop(0.84, 'rgba(60, 100, 180, 0.04)');
        grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        neb.fillStyle = grad;
        neb.fillRect(0, 0, 256, 256);
        this.textures.nebulaGlow = this._makeTex(nebC, { isColor: true, repeat: false });

        // Anamorphic Star/Coin Diffraction Flare Sprite (256x256)
        const { canvas: flC, ctx: fl } = this._makeCanvas(256);
        const core = fl.createRadialGradient(128, 128, 0, 128, 128, 120);
        core.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
        core.addColorStop(0.07, 'rgba(255, 248, 224, 0.88)');
        core.addColorStop(0.22, 'rgba(255, 220, 165, 0.28)');
        core.addColorStop(0.56, 'rgba(190, 220, 255, 0.06)');
        core.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        fl.fillStyle = core;
        fl.fillRect(0, 0, 256, 256);

        const streakH = fl.createLinearGradient(0, 128, 256, 128);
        streakH.addColorStop(0.0, 'rgba(255,255,255,0)');
        streakH.addColorStop(0.32, 'rgba(220,240,255,0.16)');
        streakH.addColorStop(0.5, 'rgba(255,255,255,0.72)');
        streakH.addColorStop(0.68, 'rgba(220,240,255,0.16)');
        streakH.addColorStop(1.0, 'rgba(255,255,255,0)');
        fl.fillStyle = streakH;
        fl.fillRect(0, 124, 256, 8);

        const streakV = fl.createLinearGradient(128, 20, 128, 236);
        streakV.addColorStop(0.0, 'rgba(255,255,255,0)');
        streakV.addColorStop(0.5, 'rgba(255,255,255,0.36)');
        streakV.addColorStop(1.0, 'rgba(255,255,255,0)');
        fl.fillStyle = streakV;
        fl.fillRect(126, 20, 4, 216);
        this.textures.starFlare = this._makeTex(flC, { isColor: true, repeat: false });

        // Seamless Banded Gas-Giant Exoplanet Texture (512x256, equirectangular)
        const pw = 512;
        const ph = 256;
        const { canvas: plC, ctx: pl } = this._makeCanvas(pw, ph);
        const bands = [
            [0.00, '#334155'],
            [0.07, '#475569'],
            [0.14, '#93c5fd'],
            [0.21, '#e2e8f0'],
            [0.29, '#60a5fa'],
            [0.37, '#1d4ed8'],
            [0.44, '#f8fafc'],
            [0.50, '#7dd3fc'],
            [0.56, '#cbd5e1'],
            [0.64, '#3b82f6'],
            [0.72, '#dbeafe'],
            [0.80, '#64748b'],
            [0.89, '#475569'],
            [1.00, '#1e293b'],
        ];
        const bGrad = pl.createLinearGradient(0, 0, 0, ph);
        for (const [stop, col] of bands) bGrad.addColorStop(stop, col);
        pl.fillStyle = bGrad;
        pl.fillRect(0, 0, pw, ph);

        // Multi-octave horizontally seamless turbulent jet-stream bands
        for (let i = 0; i < 190; i++) {
            const yBase = (i / 190) * ph;
            const latFactor = Math.sin((yBase / ph) * Math.PI);
            const amp = (1.8 + (i % 6) * 0.9) * (0.4 + 0.6 * latFactor);
            const freq1 = 1 + (i % 4);
            const freq2 = 2 + (i % 5);
            const freq3 = 5 + (i % 4);
            const p1 = i * 0.73;
            const p2 = i * 1.19;

            if (i % 3 === 0) pl.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            else if (i % 3 === 1) pl.strokeStyle = 'rgba(15, 23, 42, 0.16)';
            else pl.strokeStyle = 'rgba(191, 219, 254, 0.18)';

            pl.lineWidth = 1 + (i % 3) * 1.25;
            pl.beginPath();
            for (let x = 0; x <= pw; x += 8) {
                const theta = (x / pw) * Math.PI * 2;
                const wy = yBase
                    + Math.sin(theta * freq1 + p1) * amp
                    + Math.cos(theta * freq2 - p2) * amp * 0.52
                    + Math.sin(theta * freq3 + i * 0.4) * amp * 0.24;
                if (x === 0) pl.moveTo(x, wy);
                else pl.lineTo(x, wy);
            }
            pl.stroke();
        }

        // Multiple oval anticyclonic vortices with concentric swirling cores
        const vortices = [
            { x: 308, y: 152, rx: 36, ry: 16, col: 'rgba(255, 244, 230, 0.78)' },
            { x: 142, y: 98, rx: 24, ry: 11, col: 'rgba(224, 242, 254, 0.58)' },
            { x: 432, y: 112, rx: 16, ry: 7.5, col: 'rgba(255, 255, 255, 0.46)' },
        ];
        for (const v of vortices) {
            pl.save();
            pl.translate(v.x, v.y);
            pl.scale(v.rx / 20, v.ry / 20);
            const st = pl.createRadialGradient(0, 0, 2, 0, 0, 22);
            st.addColorStop(0.0, v.col);
            st.addColorStop(0.35, 'rgba(203, 213, 225, 0.36)');
            st.addColorStop(0.7, 'rgba(30, 41, 59, 0.22)');
            st.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
            pl.fillStyle = st;
            pl.beginPath();
            pl.arc(0, 0, 22, 0, Math.PI * 2);
            pl.fill();

            // Inner spiral curl
            pl.strokeStyle = 'rgba(255, 255, 255, 0.45)';
            pl.lineWidth = 1.4;
            pl.beginPath();
            for (let t = 0; t < Math.PI * 2.5; t += 0.25) {
                const sr = 2 + t * 1.9;
                const sx = Math.cos(t) * sr;
                const sy = Math.sin(t) * sr;
                if (t === 0) pl.moveTo(sx, sy);
                else pl.lineTo(sx, sy);
            }
            pl.stroke();
            pl.restore();
        }

        // Subtle polar darkening vignettes (authentic atmospheric depth at poles)
        const poleTop = pl.createLinearGradient(0, 0, 0, 44);
        poleTop.addColorStop(0.0, 'rgba(10, 18, 36, 0.62)');
        poleTop.addColorStop(1.0, 'rgba(10, 18, 36, 0.0)');
        pl.fillStyle = poleTop;
        pl.fillRect(0, 0, pw, 44);

        const poleBot = pl.createLinearGradient(0, ph, 0, ph - 44);
        poleBot.addColorStop(0.0, 'rgba(10, 18, 36, 0.65)');
        poleBot.addColorStop(1.0, 'rgba(10, 18, 36, 0.0)');
        pl.fillStyle = poleBot;
        pl.fillRect(0, ph - 44, pw, 44);

        this.textures.planetMap = this._makeTex(plC, { isColor: true, repeat: true });

        // Wispy Swirling Equatorial Cloud Shell Texture (512x256, alpha transparent, seamless!)
        const { canvas: clC, ctx: cl } = this._makeCanvas(pw, ph);
        cl.clearRect(0, 0, pw, ph);
        const crng = createRng(7077);
        for (let i = 0; i < 120; i++) {
            const bandY = 30 + crng() * (ph - 60);
            const latFade = Math.sin((bandY / ph) * Math.PI);
            const startX = crng() * pw;
            const span = 75 + crng() * 190;
            const thick = 2 + crng() * 7;
            const alpha = (0.08 + crng() * 0.24) * latFade;

            const drawStreak = (offsetX) => {
                const g = cl.createLinearGradient(startX + offsetX, bandY, startX + offsetX + span, bandY);
                g.addColorStop(0.0, 'rgba(255,255,255,0)');
                g.addColorStop(0.28, `rgba(255,255,255,${alpha.toFixed(3)})`);
                g.addColorStop(0.72, `rgba(235,245,255,${(alpha * 0.85).toFixed(3)})`);
                g.addColorStop(1.0, 'rgba(255,255,255,0)');
                cl.strokeStyle = g;
                cl.lineWidth = thick;
                cl.lineCap = 'round';
                cl.beginPath();
                for (let s = 0; s <= 16; s++) {
                    const u = s / 16;
                    const px = startX + offsetX + u * span;
                    const theta = (px / pw) * Math.PI * 2;
                    const py = bandY + Math.sin(theta * 3 + i * 0.9) * (3.5 + thick * 0.6);
                    if (s === 0) cl.moveTo(px, py);
                    else cl.lineTo(px, py);
                }
                cl.stroke();
            };

            drawStreak(0);
            if (startX + span > pw) drawStreak(-pw);
        }
        this.textures.planetClouds = this._makeTex(clC, { isColor: true, repeat: true });

        // Silky Multi-Band Dusty Planetary Ring Texture (512x32, radial mapped)
        const { canvas: rgC, ctx: rg } = this._makeCanvas(512, 32);
        rg.clearRect(0, 0, 512, 32);
        for (let x = 0; x < 512; x++) {
            const t = x / 512;
            const innerFade = Math.min(1, t / 0.14);
            const outerFade = Math.min(1, (1 - t) / 0.12);
            const env = innerFade * outerFade;

            // Crepe ring (faint inner dusty zone)
            const crepe = t < 0.24 ? 0.34 : 1.0;
            // Famous Cassini division + delicate Encke gap
            const cassini = (t > 0.54 && t < 0.625) ? 0.04 : 1.0;
            const encke = (t > 0.82 && t < 0.845) ? 0.14 : 1.0;
            const innerGap = (t > 0.31 && t < 0.328) ? 0.32 : 1.0;

            const ringlets = 0.54
                + 0.24 * Math.sin(t * 92)
                + 0.14 * Math.cos(t * 214)
                + 0.08 * Math.sin(t * 420);

            const alpha = Math.max(0, Math.min(0.92, env * crepe * cassini * encke * innerGap * ringlets * 0.96));
            // Subtle ice-to-dust warmth across radial zones
            const warm = Math.sin(t * Math.PI * 1.4);
            const r = Math.round(218 + 30 * warm + 12 * Math.sin(t * 62));
            const g = Math.round(220 + 22 * Math.sin(t * 44));
            const b = Math.round(238 + 16 * Math.cos(t * 36));
            rg.fillStyle = `rgba(${Math.min(255, r)}, ${Math.min(255, g)}, ${Math.min(255, b)}, ${alpha.toFixed(3)})`;
            rg.fillRect(x, 0, 1, 32);
        }
        this.textures.ringMap = this._makeTex(rgC, { isColor: true, repeat: false });
    }

    _buildTextures() {
        this._buildHullTextures();
        this._buildFabricTextures();
        this._buildEnergyGridTexture();
        this._buildHazardTexture();
        this._buildPlanetAndSprites();
    }

    _buildEnvironmentMap() {
        try {
            const pmrem = new THREE.PMREMGenerator(this.renderer);
            pmrem.compileEquirectangularShader();

            // Smooth equirectangular orbital reflection backdrop (cool zenith nebula + planetary bounce)
            const { canvas: envC, ctx: envCtx } = this._makeCanvas(256, 128);
            const domeGrad = envCtx.createLinearGradient(0, 0, 0, 128);
            domeGrad.addColorStop(0.00, '#1e3a6e'); // cool-blue zenith nebula
            domeGrad.addColorStop(0.28, '#172e5c');
            domeGrad.addColorStop(0.48, '#0c162c'); // deep orbital equator band
            domeGrad.addColorStop(0.56, '#152e54'); // distant planet limb glow
            domeGrad.addColorStop(0.76, '#235086'); // planetary bounce reflection on lower hemisphere
            domeGrad.addColorStop(1.00, '#10243f');
            envCtx.fillStyle = domeGrad;
            envCtx.fillRect(0, 0, 256, 128);

            // Subtle diagonal nebula sheen inside reflection map
            const nebWash = envCtx.createRadialGradient(84, 34, 4, 84, 34, 58);
            nebWash.addColorStop(0.0, 'rgba(125, 211, 252, 0.55)');
            nebWash.addColorStop(0.5, 'rgba(99, 102, 241, 0.22)');
            nebWash.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
            envCtx.fillStyle = nebWash;
            envCtx.fillRect(0, 0, 256, 128);

            // Warm solar softbox accent painted onto equirect sky
            const sunWash = envCtx.createRadialGradient(192, 34, 2, 192, 34, 36);
            sunWash.addColorStop(0.0, 'rgba(255, 250, 232, 0.98)');
            sunWash.addColorStop(0.25, 'rgba(254, 215, 170, 0.52)');
            sunWash.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
            envCtx.fillStyle = sunWash;
            envCtx.fillRect(0, 0, 256, 128);

            const envTex = new THREE.CanvasTexture(envC);
            envTex.mapping = THREE.EquirectangularReflectionMapping;
            envTex.colorSpace = THREE.SRGBColorSpace;
            envTex.needsUpdate = true;

            const envScene = new THREE.Scene();
            envScene.background = new THREE.Color(0x0a1428);

            const dome = new THREE.Mesh(
                new THREE.SphereGeometry(32, 24, 16),
                new THREE.MeshBasicMaterial({ map: envTex, side: THREE.BackSide })
            );

            // Warm solar-key softbox highlight + bright specular core
            const sunCard = new THREE.Mesh(
                new THREE.PlaneGeometry(18, 14),
                new THREE.MeshBasicMaterial({ color: 0xfff5e0, side: THREE.DoubleSide })
            );
            sunCard.position.set(16, 16, 12);
            sunCard.lookAt(0, 0, 0);

            const sunCore = new THREE.Mesh(
                new THREE.CircleGeometry(3.2, 20),
                new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })
            );
            sunCore.position.set(14.5, 14.5, 10.8);
            sunCore.lookAt(0, 0, 0);

            // Cool cyan overhead zenith softbox
            const skyCard = new THREE.Mesh(
                new THREE.PlaneGeometry(24, 12),
                new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide })
            );
            skyCard.position.set(-6, 22, -4);
            skyCard.lookAt(0, 0, 0);

            // Sleek vertical rim light strips (dance crisply across curved visors & metallic edges)
            const rimLeft = new THREE.Mesh(
                new THREE.PlaneGeometry(4.5, 22),
                new THREE.MeshBasicMaterial({ color: 0x93c5fd, side: THREE.DoubleSide })
            );
            rimLeft.position.set(-20, 4, -8);
            rimLeft.lookAt(0, 0, 0);

            const rimRight = new THREE.Mesh(
                new THREE.PlaneGeometry(4.0, 18),
                new THREE.MeshBasicMaterial({ color: 0xc4b5fd, side: THREE.DoubleSide })
            );
            rimRight.position.set(18, 2, -16);
            rimRight.lookAt(0, 0, 0);

            // Subtle planetary horizon bounce arc on lower hemisphere
            const bounceStrip = new THREE.Mesh(
                new THREE.PlaneGeometry(34, 10),
                new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
            );
            bounceStrip.position.set(0, -18, 12);
            bounceStrip.lookAt(0, 0, 0);

            envScene.add(dome, sunCard, sunCore, skyCard, rimLeft, rimRight, bounceStrip);
            const rt = pmrem.fromScene(envScene, 0.03);
            this.envMap = rt.texture;

            envTex.dispose();
            envScene.traverse((c) => {
                if (c.geometry) c.geometry.dispose();
                if (c.material) c.material.dispose();
            });
            pmrem.dispose();
        } catch {
            this.envMap = null;
        }
    }

    /**
     * Creates a tiled ceramic-titanium hull PBR material scaled to the given dimensions.
     */
    createHullMaterial({
        color = 0x6b7f99,
        emissive = 0x000000,
        emissiveIntensity = 0.08,
        metalness = 0.52,
        roughness = 0.36,
        bumpScale = 0.048,
        repeatX = 1,
        repeatY = 1,
        transparent = false,
        opacity = 1,
    } = {}) {
        const map = this.textures.hullMap.clone();
        map.repeat.set(repeatX, repeatY);
        map.needsUpdate = true;

        const bumpMap = this.textures.hullBump.clone();
        bumpMap.repeat.set(repeatX, repeatY);
        bumpMap.needsUpdate = true;

        const roughnessMap = this.textures.hullRoughness.clone();
        roughnessMap.repeat.set(repeatX, repeatY);
        roughnessMap.needsUpdate = true;

        return new THREE.MeshStandardMaterial({
            color,
            map,
            bumpMap,
            bumpScale,
            roughnessMap,
            metalness,
            roughness,
            emissive,
            emissiveIntensity,
            envMapIntensity: 1.32,
            transparent,
            opacity,
        });
    }

    /**
     * Creates a tiled carbon-weave technical fabric PBR material for joints & mechanical frames.
     */
    createFabricMaterial({
        color = 0x263244,
        metalness = 0.25,
        roughness = 0.62,
        bumpScale = 0.035,
        repeatX = 2,
        repeatY = 2,
    } = {}) {
        const map = this.textures.fabricMap.clone();
        map.repeat.set(repeatX, repeatY);
        map.needsUpdate = true;

        const bumpMap = this.textures.fabricBump.clone();
        bumpMap.repeat.set(repeatX, repeatY);
        bumpMap.needsUpdate = true;

        return new THREE.MeshStandardMaterial({
            color,
            map,
            bumpMap,
            bumpScale,
            metalness,
            roughness,
            envMapIntensity: 0.9,
        });
    }

    dispose() {
        Object.values(this.textures).forEach((t) => t?.dispose());
        if (this.envMap) this.envMap.dispose();
    }
}
