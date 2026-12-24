import * as THREE from '../../vendor/three.module.min.js';
import { GravityController } from '../core/GravityController.js';
import { intersectSphereOBB } from '../core/Collision.js';

/**
 * Dynamic physics cube affected by the reusable GravityController.
 * Responds to gravity shifts, collides with platforms, and can be nudged by the player.
 */
export class PhysicsCube {
    constructor(scene, config) {
        this.scene = scene;
        this.spawnPos = new THREE.Vector3(...(config.pos || [0, 2, 0]));
        this.size = config.size || 1.2;
        this.halfSize = this.size * 0.5;
        this.initialGravity = config.gravity || 'DOWN';

        this.gravity = new GravityController({
            initialDirection: this.initialGravity,
            strength: 22.0,
            alignSpeed: 8.0,
        });

        this.position = this.spawnPos.clone();
        this.velocity = new THREE.Vector3();
        this.isGrounded = false;

        this.group = new THREE.Group();
        this.group.position.copy(this.position);

        const geo = new THREE.BoxGeometry(this.size, this.size, this.size);
        const mat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            roughness: 0.34,
            metalness: 0.68,
        });
        this.mesh = new THREE.Mesh(geo, mat);
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;
        this.group.add(this.mesh);

        const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(geo),
            new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 })
        );
        this.edgeMat = edges.material;
        this.group.add(edges);

        // Glowing core crystal inside cube
        const coreGeo = new THREE.OctahedronGeometry(this.size * 0.28, 0);
        this.coreMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
        this.core = new THREE.Mesh(coreGeo, this.coreMat);
        this.group.add(this.core);

        this.scene.add(this.group);
    }

    setGravityDirection(directionId) {
        const changed = this.gravity.setDirection(directionId);
        if (changed) {
            const meta = this.gravity.getMetadata();
            this.edgeMat.color.setHex(meta.color);
            this.coreMat.color.setHex(meta.color);
        }
    }

    reset() {
        this.position.copy(this.spawnPos);
        this.velocity.set(0, 0, 0);
        this.gravity.reset(this.initialGravity);
        const meta = this.gravity.getMetadata();
        this.edgeMat.color.setHex(meta.color);
        this.coreMat.color.setHex(meta.color);
        this.group.position.copy(this.position);
        this.group.quaternion.copy(this.gravity.currentQuat);
    }

    stepPhysics(dt, platforms, bounds) {
        this.gravity.update(dt);
        const gAcc = this.gravity.getGravityAcceleration();
        this.velocity.addScaledVector(gAcc, dt);

        // Clamp max fall speed
        const speed = this.velocity.length();
        if (speed > 26) {
            this.velocity.multiplyScalar(26 / speed);
        }

        this.position.addScaledVector(this.velocity, dt);
        this.isGrounded = false;

        const up = this.gravity.getTargetUp();
        for (const plat of platforms) {
            if (!plat.isSolid()) continue;
            const hit = intersectSphereOBB(this.position, this.halfSize * 0.96, plat.getOBB());
            if (hit) {
                this.position.addScaledVector(hit.normal, hit.depth);
                const vn = this.velocity.dot(hit.normal);
                if (vn < 0) {
                    this.velocity.addScaledVector(hit.normal, -vn * 1.15);
                }
                if (hit.normal.dot(up) > 0.6) {
                    this.isGrounded = true;
                    // Friction when resting
                    const upVel = up.clone().multiplyScalar(this.velocity.dot(up));
                    const horiz = this.velocity.clone().sub(upVel);
                    horiz.multiplyScalar(Math.max(0, 1 - 8 * dt));
                    this.velocity.copy(upVel).add(horiz);
                    this.position.addScaledVector(plat.deltaPosition, 1);
                }
            }
        }

        // Respawn cube if it falls outside bounds
        if (
            bounds &&
            (this.position.x < bounds.min.x ||
                this.position.x > bounds.max.x ||
                this.position.y < bounds.min.y ||
                this.position.y > bounds.max.y ||
                this.position.z < bounds.min.z ||
                this.position.z > bounds.max.z)
        ) {
            this.reset();
            return;
        }

        this.group.position.copy(this.position);
        this.group.quaternion.copy(this.gravity.currentQuat);
        this.core.rotation.y += dt * 1.6;
        this.core.rotation.x += dt * 0.9;
    }

    /**
     * Allows the player to collide with and lightly push physics cubes.
     */
    getOBB() {
        return {
            position: this.position,
            halfExtents: new THREE.Vector3(this.halfSize, this.halfSize, this.halfSize),
            quaternion: this.group.quaternion,
        };
    }

    nudge(impulse) {
        this.velocity.addScaledVector(impulse, 0.35);
    }

    dispose() {
        this.scene.remove(this.group);
        this.group.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
    }
}
