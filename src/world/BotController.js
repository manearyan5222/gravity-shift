import * as THREE from '../../vendor/three.module.min.js';

/**
 * Dual-role AI bot system:
 * 1. HUNTER (hostile red drone): patrols near platforms, chases the player inside detection range,
 *    and triggers death if the player enters its crimson danger zone.
 * 2. HELPER (friendly emerald drone): flies ahead toward the route target to guide the player
 *    and grants periodic assist boosts (Aero + Magnet or Shield recharge) when approached.
 */
export class BotEntity {
    constructor(scene, config = {}) {
        this.scene = scene;
        this.type = config.type === 'HELPER' ? 'HELPER' : 'HUNTER';
        this.anchor = new THREE.Vector3(...(config.pos || [0, 3, -10]));
        this.position = this.anchor.clone();
        this.patrolRadius = config.patrolRadius ?? (this.type === 'HUNTER' ? 3.8 : 2.2);
        this.detectRadius = config.detectRadius ?? (this.type === 'HUNTER' ? 11.5 : 18.0);
        this.zoneRadius = config.zoneRadius ?? (this.type === 'HUNTER' ? 1.75 : 3.2);
        this.chaseSpeed = config.chaseSpeed ?? (this.type === 'HUNTER' ? 3.4 : 6.0);
        this.assistCooldown = 0;
        this.phase = Math.random() * Math.PI * 2;
        this.chasing = false;
        this._buildMesh();
    }

    _buildMesh() {
        this.group = new THREE.Group();
        this.group.position.copy(this.position);

        const isHunter = this.type === 'HUNTER';
        const primary = isHunter ? 0xef4444 : 0x10b981;
        const glow = isHunter ? 0xf87171 : 0x34d399;
        const hull = isHunter ? 0x1f0a10 : 0x052e2b;

        const bodyMat = new THREE.MeshStandardMaterial({
            color: hull,
            emissive: primary,
            emissiveIntensity: 0.28,
            metalness: 0.65,
            roughness: 0.25,
        });
        const eyeMat = new THREE.MeshBasicMaterial({ color: glow });

        const core = new THREE.Mesh(
            isHunter ? new THREE.OctahedronGeometry(0.52, 1) : new THREE.SphereGeometry(0.42, 14, 12),
            bodyMat
        );
        this.group.add(core);

        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), eyeMat);
        eye.position.set(0, 0, isHunter ? -0.44 : -0.34);
        this.group.add(eye);

        // Orbiting ring
        const ringMat = new THREE.MeshBasicMaterial({
            color: glow,
            transparent: true,
            opacity: 0.85,
            side: THREE.DoubleSide,
        });
        this.ring = new THREE.Mesh(new THREE.TorusGeometry(isHunter ? 0.78 : 0.68, 0.05, 8, 24), ringMat);
        this.ring.rotation.x = Math.PI * 0.5;
        this.group.add(this.ring);

        if (!isHunter) {
            // Friendly wings so Helper Bot silhouette is immediately distinct
            const wingMat = new THREE.MeshStandardMaterial({
                color: 0x38bdf8,
                emissive: 0x10b981,
                emissiveIntensity: 0.5,
                metalness: 0.4,
                roughness: 0.25,
            });
            [-0.58, 0.58].forEach((wx) => {
                const wing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.26), wingMat);
                wing.position.set(wx, 0.05, 0.05);
                wing.rotation.z = wx < 0 ? 0.3 : -0.3;
                this.group.add(wing);
            });
        } else {
            // Spikes on Hunter Bot so danger reads immediately
            const spikeMat = new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xdc2626, emissiveIntensity: 0.65 });
            for (let i = 0; i < 4; i++) {
                const angle = (i / 4) * Math.PI * 2;
                const spike = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.42, 6), spikeMat);
                spike.position.set(Math.cos(angle) * 0.68, 0, Math.sin(angle) * 0.68);
                spike.rotation.z = -Math.cos(angle) * Math.PI * 0.5;
                spike.rotation.x = Math.sin(angle) * Math.PI * 0.5;
                this.group.add(spike);
            }
        }

        // Translucent zone sphere (crimson danger zone for Hunter / emerald assist zone for Helper)
        this.zoneMat = new THREE.MeshBasicMaterial({
            color: primary,
            transparent: true,
            opacity: isHunter ? 0.16 : 0.12,
            depthWrite: false,
            wireframe: false,
        });
        this.zoneSphere = new THREE.Mesh(new THREE.SphereGeometry(this.zoneRadius, 16, 12), this.zoneMat);
        this.group.add(this.zoneSphere);

        // Crisp ground/ring indicator for zone edge readability
        this.zoneOutlineMat = new THREE.MeshBasicMaterial({
            color: glow,
            transparent: true,
            opacity: isHunter ? 0.5 : 0.38,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        this.zoneOutline = new THREE.Mesh(
            new THREE.RingGeometry(this.zoneRadius - 0.1, this.zoneRadius, 28),
            this.zoneOutlineMat
        );
        this.zoneOutline.rotation.x = -Math.PI * 0.5;
        this.group.add(this.zoneOutline);

        this.scene.add(this.group);
    }

    update(dt, elapsed, playerCenter = null, guideTarget = null, callbacks = {}) {
        this.phase += dt * (this.type === 'HUNTER' ? 2.2 : 1.7);
        if (this.assistCooldown > 0) this.assistCooldown = Math.max(0, this.assistCooldown - dt);

        if (this.type === 'HUNTER') {
            const distToPlayer = playerCenter ? this.position.distanceTo(playerCenter) : Infinity;
            const anchorDist = playerCenter ? this.anchor.distanceTo(playerCenter) : Infinity;
            this.chasing = Boolean(playerCenter && distToPlayer < this.detectRadius && anchorDist < this.detectRadius + 7.0);

            if (this.chasing) {
                const dir = playerCenter.clone().sub(this.position);
                const len = dir.length();
                if (len > 0.01) {
                    dir.divideScalar(len);
                    this.position.addScaledVector(dir, this.chaseSpeed * dt);
                }
                this.group.lookAt(playerCenter);
            } else {
                const tx = this.anchor.x + Math.sin(this.phase * 0.7) * this.patrolRadius;
                const ty = this.anchor.y + Math.sin(this.phase * 1.1) * 0.65;
                const tz = this.anchor.z + Math.cos(this.phase * 0.55) * (this.patrolRadius * 0.7);
                this.position.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 3.0));
                this.group.rotation.y += dt * 1.2;
            }

            this.ring.rotation.z += dt * (this.chasing ? 5.0 : 2.2);
            this.zoneMat.opacity = this.chasing ? 0.24 + Math.sin(elapsed * 12) * 0.06 : 0.13;
            this.zoneOutlineMat.opacity = this.chasing ? 0.72 : 0.42;

            if (playerCenter && this.position.distanceTo(playerCenter) <= this.zoneRadius) {
                callbacks.onHazardHit?.('CAUGHT BY HUNTER BOT');
            }
        } else {
            // HELPER bot hovers gently between anchor and upcoming route guide target
            const target = guideTarget
                ? guideTarget.clone().add(new THREE.Vector3(0, 1.8, 0))
                : this.anchor.clone();
            const hoverX = Math.sin(this.phase * 0.9) * this.patrolRadius * 0.55;
            const hoverY = Math.sin(this.phase * 1.8) * 0.45 + 1.4;
            const dest = new THREE.Vector3(
                target.x + hoverX,
                target.y + hoverY * 0.4,
                target.z + Math.cos(this.phase * 0.7) * 1.2
            );
            // Only follow loosely near its own patrol area (or stay close to player in Infinity)
            if (this.followPlayer && playerCenter) {
                const desired = guideTarget
                    ? playerCenter.clone().lerp(guideTarget, 0.48).add(new THREE.Vector3(Math.sin(this.phase) * 1.5, 1.9 + Math.sin(this.phase * 2) * 0.35, 0))
                    : playerCenter.clone().add(new THREE.Vector3(1.8, 2.0, -3.5));
                this.position.lerp(desired, Math.min(1, dt * 3.2));
            } else {
                this.position.lerp(dest, Math.min(1, dt * 1.8));
            }

            if (guideTarget) this.group.lookAt(guideTarget);
            this.ring.rotation.z -= dt * 2.0;
            const ready = this.assistCooldown <= 0;
            this.zoneMat.opacity = ready ? 0.13 + Math.sin(elapsed * 4) * 0.04 : 0.04;
            this.zoneOutlineMat.opacity = ready ? 0.48 : 0.15;

            if (ready && playerCenter && this.position.distanceTo(playerCenter) <= this.zoneRadius) {
                this.assistCooldown = 14.0;
                callbacks.onHelperAssist?.(this.position.clone());
            }
        }

        this.group.position.copy(this.position);
    }

    reset() {
        this.position.copy(this.anchor);
        this.assistCooldown = 0;
        this.chasing = false;
        this.group.position.copy(this.anchor);
    }

    dispose() {
        this.scene.remove(this.group);
        this.group.traverse((obj) => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) obj.material.dispose();
        });
    }
}

export class BotController {
    constructor(scene, callbacks = {}) {
        this.scene = scene;
        this.callbacks = callbacks;
        this.bots = [];
    }

    load(configs = []) {
        this.clear();
        for (const cfg of configs) {
            const bot = new BotEntity(this.scene, cfg);
            bot.followPlayer = Boolean(cfg.followPlayer);
            this.bots.push(bot);
        }
    }

    update(dt, elapsed, playerCenter = null, guideTarget = null) {
        for (const b of this.bots) {
            b.update(dt, elapsed, playerCenter, guideTarget, this.callbacks);
        }
    }

    resetAll() {
        for (const b of this.bots) b.reset();
    }

    clear() {
        for (const b of this.bots) b.dispose();
        this.bots.length = 0;
    }
}
