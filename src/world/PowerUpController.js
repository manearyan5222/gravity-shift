import * as THREE from '../../vendor/three.module.min.js';

export const POWERUP_TYPES = {
    SHIELD: {
        id: 'SHIELD',
        label: 'SHIELD ORB',
        desc: 'Absorbs 1 hazard hit',
        color: 0x38bdf8,
        cssColor: '#38bdf8',
        duration: 0, // Persistent until consumed
    },
    AERO: {
        id: 'AERO',
        label: 'AERO BOOST',
        desc: '+22% Jump & Air Control (8s)',
        color: 0x4ade80,
        cssColor: '#4ade80',
        duration: 8.0,
    },
    MAGNET: {
        id: 'MAGNET',
        label: 'COIN MAGNET',
        desc: 'Pulls nearby coins (10s)',
        color: 0xfacc15,
        cssColor: '#facc15',
        duration: 10.0,
    },
};

/**
 * Collectible sci-fi Power-Up orb placed along levels, puzzles, and Infinity runs.
 */
export class PowerUp {
    constructor(scene, config, index = 0) {
        this.scene = scene;
        this.type = config.type || 'SHIELD';
        this.meta = POWERUP_TYPES[this.type] || POWERUP_TYPES.SHIELD;
        this.position = new THREE.Vector3(...(config.pos || [0, 2, 0]));
        this.collectRadius = config.radius ?? 1.75;
        this.collected = false;
        this.phase = index * 1.1;

        this.group = new THREE.Group();
        this.group.position.copy(this.position);
        this._buildMesh();
        this.scene.add(this.group);
    }

    _buildMesh() {
        const c = this.meta.color;
        const coreGeo = this.type === 'SHIELD'
            ? new THREE.IcosahedronGeometry(0.42, 0)
            : (this.type === 'AERO' ? new THREE.ConeGeometry(0.38, 0.78, 6) : new THREE.OctahedronGeometry(0.44, 0));

        this.coreMat = new THREE.MeshStandardMaterial({
            color: c,
            emissive: c,
            emissiveIntensity: 0.9,
            metalness: 0.45,
            roughness: 0.2,
            flatShading: true,
        });
        this.core = new THREE.Mesh(coreGeo, this.coreMat);
        this.group.add(this.core);

        const cageMat = new THREE.MeshBasicMaterial({
            color: c,
            wireframe: true,
            transparent: true,
            opacity: 0.5,
        });
        this.cage = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), cageMat);
        this.group.add(this.cage);

        this.ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.84, 0.045, 6, 24),
            new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78 })
        );
        this.ring.rotation.x = Math.PI * 0.42;
        this.group.add(this.ring);
    }

    tryCollect(playerCenter) {
        if (this.collected) return false;
        if (playerCenter.distanceTo(this.position) <= this.collectRadius) {
            this.collected = true;
            this.group.visible = false;
            return true;
        }
        return false;
    }

    reset() {
        this.collected = false;
        this.group.visible = true;
    }

    update(dt, elapsed) {
        if (this.collected) return;
        this.group.position.y = this.position.y + Math.sin(elapsed * 2.8 + this.phase) * 0.22;
        this.core.rotation.y += dt * 2.2;
        this.cage.rotation.y -= dt * 1.6;
        this.cage.rotation.x += dt * 1.1;
        this.ring.rotation.z += dt * 2.4;
    }

    dispose() {
        this.scene.remove(this.group);
        this.group.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) child.material.dispose();
        });
    }
}

export class PowerUpController {
    constructor(scene) {
        this.scene = scene;
        this.items = [];
    }

    load(configs = []) {
        this.clear();
        configs.forEach((cfg, idx) => {
            this.items.push(new PowerUp(this.scene, cfg, idx));
        });
    }

    resetAll() {
        for (const p of this.items) p.reset();
    }

    update(dt, elapsed, playerCenter, onCollect) {
        for (const p of this.items) {
            p.update(dt, elapsed);
            if (p.tryCollect(playerCenter) && onCollect) {
                onCollect(p);
            }
        }
    }

    clear() {
        for (const p of this.items) p.dispose();
        this.items.length = 0;
    }
}
