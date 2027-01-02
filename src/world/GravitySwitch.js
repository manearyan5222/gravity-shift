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

        const titaniumMat = new THREE.MeshStandardMaterial({
            color: 0x1e293b,
            metalness: 0.86,
            roughness: 0.24,
        });
        const trimMat = new THREE.MeshStandardMaterial({
            color: 0x475569,
            metalness: 0.82,
            roughness: 0.28,
        });
        this.conduitMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.9,
        });

        // Inner animated faceted plasma crystal core
        this.coreGroup = new THREE.Group();
        this.coreMat = new THREE.MeshStandardMaterial({
            color,
            emissive: color,
            emissiveIntensity: 0.95,
            roughness: 0.14,
            metalness: 0.35,
            flatShading: true,
        });
        this.coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 1), this.coreMat);
        this.coreGroup.add(this.coreMesh);

        this.coreAuraMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.24,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            wireframe: false,
        });
        const coreAura = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), this.coreAuraMat);
        this.coreGroup.add(coreAura);
        this.group.add(this.coreGroup);

        // Ornate machined titanium containment housing (replaces wireframe cube!)
        this.outlineMesh = new THREE.Group();
        const halfSpan = 0.68;
        const height = 1.38;

        // 4 chamfered corner struts with glowing energy conduit strips
        const strutGeo = new THREE.BoxGeometry(0.12, height, 0.12);
        const stripGeo = new THREE.BoxGeometry(0.04, height * 0.78, 0.04);
        const clampGeo = new THREE.BoxGeometry(0.18, 0.12, 0.18);
        const corners = [
            [-1, -1], [1, -1], [1, 1], [-1, 1],
        ];
        for (const [cx, cz] of corners) {
            const strut = new THREE.Mesh(strutGeo, titaniumMat);
            strut.position.set(cx * halfSpan, 0, cz * halfSpan);
            strut.rotation.y = Math.PI * 0.25;
            this.outlineMesh.add(strut);

            const strip = new THREE.Mesh(stripGeo, this.conduitMat);
            strip.position.set(cx * (halfSpan - 0.06), 0, cz * (halfSpan - 0.06));
            strip.rotation.y = Math.PI * 0.25;
            this.outlineMesh.add(strip);

            const clampTop = new THREE.Mesh(clampGeo, trimMat);
            clampTop.position.set(cx * halfSpan, height * 0.34, cz * halfSpan);
            clampTop.rotation.y = Math.PI * 0.25;
            this.outlineMesh.add(clampTop);

            const clampBot = new THREE.Mesh(clampGeo, trimMat);
            clampBot.position.set(cx * halfSpan, -height * 0.34, cz * halfSpan);
            clampBot.rotation.y = Math.PI * 0.25;
            this.outlineMesh.add(clampBot);
        }

        // Beveled top & bottom emitter collars
        const collarOuterGeo = new THREE.CylinderGeometry(0.96, 1.06, 0.16, 8);
        const collarInnerGeo = new THREE.TorusGeometry(0.76, 0.045, 8, 24);
        const latchGeo = new THREE.BoxGeometry(0.24, 0.1, 0.12);
        [-1, 1].forEach((side) => {
            const collar = new THREE.Mesh(collarOuterGeo, titaniumMat);
            collar.position.y = side * 0.72;
            if (side < 0) collar.rotation.z = Math.PI;
            collar.rotation.y = Math.PI / 8;
            this.outlineMesh.add(collar);

            const glowRing = new THREE.Mesh(collarInnerGeo, this.conduitMat);
            glowRing.rotation.x = Math.PI * 0.5;
            glowRing.position.y = side * 0.65;
            this.outlineMesh.add(glowRing);

            for (let i = 0; i < 4; i++) {
                const a = (i / 4) * Math.PI * 2;
                const latch = new THREE.Mesh(latchGeo, trimMat);
                latch.position.set(Math.cos(a) * 0.88, side * 0.78, Math.sin(a) * 0.88);
                latch.rotation.y = -a + Math.PI * 0.5;
                this.outlineMesh.add(latch);
            }
        });
        this.group.add(this.outlineMesh);

        // Dual counter-rotating machined gyro rings
        const ringMat = new THREE.MeshStandardMaterial({
            color: 0x334155,
            emissive: color,
            emissiveIntensity: 0.42,
            metalness: 0.86,
            roughness: 0.24,
        });
        const nodeCapGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);

        this.haloMesh = new THREE.Group();
        this.haloMesh.rotation.x = Math.PI * 0.35;
        this.haloMesh.add(new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.058, 8, 28), ringMat));
        this.haloMesh.add(new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.018, 6, 28), this.conduitMat));
        for (let i = 0; i < 4; i++) {
            const a = (i / 4) * Math.PI * 2;
            const cap = new THREE.Mesh(nodeCapGeo, trimMat);
            cap.position.set(Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0);
            cap.rotation.z = a;
            this.haloMesh.add(cap);
        }
        this.group.add(this.haloMesh);

        this.haloMesh2 = new THREE.Group();
        this.haloMesh2.rotation.y = Math.PI * 0.4;
        this.haloMesh2.add(new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.044, 8, 24), ringMat));
        this.haloMesh2.add(new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.014, 6, 24), this.conduitMat));
        for (let i = 0; i < 2; i++) {
            const a = i * Math.PI;
            const cap = new THREE.Mesh(nodeCapGeo, this.conduitMat);
            cap.scale.setScalar(0.75);
            cap.position.set(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0);
            this.haloMesh2.add(cap);
        }
        this.group.add(this.haloMesh2);

        // Orbiting energy node particles
        this.orbitNodes = [];
        const nodeGeo = new THREE.OctahedronGeometry(0.095, 0);
        const nodeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        for (let i = 0; i < 3; i++) {
            const node = new THREE.Mesh(nodeGeo, nodeMat);
            this.group.add(node);
            this.orbitNodes.push(node);
        }

        // Sculpted floating glowing 3D chevron arrow pointing along target gravity vector
        this.arrowGroup = new THREE.Group();
        const arrowCoreMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
        const arrowTintMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });

        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 4), arrowCoreMat);
        cone.position.y = 0.48;
        cone.rotation.y = Math.PI * 0.25;
        this.arrowGroup.add(cone);

        // Lower stacked chevron fin for instant directional clarity
        const chevRim = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.24, 4, 1, true), arrowTintMat);
        chevRim.position.y = 0.16;
        chevRim.rotation.y = Math.PI * 0.25;
        this.arrowGroup.add(chevRim);

        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.52, 6), arrowCoreMat);
        shaft.position.y = -0.14;
        this.arrowGroup.add(shaft);

        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 6, 16), arrowTintMat);
        collar.rotation.x = Math.PI * 0.5;
        collar.position.y = -0.34;
        this.arrowGroup.add(collar);

        const q = new THREE.Quaternion().setFromUnitVectors(
            new THREE.Vector3(0, 1, 0),
            this.meta.vector.clone().normalize()
        );
        this.arrowGroup.quaternion.copy(q);
        this.arrowGroup.position.y = 1.62;
        this.group.add(this.arrowGroup);

        // Crisp pulse expansion burst ring + flare sphere (visible on trigger!)
        this.burstMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        this.burstRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.075, 8, 32), this.burstMat);
        this.burstRing.rotation.x = Math.PI * 0.5;
        this.burstRing.visible = false;
        this.group.add(this.burstRing);

        this.burstSphereMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
        });
        this.burstSphere = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 12), this.burstSphereMat);
        this.burstSphere.visible = false;
        this.group.add(this.burstSphere);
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
        if (this.burstRing) this.burstRing.visible = true;
        if (this.burstSphere) this.burstSphere.visible = true;
        return true;
    }

    update(dt, elapsed, isCurrentGravity) {
        if (this.cooldown > 0) {
            this.cooldown = Math.max(0, this.cooldown - dt);
        }

        const bob = Math.sin(elapsed * 2.4 + this.phase) * 0.14;
        this.coreGroup.position.y = bob;
        this.outlineMesh.position.y = bob * 0.55;

        const spinSpeed = this.activationAnim > 0 ? 9.2 : (isCurrentGravity ? 0.75 : 1.35);
        this.coreMesh.rotation.y += dt * spinSpeed;
        this.coreMesh.rotation.x += dt * (spinSpeed * 0.48);
        this.outlineMesh.rotation.y -= dt * (isCurrentGravity ? 0.25 : 0.55);
        this.haloMesh.rotation.z += dt * (this.activationAnim > 0 ? 5.2 : 1.4);
        this.haloMesh2.rotation.x -= dt * (this.activationAnim > 0 ? 6.0 : 1.85);

        for (let i = 0; i < this.orbitNodes.length; i++) {
            const ang = elapsed * 2.6 + (i * Math.PI * 2) / 3 + this.phase;
            this.orbitNodes[i].position.set(
                Math.cos(ang) * 1.18,
                bob + Math.sin(ang * 2) * 0.24,
                Math.sin(ang) * 1.18
            );
            this.orbitNodes[i].rotation.y = ang * 2;
        }

        if (this.activationAnim > 0) {
            this.activationAnim = Math.max(0, this.activationAnim - dt * 2.2);
            const t = 1 - this.activationAnim;
            const pulse = 1 + Math.sin(this.activationAnim * Math.PI) * 0.28;
            this.group.scale.setScalar(pulse);
            this.coreMat.emissiveIntensity = 1.65;
            this.coreAuraMat.opacity = 0.48 * this.activationAnim;
            this.conduitMat.opacity = 1.0;

            if (this.burstRing) {
                this.burstRing.visible = true;
                this.burstRing.scale.setScalar(0.85 + t * 2.6);
                this.burstMat.opacity = this.activationAnim * 0.92;
            }
            if (this.burstSphere) {
                this.burstSphere.visible = true;
                this.burstSphere.scale.setScalar(0.75 + t * 1.8);
                this.burstSphereMat.opacity = this.activationAnim * 0.34;
            }
        } else {
            this.group.scale.setScalar(1);
            this.coreMat.emissiveIntensity = isCurrentGravity ? 0.38 : 0.95 + Math.sin(elapsed * 3.8 + this.phase) * 0.14;
            this.coreAuraMat.opacity = isCurrentGravity ? 0.08 : 0.24 + Math.sin(elapsed * 3.8 + this.phase) * 0.06;
            this.conduitMat.opacity = isCurrentGravity ? 0.42 : 0.92;
            if (this.burstRing && this.burstRing.visible) this.burstRing.visible = false;
            if (this.burstSphere && this.burstSphere.visible) this.burstSphere.visible = false;
        }

        this.arrowGroup.position.y = 1.62 + bob * 0.65;
    }

    dispose() {
        this.scene.remove(this.group);
        const geos = new Set();
        const mats = new Set();
        this.group.traverse((child) => {
            if (child.geometry) geos.add(child.geometry);
            if (child.material) {
                if (Array.isArray(child.material)) child.material.forEach((m) => mats.add(m));
                else mats.add(child.material);
            }
        });
        geos.forEach((g) => g.dispose());
        mats.forEach((m) => m.dispose());
    }
}
