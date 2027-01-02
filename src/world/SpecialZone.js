import * as THREE from '../../vendor/three.module.min.js';

export const ZONE_TYPES = {
    SLOW: 'SLOW',
    FAST: 'FAST',
};

const ZONE_STYLE = {
    SLOW: {
        color: 0x6366f1,
        accent: 0x818cf8,
        cssColor: '#818cf8',
        label: 'SLOW ZONE',
        defaultMultiplier: 0.45,
    },
    FAST: {
        color: 0xf97316,
        accent: 0xfb923c,
        cssColor: '#fb923c',
        label: 'SPEED ZONE',
        defaultMultiplier: 1.75,
    },
};

function _createFastDeckShader(width, length) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uColorA: { value: new THREE.Color(0xf97316) },
            uColorB: { value: new THREE.Color(0xfdba74) },
            uScaleX: { value: width },
            uScaleZ: { value: length },
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform vec3 uColorA;
            uniform vec3 uColorB;
            uniform float uScaleX;
            uniform float uScaleZ;
            varying vec2 vUv;
            void main() {
                // PlaneGeometry rotated -PI/2 around X maps uv.y = 1 to local -Z (forward stream direction)
                float x = (vUv.x - 0.5) * 2.0; // -1..1 across lane
                float zDist = vUv.y * max(1.0, uScaleZ);
                float chevronCoord = fract((zDist * 0.62) + abs(x) * 0.95 - uTime * 3.8);
                float chevron = smoothstep(0.08, 0.22, chevronCoord) * (1.0 - smoothstep(0.42, 0.56, chevronCoord));
                float centerFade = 1.0 - smoothstep(0.76, 0.98, abs(x));
                chevron *= centerFade;

                // Crisp edge guide rails and recessed subtle deck base
                float laneRail = smoothstep(0.84, 0.91, abs(x)) * (1.0 - smoothstep(0.95, 1.0, abs(x)));
                float fineScan = 0.08 + 0.06 * sin(zDist * 6.0 - uTime * 12.0);
                float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);

                float alpha = (chevron * 0.85 + laneRail * 0.72 + fineScan * centerFade) * endFade;
                vec3 col = mix(uColorA, uColorB, clamp(chevron * 0.8 + laneRail * 0.5, 0.0, 1.0));
                gl_FragColor = vec4(col, alpha * 0.82);
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    });
}

function _createSlowDeckShader(width, length) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uColorA: { value: new THREE.Color(0x6366f1) },
            uColorB: { value: new THREE.Color(0xa5b4fc) },
            uScaleX: { value: width },
            uScaleZ: { value: length },
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform vec3 uColorA;
            uniform vec3 uColorB;
            uniform float uScaleX;
            uniform float uScaleZ;
            varying vec2 vUv;

            float hexDist(vec2 p) {
                p = abs(p);
                return max(dot(p, normalize(vec2(1.0, 1.73205))), p.x);
            }

            void main() {
                vec2 p = vec2((vUv.x - 0.5) * max(1.0, uScaleX), (vUv.y - 0.5) * max(1.0, uScaleZ));
                vec2 r = vec2(1.0, 1.73205);
                vec2 h = r * 0.5;
                vec2 a = mod(p * 1.15, r) - h;
                vec2 b = mod(p * 1.15 - h, r) - h;
                vec2 gv = dot(a, a) < dot(b, b) ? a : b;
                float d = hexDist(gv);
                float hexLine = smoothstep(0.41, 0.48, d);

                // Slow concentric dampening ripple
                float distC = length(vUv - 0.5) * 2.0;
                float ripple = 0.5 + 0.5 * sin(distC * 9.0 - uTime * 2.1);
                float wave = smoothstep(0.75, 0.98, ripple) * (1.0 - smoothstep(0.85, 1.05, distC));

                float edgeX = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
                float edgeY = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
                float border = max(
                    smoothstep(0.88, 0.96, abs(vUv.x - 0.5) * 2.0),
                    smoothstep(0.88, 0.96, abs(vUv.y - 0.5) * 2.0)
                );

                float alpha = (hexLine * 0.45 + wave * 0.42 + border * 0.55 + 0.08) * edgeX * edgeY;
                vec3 col = mix(uColorA, uColorB, clamp(wave * 0.7 + border * 0.4 + hexLine * 0.3, 0.0, 1.0));
                gl_FragColor = vec4(col, alpha * 0.74);
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    });
}

function _createEdgeCurtainShader(colorHex, isFast) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 },
            uColor: { value: new THREE.Color(colorHex) },
            uSpeed: { value: isFast ? 4.2 : 0.7 },
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float uTime;
            uniform vec3 uColor;
            uniform float uSpeed;
            varying vec2 vUv;
            void main() {
                float vertFade = (1.0 - smoothstep(0.0, 0.95, vUv.y)) * smoothstep(0.0, 0.06, vUv.y);
                float endFade = smoothstep(0.0, 0.1, vUv.x) * smoothstep(1.0, 0.9, vUv.x);
                float pulse = 0.65 + 0.35 * sin(vUv.x * 18.0 - uTime * uSpeed);
                float alpha = vertFade * endFade * pulse * 0.24;
                gl_FragColor = vec4(uColor, alpha);
            }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
    });
}

/**
 * Non-solid holographic 3D OBB volume that alters player movement speed (SLOW or FAST).
 * Zero boxy solid cubes; works across all 6 gravity orientations.
 */
export class SpecialZone {
    constructor(scene, config) {
        this.scene = scene;
        this.type = config.type === ZONE_TYPES.FAST ? ZONE_TYPES.FAST : ZONE_TYPES.SLOW;
        this.style = ZONE_STYLE[this.type];
        this.speedMultiplier = config.speedMultiplier ?? this.style.defaultMultiplier;

        const size = config.size || [4, 2.5, 4];
        this.size = new THREE.Vector3(size[0], size[1], size[2]);
        this.halfExtents = this.size.clone().multiplyScalar(0.5);
        this.position = new THREE.Vector3(...(config.pos || [0, 0, 0]));

        this.quaternion = new THREE.Quaternion();
        if (config.rot) {
            this.quaternion.setFromEuler(
                new THREE.Euler(config.rot[0] || 0, config.rot[1] || 0, config.rot[2] || 0)
            );
        }
        this._invQuat = this.quaternion.clone().invert();
        this._localPt = new THREE.Vector3();

        this.group = new THREE.Group();
        this.group.position.copy(this.position);
        this.group.quaternion.copy(this.quaternion);

        this.particles = [];
        this.stasisRings = [];
        this._shaderMats = [];
        this._buildVisuals();
        this.scene.add(this.group);
    }

    _buildVisuals() {
        const yFloor = -this.halfExtents.y + 0.055;
        if (this.type === ZONE_TYPES.FAST) {
            this._buildFastZone(yFloor);
        } else {
            this._buildSlowZone(yFloor);
        }
    }

    _buildFastZone(yFloor) {
        const color = this.style.color;
        const accent = this.style.accent;

        // 1. Recessed illuminated animated chevron launch deck carpet
        const deckMat = _createFastDeckShader(this.size.x, this.size.z);
        this._shaderMats.push(deckMat);
        const deck = new THREE.Mesh(
            new THREE.PlaneGeometry(this.size.x * 0.96, this.size.z * 0.98),
            deckMat
        );
        deck.rotation.x = -Math.PI * 0.5;
        deck.position.y = yFloor + 0.015;
        this.group.add(deck);

        // 2. Slim sleek edge emitter rails + faint knee-high energy guide skirts
        const housingMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.85,
            roughness: 0.3,
        });
        const railGlowMat = new THREE.MeshBasicMaterial({
            color: accent,
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const curtainMat = _createEdgeCurtainShader(color, true);
        this._shaderMats.push(curtainMat);

        const railBaseGeo = new THREE.BoxGeometry(0.14, 0.075, this.size.z * 0.98);
        const railStripGeo = new THREE.BoxGeometry(0.055, 0.032, this.size.z * 0.96);
        const curtainHeight = Math.min(this.size.y * 0.55, 1.1);
        const curtainGeo = new THREE.PlaneGeometry(this.size.z * 0.98, curtainHeight);

        const sideValues = [-this.halfExtents.x + 0.07, this.halfExtents.x - 0.07];
        for (let i = 0; i < sideValues.length; i++) {
            const sx = sideValues[i];
            const base = new THREE.Mesh(railBaseGeo, housingMat);
            base.position.set(sx, yFloor + 0.02, 0);
            const strip = new THREE.Mesh(railStripGeo, railGlowMat);
            strip.position.set(sx, yFloor + 0.072, 0);
            const skirt = new THREE.Mesh(curtainGeo, curtainMat);
            skirt.rotation.y = Math.PI * 0.5;
            skirt.position.set(sx, yFloor + curtainHeight * 0.5 + 0.05, 0);
            this.group.add(base, strip, skirt);
        }

        // Low-profile entry/exit launch threshold fins
        const finGeo = new THREE.BoxGeometry(0.18, 0.28, 0.26);
        const tipGeo = new THREE.BoxGeometry(0.08, 0.16, 0.12);
        for (const sx of sideValues) {
            for (const sz of [-this.halfExtents.z + 0.16, this.halfExtents.z - 0.16]) {
                const fin = new THREE.Mesh(finGeo, housingMat);
                fin.position.set(sx, yFloor + 0.14, sz);
                const tip = new THREE.Mesh(tipGeo, railGlowMat);
                tip.position.set(sx, yFloor + 0.26, sz);
                this.group.add(fin, tip);
            }
        }

        // 3. Fast-streaming directional light streaks zipping through the corridor along -Z
        const streakCount = 14;
        const streakGeo = new THREE.OctahedronGeometry(0.5, 0);
        for (let i = 0; i < streakCount; i++) {
            const isBright = (i % 3) === 0;
            const mat = new THREE.MeshBasicMaterial({
                color: isBright ? 0xfef3c7 : accent,
                transparent: true,
                opacity: 0.78,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const mesh = new THREE.Mesh(streakGeo, mat);
            const len = 0.75 + Math.random() * 0.95;
            const w = isBright ? 0.05 : 0.075;
            mesh.scale.set(w, w, len);

            const lx = (Math.random() - 0.5) * (this.size.x * 0.82);
            const ly = yFloor + 0.22 + Math.random() * Math.max(0.4, this.size.y * 0.72);
            const lz = (Math.random() - 0.5) * (this.size.z * 0.9);
            mesh.position.set(lx, ly, lz);
            this.group.add(mesh);

            this.particles.push({
                mesh,
                mat,
                basePos: new THREE.Vector3(lx, ly, lz),
                phase: Math.random() * Math.PI * 2,
                speed: 6.5 + Math.random() * 5.0,
            });
        }
    }

    _buildSlowZone(yFloor) {
        const color = this.style.color;
        const accent = this.style.accent;

        // 1. Subtle translucent stasis mist hex/ripple floor grid
        const deckMat = _createSlowDeckShader(this.size.x, this.size.z);
        this._shaderMats.push(deckMat);
        const deck = new THREE.Mesh(
            new THREE.PlaneGeometry(this.size.x * 0.98, this.size.z * 0.98),
            deckMat
        );
        deck.rotation.x = -Math.PI * 0.5;
        deck.position.y = yFloor + 0.015;
        this.group.add(deck);

        // 2. Slim violet containment corner pylons with floating crystal emitters
        const pylonH = Math.min(this.size.y * 0.86, 2.15);
        const housingMat = new THREE.MeshStandardMaterial({
            color: 0x1e1b4b,
            metalness: 0.82,
            roughness: 0.32,
        });
        const slitMat = new THREE.MeshBasicMaterial({
            color: accent,
            transparent: true,
            opacity: 0.88,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const bodyGeo = new THREE.BoxGeometry(0.14, pylonH, 0.14);
        const slitGeo = new THREE.BoxGeometry(0.05, pylonH * 0.76, 0.16);
        const crystalGeo = new THREE.OctahedronGeometry(0.11, 0);

        const cornersX = [-this.halfExtents.x + 0.1, this.halfExtents.x - 0.1];
        const cornersZ = [-this.halfExtents.z + 0.1, this.halfExtents.z - 0.1];
        for (const sx of cornersX) {
            for (const sz of cornersZ) {
                const pylon = new THREE.Mesh(bodyGeo, housingMat);
                pylon.position.set(sx, yFloor + pylonH * 0.5, sz);
                const slit = new THREE.Mesh(slitGeo, slitMat);
                slit.position.set(sx, yFloor + pylonH * 0.52, sz);
                const cap = new THREE.Mesh(crystalGeo, slitMat);
                cap.position.set(sx, yFloor + pylonH + 0.18, sz);
                this.group.add(pylon, slit, cap);
            }
        }

        // 3. Soft faint stasis edge curtains
        const curtainMat = _createEdgeCurtainShader(color, false);
        this._shaderMats.push(curtainMat);
        const curtainH = pylonH * 0.72;
        const sideCurtainGeo = new THREE.PlaneGeometry(this.size.z * 0.96, curtainH);
        for (const sx of cornersX) {
            const c = new THREE.Mesh(sideCurtainGeo, curtainMat);
            c.rotation.y = Math.PI * 0.5;
            c.position.set(sx, yFloor + curtainH * 0.5 + 0.04, 0);
            this.group.add(c);
        }

        // 4. Gently pulsing holographic stasis rings
        const ringRad = Math.min(this.size.x, this.size.z) * 0.42;
        const ringGeo = new THREE.TorusGeometry(Math.max(0.5, ringRad), 0.025, 8, 42);
        ringGeo.rotateX(Math.PI * 0.5);
        for (let i = 0; i < 3; i++) {
            const rMat = new THREE.MeshBasicMaterial({
                color: i === 1 ? 0xc7d2fe : accent,
                transparent: true,
                opacity: 0.45,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const ring = new THREE.Mesh(ringGeo, rMat);
            ring.position.y = yFloor + 0.35;
            this.group.add(ring);
            this.stasisRings.push({ mesh: ring, mat: rMat, phase: i / 3 });
        }

        // 5. Softly floating suspended crystalline dust motes
        const moteCount = 14;
        const moteGeo = new THREE.OctahedronGeometry(0.082, 0);
        for (let i = 0; i < moteCount; i++) {
            const mat = new THREE.MeshBasicMaterial({
                color: (i % 3) === 0 ? 0xe0e7ff : accent,
                transparent: true,
                opacity: 0.72,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const mesh = new THREE.Mesh(moteGeo, mat);
            const lx = (Math.random() - 0.5) * (this.size.x * 0.8);
            const ly = yFloor + 0.35 + Math.random() * Math.max(0.5, this.size.y * 0.72);
            const lz = (Math.random() - 0.5) * (this.size.z * 0.8);
            mesh.position.set(lx, ly, lz);
            const sc = 0.7 + Math.random() * 0.65;
            mesh.scale.setScalar(sc);
            this.group.add(mesh);

            this.particles.push({
                mesh,
                mat,
                basePos: new THREE.Vector3(lx, ly, lz),
                phase: Math.random() * Math.PI * 2,
                speed: 0.55 + Math.random() * 0.45,
            });
        }
    }

    containsPoint(worldPoint) {
        this._localPt.copy(worldPoint).sub(this.position).applyQuaternion(this._invQuat);
        return (
            Math.abs(this._localPt.x) <= this.halfExtents.x &&
            Math.abs(this._localPt.y) <= this.halfExtents.y &&
            Math.abs(this._localPt.z) <= this.halfExtents.z
        );
    }

    update(dt, elapsed) {
        for (let i = 0; i < this._shaderMats.length; i++) {
            this._shaderMats[i].uniforms.uTime.value = elapsed;
        }

        const halfZSpan = Math.max(0.25, this.halfExtents.z * 0.92);
        if (this.type === ZONE_TYPES.FAST) {
            for (let i = 0; i < this.particles.length; i++) {
                const p = this.particles[i];
                p.mesh.position.z -= p.speed * dt;
                if (p.mesh.position.z < -halfZSpan) {
                    p.mesh.position.z = halfZSpan;
                }
                const normZ = 1 - Math.abs(p.mesh.position.z) / halfZSpan;
                p.mat.opacity = Math.min(1, normZ * 4.0) * 0.86;
            }
        } else {
            const yFloor = -this.halfExtents.y + 0.08;
            const spanY = Math.max(0.8, this.size.y * 0.74);
            for (let i = 0; i < this.stasisRings.length; i++) {
                const r = this.stasisRings[i];
                const cycle = (elapsed * 0.24 + r.phase) % 1.0;
                r.mesh.position.y = yFloor + cycle * spanY;
                const sc = 0.84 + Math.sin(cycle * Math.PI) * 0.22;
                r.mesh.scale.set(sc, 1, sc);
                r.mat.opacity = Math.sin(cycle * Math.PI) * 0.42;
            }
            for (let i = 0; i < this.particles.length; i++) {
                const p = this.particles[i];
                p.mesh.position.y = p.basePos.y + Math.sin(elapsed * p.speed + p.phase) * 0.28;
                p.mesh.position.x = p.basePos.x + Math.cos(elapsed * p.speed * 0.7 + p.phase) * 0.14;
                p.mesh.rotation.y += dt * 0.55;
                p.mesh.rotation.x += dt * 0.35;
                p.mat.opacity = 0.45 + 0.32 * (0.5 + 0.5 * Math.sin(elapsed * 1.8 + p.phase));
            }
        }
    }

    dispose() {
        this.scene.remove(this.group);
        this.group.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
    }
}

/**
 * Manages all SpecialZones (SLOW / FAST) in the active level.
 */
export class ZoneController {
    constructor(scene) {
        this.scene = scene;
        this.zones = [];
    }

    load(zoneConfigs = []) {
        this.clear();
        for (const cfg of zoneConfigs) {
            this.zones.push(new SpecialZone(this.scene, cfg));
        }
    }

    getActiveZone(playerCenter) {
        for (const z of this.zones) {
            if (z.containsPoint(playerCenter)) {
                return z;
            }
        }
        return null;
    }

    update(dt, elapsed) {
        for (const z of this.zones) {
            z.update(dt, elapsed);
        }
    }

    clear() {
        for (const z of this.zones) {
            z.dispose();
        }
        this.zones.length = 0;
    }
}
