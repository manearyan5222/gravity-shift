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
    NORMAL: { body: 0x7b90ad, trim: 0x223047, edge: 0x7dd3fc, emissive: 0x0c4a6e, metalness: 0.42, roughness: 0.36 },
    MOVING: { body: 0x2d8a87, trim: 0x13363d, edge: 0x5eead4, emissive: 0x0f766e, metalness: 0.52, roughness: 0.3 },
    ROTATING: { body: 0xb08234, trim: 0x3b2a14, edge: 0xfde68a, emissive: 0x92400e, metalness: 0.68, roughness: 0.28 },
    DISAPPEARING: { body: 0x7e4fd6, trim: 0x2c1654, edge: 0xe9d5ff, emissive: 0x7e22ce, metalness: 0.35, roughness: 0.18 },
    BOUNCING: { body: 0x22995c, trim: 0x0f3b28, edge: 0x86efac, emissive: 0x15803d, metalness: 0.44, roughness: 0.3 },
    GRAVITY: { body: 0x3c6bc7, trim: 0x172b5e, edge: 0x93c5fd, emissive: 0x1d4ed8, metalness: 0.56, roughness: 0.3 },
    BREAKABLE: { body: 0xa14842, trim: 0x3b1819, edge: 0xfda4af, emissive: 0x9f1239, metalness: 0.32, roughness: 0.52 },
};

/**
 * Sculpted sci-fi architectural 3D platform module with layered ceramic-titanium plating,
 * beveled chassis skirts, real 3D edge trim rails (no raw CAD wireframes), glowing corner
 * lamps, type-specific silhouettes, and exact OBB collision state.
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
        this.accentOverride = callbacks.accentColor ?? null;
        this.edgeMat = null;
        this.glowMeshes = [];

        this.group = new THREE.Group();
        this._buildVisuals();
        this.scene.add(this.group);
        this.syncTransform();
    }

    _addPerimeterRails(w, h, d, trimMat, glowMat) {
        // Real sculpted 3D frame rails around top & bottom perimeter so edges read from all 6 gravity axes
        const thick = Math.max(0.06, Math.min(0.16, Math.min(w, h, d) * 0.14));
        const glowT = thick * 0.42;
        const hx = w * 0.5;
        const hy = h * 0.5;
        const hz = d * 0.5;

        // Determine thinnest axis (the "deck normal" face where players stand most often)
        const flatX = w <= h && w <= d;
        const flatZ = d <= h && d <= w;

        const addBar = (sx, sy, sz, px, py, pz, mat) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
            m.position.set(px, py, pz);
            this.group.add(m);
            return m;
        };

        if (flatX) {
            // Vertical X-facing wall slab
            [-1, 1].forEach((side) => {
                const ox = side * (hx + thick * 0.18);
                addBar(thick, thick, d, ox, hy - thick * 0.4, 0, trimMat);
                addBar(thick, thick, d, ox, -hy + thick * 0.4, 0, trimMat);
                addBar(thick, h, thick, ox, 0, hz - thick * 0.4, trimMat);
                addBar(thick, h, thick, ox, 0, -hz + thick * 0.4, trimMat);
            });
            // Glowing edge strip wrapping mid-rim
            addBar(w * 0.55, glowT, d + 0.04, 0, hy - thick * 0.45, 0, glowMat);
            addBar(w * 0.55, glowT, d + 0.04, 0, -hy + thick * 0.45, 0, glowMat);
            addBar(w * 0.55, h + 0.04, glowT, 0, 0, hz - thick * 0.45, glowMat);
            addBar(w * 0.55, h + 0.04, glowT, 0, 0, -hz + thick * 0.45, glowMat);
        } else if (flatZ) {
            // Vertical Z-facing wall slab
            [-1, 1].forEach((side) => {
                const oz = side * (hz + thick * 0.18);
                addBar(w, thick, thick, 0, hy - thick * 0.4, oz, trimMat);
                addBar(w, thick, thick, 0, -hy + thick * 0.4, oz, trimMat);
                addBar(thick, h, thick, hx - thick * 0.4, 0, oz, trimMat);
                addBar(thick, h, thick, -hx + thick * 0.4, 0, oz, trimMat);
            });
            addBar(w + 0.04, glowT, d * 0.55, 0, hy - thick * 0.45, 0, glowMat);
            addBar(w + 0.04, glowT, d * 0.55, 0, -hy + thick * 0.45, 0, glowMat);
            addBar(glowT, h + 0.04, d * 0.55, hx - thick * 0.45, 0, 0, glowMat);
            addBar(glowT, h + 0.04, d * 0.55, -hx + thick * 0.45, 0, 0, glowMat);
        } else {
            // Horizontal floor/ceiling slab
            addBar(w + thick * 0.25, thick, thick, 0, hy - thick * 0.3, hz - thick * 0.3, trimMat);
            addBar(w + thick * 0.25, thick, thick, 0, hy - thick * 0.3, -hz + thick * 0.3, trimMat);
            addBar(thick, thick, d + thick * 0.25, hx - thick * 0.3, hy - thick * 0.3, 0, trimMat);
            addBar(thick, thick, d + thick * 0.25, -hx + thick * 0.3, hy - thick * 0.3, 0, trimMat);

            // Recessed luminous edge belt around side fascia (crisp sci-fi look!)
            addBar(w + 0.05, glowT, d + 0.05, 0, 0.02, 0, glowMat);

            // Beveled stepped darker under-skirt for floating monolith weight
            if (h >= 0.7 && w >= 2.0 && d >= 2.0) {
                const skirt = new THREE.Mesh(
                    new THREE.BoxGeometry(w * 0.88, h * 0.42, d * 0.88),
                    trimMat
                );
                skirt.position.y = -hy - h * 0.16;
                this.group.add(skirt);

                // Subtle anti-grav levitation emitter core on underside
                if (w >= 4.2 && d >= 4.2 && this.type !== PLATFORM_TYPES.DISAPPEARING) {
                    const pad = new THREE.Mesh(
                        new THREE.CylinderGeometry(Math.min(w, d) * 0.16, Math.min(w, d) * 0.2, 0.14, 16),
                        trimMat
                    );
                    pad.position.y = -hy - h * 0.4;
                    const core = new THREE.Mesh(
                        new THREE.CircleGeometry(Math.min(w, d) * 0.13, 16),
                        glowMat
                    );
                    core.rotation.x = Math.PI * 0.5;
                    core.position.y = -hy - h * 0.48;
                    this.group.add(pad, core);
                }
            }

            // Corner pylon armor caps with crisp glowing anchor studs
            if (w >= 2.6 && d >= 2.6 && h >= 0.8) {
                const capGeo = new THREE.BoxGeometry(0.38, h + 0.12, 0.38);
                const studGeo = new THREE.BoxGeometry(0.16, 0.08, 0.16);
                const sx = hx - 0.14;
                const sz = hz - 0.14;
                [[-sx, -sz], [sx, -sz], [-sx, sz], [sx, sz]].forEach(([cx, cz]) => {
                    const cap = new THREE.Mesh(capGeo, trimMat);
                    cap.position.set(cx, 0, cz);
                    cap.castShadow = true;
                    const stud = new THREE.Mesh(studGeo, glowMat);
                    stud.position.set(cx, hy + 0.08, cz);
                    this.group.add(cap, stud);
                });
            }
        }
    }

    _buildVisuals() {
        const baseStyle = this.isHazard
            ? { body: 0x5c141c, trim: 0x26090c, edge: 0xf87171, emissive: 0x991b1b, metalness: 0.48, roughness: 0.42 }
            : TYPE_STYLE[this.type] || TYPE_STYLE.NORMAL;

        let edgeColor = baseStyle.edge;
        let emissiveColor = baseStyle.emissive;

        if (this.type === PLATFORM_TYPES.NORMAL && !this.isHazard && this.accentOverride != null) {
            edgeColor = this.accentOverride;
        }
        if (this.type === PLATFORM_TYPES.GRAVITY) {
            const gMeta = GRAVITY_DIRECTIONS[this.gravityDir] || GRAVITY_DIRECTIONS.UP;
            edgeColor = gMeta.color;
            emissiveColor = gMeta.color;
        }

        const isCrystal = this.type === PLATFORM_TYPES.DISAPPEARING;
        const geo = new THREE.BoxGeometry(this.size.x, this.size.y, this.size.z);
        const repX = Math.max(1, Math.round(Math.max(this.size.x, this.size.z) / 3.5));
        const repY = Math.max(1, Math.round(Math.min(this.size.x, this.size.z) / 3.5));

        if (this.materialLib) {
            this.bodyMat = this.materialLib.createHullMaterial({
                color: baseStyle.body,
                emissive: emissiveColor,
                emissiveIntensity: this.isHazard ? 0.34 : (isCrystal ? 0.42 : 0.11),
                metalness: baseStyle.metalness,
                roughness: baseStyle.roughness,
                repeatX: repX,
                repeatY: repY,
                transparent: true,
                opacity: isCrystal ? 0.86 : 1,
            });
            if (this.isHazard && this.materialLib.textures.hazardMap) {
                this.bodyMat.map = this.materialLib.textures.hazardMap;
            }
        } else {
            this.bodyMat = new THREE.MeshStandardMaterial({
                color: baseStyle.body,
                emissive: emissiveColor,
                emissiveIntensity: 0.16,
                metalness: baseStyle.metalness,
                roughness: baseStyle.roughness,
                transparent: true,
                opacity: isCrystal ? 0.86 : 1,
            });
        }

        this.bodyMesh = new THREE.Mesh(geo, this.bodyMat);
        this.bodyMesh.castShadow = !isCrystal;
        this.bodyMesh.receiveShadow = true;
        this.group.add(this.bodyMesh);

        // Shared trim armor & luminous edge material (replaces raw CAD wireframes!)
        const trimMat = new THREE.MeshStandardMaterial({
            color: baseStyle.trim,
            metalness: 0.8,
            roughness: 0.26,
            envMapIntensity: 1.3,
        });
        this.edgeMat = new THREE.MeshBasicMaterial({
            color: edgeColor,
            transparent: true,
            opacity: isCrystal ? 0.92 : 0.84,
        });
        this._addPerimeterRails(this.size.x, this.size.y, this.size.z, trimMat, this.edgeMat);

        // Type-specific sculpted silhouettes & dynamic indicators
        if (this.type === PLATFORM_TYPES.MOVING) {
            const podGeo = new THREE.CylinderGeometry(0.32, 0.2, 0.38, 12);
            const coneGeo = new THREE.ConeGeometry(0.22, 0.65, 10);
            coneGeo.rotateX(Math.PI);
            const flameMat = new THREE.MeshBasicMaterial({
                color: 0x5eead4,
                transparent: true,
                opacity: 0.72,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
            });
            const spread = Math.min(this.size.x, this.size.z) * 0.28;
            [[-spread, -spread], [spread, -spread], [-spread, spread], [spread, spread]].forEach(([px, pz]) => {
                if (this.size.x < 2 || this.size.z < 2) return;
                const pod = new THREE.Mesh(podGeo, trimMat);
                pod.position.set(px, -this.size.y * 0.5 - 0.16, pz);
                const flame = new THREE.Mesh(coneGeo, flameMat);
                flame.position.set(px, -this.size.y * 0.5 - 0.62, pz);
                this.group.add(pod, flame);
                this.glowMeshes.push(flame);
            });
        } else if (this.type === PLATFORM_TYPES.BOUNCING) {
            const r = Math.min(this.size.x, this.size.z) * 0.35;
            const padGeo = new THREE.CylinderGeometry(r, r * 1.15, 0.18, 24);
            const padMat = new THREE.MeshStandardMaterial({
                color: 0x22c55e,
                emissive: 0x4ade80,
                emissiveIntensity: 0.85,
                metalness: 0.35,
                roughness: 0.2,
            });
            this.padMesh = new THREE.Mesh(padGeo, padMat);
            this.padMesh.position.y = this.size.y * 0.5 + 0.1;
            this.group.add(this.padMesh);

            const coil = new THREE.Mesh(
                new THREE.TorusGeometry(r * 0.85, 0.065, 8, 28),
                new THREE.MeshBasicMaterial({ color: 0xbbf7d0 })
            );
            coil.rotation.x = Math.PI * 0.5;
            coil.position.y = this.size.y * 0.5 + 0.28;
            this.bounceRing = coil;
            this.group.add(coil);

            const halo = new THREE.Mesh(
                new THREE.TorusGeometry(r * 1.12, 0.04, 6, 28),
                new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.55 })
            );
            halo.rotation.x = Math.PI * 0.5;
            halo.position.y = this.size.y * 0.5 + 0.52;
            this.bounceHalo = halo;
            this.group.add(halo);
        } else if (this.type === PLATFORM_TYPES.GRAVITY) {
            const gMeta = GRAVITY_DIRECTIONS[this.gravityDir] || GRAVITY_DIRECTIONS.UP;
            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(Math.min(this.size.x, this.size.z) * 0.32, 0.075, 10, 28),
                new THREE.MeshBasicMaterial({ color: gMeta.color })
            );
            ring.rotation.x = Math.PI * 0.5;
            ring.position.y = this.size.y * 0.5 + 0.08;
            this.group.add(ring);

            const arrowGroup = new THREE.Group();
            const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.65, 10), new THREE.MeshBasicMaterial({ color: gMeta.color }));
            cone.position.y = 0.45;
            const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.55, 10), new THREE.MeshBasicMaterial({ color: gMeta.color }));
            shaft.position.y = -0.05;
            arrowGroup.add(cone, shaft);
            arrowGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), gMeta.vector.clone().normalize());
            arrowGroup.position.y = this.size.y * 0.5 + 0.75;
            this.gravityArrow = arrowGroup;
            this.group.add(arrowGroup);
        } else if (this.type === PLATFORM_TYPES.BREAKABLE) {
            // Glowing magma fracture strips across top surface
            const magmaMat = new THREE.MeshBasicMaterial({ color: 0xfb7185, transparent: true, opacity: 0.85 });
            const seam1 = new THREE.Mesh(new THREE.BoxGeometry(this.size.x * 0.78, 0.05, 0.08), magmaMat);
            seam1.position.y = this.size.y * 0.5 + 0.02;
            seam1.rotation.y = 0.42;
            const seam2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, this.size.z * 0.68), magmaMat);
            seam2.position.y = this.size.y * 0.5 + 0.02;
            seam2.rotation.y = -0.35;
            this.group.add(seam1, seam2);
            this.glowMeshes.push(seam1, seam2);
        } else if (this.type === PLATFORM_TYPES.ROTATING) {
            const brassMat = new THREE.MeshStandardMaterial({
                color: 0xf59e0b,
                emissive: 0xd97706,
                emissiveIntensity: 0.5,
                metalness: 0.82,
                roughness: 0.22,
            });
            this.axleRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.09, 10, 28), brassMat);
            this.axleRing.position.y = this.size.y * 0.5 + 0.06;
            this.axleRing.rotation.x = Math.PI * 0.5;
            this.group.add(this.axleRing);

            const hubCore = new THREE.Mesh(
                new THREE.CylinderGeometry(0.32, 0.36, 0.14, 16),
                new THREE.MeshBasicMaterial({ color: 0xfef08a })
            );
            hubCore.position.y = this.size.y * 0.5 + 0.06;
            this.group.add(hubCore);
        } else if (this.type === PLATFORM_TYPES.DISAPPEARING) {
            // Smooth glowing crystalline prism core inside translucent glass deck
            const coreGeo = new THREE.BoxGeometry(this.size.x * 0.62, this.size.y * 0.36, this.size.z * 0.62);
            const coreMat = new THREE.MeshBasicMaterial({
                color: 0xe9d5ff,
                transparent: true,
                opacity: 0.42,
                blending: THREE.AdditiveBlending,
            });
            this.coreCrystal = new THREE.Mesh(coreGeo, coreMat);
            this.group.add(this.coreCrystal);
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

        this.bodyMat.opacity = this.type === PLATFORM_TYPES.DISAPPEARING ? 0.86 : 1;
        if (this.edgeMat) this.edgeMat.opacity = this.type === PLATFORM_TYPES.DISAPPEARING ? 0.92 : 0.84;
        this.bodyMat.emissiveIntensity = this.type === PLATFORM_TYPES.DISAPPEARING ? 0.42 : 0.11;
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
            if (pingPong > segCount) pingPong = totalCycle - pingPong;
            const segIdx = Math.min(segCount - 1, Math.floor(pingPong));
            const localT = pingPong - segIdx;
            const smoothT = localT * localT * (3 - 2 * localT);
            this.position.lerpVectors(this.waypoints[segIdx], this.waypoints[segIdx + 1], smoothT);
            // Subtle thruster flicker
            for (let i = 0; i < this.glowMeshes.length; i++) {
                const s = 0.82 + 0.25 * Math.sin(elapsed * 18 + i * 1.4);
                this.glowMeshes[i].scale.y = s;
            }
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
                this.bodyMat.opacity = (0.86 - progress * 0.62) * blink;
                if (this.edgeMat) this.edgeMat.opacity = blink;
            } else if (this.type === PLATFORM_TYPES.BREAKABLE) {
                const shake = 0.14 * progress;
                this.position.x = this.prevPosition.x + (Math.random() - 0.5) * shake;
                this.position.y = this.prevPosition.y + (Math.random() - 0.5) * shake;
                this.position.z = this.prevPosition.z + (Math.random() - 0.5) * shake;
                this.bodyMat.emissiveIntensity = 0.3 + progress * 1.05;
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
                this.bodyMat.opacity = this.type === PLATFORM_TYPES.DISAPPEARING ? 0.86 : 1;
                if (this.edgeMat) this.edgeMat.opacity = this.type === PLATFORM_TYPES.DISAPPEARING ? 0.92 : 0.84;
                this.bodyMat.emissiveIntensity = this.type === PLATFORM_TYPES.DISAPPEARING ? 0.42 : 0.11;
                this.group.visible = true;
            }
        }

        if (this.bounceRing && this.bounceHalo) {
            const wave = (elapsed * 1.4) % 1;
            this.bounceHalo.position.y = this.size.y * 0.5 + 0.25 + wave * 0.72;
            this.bounceHalo.material.opacity = (1 - wave) * 0.65;
            this.bounceHalo.scale.setScalar(0.9 + wave * 0.28);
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
        this.accentColor = 0x7dd3fc;
    }

    setAccentColor(hexColor) {
        this.accentColor = hexColor;
    }

    load(platformConfigs = []) {
        this.clear();
        const cb = { ...this.callbacks, accentColor: this.accentColor };
        for (const cfg of platformConfigs) {
            this.platforms.push(new Platform(this.scene, cfg, cb));
        }
    }

    resetAll() {
        for (const p of this.platforms) p.reset();
    }

    update(dt, elapsed) {
        for (const p of this.platforms) p.update(dt, elapsed);
    }

    clear() {
        for (const p of this.platforms) p.dispose();
        this.platforms.length = 0;
    }
}
