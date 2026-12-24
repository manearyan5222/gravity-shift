import * as THREE from '../../vendor/three.module.min.js';
import { GRAVITY_DIRECTIONS } from './GravityController.js';

/**
 * Manages respawn checkpoints and the level goal portal.
 */
export class CheckpointManager {
    constructor(scene) {
        this.scene = scene;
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

        // Align checkpoint pad to its gravity surface normal
        const q = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            gMeta.up.clone().normalize()
        );
        if (gMeta.up.y < -0.999) {
            q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
        }
        group.quaternion.copy(q);

        const baseGeo = new THREE.CylinderGeometry(1.15, 1.3, 0.22, 8);
        const baseMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            emissive: 0x334155,
            roughness: 0.4,
            flatShading: true,
        });
        const base = new THREE.Mesh(baseGeo, baseMat);
        group.add(base);

        const ringGeo = new THREE.TorusGeometry(1.05, 0.07, 6, 24);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x64748b });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI * 0.5;
        ring.position.y = 0.22;
        group.add(ring);

        const beaconGeo = new THREE.OctahedronGeometry(0.32, 0);
        const beaconMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8 });
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.position.y = 1.25;
        group.add(beacon);

        return {
            index,
            pos,
            gravity: dirId,
            activated: false,
            group,
            ringMat,
            beaconMat,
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

        const outerRingGeo = new THREE.TorusGeometry(1.8, 0.14, 8, 32);
        const outerRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
        outerRing.position.y = 1.9;
        group.add(outerRing);

        const innerRingGeo = new THREE.TorusGeometry(1.35, 0.09, 8, 28);
        const innerRingMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
        const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
        innerRing.position.y = 1.9;
        group.add(innerRing);

        const coreGeo = new THREE.IcosahedronGeometry(0.62, 0);
        const coreMat = new THREE.MeshBasicMaterial({
            color: 0xa7f3d0,
            wireframe: true,
        });
        const core = new THREE.Mesh(coreGeo, coreMat);
        core.position.y = 1.9;
        group.add(core);

        const padGeo = new THREE.CylinderGeometry(1.7, 1.9, 0.25, 12);
        const padMat = new THREE.MeshStandardMaterial({
            color: 0x064e3b,
            emissive: 0x10b981,
            emissiveIntensity: 0.45,
            flatShading: true,
        });
        const pad = new THREE.Mesh(padGeo, padMat);
        group.add(pad);

        return {
            pos,
            radius: cfg.radius ?? 2.35,
            group,
            outerRing,
            innerRing,
            core,
            outerRingMat,
            innerRingMat,
            coreMat,
            portalCenterOffset: gMeta.up.clone().multiplyScalar(1.8),
        };
    }

    update(dt, elapsed, playerCenter, onCheckpointActivated, onGoalReached, isGoalUnlocked = true, onGoalLocked = null) {
        if (this.lockedNoticeCooldown > 0) {
            this.lockedNoticeCooldown = Math.max(0, this.lockedNoticeCooldown - dt);
        }

        for (const cp of this.checkpoints) {
            cp.beacon.rotation.y += dt * (cp.activated ? 2.8 : 1.0);
            cp.beacon.position.y = 1.25 + Math.sin(elapsed * 2.5 + cp.index) * 0.16;

            if (!cp.activated) {
                const dist = playerCenter.distanceTo(cp.pos);
                if (dist <= cp.radius) {
                    cp.activated = true;
                    cp.ringMat.color.setHex(0x2dd4bf);
                    cp.beaconMat.color.setHex(0x4ade80);
                    this.activeIndex = cp.index;

                    const up = (GRAVITY_DIRECTIONS[cp.gravity] || GRAVITY_DIRECTIONS.DOWN).up;
                    this.respawnPosition.copy(cp.pos).addScaledVector(up, 0.35);
                    this.respawnGravity = cp.gravity;

                    if (onCheckpointActivated) {
                        onCheckpointActivated(cp);
                    }
                }
            }
        }

        if (this.goal) {
            this.goal.outerRingMat.color.setHex(isGoalUnlocked ? 0x34d399 : 0xf59e0b);
            this.goal.innerRingMat.color.setHex(isGoalUnlocked ? 0x4ade80 : 0xef4444);
            this.goal.coreMat.color.setHex(isGoalUnlocked ? 0xa7f3d0 : 0xfde047);

            const spinRate = isGoalUnlocked ? 1.0 : 0.35;
            this.goal.outerRing.rotation.y += dt * 1.4 * spinRate;
            this.goal.innerRing.rotation.x += dt * 2.0 * spinRate;
            this.goal.core.rotation.y -= dt * 2.2 * spinRate;
            this.goal.core.rotation.z += dt * 1.5 * spinRate;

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
