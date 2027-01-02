import * as THREE from '../../vendor/three.module.min.js';
import { GRAVITY_DIRECTIONS } from '../core/GravityController.js';

const COLUMN_VERT = /* glsl */ `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const COLUMN_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uOpacity;
    uniform vec3 uColor;
    varying vec2 vUv;
    void main() {
        float fadeBot = smoothstep(0.0, 0.14, vUv.y);
        float fadeTop = 1.0 - smoothstep(0.32, 1.0, vUv.y);
        float scan = sin(vUv.y * 28.0 - uTime * 4.5) * 0.5 + 0.5;
        float streak = sin(vUv.x * 37.699 + uTime * 1.4) * 0.5 + 0.5;
        float alpha = (0.42 + scan * 0.34 + streak * 0.18) * fadeBot * fadeTop * uOpacity;
        if (alpha < 0.01) discard;
        vec3 col = mix(uColor, vec3(0.85, 1.0, 0.96), scan * 0.25 + (1.0 - vUv.y) * 0.2);
        gl_FragColor = vec4(col, alpha);
    }
`;

const VORTEX_VERT = /* glsl */ `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const VORTEX_FRAG = /* glsl */ `
    uniform float uTime;
    uniform float uUnlock;
    varying vec2 vUv;

    float hexDist(vec2 p) {
        p = abs(p);
        return max(dot(p, normalize(vec2(1.0, 1.73205))), p.x);
    }

    void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float a = atan(p.y, p.x);
        float edgeMask = 1.0 - smoothstep(0.9, 1.0, r);

        // Locked state: amber-violet containment hex lattice
        vec2 hp = p * 5.2;
        vec2 rHex = vec2(1.0, 1.73205);
        vec2 h = rHex * 0.5;
        vec2 ga = mod(hp, rHex) - h;
        vec2 gb = mod(hp - h, rHex) - h;
        vec2 gv = dot(ga, ga) < dot(gb, gb) ? ga : gb;
        float hd = hexDist(gv);
        float hexEdge = smoothstep(0.36, 0.48, hd);
        float lockPulse = 0.72 + 0.28 * sin(r * 10.0 - uTime * 2.2);
        float lockSwirl = sin(a * 3.0 + r * 6.0 - uTime * 1.4) * 0.5 + 0.5;
        vec3 lockCol = mix(vec3(0.28, 0.08, 0.44), vec3(0.96, 0.58, 0.08), hexEdge * lockPulse + lockSwirl * 0.2);
        float lockAlpha = clamp((0.28 + hexEdge * 0.56 + smoothstep(0.76, 0.96, r) * 0.5) * edgeMask, 0.0, 0.88);

        // Unlocked state: blazing emerald-cyan stargate vortex
        float swirlA = sin(a * 5.0 - r * 11.0 + uTime * 4.1) * 0.5 + 0.5;
        float swirlB = sin(a * 3.0 + r * 15.0 - uTime * 3.2) * 0.5 + 0.5;
        float ringWave = sin(r * 16.0 - uTime * 5.0) * 0.5 + 0.5;
        float rim = smoothstep(0.66, 0.95, r) * 1.15;
        float core = (1.0 - smoothstep(0.0, 0.4, r)) * 0.95;
        vec3 openCol = mix(vec3(0.06, 0.74, 0.51), vec3(0.22, 0.78, 0.98), swirlA * 0.62 + swirlB * 0.38);
        openCol += vec3(0.78, 1.0, 0.96) * (core * 0.68 + rim * 0.38);
        float openAlpha = clamp((swirlA * 0.46 + ringWave * 0.22 + rim + core) * edgeMask, 0.0, 0.96);

        vec3 finalCol = mix(lockCol, openCol, uUnlock);
        float finalAlpha = mix(lockAlpha, openAlpha, uUnlock);
        gl_FragColor = vec4(finalCol, finalAlpha);
    }
`;

/**
 * Manages holographic octagonal checkpoint beacons and the monumental sci-fi stargate Goal Portal.
 */
export class CheckpointManager {
    constructor(scene, materialLib = null) {
        this.scene = scene;
        this.materialLib = materialLib;
        this.checkpoints = [];
        this.activeIndex = -1;
        this.goal = null;
        this.portalUnlocked = true;
        this._unlockBlend = 1.0;

        this.respawnPosition = new THREE.Vector3(0, 2, 0);
        this.respawnGravity = 'DOWN';
        this.lockedNoticeCooldown = 0;

        // Reusable scratch vector to eliminate per-frame allocations
        this._tmpGoalTarget = new THREE.Vector3();
    }

    load(spawnPos, spawnGravity, checkpointConfigs = [], goalConfig = null) {
        this.clear();
        this.respawnPosition.set(...spawnPos);
        this.respawnGravity = spawnGravity || 'DOWN';
        this.activeIndex = -1;
        this.portalUnlocked = true;
        this._unlockBlend = 1.0;

        checkpointConfigs.forEach((cfg, index) => {
            const cp = this._createCheckpointMesh(cfg, index);
            this.checkpoints.push(cp);
            this.scene.add(cp.group);
        });

        if (goalConfig) {
            this.goal = this._createGoalMesh(goalConfig);
            this.scene.add(this.goal.group);
        }
    }

    /**
     * Optional hook: explicitly updates portal unlock visual state between frames.
     */
    setPortalUnlocked(unlocked) {
        this.portalUnlocked = Boolean(unlocked);
    }

    _createCheckpointMesh(cfg, index) {
        const pos = new THREE.Vector3(...cfg.pos);
        const dirId = cfg.gravity || 'DOWN';
        const gMeta = GRAVITY_DIRECTIONS[dirId] || GRAVITY_DIRECTIONS.DOWN;

        const group = new THREE.Group();
        group.position.copy(pos);

        const q = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            gMeta.up.clone().normalize()
        );
        if (gMeta.up.y < -0.999) {
            q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
        }
        group.quaternion.copy(q);

        const titaniumMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.84,
            roughness: 0.28,
        });
        const trimMat = new THREE.MeshStandardMaterial({
            color: 0x475569,
            metalness: 0.78,
            roughness: 0.26,
        });

        // Layered octagonal beacon pad
        const outerBase = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.56, 0.22, 8), titaniumMat);
        outerBase.rotation.y = Math.PI / 8;
        group.add(outerBase);

        const innerStep = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.2, 0.14, 8), trimMat);
        innerStep.rotation.y = Math.PI / 8;
        innerStep.position.y = 0.16;
        group.add(innerStep);

        // Dual recessed glowing rings
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.055, 8, 32), ringMat);
        ring.rotation.x = Math.PI * 0.5;
        ring.position.y = 0.24;
        group.add(ring);

        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.035, 6, 8), ringMat);
        innerRing.rotation.x = Math.PI * 0.5;
        innerRing.rotation.z = Math.PI / 8;
        innerRing.position.y = 0.25;
        group.add(innerRing);

        // 4 angled articulated holographic projector pylons aimed inward
        const pylonBaseGeo = new THREE.BoxGeometry(0.24, 0.22, 0.28);
        const pylonArmGeo = new THREE.BoxGeometry(0.11, 0.92, 0.14);
        const lensGeo = new THREE.SphereGeometry(0.085, 8, 6);
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
            const pylon = new THREE.Group();
            pylon.position.set(Math.cos(a) * 1.26, 0.18, Math.sin(a) * 1.26);
            pylon.rotation.y = -a + Math.PI * 0.5;

            pylon.add(new THREE.Mesh(pylonBaseGeo, titaniumMat));

            const arm = new THREE.Group();
            arm.position.set(0, 0.1, -0.02);
            arm.rotation.x = 0.38;
            const strut = new THREE.Mesh(pylonArmGeo, trimMat);
            strut.position.y = 0.44;
            arm.add(strut);

            const emitterHead = new THREE.Mesh(lensGeo, ringMat);
            emitterHead.position.set(0, 0.92, 0.04);
            arm.add(emitterHead);
            pylon.add(arm);
            group.add(pylon);
        }

        // Soft vertical activation column shader (no hard top edge)
        const beamMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: 0.22 },
                uColor: { value: new THREE.Color(0x38bdf8) },
            },
            vertexShader: COLUMN_VERT,
            fragmentShader: COLUMN_FRAG,
            transparent: true,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.08, 3.8, 20, 1, true), beamMat);
        beam.position.y = 2.05;
        group.add(beam);

        // Floating spinning crystal glyph + subtle halo collar
        const beaconMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
        const beacon = new THREE.Group();
        beacon.position.y = 1.42;
        beacon.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), beaconMat));
        const glyphRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.025, 6, 20), ringMat);
        glyphRing.rotation.x = Math.PI * 0.32;
        beacon.add(glyphRing);
        group.add(beacon);

        // Activation pulse ring burst (triggers once when activated)
        const burstMat = new THREE.MeshBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        const burstRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.08, 8, 32), burstMat);
        burstRing.rotation.x = Math.PI * 0.5;
        burstRing.position.y = 0.26;
        burstRing.visible = false;
        group.add(burstRing);

        return {
            index,
            pos,
            gravity: dirId,
            activated: false,
            burstAnim: 0,
            group,
            ringMat,
            beaconMat,
            beamMat,
            beacon,
            glyphRing,
            burstRing,
            burstMat,
            radius: cfg.radius ?? 2.2,
        };
    }

    _createGoalMesh(cfg) {
        const pos = new THREE.Vector3(...cfg.pos);
        const dirId = cfg.gravity || 'DOWN';
        const gMeta = GRAVITY_DIRECTIONS[dirId] || GRAVITY_DIRECTIONS.DOWN;

        const group = new THREE.Group();
        group.position.copy(pos);

        const q = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            gMeta.up.clone().normalize()
        );
        if (gMeta.up.y < -0.999) {
            q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
        }
        group.quaternion.copy(q);

        const archMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.88,
            roughness: 0.24,
        });
        const ribMat = new THREE.MeshStandardMaterial({
            color: 0x475569,
            metalness: 0.84,
            roughness: 0.26,
        });
        const padMat = new THREE.MeshStandardMaterial({
            color: 0x131d2e,
            emissive: 0x10b981,
            emissiveIntensity: 0.45,
            metalness: 0.78,
            roughness: 0.28,
        });
        const conduitMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
        const innerRingMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.9 });

        // Stepped octagonal monumental dock plinth
        const plinthLow = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.7, 0.24, 12), archMat);
        group.add(plinthLow);
        const plinthTop = new THREE.Mesh(new THREE.CylinderGeometry(1.98, 2.2, 0.16, 12), padMat);
        plinthTop.position.y = 0.18;
        group.add(plinthTop);
        const deckRing = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.045, 6, 36), conduitMat);
        deckRing.rotation.x = Math.PI * 0.5;
        deckRing.position.y = 0.24;
        group.add(deckRing);

        const archCenterY = 2.38;

        // Twin thruster anchor buttresses flanking the stargate
        [-2.18, 2.18].forEach((px) => {
            const side = px < 0 ? -1 : 1;
            const buttress = new THREE.Group();
            buttress.position.set(px, 0, 0);

            const basePillar = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.45, 0.94), archMat);
            basePillar.position.y = 1.24;
            basePillar.castShadow = true;
            buttress.add(basePillar);

            const slopedFin = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 0.72), ribMat);
            slopedFin.position.set(side * 0.34, 0.95, 0);
            slopedFin.rotation.z = side * 0.28;
            buttress.add(slopedFin);

            const cap = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.26, 1.06), ribMat);
            cap.position.y = 2.52;
            buttress.add(cap);

            // Recessed thruster vent glow strips
            for (let v = 0; v < 3; v++) {
                const vent = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.54), conduitMat);
                vent.position.set(side * 0.31, 0.72 + v * 0.42, 0);
                buttress.add(vent);
            }
            group.add(buttress);
        });

        // Segmented dark-titanium armored stargate arch
        const outerArch = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.22, 10, 48), archMat);
        outerArch.position.y = archCenterY;
        outerArch.castShadow = true;
        group.add(outerArch);

        // 12 beveled radial armor ribs wrapping the stargate arch
        const ribGeo = new THREE.BoxGeometry(0.32, 0.62, 0.56);
        const ribCount = 12;
        for (let i = 0; i < ribCount; i++) {
            const a = (i / ribCount) * Math.PI * 2;
            const rib = new THREE.Mesh(ribGeo, ribMat);
            rib.position.set(Math.cos(a) * 2.12, archCenterY + Math.sin(a) * 2.12, 0);
            rib.rotation.z = a - Math.PI * 0.5;
            group.add(rib);
        }

        // Twin glowing energy conduit pipes on front & back faces
        [-0.22, 0.22].forEach((fz) => {
            const pipe = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.048, 8, 48), conduitMat);
            pipe.position.set(0, archCenterY, fz);
            group.add(pipe);
        });

        // Rotating outer docking chevron teeth ring
        const outerRing = new THREE.Group();
        outerRing.position.y = archCenterY;
        outerRing.add(new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.055, 8, 40), conduitMat));
        const toothGeo = new THREE.ConeGeometry(0.14, 0.32, 4);
        const toothCount = 12;
        for (let i = 0; i < toothCount; i++) {
            const a = (i / toothCount) * Math.PI * 2;
            const tooth = new THREE.Mesh(toothGeo, ribMat);
            tooth.position.set(Math.cos(a) * 1.82, Math.sin(a) * 1.82, 0);
            tooth.rotation.z = a + Math.PI * 0.5;
            outerRing.add(tooth);
        }
        group.add(outerRing);

        // Inner counter-rotating precision gyro ring with 4 latches
        const innerRing = new THREE.Group();
        innerRing.position.y = archCenterY;
        innerRing.add(new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.05, 8, 40), innerRingMat));
        const latchGeo = new THREE.BoxGeometry(0.16, 0.16, 0.2);
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            const latch = new THREE.Mesh(latchGeo, innerRingMat);
            latch.position.set(Math.cos(a) * 1.66, Math.sin(a) * 1.66, 0);
            latch.rotation.z = a;
            innerRing.add(latch);
        }
        group.add(innerRing);

        // Custom GLSL swirling energy vortex disk (locked amber-violet lattice <-> unlocked emerald-cyan vortex)
        const vortexMat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            uniforms: {
                uTime: { value: 0 },
                uUnlock: { value: 1.0 },
            },
            vertexShader: VORTEX_VERT,
            fragmentShader: VORTEX_FRAG,
        });
        const vortex = new THREE.Mesh(new THREE.PlaneGeometry(3.82, 3.82), vortexMat);
        vortex.position.y = archCenterY;
        group.add(vortex);

        // Soft glowing core diamond
        const coreMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), coreMat);
        core.position.y = archCenterY;
        group.add(core);

        // Custom GLSL soft sky-beacon column rising smoothly upward
        const beaconColMat = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uOpacity: { value: 0.22 },
                uColor: { value: new THREE.Color(0x34d399) },
            },
            vertexShader: COLUMN_VERT,
            fragmentShader: COLUMN_FRAG,
            transparent: true,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const beaconCol = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.85, 17, 20, 1, true), beaconColMat);
        beaconCol.position.y = 8.8;
        group.add(beaconCol);

        // Optional additive flare sprite (guarded cleanly)
        let haloSprite = null;
        if (this.materialLib?.textures?.nebulaGlow) {
            haloSprite = new THREE.Sprite(
                new THREE.SpriteMaterial({
                    map: this.materialLib.textures.nebulaGlow,
                    color: 0x34d399,
                    transparent: true,
                    opacity: 0.45,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false,
                })
            );
            haloSprite.position.y = archCenterY;
            haloSprite.scale.set(6.8, 6.8, 1);
            group.add(haloSprite);
        }

        return {
            pos,
            radius: cfg.radius ?? 2.35,
            group,
            outerRing,
            innerRing,
            core,
            vortexMat,
            outerRingMat: conduitMat,
            innerRingMat,
            coreMat,
            padMat,
            beaconColMat,
            haloSprite,
            portalCenterOffset: gMeta.up.clone().multiplyScalar(2.0),
        };
    }

    update(dt, elapsed, playerCenter, onCheckpointActivated, onGoalReached, isGoalUnlocked = true, onGoalLocked = null) {
        if (this.lockedNoticeCooldown > 0) {
            this.lockedNoticeCooldown = Math.max(0, this.lockedNoticeCooldown - dt);
        }

        this.portalUnlocked = Boolean(isGoalUnlocked);

        for (const cp of this.checkpoints) {
            cp.beacon.rotation.y += dt * (cp.activated ? 2.8 : 1.1);
            cp.glyphRing.rotation.z -= dt * (cp.activated ? 2.4 : 0.9);
            cp.beacon.position.y = 1.42 + Math.sin(elapsed * 2.5 + cp.index) * 0.16;
            cp.beamMat.uniforms.uTime.value = elapsed;

            if (cp.burstAnim > 0) {
                cp.burstAnim = Math.max(0, cp.burstAnim - dt * 1.9);
                const t = 1 - cp.burstAnim;
                cp.burstRing.visible = true;
                cp.burstRing.scale.setScalar(0.95 + t * 1.85);
                cp.burstRing.position.y = 0.26 + t * 2.4;
                cp.burstMat.opacity = cp.burstAnim * 0.9;
            } else if (cp.burstRing.visible) {
                cp.burstRing.visible = false;
            }

            if (!cp.activated) {
                const dist = playerCenter.distanceTo(cp.pos);
                if (dist <= cp.radius) {
                    cp.activated = true;
                    cp.burstAnim = 1.0;
                    cp.burstRing.visible = true;
                    cp.ringMat.color.setHex(0x4ade80);
                    cp.beaconMat.color.setHex(0xa7f3d0);
                    cp.beamMat.uniforms.uColor.value.setHex(0x34d399);
                    cp.beamMat.uniforms.uOpacity.value = 0.36;
                    this.activeIndex = cp.index;

                    const up = (GRAVITY_DIRECTIONS[cp.gravity] || GRAVITY_DIRECTIONS.DOWN).up;
                    this.respawnPosition.copy(cp.pos).addScaledVector(up, 0.35);
                    this.respawnGravity = cp.gravity;

                    if (onCheckpointActivated) onCheckpointActivated(cp);
                }
            }
        }

        if (this.goal) {
            const targetUnlock = this.portalUnlocked ? 1.0 : 0.0;
            this._unlockBlend += (targetUnlock - this._unlockBlend) * Math.min(1, dt * 5.0);

            const cA = this.portalUnlocked ? 0x10b981 : 0xf59e0b;
            const cInner = this.portalUnlocked ? 0x7dd3fc : 0xc084fc;
            const cCore = this.portalUnlocked ? 0xfefce8 : 0xfde047;

            this.goal.outerRingMat.color.setHex(this.portalUnlocked ? 0x34d399 : 0xf59e0b);
            this.goal.innerRingMat.color.setHex(cInner);
            this.goal.coreMat.color.setHex(cCore);
            this.goal.padMat.emissive.setHex(cA);

            this.goal.vortexMat.uniforms.uTime.value = elapsed * (0.55 + this._unlockBlend * 0.65);
            this.goal.vortexMat.uniforms.uUnlock.value = this._unlockBlend;

            this.goal.beaconColMat.uniforms.uTime.value = elapsed;
            this.goal.beaconColMat.uniforms.uColor.value.setHex(cA);
            this.goal.beaconColMat.uniforms.uOpacity.value = this.portalUnlocked ? 0.24 : 0.14;

            if (this.goal.haloSprite) {
                this.goal.haloSprite.material.color.setHex(cA);
                this.goal.haloSprite.material.opacity = this.portalUnlocked ? 0.48 : 0.28;
            }

            const spinRate = this.portalUnlocked ? 1.0 : 0.28;
            this.goal.outerRing.rotation.z -= dt * 0.55 * spinRate;
            this.goal.innerRing.rotation.z += dt * 1.45 * spinRate;
            this.goal.core.rotation.y -= dt * 2.4 * spinRate;
            this.goal.core.rotation.z += dt * 1.6 * spinRate;

            this._tmpGoalTarget.copy(this.goal.pos).add(this.goal.portalCenterOffset);
            if (
                playerCenter.distanceTo(this._tmpGoalTarget) <= this.goal.radius ||
                playerCenter.distanceTo(this.goal.pos) <= this.goal.radius
            ) {
                if (this.portalUnlocked) {
                    if (onGoalReached) onGoalReached();
                } else if (this.lockedNoticeCooldown <= 0) {
                    this.lockedNoticeCooldown = 1.6;
                    if (onGoalLocked) onGoalLocked();
                }
            }
        }
    }

    getCheckpointStatus() {
        if (this.checkpoints.length === 0) return '0 / 0';
        const count = this.checkpoints.filter((c) => c.activated).length;
        return `${count} / ${this.checkpoints.length}`;
    }

    clear() {
        const geos = new Set();
        const mats = new Set();
        const collect = (root) => {
            this.scene.remove(root);
            root.traverse((child) => {
                if (child.geometry) geos.add(child.geometry);
                if (child.material) {
                    if (Array.isArray(child.material)) child.material.forEach((m) => mats.add(m));
                    else mats.add(child.material);
                }
            });
        };

        for (const cp of this.checkpoints) collect(cp.group);
        this.checkpoints.length = 0;

        if (this.goal) {
            collect(this.goal.group);
            this.goal = null;
        }

        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
    }
}
