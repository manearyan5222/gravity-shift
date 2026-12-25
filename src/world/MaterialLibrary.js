import * as THREE from '../../vendor/three.module.min.js';

/**
 * Generates high-detail procedural PBR canvas textures (architectural titanium hull plates,
 * deck inlays, bump/roughness maps, hazard armor stripes, banded gas-giant exoplanet,
 * dusty planetary rings, soft nebula & diffraction flare sprites) and a rich cinematic
 * PMREM orbital environment map. Zero external network assets required.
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
        tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
        if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
        tex.needsUpdate = true;
        return tex;
    }

    _buildTextures() {
        // 1. High-detail 512x512 Architectural Ceramic-Titanium Hull Plate (Albedo + Bump + Roughness)
        const size = 512;
        const { canvas: albC, ctx: alb } = this._makeCanvas(size);
        const { canvas: bmpC, ctx: bmp } = this._makeCanvas(size);
        const { canvas: rghC, ctx: rgh } = this._makeCanvas(size);

        // Luminous warm-neutral ceramic-metallic base (multiplied by platform material color)
        alb.fillStyle = '#edf2f7';
        alb.fillRect(0, 0, size, size);
        bmp.fillStyle = '#888888';
        bmp.fillRect(0, 0, size, size);
        rgh.fillStyle = '#7c7c7c';
        rgh.fillRect(0, 0, size, size);

        // Multi-tone subtle quadrant panels for rich surface variation
        const quads = [
            [0, 0, 256, 256, '#f4f7fb', '#707070'],
            [256, 0, 256, 256, '#e2e9f2', '#8c8c8c'],
            [0, 256, 256, 256, '#e5ebf4', '#868686'],
            [256, 256, 256, 256, '#eff4fa', '#6c6c6c'],
        ];
        for (const [qx, qy, qw, qh, col, rough] of quads) {
            alb.fillStyle = col;
            alb.fillRect(qx + 6, qy + 6, qw - 12, qh - 12);
            rgh.fillStyle = rough;
            rgh.fillRect(qx + 8, qy + 8, qw - 16, qh - 16);
        }

        // Fine brushed titanium micro-grain (deterministic)
        for (let i = 0; i < 420; i++) {
            const y = (i * 13) % size;
            const x = ((i * 73) % 180) - 40;
            const w = 120 + ((i * 59) % 280);
            const alpha = i % 4 === 0 ? 0.04 : 0.02;
            alb.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(15,23,42,${alpha})`;
            alb.fillRect(x, y, w, 1);
            rgh.fillStyle = i % 2 === 0 ? 'rgba(220,220,220,0.05)' : 'rgba(65,65,65,0.05)';
            rgh.fillRect(x, y, w, 1);
        }

        // Subtle inner chamfered deck tile bevels
        for (const [qx, qy] of [[0, 0], [256, 0], [0, 256], [256, 256]]) {
            // Crisp dark outer seam
            alb.strokeStyle = 'rgba(15, 23, 42, 0.36)';
            alb.lineWidth = 6;
            alb.strokeRect(qx + 3, qy + 3, 250, 250);

            // Highlighted inner bevel lip (top-left bright, bottom-right shaded)
            alb.strokeStyle = 'rgba(255, 255, 255, 0.55)';
            alb.lineWidth = 2;
            alb.beginPath();
            alb.moveTo(qx + 12, qy + 244);
            alb.lineTo(qx + 12, qy + 12);
            alb.lineTo(qx + 244, qy + 12);
            alb.stroke();

            alb.strokeStyle = 'rgba(15, 23, 42, 0.22)';
            alb.beginPath();
            alb.moveTo(qx + 244, qy + 12);
            alb.lineTo(qx + 244, qy + 244);
            alb.lineTo(qx + 12, qy + 244);
            alb.stroke();

            // Inner recessed sub-panel
            alb.strokeStyle = 'rgba(15, 23, 42, 0.16)';
            alb.lineWidth = 2;
            alb.strokeRect(qx + 36, qy + 36, 184, 184);

            // Subtle technical corner ticks
            alb.strokeStyle = 'rgba(15, 23, 42, 0.28)';
            alb.lineWidth = 3;
            alb.beginPath();
            alb.moveTo(qx + 46, qy + 56);
            alb.lineTo(qx + 68, qy + 56);
            alb.moveTo(qx + 188, qy + 200);
            alb.lineTo(qx + 210, qy + 200);
            alb.stroke();

            // Bump grooves & raised bevel
            bmp.strokeStyle = '#242424';
            bmp.lineWidth = 7;
            bmp.strokeRect(qx + 3, qy + 3, 250, 250);
            bmp.strokeStyle = '#b4b4b4';
            bmp.lineWidth = 3;
            bmp.strokeRect(qx + 12, qy + 12, 232, 232);
            bmp.strokeStyle = '#505050';
            bmp.lineWidth = 2;
            bmp.strokeRect(qx + 36, qy + 36, 184, 184);

            // Rougher recessed seams for crisp specular glints across edges
            rgh.strokeStyle = '#dedede';
            rgh.lineWidth = 8;
            rgh.strokeRect(qx + 3, qy + 3, 250, 250);
            rgh.strokeStyle = '#484848';
            rgh.lineWidth = 2;
            rgh.strokeRect(qx + 12, qy + 12, 232, 232);

            // Flush corner fasteners
            const pts = [
                [qx + 22, qy + 22], [qx + 234, qy + 22],
                [qx + 22, qy + 234], [qx + 234, qy + 234],
            ];
            for (const [rx, ry] of pts) {
                alb.fillStyle = 'rgba(15, 23, 42, 0.35)';
                alb.beginPath();
                alb.arc(rx, ry, 4.5, 0, Math.PI * 2);
                alb.fill();
                alb.fillStyle = 'rgba(255, 255, 255, 0.55)';
                alb.beginPath();
                alb.arc(rx - 1, ry - 1, 2.2, 0, Math.PI * 2);
                alb.fill();

                bmp.fillStyle = '#383838';
                bmp.beginPath();
                bmp.arc(rx, ry, 5, 0, Math.PI * 2);
                bmp.fill();
                bmp.fillStyle = '#e0e0e0';
                bmp.beginPath();
                bmp.arc(rx, ry, 2.5, 0, Math.PI * 2);
                bmp.fill();
            }
        }

        // Subtle cooling louver slot motif on one quadrant
        for (let s = 0; s < 5; s++) {
            const sy = 104 + s * 11;
            alb.fillStyle = 'rgba(15, 23, 42, 0.22)';
            alb.fillRect(306, sy, 156, 5);
            bmp.fillStyle = '#1e1e1e';
            bmp.fillRect(306, sy, 156, 5);
            rgh.fillStyle = '#d8d8d8';
            rgh.fillRect(306, sy, 156, 5);
        }

        this.textures.hullMap = this._makeTex(albC, { isColor: true });
        this.textures.hullBump = this._makeTex(bmpC, { isColor: false });
        this.textures.hullRoughness = this._makeTex(rghC, { isColor: false });

        // 2. Industrial Hazard Armor Stripe Texture (256x256)
        const { canvas: hazC, ctx: haz } = this._makeCanvas(256);
        haz.fillStyle = '#241117';
        haz.fillRect(0, 0, 256, 256);
        haz.fillStyle = '#ef4444';
        for (let x = -256; x < 512; x += 48) {
            haz.beginPath();
            haz.moveTo(x, 0);
            haz.lineTo(x + 22, 0);
            haz.lineTo(x + 278, 256);
            haz.lineTo(x + 256, 256);
            haz.closePath();
            haz.fill();
        }
        // Subtle metallic plate seams over stripes
        haz.strokeStyle = 'rgba(0, 0, 0, 0.35)';
        haz.lineWidth = 6;
        haz.strokeRect(3, 3, 250, 250);
        this.textures.hazardMap = this._makeTex(hazC, { isColor: true });

        // 3. Soft Radial Nebula Glow Sprite (256x256)
        const { canvas: nebC, ctx: neb } = this._makeCanvas(256);
        const grad = neb.createRadialGradient(128, 128, 2, 128, 128, 126);
        grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
        grad.addColorStop(0.24, 'rgba(220, 238, 255, 0.52)');
        grad.addColorStop(0.55, 'rgba(130, 178, 255, 0.16)');
        grad.addColorStop(0.85, 'rgba(60, 100, 180, 0.04)');
        grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        neb.fillStyle = grad;
        neb.fillRect(0, 0, 256, 256);
        this.textures.nebulaGlow = this._makeTex(nebC, { isColor: true, repeat: false });

        // 4. Anamorphic Star/Coin Diffraction Flare Sprite (256x256)
        const { canvas: flC, ctx: fl } = this._makeCanvas(256);
        const core = fl.createRadialGradient(128, 128, 0, 128, 128, 120);
        core.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
        core.addColorStop(0.08, 'rgba(255, 248, 224, 0.85)');
        core.addColorStop(0.25, 'rgba(255, 220, 165, 0.28)');
        core.addColorStop(0.6, 'rgba(190, 220, 255, 0.06)');
        core.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        fl.fillStyle = core;
        fl.fillRect(0, 0, 256, 256);
        // Horizontal sleek lens streak
        const streakH = fl.createLinearGradient(0, 128, 256, 128);
        streakH.addColorStop(0.0, 'rgba(255,255,255,0)');
        streakH.addColorStop(0.35, 'rgba(255,244,214,0.18)');
        streakH.addColorStop(0.5, 'rgba(255,255,255,0.65)');
        streakH.addColorStop(0.65, 'rgba(255,244,214,0.18)');
        streakH.addColorStop(1.0, 'rgba(255,255,255,0)');
        fl.fillStyle = streakH;
        fl.fillRect(0, 124, 256, 8);
        // Subtle vertical glint
        const streakV = fl.createLinearGradient(128, 24, 128, 232);
        streakV.addColorStop(0.0, 'rgba(255,255,255,0)');
        streakV.addColorStop(0.5, 'rgba(255,255,255,0.34)');
        streakV.addColorStop(1.0, 'rgba(255,255,255,0)');
        fl.fillStyle = streakV;
        fl.fillRect(126, 24, 4, 208);
        this.textures.starFlare = this._makeTex(flC, { isColor: true, repeat: false });

        // 5. Banded Gas-Giant Exoplanet Texture (512x256, equirectangular)
        const { canvas: plC, ctx: pl } = this._makeCanvas(512, 256);
        const bands = [
            [0.00, '#dbeafe'],
            [0.08, '#93c5fd'],
            [0.16, '#e2e8f0'],
            [0.24, '#60a5fa'],
            [0.34, '#38bdf8'],
            [0.42, '#f1f5f9'],
            [0.50, '#7dd3fc'],
            [0.58, '#cbd5e1'],
            [0.67, '#60a5fa'],
            [0.76, '#bae6fd'],
            [0.86, '#94a3b8'],
            [1.00, '#e2e8f0'],
        ];
        const bGrad = pl.createLinearGradient(0, 0, 0, 256);
        for (const [stop, col] of bands) bGrad.addColorStop(stop, col);
        pl.fillStyle = bGrad;
        pl.fillRect(0, 0, 512, 256);

        // Swirling atmospheric cloud turbulence wisps
        for (let i = 0; i < 160; i++) {
            const y = (i * 1.6) % 256;
            const amp = 2 + (i % 5);
            pl.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.12)';
            pl.lineWidth = 1 + (i % 4);
            pl.beginPath();
            for (let x = 0; x <= 512; x += 16) {
                const wy = y + Math.sin(x * 0.035 + i * 0.7) * amp + Math.cos(x * 0.014 - i) * amp * 0.6;
                if (x === 0) pl.moveTo(x, wy);
                else pl.lineTo(x, wy);
            }
            pl.stroke();
        }
        // Subtle anticyclonic storm oval
        const storm = pl.createRadialGradient(310, 148, 3, 310, 148, 34);
        storm.addColorStop(0.0, 'rgba(255, 255, 255, 0.72)');
        storm.addColorStop(0.45, 'rgba(255, 237, 213, 0.35)');
        storm.addColorStop(0.85, 'rgba(148, 163, 184, 0.14)');
        storm.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        pl.save();
        pl.translate(310, 148);
        pl.scale(1.65, 0.72);
        pl.fillStyle = storm;
        pl.beginPath();
        pl.arc(0, 0, 34, 0, Math.PI * 2);
        pl.fill();
        pl.restore();
        this.textures.planetMap = this._makeTex(plC, { isColor: true, repeat: true });

        // 6. Dusty Planetary Ring Band Texture (512x32, radial mapped)
        const { canvas: rgC, ctx: rg } = this._makeCanvas(512, 32);
        rg.clearRect(0, 0, 512, 32);
        for (let x = 0; x < 512; x++) {
            const t = x / 512;
            const fade = Math.sin(t * Math.PI);
            const cassini = (t > 0.56 && t < 0.63) ? 0.06 : 1.0;
            const fine = 0.5 + 0.35 * Math.sin(t * 78) + 0.15 * Math.cos(t * 185);
            const alpha = Math.max(0, Math.min(0.88, fade * cassini * fine * 0.92));
            const lum = Math.round(215 + 40 * Math.sin(t * 42));
            rg.fillStyle = `rgba(${lum}, ${Math.min(255, lum + 6)}, 255, ${alpha.toFixed(3)})`;
            rg.fillRect(x, 0, 1, 32);
        }
        this.textures.ringMap = this._makeTex(rgC, { isColor: true, repeat: false });
    }

    _buildEnvironmentMap() {
        try {
            const pmrem = new THREE.PMREMGenerator(this.renderer);
            pmrem.compileEquirectangularShader();

            // Rich cinematic orbital lighting rig for realistic metallic & visor reflections
            const envScene = new THREE.Scene();
            envScene.background = new THREE.Color(0x0b1630);

            const dome = new THREE.Mesh(
                new THREE.SphereGeometry(32, 16, 12),
                new THREE.MeshBasicMaterial({ color: 0x102042, side: THREE.BackSide })
            );

            // Warm solar key light card (upper front right)
            const sunCard = new THREE.Mesh(
                new THREE.PlaneGeometry(20, 20),
                new THREE.MeshBasicMaterial({ color: 0xfff3dc, side: THREE.DoubleSide })
            );
            sunCard.position.set(14, 15, 10);
            sunCard.lookAt(0, 0, 0);

            // Bright sky cyan fill card (above)
            const skyCard = new THREE.Mesh(
                new THREE.PlaneGeometry(28, 28),
                new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide })
            );
            skyCard.position.set(-4, 22, -4);
            skyCard.lookAt(0, 0, 0);

            // Violet-indigo back rim card
            const rimCard = new THREE.Mesh(
                new THREE.PlaneGeometry(20, 16),
                new THREE.MeshBasicMaterial({ color: 0xa78bfa, side: THREE.DoubleSide })
            );
            rimCard.position.set(-16, -2, -16);
            rimCard.lookAt(0, 0, 0);

            // Warm subtle lower horizon bounce
            const bounceCard = new THREE.Mesh(
                new THREE.PlaneGeometry(24, 16),
                new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide })
            );
            bounceCard.position.set(0, -18, 10);
            bounceCard.lookAt(0, 0, 0);

            envScene.add(dome, sunCard, skyCard, rimCard, bounceCard);
            const rt = pmrem.fromScene(envScene, 0.035);
            this.envMap = rt.texture;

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
            bumpScale: 0.04,
            roughnessMap,
            metalness,
            roughness,
            emissive,
            emissiveIntensity,
            envMapIntensity: 1.25,
            transparent,
            opacity,
        });
    }

    dispose() {
        Object.values(this.textures).forEach((t) => t?.dispose());
        if (this.envMap) this.envMap.dispose();
    }
}
