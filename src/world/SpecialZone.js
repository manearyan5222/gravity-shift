import * as THREE from '../../vendor/three.module.min.js';

export const ZONE_TYPES = {
    SLOW: 'SLOW',
    FAST: 'FAST',
};

const ZONE_STYLE = {
    SLOW: {
        color: 0x6366f1,
        cssColor: '#818cf8',
        label: 'SLOW ZONE',
        defaultMultiplier: 0.45,
    },
    FAST: {
        color: 0xf97316,
        cssColor: '#fb923c',
        label: 'SPEED ZONE',
        defaultMultiplier: 1.75,
    },
};

/**
 * Non-solid 3D OBB volume that alters player movement speed (SLOW or FAST).
 * Works across all 6 gravity orientations.
 */
export class SpecialZone {
    constructor(scene, config) {
        this.scene = scene;
        this.type = config.type === ZONE_TYPES.FAST ? ZONE_TYPES.FAST : ZONE_TYPES.SLOW;
        this.style = ZONE_STYLE[this.type];
        this.speedMultiplier = config.speedMultiplier ?? this.style.defaultMultiplier;

        const size = config.size || [4, 2.5, 4];
        this.size = new THREE.Vector3(size[0], size[1], size[2]);
        this.halfExtents = this.size.clone().multiplyScalar(0.5);
        this.position = new THREE.Vector3(...(config.pos || [0, 0, 0]));

        this.quaternion = new THREE.Quaternion();
        if (config.rot) {
            this.quaternion.setFromEuler(
                new THREE.Euler(config.rot[0] || 0, config.rot[1] || 0, config.rot[2] || 0)
            );
        }
        this._invQuat = this.quaternion.clone().invert();
        this._localPt = new THREE.Vector3();

        this.group = new THREE.Group();
        this.group.position.copy(this.position);
        this.group.quaternion.copy(this.quaternion);

        this.particles = [];
        this._buildVisuals();
        this.scene.add(this.group);
    }

    _buildVisuals() {
        const color = this.style.color;

        // Translucent energy field box
        const geo = new THREE.BoxGeometry(this.size.x, this.size.y, this.size.z);
        this.boxMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.14,
            depthWrite: false,
            side: THREE.DoubleSide,
        });
        this.boxMesh = new THREE.Mesh(geo, this.boxMat);
        this.group.add(this.boxMesh);

        // Glowing wireframe border
        const edgeGeo = new THREE.EdgesGeometry(geo);
        this.edgeMat = new THREE.LineBasicMaterial({
            color,
            transparent: true,
            opacity: 0.72,
        });
        this.edgeMesh = new THREE.LineSegments(edgeGeo, this.edgeMat);
        this.group.add(this.edgeMesh);

        // Floating animated particles inside the zone
        const particleCount = 14;
        const pGeo = this.type === ZONE_TYPES.FAST
            ? new THREE.ConeGeometry(0.11, 0.34, 4)
            : new THREE.OctahedronGeometry(0.12, 0);
        if (this.type === ZONE_TYPES.FAST) {
            pGeo.rotateX(-Math.PI * 0.5);
        }
        const pMat = new THREE.MeshBasicMaterial({
            color,
            transparent: true,
            opacity: 0.85,
        });

        for (let i = 0; i < particleCount; i++) {
            const mesh = new THREE.Mesh(pGeo, pMat);
            const lx = (Math.random() - 0.5) * (this.size.x * 0.85);
            const ly = (Math.random() - 0.5) * (this.size.y * 0.85);
            const lz = (Math.random() - 0.5) * (this.size.z * 0.85);
            mesh.position.set(lx, ly, lz);
            this.group.add(mesh);
            this.particles.push({
                mesh,
                basePos: new THREE.Vector3(lx, ly, lz),
                phase: Math.random() * Math.PI * 2,
                speed: this.type === ZONE_TYPES.FAST ? (3.5 + Math.random() * 2.5) : (0.6 + Math.random() * 0.5),
            });
        }
    }

    containsPoint(worldPoint) {
        this._localPt.copy(worldPoint).sub(this.position).applyQuaternion(this._invQuat);
        return (
            Math.abs(this._localPt.x) <= this.halfExtents.x &&
            Math.abs(this._localPt.y) <= this.halfExtents.y &&
            Math.abs(this._localPt.z) <= this.halfExtents.z
        );
    }

    update(dt, elapsed) {
        const pulse = 0.11 + 0.05 * Math.sin(elapsed * (this.type === ZONE_TYPES.FAST ? 5.5 : 2.2));
        this.boxMat.opacity = pulse;

        for (const p of this.particles) {
            if (this.type === ZONE_TYPES.FAST) {
                // Stream rapidly along local -Z
                p.mesh.position.z -= p.speed * dt;
                if (p.mesh.position.z < -this.halfExtents.z * 0.9) {
                    p.mesh.position.z = this.halfExtents.z * 0.9;
                }
            } else {
                // Slow gentle drift
                p.mesh.position.y = p.basePos.y + Math.sin(elapsed * p.speed + p.phase) * 0.25;
                p.mesh.rotation.y += dt * 0.8;
                p.mesh.rotation.x += dt * 0.5;
            }
        }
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
 * Manages all SpecialZones (SLOW / FAST) in the active level.
 */
export class ZoneController {
    constructor(scene) {
        this.scene = scene;
        this.zones = [];
    }

    load(zoneConfigs = []) {
        this.clear();
        for (const cfg of zoneConfigs) {
            this.zones.push(new SpecialZone(this.scene, cfg));
        }
    }

    getActiveZone(playerCenter) {
        for (const z of this.zones) {
            if (z.containsPoint(playerCenter)) {
                return z;
            }
        }
        return null;
    }

    update(dt, elapsed) {
        for (const z of this.zones) {
            z.update(dt, elapsed);
        }
    }

    clear() {
        for (const z of this.zones) {
            z.dispose();
        }
        this.zones.length = 0;
    }
}
