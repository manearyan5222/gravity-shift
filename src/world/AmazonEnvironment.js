import * as THREE from '../../vendor/three.module.min.js';

/**
 * Lush low-poly Green Amazon Forest atmosphere:
 * - Emerald canopy sky & misty jungle fog
 * - Warm dappled sunlight & deep forest hemisphere fill
 * - Floating jungle islands with low-poly canopy trees & hanging vines
 * - Drifting golden-green forest fireflies & pollen spores
 * - Subtle playable boundary wireframe
 */
export class AmazonEnvironment {
    constructor(scene) {
        this.scene = scene;
        this.group = new THREE.Group();
        this.scene.add(this.group);

        this.distantIslands = [];
        this.fireflies = null;
        this.canopySpores = null;
        this.boundaryBox = null;

        this._setupLighting();
        this._setupBackground();
        this._setupFireflies();
        this._setupSpores();
        this._setupFloatingJungleIslands();
    }

    _setupLighting() {
        this.scene.background = new THREE.Color(0x0a2417);
        this.scene.fog = new THREE.FogExp2(0x0d2d1d, 0.0052);

        const hemi = new THREE.HemisphereLight(0xa7f3d0, 0x052e16, 1.05);
        this.scene.add(hemi);

        // Warm golden tropical sunlight filtering through canopy
        const sunLight = new THREE.DirectionalLight(0xfef3c7, 1.45);
        sunLight.position.set(38, 60, 42);
        this.scene.add(sunLight);

        // Emerald bounce light from lush lower canopy
        const canopyFill = new THREE.DirectionalLight(0x34d399, 0.55);
        canopyFill.position.set(-40, -30, -35);
        this.scene.add(canopyFill);

        const mistRim = new THREE.DirectionalLight(0x6ee7b7, 0.35);
        mistRim.position.set(0, -45, 30);
        this.scene.add(mistRim);
    }

    _setupBackground() {
        const domeGeo = new THREE.SphereGeometry(240, 24, 16);
        const domeMat = new THREE.MeshBasicMaterial({
            color: 0x0b291b,
            side: THREE.BackSide,
            depthWrite: false,
        });
        const dome = new THREE.Mesh(domeGeo, domeMat);
        this.group.add(dome);
    }

    _setupFireflies() {
        const count = 900;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3);

        const palette = [
            new THREE.Color(0xbef264),
            new THREE.Color(0x86efac),
            new THREE.Color(0xfde047),
            new THREE.Color(0x34d399),
        ];

        for (let i = 0; i < count; i++) {
            const radius = 55 + Math.random() * 130;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);

            positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
            positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.7;
            positions[i * 3 + 2] = radius * Math.cos(phi);

            const c = palette[i % palette.length];
            const b = 0.6 + Math.random() * 0.4;
            colors[i * 3] = c.r * b;
            colors[i * 3 + 1] = c.g * b;
            colors[i * 3 + 2] = c.b * b;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        const mat = new THREE.PointsMaterial({
            size: 0.65,
            vertexColors: true,
            transparent: true,
            opacity: 0.85,
            sizeAttenuation: true,
            depthWrite: false,
        });

        this.fireflies = new THREE.Points(geo, mat);
        this.group.add(this.fireflies);
    }

    _setupSpores() {
        const count = 320;
        const positions = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            positions[i * 3] = (Math.random() - 0.5) * 90;
            positions[i * 3 + 1] = (Math.random() - 0.5) * 70;
            positions[i * 3 + 2] = (Math.random() - 0.5) * 110;
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

        const mat = new THREE.PointsMaterial({
            color: 0xbef264,
            size: 0.22,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
        });

        this.canopySpores = new THREE.Points(geo, mat);
        this.group.add(this.canopySpores);
    }

    _setupFloatingJungleIslands() {
        const rockMat = new THREE.MeshStandardMaterial({
            color: 0x1e3528,
            roughness: 0.9,
            flatShading: true,
        });
        const mossMat = new THREE.MeshStandardMaterial({
            color: 0x15803d,
            roughness: 0.75,
            flatShading: true,
        });
        const trunkMat = new THREE.MeshStandardMaterial({
            color: 0x452b18,
            roughness: 0.9,
            flatShading: true,
        });
        const leafMat = new THREE.MeshStandardMaterial({
            color: 0x22c55e,
            emissive: 0x064e3b,
            emissiveIntensity: 0.22,
            roughness: 0.7,
            flatShading: true,
        });
        const vineMat = new THREE.MeshBasicMaterial({
            color: 0x4ade80,
            transparent: true,
            opacity: 0.45,
        });

        const islandConfigs = [
            { pos: [-52, 18, -58], scale: 1.5, trees: 3 },
            { pos: [58, -14, -75], scale: 1.8, trees: 4 },
            { pos: [-48, -24, 24], scale: 1.2, trees: 2 },
            { pos: [54, 28, 18], scale: 1.3, trees: 3 },
            { pos: [-18, -32, -98], scale: 2.1, trees: 4 },
            { pos: [26, 36, -110], scale: 1.6, trees: 3 },
        ];

        for (const cfg of islandConfigs) {
            const island = new THREE.Group();
            island.position.set(...cfg.pos);
            island.scale.setScalar(cfg.scale);

            // Inverted rocky root base + mossy top cap
            const base = new THREE.Mesh(new THREE.ConeGeometry(5.5, 8.5, 7), rockMat);
            base.rotation.x = Math.PI;
            base.position.y = -4.2;
            island.add(base);

            const cap = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.1, 1.3, 7), mossMat);
            cap.position.y = 0.2;
            island.add(cap);

            // Low-poly Amazon trees on the floating island
            for (let t = 0; t < cfg.trees; t++) {
                const angle = (t / cfg.trees) * Math.PI * 2 + 0.4;
                const dist = 1.4 + (t % 2) * 1.6;
                const tx = Math.cos(angle) * dist;
                const tz = Math.sin(angle) * dist;
                const trunkH = 3.2 + (t % 3) * 1.1;

                const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.45, trunkH, 5), trunkMat);
                trunk.position.set(tx, 0.8 + trunkH * 0.5, tz);
                island.add(trunk);

                const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1, 0), leafMat);
                crown1.position.set(tx, 0.8 + trunkH + 1.1, tz);
                island.add(crown1);

                const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), leafMat);
                crown2.position.set(tx + 0.8, 0.8 + trunkH + 0.5, tz - 0.6);
                island.add(crown2);
            }

            // Hanging jungle vines underneath
            for (let v = 0; v < 3; v++) {
                const vx = (v - 1) * 2.2;
                const vh = 4.5 + v * 1.8;
                const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, vh, 4), vineMat);
                vine.position.set(vx, -vh * 0.5 - 2.2, (v % 2 === 0 ? 1.4 : -1.4));
                island.add(vine);
            }

            this.group.add(island);
            this.distantIslands.push({
                mesh: island,
                baseY: cfg.pos[1],
                phase: Math.random() * Math.PI * 2,
                rotSpeed: 0.025 + Math.random() * 0.03,
            });
        }
    }

    setPlayableBounds(bounds) {
        if (this.boundaryBox) {
            this.group.remove(this.boundaryBox);
            this.boundaryBox.geometry.dispose();
            this.boundaryBox.material.dispose();
            this.boundaryBox = null;
        }
        if (!bounds) return;

        const sx = bounds.max.x - bounds.min.x;
        const sy = bounds.max.y - bounds.min.y;
        const sz = bounds.max.z - bounds.min.z;

        const boxGeo = new THREE.BoxGeometry(sx, sy, sz);
        const edges = new THREE.EdgesGeometry(boxGeo);
        boxGeo.dispose();

        const mat = new THREE.LineBasicMaterial({
            color: 0xf87171,
            transparent: true,
            opacity: 0.16,
        });
        this.boundaryBox = new THREE.LineSegments(edges, mat);
        this.boundaryBox.position.set(
            (bounds.min.x + bounds.max.x) * 0.5,
            (bounds.min.y + bounds.max.y) * 0.5,
            (bounds.min.z + bounds.max.z) * 0.5
        );
        this.group.add(this.boundaryBox);
    }

    update(dt, elapsed, playerPos = null) {
        if (this.fireflies) {
            this.fireflies.rotation.y += dt * 0.008;
        }
        if (this.canopySpores) {
            this.canopySpores.rotation.y -= dt * 0.015;
            if (playerPos) {
                this.canopySpores.position.lerp(playerPos, 0.05);
            }
        }
        for (const obj of this.distantIslands) {
            obj.mesh.rotation.y += dt * obj.rotSpeed;
            obj.mesh.position.y = obj.baseY + Math.sin(elapsed * 0.4 + obj.phase) * 1.25;
        }
    }
}
