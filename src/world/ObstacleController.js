import * as THREE from '../../vendor/three.module.min.js';
import { intersectCapsuleOBB } from '../core/Collision.js';

export const OBSTACLE_TYPES = {
    THORN_SWEEPER: 'THORN_SWEEPER',
    SPIN_BLADE: 'SPIN_BLADE',
    PULSING_BARRIER: 'PULSING_BARRIER',
    BUMPER_IDOL: 'BUMPER_IDOL',
    CRUSHER: 'CRUSHER',
    GRAVITY_WELL: 'GRAVITY_WELL',
};

/**
 * Individual obstacle supporting:
 * - Moving Plasma Sweepers (beacon end-caps + directional hazard fins)
 * - Rotating Laser Gates (perimeter danger halo + dual energy blades)
 * - Timed Energy Beams (3-stage cycle: IDLE -> 0.65s WARNING telegraph -> ACTIVE lethal)
 * - Repulsor Cores (non-lethal kinetic knockback + gyro rings)
 * - Solid Armor Crushers (rideable/blocking moving pistons)
 * - Gravity Wells (visible pull radius + smooth radial pull + central singularity core)
 */
export class Obstacle {
    constructor(scene, config, materialLib = null) {
        this.scene = scene;
        this.config = config;
        this.materialLib = materialLib;
        this.type = config.type || OBSTACLE_TYPES.THORN_SWEEPER;

        const size = config.size || [1.2, 1.2, 4.0];
        this.size = new THREE.Vector3(size[0], size[1], size[2]);
        this.halfExtents = this.size.clone().multiplyScalar(0.5);

        this.basePosition = new THREE.Vector3(...(config.pos || [0, 0, 0]));
        this.position = this.basePosition.clone();
        this.prevPosition = this.basePosition.clone();
        this.deltaPosition = new THREE.Vector3();

        this.baseQuaternion = new THREE.Quaternion();
        if (config.rot) {
            this.baseQuaternion.setFromEuler(
                new THREE.Euler(config.rot[0] || 0, config.rot[1] || 0, config.rot[2] || 0)
            );
        }
        this.quaternion = this.baseQuaternion.clone();

        // Moving obstacles
        this.waypoints = (config.waypoints || []).map((w) => new THREE.Vector3(...w));
        this.speed = config.speed ?? 1.2;
        this.phase = config.phase ?? 0;
        this.moveTimer = this.phase;

        // Spin blade config
        this.rotAxis = new THREE.Vector3(...(config.axis || [0, 1, 0])).normalize();
        this.rotSpeed = config.rotSpeed ?? 1.8;
        this.rotAngle = this.phase;

        // Pulsing barrier 3-stage cycle: IDLE -> WARNING -> ACTIVE
        this.activeDuration = config.activeDuration ?? 1.5;
        this.idleDuration = config.idleDuration ?? 1.4;
        this.warningDuration = config.warningDuration ?? 0.65;
        this.pulseTimer = this.phase;
        this.beamState = 'IDLE'; // 'IDLE' | 'WARNING' | 'ACTIVE'
        this.isBeamActive = false;
        this.justEnteredWarning = false;

        // Bumper / Gravity Well config
        this.radius = config.radius ?? 1.15;
        this.knockbackForce = config.knockback ?? 14.5;
        this.wellRadius = config.wellRadius ?? 4.5;
        this.coreRadius = config.coreRadius ?? 0.78;
        this.pullStrength = config.pullStrength ?? 13.5;
        this.bumperCooldown = 0;
        this.hitAnim = 0;
        this.elapsed = 0;

        this.group = new THREE.Group();
        this._buildVisuals();
        this.scene.add(this.group);
        this.syncTransform();
    }

    _buildVisuals() {
        if (this.type === OBSTACLE_TYPES.THORN_SWEEPER) {
            const logGeo = new THREE.BoxGeometry(this.size.x, this.size.y, this.size.z);
            const logMat = new THREE.MeshStandardMaterial({
                color: 0x3b1818,
                map: this.materialLib?.textures?.hazardMap || null,
                emissive: 0x991b1b,
                emissiveIntensity: 0.5,
                metalness: 0.6,
                roughness: 0.38,
            });
            const beam = new THREE.Mesh(logGeo, logMat);
            beam.castShadow = true;
            this.group.add(beam);

            // Glowing plasma edge bar instead of raw CAD wireframe
            this.sweeperEdgeMat = new THREE.MeshBasicMaterial({ color: 0xf87171 });
            const edgeBar = new THREE.Mesh(
                new THREE.BoxGeometry(this.size.x * 1.03, Math.min(0.14, this.size.y * 0.25), this.size.z * 1.03),
                this.sweeperEdgeMat
            );
            this.group.add(edgeBar);

            // Glowing beacon caps on both ends for clear silhouette motion readability
            const capGeo = new THREE.SphereGeometry(Math.min(this.size.x, this.size.y) * 0.42, 10, 8);
            this.sweeperCapMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
            const axis = this.size.z >= this.size.x ? 'z' : 'x';
            const endOffset = (axis === 'z' ? this.size.z : this.size.x) * 0.5;
            [-1, 1].forEach((dir) => {
                const cap = new THREE.Mesh(capGeo, this.sweeperCapMat);
                cap.position[axis] = dir * endOffset;
                this.group.add(cap);
            });

            // Glowing plasma spikes along sweeper
            const spikeGeo = new THREE.ConeGeometry(0.18, 0.52, 6);
            const spikeMat = new THREE.MeshStandardMaterial({
                color: 0xf43f5e,
                emissive: 0xe11d48,
                emissiveIntensity: 0.8,
                metalness: 0.65,
                roughness: 0.25,
            });
            const maxDim = Math.max(this.size.x, this.size.z);
            const count = Math.max(3, Math.floor(maxDim / 1.05));
            for (let i = 0; i < count; i++) {
                const t = (i / (count - 1 || 1)) - 0.5;
                const spike = new THREE.Mesh(spikeGeo, spikeMat);
                if (this.size.z >= this.size.x) {
                    spike.position.set(0, this.size.y * 0.5 + 0.22, t * (this.size.z * 0.78));
                } else {
                    spike.position.set(t * (this.size.x * 0.78), this.size.y * 0.5 + 0.22, 0);
                }
                this.group.add(spike);
            }
        } else if (this.type === OBSTACLE_TYPES.SPIN_BLADE) {
            const hubGeo = new THREE.CylinderGeometry(0.58, 0.68, this.size.y * 1.45, 14);
            const hubMat = new THREE.MeshStandardMaterial({
                color: 0x0f172a,
                metalness: 0.85,
                roughness: 0.22,
            });
            const hub = new THREE.Mesh(hubGeo, hubMat);
            hub.castShadow = true;
            this.group.add(hub);

            // Hub danger crown
            const crown = new THREE.Mesh(
                new THREE.TorusGeometry(0.62, 0.06, 8, 20),
                new THREE.MeshBasicMaterial({ color: 0xf59e0b })
            );
            crown.rotation.x = Math.PI * 0.5;
            crown.position.y = this.size.y * 0.75;
            this.group.add(crown);

            const bladeGeo = new THREE.BoxGeometry(this.size.x, this.size.y, this.size.z);
            const bladeMat = new THREE.MeshStandardMaterial({
                color: 0x7f1d1d,
                emissive: 0xef4444,
                emissiveIntensity: 0.85,
                metalness: 0.65,
                roughness: 0.2,
            });
            const blade = new THREE.Mesh(bladeGeo, bladeMat);
            blade.castShadow = true;
            this.group.add(blade);
            // Hot core laser edge strip instead of raw CAD wireframe
            const bladeCore = new THREE.Mesh(
                new THREE.BoxGeometry(this.size.x * 1.02, this.size.y * 0.36, this.size.z * 1.02),
                new THREE.MeshBasicMaterial({ color: 0xfecaca })
            );
            this.group.add(bladeCore);

            // Visible danger sweep perimeter halo so exact blade reach is always legible
            const sweepRadius = Math.max(this.size.x, this.size.z) * 0.5;
            const halo = new THREE.Mesh(
                new THREE.TorusGeometry(sweepRadius, 0.04, 6, 40),
                new THREE.MeshBasicMaterial({ color: 0xf87171, transparent: true, opacity: 0.48 })
            );
            halo.rotation.x = Math.PI * 0.5;
            this.group.add(halo);
        } else if (this.type === OBSTACLE_TYPES.PULSING_BARRIER) {
            const totemGeo = new THREE.CylinderGeometry(0.32, 0.38, 0.92, 10);
            const totemMat = new THREE.MeshStandardMaterial({
                color: 0x1e293b,
                metalness: 0.8,
                roughness: 0.25,
            });
            const span = Math.max(this.size.x, this.size.y, this.size.z);
            const axis = this.size.x >= this.size.y && this.size.x >= this.size.z
                ? 'x'
                : (this.size.y >= this.size.z ? 'y' : 'z');

            this.emitterMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
            const tipGeo = new THREE.SphereGeometry(0.18, 10, 8);
            [-0.5, 0.5].forEach((side) => {
                const totem = new THREE.Mesh(totemGeo, totemMat);
                totem.position[axis] = side * span;
                totem.castShadow = true;
                this.group.add(totem);

                const tip = new THREE.Mesh(tipGeo, this.emitterMat);
                tip.position[axis] = side * (span - 0.1);
                this.group.add(tip);
            });

            // Thin pre-fire warning guide line (telegraphs firing 0.65s early!)
            const guideGeo = new THREE.BoxGeometry(
                axis === 'x' ? this.size.x : 0.08,
                axis === 'y' ? this.size.y : 0.08,
                axis === 'z' ? this.size.z : 0.08
            );
            this.guideMat = new THREE.MeshBasicMaterial({
                color: 0xf59e0b,
                transparent: true,
                opacity: 0.85,
            });
            this.guideMesh = new THREE.Mesh(guideGeo, this.guideMat);
            this.guideMesh.visible = false;
            this.group.add(this.guideMesh);

            // Lethal active plasma wall
            const beamGeo = new THREE.BoxGeometry(this.size.x, this.size.y, this.size.z);
            this.beamMat = new THREE.MeshBasicMaterial({
                color: 0xf43f5e,
                transparent: true,
                opacity: 0.84,
            });
            this.beamMesh = new THREE.Mesh(beamGeo, this.beamMat);
            this.group.add(this.beamMesh);

            this.beamEdgeMat = new THREE.LineBasicMaterial({
                color: 0xfda4af,
                transparent: true,
                opacity: 0.95,
            });
            this.group.add(new THREE.LineSegments(new THREE.EdgesGeometry(beamGeo), this.beamEdgeMat));
        } else if (this.type === OBSTACLE_TYPES.BUMPER_IDOL) {
            const coreGeo = new THREE.OctahedronGeometry(this.radius, 1);
            this.bumperMat = new THREE.MeshStandardMaterial({
                color: 0xd97706,
                emissive: 0xf59e0b,
                emissiveIntensity: 0.8,
                metalness: 0.72,
                roughness: 0.2,
                flatShading: true,
            });
            this.bumperMesh = new THREE.Mesh(coreGeo, this.bumperMat);
            this.bumperMesh.castShadow = true;
            this.group.add(this.bumperMesh);

            this.bumperRing = new THREE.Mesh(
                new THREE.TorusGeometry(this.radius * 1.24, 0.08, 8, 24),
                new THREE.MeshBasicMaterial({ color: 0xfde047 })
            );
            this.bumperRing.rotation.x = Math.PI * 0.5;
            this.group.add(this.bumperRing);

            this.bumperRing2 = new THREE.Mesh(
                new THREE.TorusGeometry(this.radius * 1.45, 0.04, 6, 24),
                new THREE.MeshBasicMaterial({ color: 0xfb923c, transparent: true, opacity: 0.65 })
            );
            this.group.add(this.bumperRing2);
        } else if (this.type === OBSTACLE_TYPES.CRUSHER) {
            const stoneGeo = new THREE.BoxGeometry(this.size.x, this.size.y, this.size.z);
            const stoneMat = this.materialLib
                ? this.materialLib.createHullMaterial({
                      color: 0x334155,
                      emissive: 0x0ea5e9,
                      emissiveIntensity: 0.14,
                      metalness: 0.68,
                      roughness: 0.35,
                  })
                : new THREE.MeshStandardMaterial({
                      color: 0x334155,
                      metalness: 0.68,
                      roughness: 0.35,
                  });
            const crusherMesh = new THREE.Mesh(stoneGeo, stoneMat);
            crusherMesh.castShadow = true;
            crusherMesh.receiveShadow = true;
            this.group.add(crusherMesh);
            // Heavy brass impact bumper bands (clean armored look instead of wireframe)
            const bandMat = new THREE.MeshStandardMaterial({
                color: 0xf59e0b,
                emissive: 0xd97706,
                emissiveIntensity: 0.45,
                metalness: 0.85,
                roughness: 0.25,
            });
            const b1 = new THREE.Mesh(
                new THREE.BoxGeometry(this.size.x + 0.08, Math.min(0.22, this.size.y * 0.22), this.size.z + 0.08),
                bandMat
            );
            b1.position.y = this.size.y * 0.32;
            const b2 = b1.clone();
            b2.position.y = -this.size.y * 0.32;
            this.group.add(b1, b2);
        } else if (this.type === OBSTACLE_TYPES.GRAVITY_WELL) {
            // Singularity core sphere
            this.wellCore = new THREE.Mesh(
                new THREE.IcosahedronGeometry(this.coreRadius, 1),
                new THREE.MeshStandardMaterial({
                    color: 0x3b0764,
                    emissive: 0xa855f7,
                    emissiveIntensity: 1.2,
                    metalness: 0.4,
                    roughness: 0.15,
                    flatShading: true,
                })
            );
            this.group.add(this.wellCore);

            // Tilted accretion rings
            const ringMat = new THREE.MeshBasicMaterial({ color: 0xc084fc });
            this.wellRing1 = new THREE.Mesh(new THREE.TorusGeometry(this.coreRadius * 1.75, 0.06, 8, 28), ringMat);
            this.wellRing1.rotation.x = Math.PI * 0.38;
            this.wellRing2 = new THREE.Mesh(
                new THREE.TorusGeometry(this.coreRadius * 2.25, 0.04, 6, 28),
                new THREE.MeshBasicMaterial({ color: 0x818cf8 })
            );
            this.wellRing2.rotation.y = Math.PI * 0.35;
            this.group.add(this.wellRing1, this.wellRing2);

            // Smooth glowing translucent gravity pull shell (replaces noisy wireframe sphere)
            this.wellField = new THREE.Mesh(
                new THREE.SphereGeometry(this.wellRadius, 24, 18),
                new THREE.MeshBasicMaterial({
                    color: 0xa855f7,
                    transparent: true,
                    opacity: 0.1,
                    side: THREE.DoubleSide,
                    depthWrite: false,
                    blending: THREE.AdditiveBlending,
                })
            );
            const eqRing = new THREE.Mesh(
                new THREE.TorusGeometry(this.wellRadius, 0.05, 6, 48),
                new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.35 })
            );
            eqRing.rotation.x = Math.PI * 0.5;
            this.wellField.add(eqRing);
            this.group.add(this.wellField);
        }
    }

    isSolidObstacle() {
        return this.type === OBSTACLE_TYPES.CRUSHER;
    }

    getOBB() {
        return {
            position: this.position,
            halfExtents: this.halfExtents,
            quaternion: this.quaternion,
        };
    }

    reset() {
        this.position.copy(this.basePosition);
        this.prevPosition.copy(this.basePosition);
        this.deltaPosition.set(0, 0, 0);
        this.quaternion.copy(this.baseQuaternion);
        this.moveTimer = this.phase;
        this.rotAngle = this.phase;
        this.pulseTimer = this.phase;
        this.beamState = 'IDLE';
        this.isBeamActive = false;
        this.justEnteredWarning = false;
        this.bumperCooldown = 0;
        this.hitAnim = 0;
        this.syncTransform();
    }

    update(dt) {
        this.elapsed += dt;
        this.prevPosition.copy(this.position);
        this.justEnteredWarning = false;

        if (this.waypoints.length >= 2) {
            this.moveTimer += dt * this.speed;
            const segCount = this.waypoints.length - 1;
            const totalCycle = segCount * 2;
            let pingPong = (this.moveTimer % totalCycle + totalCycle) % totalCycle;
            if (pingPong > segCount) pingPong = totalCycle - pingPong;
            const segIdx = Math.min(segCount - 1, Math.floor(pingPong));
            const localT = pingPong - segIdx;
            const smoothT = localT * localT * (3 - 2 * localT);
            this.position.lerpVectors(this.waypoints[segIdx], this.waypoints[segIdx + 1], smoothT);
        }

        if (this.type === OBSTACLE_TYPES.THORN_SWEEPER && this.sweeperCapMat) {
            const p = 0.5 + 0.5 * Math.sin(this.elapsed * 9);
            this.sweeperCapMat.color.setHex(p > 0.5 ? 0xfef08a : 0xf87171);
        }

        if (this.type === OBSTACLE_TYPES.SPIN_BLADE) {
            this.rotAngle += this.rotSpeed * dt;
            const q = new THREE.Quaternion().setFromAxisAngle(this.rotAxis, this.rotAngle);
            this.quaternion.copy(q).multiply(this.baseQuaternion);
        }

        if (this.type === OBSTACLE_TYPES.PULSING_BARRIER) {
            const prevState = this.beamState;
            this.pulseTimer += dt;
            const cycle = this.idleDuration + this.warningDuration + this.activeDuration;
            const mod = (this.pulseTimer % cycle + cycle) % cycle;

            if (mod < this.idleDuration) {
                this.beamState = 'IDLE';
                this.isBeamActive = false;
                this.beamMesh.visible = false;
                this.guideMesh.visible = false;
                this.beamEdgeMat.opacity = 0.16;
                this.beamEdgeMat.color.setHex(0x64748b);
                this.emitterMat.color.setHex(0x38bdf8);
            } else if (mod < this.idleDuration + this.warningDuration) {
                this.beamState = 'WARNING';
                this.isBeamActive = false;
                const blink = 0.45 + 0.55 * Math.abs(Math.sin(this.elapsed * 26));
                this.beamMesh.visible = false;
                this.guideMesh.visible = true;
                this.guideMat.opacity = blink;
                this.beamEdgeMat.opacity = 0.45 * blink;
                this.beamEdgeMat.color.setHex(0xfbbf24);
                this.emitterMat.color.setHex(0xf59e0b);
                if (prevState !== 'WARNING') {
                    this.justEnteredWarning = true;
                }
            } else {
                this.beamState = 'ACTIVE';
                this.isBeamActive = true;
                this.beamMesh.visible = true;
                this.guideMesh.visible = false;
                this.beamEdgeMat.opacity = 0.95;
                this.beamEdgeMat.color.setHex(0xfda4af);
                this.emitterMat.color.setHex(0xf43f5e);
            }
        }

        if (this.type === OBSTACLE_TYPES.BUMPER_IDOL) {
            if (this.bumperCooldown > 0) this.bumperCooldown = Math.max(0, this.bumperCooldown - dt);
            this.bumperMesh.rotation.y += dt * 1.8;
            this.bumperRing.rotation.z += dt * 2.2;
            if (this.bumperRing2) this.bumperRing2.rotation.x += dt * 1.6;
            if (this.hitAnim > 0) {
                this.hitAnim = Math.max(0, this.hitAnim - dt * 3.5);
                this.group.scale.setScalar(1 + Math.sin(this.hitAnim * Math.PI) * 0.35);
            } else {
                this.group.scale.setScalar(1);
            }
        }

        if (this.type === OBSTACLE_TYPES.GRAVITY_WELL) {
            this.wellCore.rotation.y += dt * 2.8;
            this.wellCore.rotation.x += dt * 1.5;
            this.wellRing1.rotation.z += dt * 3.2;
            this.wellRing2.rotation.z -= dt * 2.4;
            this.wellField.rotation.y -= dt * 0.65;
        }

        this.deltaPosition.copy(this.position).sub(this.prevPosition);
        this.syncTransform();
    }

    checkPlayerCollision(player, callbacks = {}, dt = 1 / 120) {
        if (this.type === OBSTACLE_TYPES.CRUSHER) return;

        const up = player.gravity.getTargetUp();
        const footCenter = player.position.clone().addScaledVector(up, player.radius);
        const headCenter = player.position.clone().addScaledVector(up, player.height - player.radius);

        if (this.type === OBSTACLE_TYPES.GRAVITY_WELL) {
            const center = player.getCenter();
            const delta = this.position.clone().sub(center);
            const dist = delta.length();
            if (dist <= this.coreRadius + player.radius * 0.85) {
                if (callbacks.onHazardHit) callbacks.onHazardHit('SINGULARITY CORE IMPACT');
                return;
            }
            if (dist < this.wellRadius && dist > 0.05) {
                const factor = 1 - dist / this.wellRadius;
                delta.normalize();
                player.velocity.addScaledVector(delta, this.pullStrength * (0.45 + factor) * dt);
            }
            return;
        }

        if (this.type === OBSTACLE_TYPES.BUMPER_IDOL) {
            if (this.bumperCooldown > 0) return;
            const center = player.getCenter();
            const dist = center.distanceTo(this.position);
            if (dist <= this.radius + player.radius + 0.15) {
                this.bumperCooldown = 0.35;
                this.hitAnim = 1.0;
                const pushDir = center.clone().sub(this.position);
                if (pushDir.lengthSq() < 0.001) pushDir.copy(up);
                pushDir.normalize();
                const impulse = pushDir.multiplyScalar(this.knockbackForce).addScaledVector(up, 5.5);
                player.applyKnockback(impulse);
                if (callbacks.onBumperHit) {
                    callbacks.onBumperHit(this.position.clone());
                }
            }
            return;
        }

        if (this.type === OBSTACLE_TYPES.PULSING_BARRIER) {
            if (this.justEnteredWarning && callbacks.onHazardWarning) {
                const dist = player.getCenter().distanceTo(this.position);
                if (dist < 14) {
                    callbacks.onHazardWarning(this.position.clone(), this.type);
                }
            }
            if (!this.isBeamActive) {
                return;
            }
        }

        const hit = intersectCapsuleOBB(footCenter, headCenter, player.radius * 0.9, this.getOBB());
        if (hit && callbacks.onHazardHit) {
            const label = this.type === OBSTACLE_TYPES.SPIN_BLADE
                ? 'LASER GATE IMPACT'
                : (this.type === OBSTACLE_TYPES.PULSING_BARRIER ? 'ENERGY BEAM IMPACT' : 'PLASMA SWEEPER IMPACT');
            callbacks.onHazardHit(label);
        }
    }

    syncTransform() {
        this.group.position.copy(this.position);
        this.group.quaternion.copy(this.quaternion);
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
 * Manages all obstacles in the active level.
 */
export class ObstacleController {
    constructor(scene, callbacks = {}) {
        this.scene = scene;
        this.callbacks = callbacks;
        this.obstacles = [];
    }

    load(configs = []) {
        this.clear();
        for (const cfg of configs) {
            this.obstacles.push(new Obstacle(this.scene, cfg, this.callbacks.materialLib || null));
        }
    }

    resetAll() {
        for (const o of this.obstacles) o.reset();
    }

    getSolidObstacles() {
        return this.obstacles
            .filter((o) => o.isSolidObstacle())
            .map((o) => ({
                isSolid: () => true,
                getOBB: () => o.getOBB(),
                deltaPosition: o.deltaPosition,
                deltaQuaternion: new THREE.Quaternion(),
                onPlayerContact: () => {},
            }));
    }

    update(dt) {
        for (const o of this.obstacles) {
            o.update(dt);
        }
    }

    checkCollisions(player, dt = 1 / 120) {
        for (const o of this.obstacles) {
            o.checkPlayerCollision(player, this.callbacks, dt);
        }
    }

    clear() {
        for (const o of this.obstacles) o.dispose();
        this.obstacles.length = 0;
    }
}
