import * as THREE from '../../vendor/three.module.min.js';
import { GRAVITY_DIRECTIONS } from '../core/GravityController.js';

export const PLATFORM_TYPES = {
    NORMAL: 'NORMAL',
    MOVING: 'MOVING',
    ROTATING: 'ROTATING',
    DISAPPEARING: 'DISAPPEARING',
    BOUNCING: 'BOUNCING',
    GRAVITY: 'GRAVITY',
    BREAKABLE: 'BREAKABLE',
};

const TYPE_STYLE = {
    NORMAL: { body: 0x263449, edge: 0x38bdf8, emissive: 0x0c4a6e, metalness: 0.62, roughness: 0.38 },
    MOVING: { body: 0x164e4d, edge: 0x2dd4bf, emissive: 0x0f766e, metalness: 0.65, roughness: 0.35 },
    ROTATING: { body: 0x4b3617, edge: 0xfbbf24, emissive: 0x92400e, metalness: 0.72, roughness: 0.32 },
    DISAPPEARING: { body: 0x331b5e, edge: 0xc084fc, emissive: 0x6b21a8, metalness: 0.45, roughness: 0.3 },
    BOUNCING: { body: 0x165332, edge: 0x4ade80, emissive: 0x15803d, metalness: 0.55, roughness: 0.35 },
    GRAVITY: { body: 0x1b2e66, edge: 0x60a5fa, emissive: 0x1d4ed8, metalness: 0.65, roughness: 0.34 },
    BREAKABLE: { body: 0x52222a, edge: 0xfb7185, emissive: 0x9f1239, metalness: 0.35, roughness: 0.55 },
};

/**
 * Authored sci-fi 3D platform module with PBR hull plating, beveled trim rails,
 * distinctive silhouettes per type, and OBB collision state.
 */
export class Platform {
    constructor(scene, config, callbacks = {}) {
        this.scene = scene;
        this.config = config;
        this.callbacks = callbacks;
        this.materialLib = callbacks.materialLib || null;

        this.type = config.type || PLATFORM_TYPES.NORMAL;
        this.isHazard = Boolean(config.hazard);

        const size = config.size || [4, 1, 4];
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
        this.prevQuaternion = this.baseQuaternion.clone();
        this.deltaQuaternion = new THREE.Quaternion();

        // Moving config
        this.waypoints = (config.waypoints || []).map((w) => new THREE.Vector3(...w));
        if (this.type === PLATFORM_TYPES.MOVING && this.waypoints.length === 0) {
            this.waypoints.push(this.basePosition.clone(), this.basePosition.clone().add(new THREE.Vector3(6, 0, 0)));
        }
        this.moveSpeed = config.speed ?? 2.4;
        this.moveTimer = config.phase ?? 0;

        // Rotating config
        this.rotAxis = new THREE.Vector3(...(config.axis || [0, 1, 0])).normalize();
        this.rotSpeed = config.rotSpeed ?? 0.9;
        this.rotAngle = config.phase ?? 0;

        // Disappearing / Breakable state
        this.state = 'ACTIVE';
        this.stateTimer = 0;
        this.triggerDuration = config.delay ?? (this.type === PLATFORM_TYPES.BREAKABLE ? 0.65 : 0.95);
        this.respawnDuration = config.respawn ?? (this.type === PLATFORM_TYPES.BREAKABLE ? 3.8 : 2.8);

        // Bouncing config
        this.bounceForce = config.bounceForce ?? 18.5;
        this.bounceAnim = 0;

        // Gravity platform config
        this.gravityDir = config.gravityDir || 'UP';
        this.puzzleControlled = false;

        this.group = new THREE.Group();
        this._buildVisuals();
        this.scene.add(this.group);
        this.syncTransform();
    }

    _buildVisuals() {
        const style = this.isHazard
            ? { body: 0x450a0a, edge: 0xef4444, emissive: 0x991b1b, metalness: 0.5, roughness: 0.45 }
            : TYPE_STYLE[this.type] || TYPE_STYLE.NORMAL;

        let edgeColor = style.edge;
        let emissiveColor = style.emissive;

        if (this.type === PLATFORM_TYPES.GRAVITY) {
            const gMeta = GRAVITY_DIRECTIONS[this.gravityDir] || GRAVITY_DIRECTIONS.UP;
            edgeColor = gMeta.color;
            emissiveColor = gMeta.color;
        }

        // Core structural hull (slightly inset inside armor trim rails)
        const geo = new THREE.BoxGeometry(this.size.x, this.size.y, this.size.z);
        const repX = Math.max(1, Math.round(Math.max(this.size.x, this.size.z) / 3));
        const repY = Math.max(1, Math.round(Math.min(this.size.x, this.size.z) / 3));

        if (this.materialLib) {
            this.bodyMat = this.materialLib.createHullMaterial({
                color: style.body,
                emissive: emissiveColor,
                emissiveIntensity: this.isHazard ? 0.35 : (this.type === PLATFORM_TYPES.GRAVITY ? 0.2 : 0.08),
                metalness: style.metalness,
                roughness: style.roughness,
                repeatX: repX,
                repeatY: repY,
                transparent: true,
                opacity: 1,
            });
            if (this.isHazard && this.materialLib.textures.hazardMap) {
                this.bodyMat.map = this.materialLib.textures.hazardMap;
            }
        } else {
            this.bodyMat = new THREE.MeshStandardMaterial({
                color: style.body,
                emissive: emissiveColor,
                emissiveIntensity: 0.14,
                metalness: style.metalness,
                roughness: style.roughness,
                transparent: true,
                opacity: 1,
            });
        }

        this.bodyMesh = new THREE.Mesh(geo, this.bodyMat);
        this.bodyMesh.castShadow = true;
        this.bodyMesh.receiveShadow = true;
        this.group.add(this.bodyMesh);

        // Restrained glowing trim wireframe
        const edgeGeo = new THREE.EdgesGeometry(geo);
        this.edgeMat = new THREE.LineBasicMaterial({
            color: edgeColor,
            transparent: true,
            opacity: 0.9,
        });
        this.edgeMesh = new THREE.LineSegments(edgeGeo, this.edgeMat);
        this.edgeMesh.scale.setScalar(1.004);
        this.group.add(this.edgeMesh);

        // Beveled armor corner anchors on larger platforms
        if (this.size.x >= 2.2 && this.size.z >= 2.2 && this.size.y >= 0.8) {
            const trimMat = new THREE.MeshStandardMaterial({
                color: 0x0f172a,
                metalness: 0.78,
                roughness: 0.28,
            });
            const cornerGeo = new THREE.BoxGeometry(0.32, this.size.y + 0.08, 0.32);
            const sx = this.size.x * 0.5 - 0.14;
            const sz = this.size.z * 0.5 - 0.14;
            [
                [-sx, -sz],
                [sx, -sz],
                [-sx, sz],
                [sx, sz],
            ].forEach(([cx, cz]) => {
                const cap = new THREE.Mesh(cornerGeo, trimMat);
                cap.position.set(cx, 0, cz);
                cap.castShadow = true;
                this.group.add(cap);
            });

            // Glowing mid-hull energy seam belt around deck perimeter
            const seamMat = new THREE.MeshBasicMaterial({
                color: edgeColor,
                transparent: true,
                opacity: 0.35,
            });
            const seamMesh = new THREE.Mesh(
                new THREE.BoxGeometry(this.size.x + 0.03, Math.min(0.14, this.size.y * 0.2), this.size.z + 0.03),
                seamMat
            );
            this.group.add(seamMesh);
        }

        // Type-specific silhouettes & glowing accents
        if (this.type === PLATFORM_TYPES.MOVING) {
            // Twin thruster pods beneath shuttle deck
            const podGeo = new THREE.CylinderGeometry(0.28, 0.18, 0.36, 8);
            const podMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 });
            const glowMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });
            [-this.size.x * 0.25, this.size.x * 0.25].forEach((px) => {
                const pod = new THREE.Mesh(podGeo, podMat);
                pod.position.set(px, -this.size.y * 0.5 - 0.16, 0);
                const nozzle = new THREE.Mesh(new THREE.CircleGeometry(0.16, 8), glowMat);
                nozzle.rotation.x = Math.PI * 0.5;
                nozzle.position.set(px, -this.size.y * 0.5 - 0.35, 0);
                this.group.add(pod, nozzle);
            });
        } else if (this.type === PLATFORM_TYPES.BOUNCING) {
            const padGeo = new THREE.CylinderGeometry(
                Math.min(this.size.x, this.size.z) * 0.34,
                Math.min(this.size.x, this.size.z) * 0.4,
                0.16,
                16
            );
            const padMat = new THREE.MeshStandardMaterial({
                color: 0x22c55e,
                emissive: 0x4ade80,
                emissiveIntensity: 0.75,
                metalness: 0.3,
                roughness: 0.25,
            });
            this.padMesh = new THREE.Mesh(padGeo, padMat);
            this.padMesh.position.y = this.size.y * 0.5 + 0.1;
            this.group.add(this.padMesh);

            const coil = new THREE.Mesh(
                new THREE.TorusGeometry(Math.min(this.size.x, this.size.z) * 0.28, 0.06, 6, 20),
                new THREE.MeshBasicMaterial({ color: 0x86efac })
            );
            coil.rotation.x = Math.PI * 0.5;
            coil.position.y = this.size.y * 0.5 + 0.22;
            this.group.add(coil);
        } else if (this.type === PLATFORM_TYPES.GRAVITY) {
            const gMeta = GRAVITY_DIRECTIONS[this.gravityDir] || GRAVITY_DIRECTIONS.UP;
            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(Math.min(this.size.x, this.size.z) * 0.32, 0.07, 8, 24),
                new THREE.MeshBasicMaterial({ color: gMeta.color })
            );
            ring.rotation.x = Math.PI * 0.5;
            ring.position.y = this.size.y * 0.5 + 0.08;
            this.group.add(ring);

            const arrowGroup = new THREE.Group();
            const coneGeo = new THREE.ConeGeometry(0.32, 0.65, 8);
            const shaftGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.55, 8);
            const arrowMat = new THREE.MeshBasicMaterial({ color: gMeta.color });
            const cone = new THREE.Mesh(coneGeo, arrowMat);
            cone.position.y = 0.45;
            const shaft = new THREE.Mesh(shaftGeo, arrowMat);
            shaft.position.y = -0.05;
            arrowGroup.add(cone, shaft);

            const q = new THREE.Quaternion().setFromUnitVectors(
                new THREE.Vector3(0, 1, 0),
                gMeta.vector.clone().normalize()
            );
            arrowGroup.quaternion.copy(q);
            arrowGroup.position.y = this.size.y * 0.5 + 0.72;
            this.gravityArrow = arrowGroup;
            this.group.add(arrowGroup);
        } else if (this.type === PLATFORM_TYPES.BREAKABLE) {
            const crackGeo = new THREE.OctahedronGeometry(Math.min(this.size.x, this.size.z) * 0.25, 0);
            const crackMat = new THREE.MeshBasicMaterial({
                color: 0xfb7185,
                wireframe: true,
                transparent: true,
                opacity: 0.78,
            });
            this.crackMesh = new THREE.Mesh(crackGeo, crackMat);
            this.group.add(this.crackMesh);
        } else if (this.type === PLATFORM_TYPES.ROTATING) {
            const ringGeo = new THREE.TorusGeometry(0.55, 0.08, 8, 20);
            const ringMat = new THREE.MeshStandardMaterial({
                color: 0xf59e0b,
                emissive: 0xd97706,
                emissiveIntensity: 0.55,
                metalness: 0.7,
                roughness: 0.25,
            });
            this.axleRing = new THREE.Mesh(ringGeo, ringMat);
            this.axleRing.position.y = this.size.y * 0.5 + 0.08;
            this.axleRing.rotation.x = Math.PI * 0.5;
            this.group.add(this.axleRing);
        } else if (this.type === PLATFORM_TYPES.DISAPPEARING) {
            const lattice = new THREE.Mesh(
                new THREE.BoxGeometry(this.size.x * 0.78, this.size.y * 0.5, this.size.z * 0.78),
                new THREE.MeshBasicMaterial({ color: 0xc084fc, wireframe: true, transparent: true, opacity: 0.45 })
            );
            this.group.add(lattice);
        }
    }

    isSolid() {
        return this.state !== 'GONE';
    }

    getOBB() {
        return {
            position: this.position,
            halfExtents: this.halfExtents,
            quaternion: this.quaternion,
        };
    }

    onPlayerContact(player, contactNormal) {
        if (this.state === 'GONE') return;

        if (this.isHazard) {
            if (this.callbacks.onHazardHit) {
                this.callbacks.onHazardHit(this);
            }
            return;
        }

        if (this.type === PLATFORM_TYPES.DISAPPEARING || this.type === PLATFORM_TYPES.BREAKABLE) {
            if (this.state === 'ACTIVE') {
                this.state = 'TRIGGERED';
                this.stateTimer = 0;
            }
        } else if (this.type === PLATFORM_TYPES.BOUNCING) {
            const up = player.gravity.getTargetUp();
            if (contactNormal.dot(up) > 0.45) {
                player.applyBounce(this.bounceForce);
                this.bounceAnim = 1.0;
                if (this.callbacks.onBounce) {
                    this.callbacks.onBounce(this.position.clone().addScaledVector(up, this.size.y * 0.5));
                }
            }
        } else if (this.type === PLATFORM_TYPES.GRAVITY) {
            // Manual-only gravity policy: never auto-shift gravity on floor/pad contact
        }
    }

    reset() {
        if (this.puzzleControlled) return;
        this.position.copy(this.basePosition);
        this.prevPosition.copy(this.basePosition);
        this.deltaPosition.set(0, 0, 0);

        this.quaternion.copy(this.baseQuaternion);
        this.prevQuaternion.copy(this.baseQuaternion);
        this.deltaQuaternion.identity();

        this.moveTimer = this.config.phase ?? 0;
        this.rotAngle = this.config.phase ?? 0;
        this.state = 'ACTIVE';
        this.stateTimer = 0;
        this.bounceAnim = 0;

        this.bodyMat.opacity = 1;
        this.edgeMat.opacity = 0.9;
        this.group.visible = true;
        this.syncTransform();
    }

    update(dt, elapsed) {
        if (this.puzzleControlled) return;
        this.prevPosition.copy(this.position);
        this.prevQuaternion.copy(this.quaternion);

        if (this.type === PLATFORM_TYPES.MOVING && this.waypoints.length >= 2) {
            this.moveTimer += dt * this.moveSpeed;
            const segCount = this.waypoints.length - 1;
            const totalCycle = segCount * 2;
            let pingPong = (this.moveTimer % totalCycle + totalCycle) % totalCycle;
            if (pingPong > segCount) {
                pingPong = totalCycle - pingPong;
            }
            const segIdx = Math.min(segCount - 1, Math.floor(pingPong));
            const localT = pingPong - segIdx;
            const smoothT = localT * localT * (3 - 2 * localT);
            this.position.lerpVectors(this.waypoints[segIdx], this.waypoints[segIdx + 1], smoothT);
        }

        if (this.type === PLATFORM_TYPES.ROTATING) {
            this.rotAngle += this.rotSpeed * dt;
            const rotQ = new THREE.Quaternion().setFromAxisAngle(this.rotAxis, this.rotAngle);
            this.quaternion.copy(rotQ).multiply(this.baseQuaternion);
        }

        if (this.state === 'TRIGGERED') {
            this.stateTimer += dt;
            const progress = Math.min(1, this.stateTimer / this.triggerDuration);
            if (this.type === PLATFORM_TYPES.DISAPPEARING) {
                const blink = 0.35 + 0.65 * Math.abs(Math.sin(elapsed * 22));
                this.bodyMat.opacity = (1 - progress * 0.65) * blink;
                this.edgeMat.opacity = blink;
            } else if (this.type === PLATFORM_TYPES.BREAKABLE) {
                const shake = 0.14 * progress;
                this.position.x = this.prevPosition.x + (Math.random() - 0.5) * shake;
                this.position.y = this.prevPosition.y + (Math.random() - 0.5) * shake;
                this.position.z = this.prevPosition.z + (Math.random() - 0.5) * shake;
                this.bodyMat.emissiveIntensity = 0.25 + progress * 0.9;
            }

            if (this.stateTimer >= this.triggerDuration) {
                this.state = 'GONE';
                this.stateTimer = 0;
                this.group.visible = false;
                if (this.type === PLATFORM_TYPES.BREAKABLE && this.callbacks.onBreak) {
                    this.callbacks.onBreak(this.position.clone());
                }
            }
        } else if (this.state === 'GONE') {
            this.stateTimer += dt;
            if (this.stateTimer >= this.respawnDuration) {
                this.state = 'ACTIVE';
                this.stateTimer = 0;
                this.position.copy(this.basePosition);
                this.bodyMat.opacity = 1;
                this.edgeMat.opacity = 0.9;
                this.bodyMat.emissiveIntensity = 0.08;
                this.group.visible = true;
            }
        }

        if (this.bounceAnim > 0) {
            this.bounceAnim = Math.max(0, this.bounceAnim - dt * 3.5);
            if (this.padMesh) {
                this.padMesh.position.y = this.size.y * 0.5 + 0.1 + Math.sin(this.bounceAnim * Math.PI) * 0.45;
            }
        }

        if (this.gravityArrow) {
            this.gravityArrow.rotation.y += dt * 1.5;
        }

        this.deltaPosition.copy(this.position).sub(this.prevPosition);
        this.deltaQuaternion.copy(this.prevQuaternion).invert().premultiply(this.quaternion);

        this.syncTransform();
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
 * Manages all platforms in the active level.
 */
export class PlatformController {
    constructor(scene, callbacks = {}) {
        this.scene = scene;
        this.callbacks = callbacks;
        this.platforms = [];
    }

    load(platformConfigs = []) {
        this.clear();
        for (const cfg of platformConfigs) {
            this.platforms.push(new Platform(this.scene, cfg, this.callbacks));
        }
    }

    resetAll() {
        for (const p of this.platforms) {
            p.reset();
        }
    }

    update(dt, elapsed) {
        for (const p of this.platforms) {
            p.update(dt, elapsed);
        }
    }

    clear() {
        for (const p of this.platforms) {
            p.dispose();
        }
        this.platforms.length = 0;
    }
}
