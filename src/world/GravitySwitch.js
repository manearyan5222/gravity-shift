import * as THREE from '../../vendor/three.module.min.js';
import { GRAVITY_DIRECTIONS } from '../core/GravityController.js';

/**
 * Sci-fi Gravity Flux Switch Beacon.
 * Color mapping:
 * - RED    -> RIGHT
 * - BLUE   -> UP
 * - GREEN  -> FORWARD
 * - YELLOW -> DOWN
 * - PURPLE -> LEFT
 * - WHITE  -> BACKWARD
 */
export class GravitySwitch {
    constructor(scene, config) {
        this.scene = scene;
        this.position = new THREE.Vector3(...(config.pos || [0, 0, 0]));
        this.directionId = config.dir || config.direction || 'UP';
        this.meta = GRAVITY_DIRECTIONS[this.directionId] || GRAVITY_DIRECTIONS.UP;

        this.interactRadius = config.interactRadius ?? 3.6;
        this.touchRadius = config.touchRadius ?? 1.45;
        this.cooldown = 0;
        this.activationAnim = 0;
        this.phase = Math.random() * Math.PI * 2;

        this.group = new THREE.Group();
        this.group.position.copy(this.position);

        this._buildMesh();
        this.scene.add(this.group);
    }

    _buildMesh() {
        const color = this.meta.color;

        // Inner crystalline plasma core
        const coreGeo = new THREE.OctahedronGeometry(0.66, 1);
        this.coreMat = new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.9,
            roughness: 0.15,
            metalness: 0.35,
            flatShading: true,
        });
        this.coreMesh = new THREE.Mesh(coreGeo, this.coreMat);
        this.group.add(this.coreMesh);

        // Armored metallic cage frame
        const cageGeo = new THREE.BoxGeometry(1.38, 1.38, 1.38);
        const cageEdges = new THREE.EdgesGeometry(cageGeo);
        cageGeo.dispose();
        this.outlineMat = new THREE.LineBasicMaterial({
            color,
            transparent: true,
            opacity: 0.95,
        });
        this.outlineMesh = new THREE.LineSegments(cageEdges, this.outlineMat);
        this.group.add(this.outlineMesh);

        // Dual counter-rotating gyroscopic rings
        const ringMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            emissive: color,
            emissiveIntensity: 0.45,
            metalness: 0.8,
            roughness: 0.25,
        });
        this.haloMesh = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.06, 8, 28), ringMat);
        this.haloMesh.rotation.x = Math.PI * 0.35;
        this.group.add(this.haloMesh);

        this.haloMesh2 = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.045, 8, 24), ringMat);
        this.haloMesh2.rotation.y = Math.PI * 0.4;
        this.group.add(this.haloMesh2);

        // Orbiting energy node particles
        this.orbitNodes = [];
        const nodeGeo = new THREE.SphereGeometry(0.09, 8, 8);
        const nodeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        for (let i = 0; i < 3; i++) {
            const node = new THREE.Mesh(nodeGeo, nodeMat);
            this.group.add(node);
            this.orbitNodes.push(node);
        }

        // 3D directional vector arrow pointing in target gravity direction
        this.arrowGroup = new THREE.Group();
        const coneGeo = new THREE.ConeGeometry(0.3, 0.6, 8);
        const shaftGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.56, 8);
        const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const cone = new THREE.Mesh(coneGeo, arrowMat);
        cone.position.y = 0.46;
        const shaft = new THREE.Mesh(shaftGeo, arrowMat);
        shaft.position.y = -0.04;
        this.arrowGroup.add(cone, shaft);

        const q = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            this.meta.vector.clone().normalize()
        );
        this.arrowGroup.quaternion.copy(q);
        this.arrowGroup.position.y = 1.52;
        this.group.add(this.arrowGroup);
    }

    canInteract(playerCenter) {
        return playerCenter.distanceTo(this.position) <= this.interactRadius;
    }

    isTouching() {
        // Auto-touch switching removed so gravity remains 100% manual
        return false;
    }

    trigger() {
        if (this.cooldown > 0) return false;
        this.cooldown = 0.75;
        this.activationAnim = 1.0;
        return true;
    }

    update(dt, elapsed, isCurrentGravity) {
        if (this.cooldown > 0) {
            this.cooldown = Math.max(0, this.cooldown - dt);
        }

        const bob = Math.sin(elapsed * 2.4 + this.phase) * 0.14;
        this.coreMesh.position.y = bob;
        this.outlineMesh.position.y = bob;

        const spinSpeed = this.activationAnim > 0 ? 9.0 : 1.2;
        this.coreMesh.rotation.y += dt * spinSpeed;
        this.coreMesh.rotation.x += dt * (spinSpeed * 0.45);
        this.outlineMesh.rotation.y -= dt * 0.7;
        this.haloMesh.rotation.z += dt * 1.4;
        this.haloMesh2.rotation.x -= dt * 1.8;

        for (let i = 0; i < this.orbitNodes.length; i++) {
            const ang = elapsed * 2.6 + (i * Math.PI * 2) / 3;
            this.orbitNodes[i].position.set(
                Math.cos(ang) * 1.15,
                bob + Math.sin(ang * 2) * 0.25,
                Math.sin(ang) * 1.15
            );
        }

        if (this.activationAnim > 0) {
            this.activationAnim = Math.max(0, this.activationAnim - dt * 2.6);
            const pulse = 1 + Math.sin(this.activationAnim * Math.PI) * 0.42;
            this.group.scale.setScalar(pulse);
            this.coreMat.emissiveIntensity = 1.45;
        } else {
            this.group.scale.setScalar(1);
            this.coreMat.emissiveIntensity = isCurrentGravity ? 0.38 : 0.9;
        }

        this.arrowGroup.position.y = 1.54 + bob * 0.6;
    }

    dispose() {
        this.scene.remove(this.group);
        this.group.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
    }
}
