import * as THREE from '../../vendor/three.module.min.js';
import { GRAVITY_DIRECTIONS } from './GravityController.js';

/**
 * Manages holographic checkpoint beacons and the monumental GLSL swirling vortex Goal Portal.
 */
export class CheckpointManager {
    constructor(scene, materialLib = null) {
        this.scene = scene;
        this.materialLib = materialLib;
        this.checkpoints = [];
        this.activeIndex = -1;
        this.goal = null;

        this.respawnPosition = new THREE.Vector3(0, 2, 0);
        this.respawnGravity = 'DOWN';
        this.lockedNoticeCooldown = 0;
    }

    load(spawnPos, spawnGravity, checkpointConfigs = [], goalConfig = null) {
        this.clear();
        this.respawnPosition.set(...spawnPos);
        this.respawnGravity = spawnGravity || 'DOWN';
        this.activeIndex = -1;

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

        // Sleek chamfered metallic octagonal beacon pad
        const base = new THREE.Mesh(
            new THREE.CylinderGeometry(1.18, 1.38, 0.22, 16),
            new THREE.MeshStandardMaterial({
                color: 0x334155,
                metalness: 0.78,
                roughness: 0.28,
            })
        );
        group.add(base);

        const ringMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc });
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.065, 8, 32), ringMat);
        ring.rotation.x = Math.PI * 0.5;
        ring.position.y = 0.2;
        group.add(ring);

        // Rising holographic light column
        const beamMat = new THREE.MeshBasicMaterial({
            color: 0x38bdf8,
            transparent: true,
            opacity: 0.14,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 3.4, 20, 1, true), beamMat);
        beam.position.y = 1.8;
        group.add(beam);

        const beaconMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
        const beacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), beaconMat);
        beacon.position.y = 1.35;
        group.add(beacon);

        return {
            index,
            pos,
            gravity: dirId,
            activated: false,
            group,
            ringMat,
            beaconMat,
            beamMat,
            beacon,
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
            color: 0x475569,
            metalness: 0.82,
            roughness: 0.24,
        });
        const padMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            emissive: 0x10b981,
            emissiveIntensity: 0.55,
            metalness: 0.72,
            roughness: 0.25,
        });

        // Sculpted stepped portal plinth
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.45, 0.28, 24), padMat);
        group.add(pad);

        // Twin flanking monumental pylon pillars
        [-2.05, 2.05].forEach((px) => {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.2, 0.65), archMat);
            pillar.position.set(px, 2.1, 0);
            pillar.castShadow = true;
            group.add(pillar);

            const cap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.82), archMat);
            cap.position.set(px, 4.22, 0);
            group.add(cap);
        });

        // Luminous outer rune arch ring
        const outerRingMat = new THREE.MeshBasicMaterial({ color: 0x34d399 });
        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.98, 0.14, 12, 48), outerRingMat);
        outerRing.position.y = 2.25;
        group.add(outerRing);

        // Inner counter-rotating gyro ring
        const innerRingMat = new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.9 });
        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.06, 8, 40), innerRingMat);
        innerRing.position.y = 2.25;
        group.add(innerRing);

        // Custom GLSL Swirling Vortex Portal Shader Disk!
        const vortexMat = new THREE.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            uniforms: {
                uTime: { value: 0 },
                uColorA: { value: new THREE.Color(0x10b981) },
                uColorB: { value: new THREE.Color(0x38bdf8) },
            },
            vertexShader: /* glsl */ `
                varying vec2 vUv;
                void main() {
                    vUv = uv;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: /* glsl */ `
                uniform float uTime;
                uniform vec3 uColorA;
                uniform vec3 uColorB;
                varying vec2 vUv;
                void main() {
                    vec2 p = vUv * 2.0 - 1.0;
                    float r = length(p);
                    if (r > 1.0) discard;
                    float a = atan(p.y, p.x);
                    float swirl = sin(a * 5.0 - r * 10.0 + uTime * 3.8) * 0.5 + 0.5;
                    float pulse = sin(r * 14.0 - uTime * 4.5) * 0.5 + 0.5;
                    float rim = smoothstep(0.68, 0.96, r) * 1.15;
                    float core = (1.0 - smoothstep(0.0, 0.42, r)) * 0.85;
                    float alpha = clamp((swirl * 0.45 + pulse * 0.2 + rim + core) * (1.0 - smoothstep(0.92, 1.0, r)), 0.0, 0.95);
                    vec3 col = mix(uColorA, uColorB, swirl * 0.65 + core * 0.35);
                    col += vec3(0.75, 1.0, 0.95) * (core * 0.55 + rim * 0.3);
                    gl_FragColor = vec4(col, alpha);
                }
            `,
        });
        const vortex = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 3.7), vortexMat);
        vortex.position.y = 2.25;
        group.add(vortex);

        // Soft glowing core diamond
        const coreMat = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
        const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), coreMat);
        core.position.y = 2.25;
        group.add(core);

        // Rising portal sky-beacon column for instant readability across huge levels
        const beaconColMat = new THREE.MeshBasicMaterial({
            color: 0x34d399,
            transparent: true,
            opacity: 0.14,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        const beaconCol = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.75, 16, 20, 1, true), beaconColMat);
        beaconCol.position.y = 8.2;
        group.add(beaconCol);

        // Optional additive flare sprite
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
            haloSprite.position.y = 2.25;
            haloSprite.scale.set(6.5, 6.5, 1);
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
            outerRingMat,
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

        for (const cp of this.checkpoints) {
            cp.beacon.rotation.y += dt * (cp.activated ? 2.8 : 1.1);
            cp.beacon.position.y = 1.35 + Math.sin(elapsed * 2.5 + cp.index) * 0.18;

            if (!cp.activated) {
                const dist = playerCenter.distanceTo(cp.pos);
                if (dist <= cp.radius) {
                    cp.activated = true;
                    cp.ringMat.color.setHex(0x4ade80);
                    cp.beaconMat.color.setHex(0xa7f3d0);
                    cp.beamMat.color.setHex(0x34d399);
                    cp.beamMat.opacity = 0.24;
                    this.activeIndex = cp.index;

                    const up = (GRAVITY_DIRECTIONS[cp.gravity] || GRAVITY_DIRECTIONS.DOWN).up;
                    this.respawnPosition.copy(cp.pos).addScaledVector(up, 0.35);
                    this.respawnGravity = cp.gravity;

                    if (onCheckpointActivated) onCheckpointActivated(cp);
                }
            }
        }

        if (this.goal) {
            const cA = isGoalUnlocked ? 0x10b981 : 0xf59e0b;
            const cB = isGoalUnlocked ? 0x38bdf8 : 0xef4444;
            this.goal.outerRingMat.color.setHex(isGoalUnlocked ? 0x34d399 : 0xf59e0b);
            this.goal.innerRingMat.color.setHex(isGoalUnlocked ? 0x7dd3fc : 0xf87171);
            this.goal.coreMat.color.setHex(isGoalUnlocked ? 0xfefce8 : 0xfde047);
            this.goal.padMat.emissive.setHex(cA);
            this.goal.beaconColMat.color.setHex(cA);
            this.goal.vortexMat.uniforms.uTime.value = elapsed * (isGoalUnlocked ? 1.15 : 0.45);
            this.goal.vortexMat.uniforms.uColorA.value.setHex(cA);
            this.goal.vortexMat.uniforms.uColorB.value.setHex(cB);
            if (this.goal.haloSprite) this.goal.haloSprite.material.color.setHex(cA);

            const spinRate = isGoalUnlocked ? 1.0 : 0.35;
            this.goal.innerRing.rotation.z += dt * 1.45 * spinRate;
            this.goal.core.rotation.y -= dt * 2.4 * spinRate;
            this.goal.core.rotation.z += dt * 1.6 * spinRate;

            const goalTarget = this.goal.pos.clone().add(this.goal.portalCenterOffset);
            if (
                playerCenter.distanceTo(goalTarget) <= this.goal.radius ||
                playerCenter.distanceTo(this.goal.pos) <= this.goal.radius
            ) {
                if (isGoalUnlocked) {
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
        for (const cp of this.checkpoints) {
            this.scene.remove(cp.group);
            cp.group.traverse((child) => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
            });
        }
        this.checkpoints.length = 0;

        if (this.goal) {
            this.scene.remove(this.goal.group);
            this.goal.group.traverse((child) => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) child.material.dispose();
            });
            this.goal = null;
        }
    }
}
