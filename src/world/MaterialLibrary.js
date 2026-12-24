import * as THREE from '../../vendor/three.module.min.js';

/**
 * Generates procedural PBR canvas textures (hull panel albedo, normal/bump, roughness,
 * hazard stripes, soft nebula sprites) and a PMREM deep-space environment map.
 * Zero external network assets required.
 */
export class MaterialLibrary {
    constructor(renderer) {
        this.renderer = renderer;
        this.textures = {};
        this.envMap = null;

        this._buildTextures();
        this._buildEnvironmentMap();
    }

    _makeCanvas(size = 256) {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        return { canvas, ctx: canvas.getContext('2d') };
    }

    _buildTextures() {
        // 1. Sci-fi Hull Panel Albedo + Bump + Roughness (256x256)
        const size = 256;
        const { canvas: albC, ctx: alb } = this._makeCanvas(size);
        const { canvas: bmpC, ctx: bmp } = this._makeCanvas(size);
        const { canvas: rghC, ctx: rgh } = this._makeCanvas(size);

        // Base brushed metal fill
        alb.fillStyle = '#d4dde8';
        alb.fillRect(0, 0, size, size);
        bmp.fillStyle = '#808080';
        bmp.fillRect(0, 0, size, size);
        rgh.fillStyle = '#999999';
        rgh.fillRect(0, 0, size, size);

        // Subtle brushed metal micro-streaks
        for (let i = 0; i < 180; i++) {
            const y = (i * 19) % size;
            const alpha = (i % 3 === 0) ? 0.04 : 0.025;
            alb.fillStyle = i % 2 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
            alb.fillRect(0, y, size, 1);
            rgh.fillStyle = i % 2 === 0 ? 'rgba(200,200,200,0.06)' : 'rgba(90,90,90,0.06)';
            rgh.fillRect(0, y, size, 1);
        }

        // Recessed panel seams & sub-grid
        alb.strokeStyle = 'rgba(15, 23, 42, 0.34)';
        alb.lineWidth = 4;
        alb.strokeRect(4, 4, size - 8, size - 8);
        alb.lineWidth = 2;
        alb.strokeRect(24, 24, size - 48, size - 48);
        alb.beginPath();
        alb.moveTo(size / 2, 4);
        alb.lineTo(size / 2, size - 4);
        alb.moveTo(4, size / 2);
        alb.lineTo(size - 4, size / 2);
        alb.stroke();

        bmp.strokeStyle = '#303030';
        bmp.lineWidth = 4;
        bmp.strokeRect(4, 4, size - 8, size - 8);
        bmp.lineWidth = 2;
        bmp.strokeRect(24, 24, size - 48, size - 48);
        bmp.beginPath();
        bmp.moveTo(size / 2, 4);
        bmp.lineTo(size / 2, size - 4);
        bmp.moveTo(4, size / 2);
        bmp.lineTo(size - 4, size / 2);
        bmp.stroke();

        // Roughness variation inside inner plate (smoother center, rougher seams)
        rgh.fillStyle = '#747474';
        rgh.fillRect(28, 28, size - 56, size - 56);
        rgh.strokeStyle = '#d4d4d4';
        rgh.lineWidth = 5;
        rgh.strokeRect(4, 4, size - 8, size - 8);

        // Corner rivets
        const rivets = [
            [14, 14], [size - 14, 14], [14, size - 14], [size - 14, size - 14],
            [36, 36], [size - 36, 36], [36, size - 36], [size - 36, size - 36],
        ];
        for (const [rx, ry] of rivets) {
            alb.fillStyle = 'rgba(255,255,255,0.28)';
            alb.beginPath();
            alb.arc(rx, ry, 3, 0, Math.PI * 2);
            alb.fill();

            bmp.fillStyle = '#d0d0d0';
            bmp.beginPath();
            bmp.arc(rx, ry, 3, 0, Math.PI * 2);
            bmp.fill();
        }

        const makeTex = (canvas, isColor = false) => {
            const tex = new THREE.CanvasTexture(canvas);
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
            if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            return tex;
        };

        this.textures.hullMap = makeTex(albC, true);
        this.textures.hullBump = makeTex(bmpC, false);
        this.textures.hullRoughness = makeTex(rghC, false);

        // 2. Hazard Diagonal Stripe Texture (128x128)
        const { canvas: hazC, ctx: haz } = this._makeCanvas(128);
        haz.fillStyle = '#1f1215';
        haz.fillRect(0, 0, 128, 128);
        haz.fillStyle = '#ef4444';
        for (let x = -128; x < 256; x += 32) {
            haz.beginPath();
            haz.moveTo(x, 0);
            haz.lineTo(x + 16, 0);
            haz.lineTo(x + 144, 128);
            haz.lineTo(x + 128, 128);
            haz.closePath();
            haz.fill();
        }
        this.textures.hazardMap = makeTex(hazC, true);

        // 3. Soft Radial Glow / Nebula Sprite Texture (256x256)
        const { canvas: nebC, ctx: neb } = this._makeCanvas(256);
        const grad = neb.createRadialGradient(128, 128, 4, 128, 128, 126);
        grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.9)');
        grad.addColorStop(0.28, 'rgba(200, 230, 255, 0.45)');
        grad.addColorStop(0.65, 'rgba(110, 160, 255, 0.12)');
        grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        neb.fillStyle = grad;
        neb.fillRect(0, 0, 256, 256);
        const nebTex = new THREE.CanvasTexture(nebC);
        nebTex.colorSpace = THREE.SRGBColorSpace;
        this.textures.nebulaGlow = nebTex;
    }

    _buildEnvironmentMap() {
        try {
            const pmrem = new THREE.PMREMGenerator(this.renderer);
            pmrem.compileEquirectangularShader();

            // Synthesize a lightweight deep-space lighting scene for crisp PBR reflections
            const envScene = new THREE.Scene();
            envScene.background = new THREE.Color(0x050914);

            const skyMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.BackSide });
            const keyPanel = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshBasicMaterial({ color: 0xe0f2fe, side: THREE.DoubleSide }));
            keyPanel.position.set(10, 14, 10);
            keyPanel.lookAt(0, 0, 0);

            const rimPanel = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshBasicMaterial({ color: 0x818cf8, side: THREE.DoubleSide }));
            rimPanel.position.set(-14, -6, -12);
            rimPanel.lookAt(0, 0, 0);

            const accentPanel = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide }));
            accentPanel.position.set(0, -14, 8);
            accentPanel.lookAt(0, 0, 0);

            const dome = new THREE.Mesh(new THREE.SphereGeometry(28, 12, 8), skyMat);
            skyMat.color.setHex(0x091224);

            envScene.add(dome, keyPanel, rimPanel, accentPanel);
            const rt = pmrem.fromScene(envScene, 0.04);
            this.envMap = rt.texture;

            // Clean up temporary geometry/PMREM generator (keep rt.texture)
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
     * Creates a hull PBR material scaled to the given repeat dimensions.
     */
    createHullMaterial({
        color = 0x1e293b,
        emissive = 0x000000,
        emissiveIntensity = 0.1,
        metalness = 0.58,
        roughness = 0.42,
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
            bumpScale: 0.035,
            roughnessMap,
            metalness,
            roughness,
            emissive,
            emissiveIntensity,
            transparent,
            opacity,
        });
    }

    dispose() {
        Object.values(this.textures).forEach((t) => t?.dispose());
        if (this.envMap) this.envMap.dispose();
    }
}
